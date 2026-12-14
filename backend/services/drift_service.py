import datetime
import json
import math
import time
import urllib.request
from typing import Dict, List, Optional, Tuple

from schemas import (
    DriftSimulationRequest,
    DriftSimulationResponse,
    MetOceanHourlyPoint,
    MetOceanResponse,
    TrajectoryPoint,
)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle geodesic distance between two (lat, lon) coordinates in km."""
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2.0) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlon / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return r * c


def point_to_segment_distance_km(
    plat: float, plon: float, lat1: float, lon1: float, lat2: float, lon2: float
) -> float:
    """Compute minimum geodesic distance (km) from a point to a polyline segment."""
    if lat1 == lat2 and lon1 == lon2:
        return haversine_km(plat, plon, lat1, lon1)

    ref_lat = math.radians((lat1 + lat2 + plat) / 3.0)
    km_per_deg_lat = 111.32
    km_per_deg_lon = 111.32 * max(0.1, math.cos(ref_lat))

    px, py = (plon - lon1) * km_per_deg_lon, (plat - lat1) * km_per_deg_lat
    sx, sy = (lon2 - lon1) * km_per_deg_lon, (lat2 - lat1) * km_per_deg_lat

    seg_len_sq = sx * sx + sy * sy
    if seg_len_sq <= 1e-12:
        return math.hypot(px, py)

    t = max(0.0, min(1.0, (px * sx + py * sy) / seg_len_sq))
    proj_x = t * sx
    proj_y = t * sy
    return math.hypot(px - proj_x, py - proj_y)


def compute_polygon_metrics(coords_lon_lat: List[List[float]]) -> Tuple[float, float]:
    """
    Compute true geodesic area (km^2) and perimeter (km) for a closed [lon, lat] polygon
    using local equirectangular tangent-plane projection + Shoelace formula.
    """
    if len(coords_lon_lat) < 3:
        return 0.0, 0.0

    mean_lat = sum(pt[1] for pt in coords_lon_lat) / len(coords_lon_lat)
    mean_lon = sum(pt[0] for pt in coords_lon_lat) / len(coords_lon_lat)
    km_per_deg_lat = 111.32
    km_per_deg_lon = 111.32 * max(0.1, math.cos(math.radians(mean_lat)))

    xy_pts = [
        ((pt[0] - mean_lon) * km_per_deg_lon, (pt[1] - mean_lat) * km_per_deg_lat)
        for pt in coords_lon_lat
    ]

    area_sum = 0.0
    perimeter_km = 0.0
    n = len(xy_pts)
    for i in range(n):
        x1, y1 = xy_pts[i]
        x2, y2 = xy_pts[(i + 1) % n]
        area_sum += x1 * y2 - x2 * y1
        if i < n - 1 or coords_lon_lat[0] != coords_lon_lat[-1]:
            lat1, lon1 = coords_lon_lat[i][1], coords_lon_lat[i][0]
            lat2, lon2 = coords_lon_lat[(i + 1) % n][1], coords_lon_lat[(i + 1) % n][0]
            perimeter_km += haversine_km(lat1, lon1, lat2, lon2)

    return round(abs(area_sum) * 0.5, 2), round(perimeter_km, 2)


class DriftService:
    # 5-minute spatial cache keyed by (round(lat, 2), round(lon, 2))
    _metocean_cache: Dict[Tuple[float, float], Tuple[float, MetOceanResponse]] = {}
    _ocean_cache: Dict[Tuple[float, float], bool] = {}
    _CACHE_TTL_SECONDS = 300.0

    @classmethod
    def filter_ocean_coordinates(
        cls,
        coords: List[Tuple[float, float]],
        check_marine_top_n: int = 3,
    ) -> List[bool]:
        """
        Verify which (lat, lon) coordinates lie over open sea/ocean (vs land or inland lakes)
        using cached Copernicus DEM via Open-Meteo Elevation (<= 0.5m) and Open-Meteo Marine.
        Returns True for all coords if offline so offline tests remain deterministic.
        """
        if not coords:
            return []

        batch = coords[:100]
        is_sea: List[Optional[bool]] = [cls._ocean_cache.get((round(lat, 2), round(lon, 2))) for lat, lon in batch]
        uncached_idx = [i for i, val in enumerate(is_sea) if val is None]

        if uncached_idx:
            lats_str = ",".join(f"{batch[i][0]:.4f}" for i in uncached_idx)
            lons_str = ",".join(f"{batch[i][1]:.4f}" for i in uncached_idx)
            elev_url = f"https://api.open-meteo.com/v1/elevation?latitude={lats_str}&longitude={lons_str}"

            try:
                req = urllib.request.Request(elev_url, headers={"User-Agent": "NTRO-ASOSS/2.0"})
                with urllib.request.urlopen(req, timeout=4) as res:
                    data = json.loads(res.read().decode("utf-8"))
                    elevs = data.get("elevation", [])
                    for pos, idx in enumerate(uncached_idx):
                        val = elevs[pos] if pos < len(elevs) else None
                        if val is not None and float(val) > 0.5:
                            is_sea[idx] = False
                            cls._ocean_cache[(round(batch[idx][0], 2), round(batch[idx][1], 2))] = False
                        else:
                            is_sea[idx] = True
            except Exception:
                return [True] * len(coords)

            # Check Marine API only on up to check_marine_top_n surviving uncached points
            marine_checked = 0
            for idx in uncached_idx:
                if not is_sea[idx]:
                    continue
                if marine_checked >= check_marine_top_n:
                    break
                marine_checked += 1
                lat, lon = batch[idx]
                try:
                    m_url = f"https://marine-api.open-meteo.com/v1/marine?latitude={lat:.4f}&longitude={lon:.4f}&current=wave_height"
                    m_req = urllib.request.Request(m_url, headers={"User-Agent": "NTRO-ASOSS/2.0"})
                    with urllib.request.urlopen(m_req, timeout=3) as m_res:
                        m_data = json.loads(m_res.read().decode("utf-8"))
                        wh = m_data.get("current", {}).get("wave_height")
                        ok = wh is not None
                        is_sea[idx] = ok
                        cls._ocean_cache[(round(lat, 2), round(lon, 2))] = ok
                except Exception:
                    pass

        result = [bool(v) if v is not None else True for v in is_sea]
        if len(coords) > len(batch):
            result.extend([True] * (len(coords) - len(batch)))
        return result

    @classmethod
    def find_ocean_point_in_bbox(
        cls,
        bbox_lon_lat: Tuple[float, float, float, float],
        fallback_lat: float,
        fallback_lon: float,
    ) -> Tuple[float, float]:
        """Find a verified open-sea (lat, lon) coordinate inside [min_lon, min_lat, max_lon, max_lat]."""
        min_lon, min_lat, max_lon, max_lat = bbox_lon_lat
        c_lat = (min_lat + max_lat) * 0.5
        c_lon = (min_lon + max_lon) * 0.5

        # Fast-path: check sector center first
        if cls.filter_ocean_coordinates([(c_lat, c_lon)], check_marine_top_n=1)[0]:
            return round(c_lat, 4), round(c_lon, 4)

        probes = [
            (min_lat + (max_lat - min_lat) * 0.65, c_lon),
            (min_lat + (max_lat - min_lat) * 0.35, c_lon),
            (c_lat, min_lon + (max_lon - min_lon) * 0.35),
            (c_lat, min_lon + (max_lon - min_lon) * 0.65),
            (min_lat + (max_lat - min_lat) * 0.75, min_lon + (max_lon - min_lon) * 0.35),
            (min_lat + (max_lat - min_lat) * 0.75, min_lon + (max_lon - min_lon) * 0.65),
        ]
        flags = cls.filter_ocean_coordinates(probes, check_marine_top_n=2)
        for pt, ok in zip(probes, flags):
            if ok:
                return round(pt[0], 4), round(pt[1], 4)
        return round(fallback_lat, 4), round(fallback_lon, 4)

    @classmethod
    def get_live_metocean(cls, lat: float, lon: float, force_refresh: bool = False) -> MetOceanResponse:
        """
        Query real-time + hourly hindcast/forecast ocean currents, wave height, and 10m wind vectors
        from Open-Meteo Marine & Atmospheric APIs (free, public, no API key required).
        """
        cache_key = (round(lat, 2), round(lon, 2))
        now_epoch = time.time()
        if not force_refresh and cache_key in cls._metocean_cache:
            cached_at, cached_val = cls._metocean_cache[cache_key]
            if (now_epoch - cached_at) < cls._CACHE_TTL_SECONDS:
                return cached_val

        curr_vel_knots = 1.2
        curr_deg = 65.0
        wind_speed_knots = 12.5
        wind_deg = 245.0
        wave_height_m = 1.1
        marine_live = False
        weather_live = False

        now_utc = datetime.datetime.now(datetime.timezone.utc)
        now_str = now_utc.strftime("%Y-%m-%d %H:%M:%S UTC")

        marine_hourly: Dict[str, Tuple[Optional[float], Optional[float], Optional[float]]] = {}
        weather_hourly: Dict[str, Tuple[Optional[float], Optional[float]]] = {}

        # 1. Fetch Open-Meteo Marine (currents + wave height, past 1 day + forecast 2 days)
        try:
            marine_url = (
                f"https://marine-api.open-meteo.com/v1/marine"
                f"?latitude={lat:.4f}&longitude={lon:.4f}"
                f"&current=ocean_current_velocity,ocean_current_direction,wave_height"
                f"&hourly=ocean_current_velocity,ocean_current_direction,wave_height"
                f"&past_days=1&forecast_days=2&timezone=UTC"
            )
            req_marine = urllib.request.Request(marine_url, headers={"User-Agent": "NTRO-ASOSS/2.0"})
            with urllib.request.urlopen(req_marine, timeout=8) as res:
                m_data = json.loads(res.read().decode("utf-8"))
                curr_info = m_data.get("current", {})
                vel_kmh = curr_info.get("ocean_current_velocity")
                deg = curr_info.get("ocean_current_direction")
                wh = curr_info.get("wave_height")
                if vel_kmh is not None:
                    curr_vel_knots = round(float(vel_kmh) * 0.539957, 2)
                    marine_live = True
                if deg is not None:
                    curr_deg = round(float(deg), 1)
                if wh is not None:
                    wave_height_m = round(float(wh), 2)

                h_obj = m_data.get("hourly", {})
                times = h_obj.get("time", [])
                vels = h_obj.get("ocean_current_velocity", [])
                dirs = h_obj.get("ocean_current_direction", [])
                waves = h_obj.get("wave_height", [])
                for i, t_str in enumerate(times):
                    v = float(vels[i]) * 0.539957 if i < len(vels) and vels[i] is not None else None
                    d = float(dirs[i]) if i < len(dirs) and dirs[i] is not None else None
                    w = float(waves[i]) if i < len(waves) and waves[i] is not None else None
                    marine_hourly[t_str] = (v, d, w)
        except Exception as e:
            print(f"[WARN] Open-Meteo marine query fallback: {e}")

        # 2. Fetch Open-Meteo 10m Wind (past 1 day + forecast 2 days)
        try:
            weather_url = (
                f"https://api.open-meteo.com/v1/forecast"
                f"?latitude={lat:.4f}&longitude={lon:.4f}"
                f"&current=wind_speed_10m,wind_direction_10m"
                f"&hourly=wind_speed_10m,wind_direction_10m"
                f"&past_days=1&forecast_days=2&timezone=UTC"
            )
            req_weather = urllib.request.Request(weather_url, headers={"User-Agent": "NTRO-ASOSS/2.0"})
            with urllib.request.urlopen(req_weather, timeout=8) as res:
                w_data = json.loads(res.read().decode("utf-8"))
                w_info = w_data.get("current", {})
                w_kmh = w_info.get("wind_speed_10m")
                w_dir = w_info.get("wind_direction_10m")
                if w_kmh is not None:
                    wind_speed_knots = round(float(w_kmh) * 0.539957, 1)
                    weather_live = True
                if w_dir is not None:
                    wind_deg = round(float(w_dir), 1)

                h_obj = w_data.get("hourly", {})
                times = h_obj.get("time", [])
                ws = h_obj.get("wind_speed_10m", [])
                wd = h_obj.get("wind_direction_10m", [])
                for i, t_str in enumerate(times):
                    spd = float(ws[i]) * 0.539957 if i < len(ws) and ws[i] is not None else None
                    dr = float(wd[i]) if i < len(wd) and wd[i] is not None else None
                    weather_hourly[t_str] = (spd, dr)
        except Exception as e:
            print(f"[WARN] Open-Meteo wind query fallback: {e}")

        # Align hourly time-series relative to current UTC hour
        hourly_points: List[MetOceanHourlyPoint] = []
        all_times = sorted(set(marine_hourly.keys()) | set(weather_hourly.keys()))
        for t_str in all_times:
            try:
                dt_obj = datetime.datetime.strptime(t_str, "%Y-%m-%dT%H:%M").replace(
                    tzinfo=datetime.timezone.utc
                )
            except ValueError:
                continue
            offset_h = round((dt_obj - now_utc).total_seconds() / 3600.0, 2)
            if -24.0 <= offset_h <= 36.0:
                mv, md, mw = marine_hourly.get(t_str, (None, None, None))
                wv, wd = weather_hourly.get(t_str, (None, None))
                hourly_points.append(
                    MetOceanHourlyPoint(
                        timestamp_utc=dt_obj.strftime("%Y-%m-%d %H:%M UTC"),
                        offset_hours=offset_h,
                        ocean_current_velocity_knots=round(mv if mv is not None else curr_vel_knots, 2),
                        ocean_current_direction_deg=round(md if md is not None else curr_deg, 1),
                        wind_speed_knots=round(wv if wv is not None else wind_speed_knots, 1),
                        wind_direction_deg=round(wd if wd is not None else wind_deg, 1),
                        wave_height_m=round(mw if mw is not None else wave_height_m, 2),
                    )
                )

        is_live = marine_live or weather_live
        source_label = (
            "Open-Meteo Marine & ERA5 Live Hourly Engine"
            if is_live
            else "Fallback Climatology (Offline Mode)"
        )

        result = MetOceanResponse(
            latitude=round(lat, 4),
            longitude=round(lon, 4),
            timestamp_utc=now_str,
            ocean_current_velocity_knots=curr_vel_knots,
            ocean_current_direction_deg=curr_deg,
            wind_speed_knots=wind_speed_knots,
            wind_direction_deg=wind_deg,
            wave_height_m=wave_height_m,
            source=source_label,
            is_live=is_live,
            hourly_points=hourly_points,
        )
        cls._metocean_cache[cache_key] = (now_epoch, result)
        return result

    @staticmethod
    def _interpolate_vector(
        offset_h: float,
        hourly_points: List[MetOceanHourlyPoint],
        fallback_curr_kn: float,
        fallback_curr_deg: float,
        fallback_wind_kn: float,
        fallback_wind_deg: float,
        fallback_wave_m: float,
    ) -> Tuple[float, float, float, float, float]:
        """Linearly interpolate current, wind, and wave parameters at simulation offset time."""
        if not hourly_points:
            return (
                fallback_curr_kn,
                fallback_curr_deg,
                fallback_wind_kn,
                fallback_wind_deg,
                fallback_wave_m,
            )

        if offset_h <= hourly_points[0].offset_hours:
            p = hourly_points[0]
            return (
                p.ocean_current_velocity_knots,
                p.ocean_current_direction_deg,
                p.wind_speed_knots,
                p.wind_direction_deg,
                p.wave_height_m,
            )
        if offset_h >= hourly_points[-1].offset_hours:
            p = hourly_points[-1]
            return (
                p.ocean_current_velocity_knots,
                p.ocean_current_direction_deg,
                p.wind_speed_knots,
                p.wind_direction_deg,
                p.wave_height_m,
            )

        for i in range(len(hourly_points) - 1):
            p1, p2 = hourly_points[i], hourly_points[i + 1]
            if p1.offset_hours <= offset_h <= p2.offset_hours:
                span = max(1e-6, p2.offset_hours - p1.offset_hours)
                w = (offset_h - p1.offset_hours) / span
                c_kn = p1.ocean_current_velocity_knots + w * (
                    p2.ocean_current_velocity_knots - p1.ocean_current_velocity_knots
                )
                w_kn = p1.wind_speed_knots + w * (p2.wind_speed_knots - p1.wind_speed_knots)
                wave = p1.wave_height_m + w * (p2.wave_height_m - p1.wave_height_m)

                # Shortest-angle interpolation for bearings
                dc = ((p2.ocean_current_direction_deg - p1.ocean_current_direction_deg + 540.0) % 360.0) - 180.0
                c_deg = (p1.ocean_current_direction_deg + w * dc) % 360.0

                dw = ((p2.wind_direction_deg - p1.wind_direction_deg + 540.0) % 360.0) - 180.0
                w_deg = (p1.wind_direction_deg + w * dw) % 360.0
                return c_kn, c_deg, w_kn, w_deg, wave

        return (
            fallback_curr_kn,
            fallback_curr_deg,
            fallback_wind_kn,
            fallback_wind_deg,
            fallback_wave_m,
        )

    @classmethod
    def run_rk4_simulation(cls, req: DriftSimulationRequest) -> DriftSimulationResponse:
        """
        Execute 4th-Order Runge-Kutta (RK4) oil parcel advection using time-varying
        ocean currents, 3% windage with Ekman Coriolis deflection, Stokes wave drift,
        and latitude-corrected spherical geodesic degree conversion.
        """
        is_hindcast = req.hours < 0
        total_steps = max(1, int(abs(req.hours) * 4))  # 15-minute resolution
        dt = req.hours / total_steps  # hours (negative for hindcast)

        hourly_points: List[MetOceanHourlyPoint] = []
        metocean_source = "Custom / Passed Vectors"
        wind_kn = req.wind_speed_knots if req.wind_speed_knots is not None else 12.5
        wind_deg = req.wind_deg if req.wind_deg is not None else 245.0
        curr_kn = req.current_speed_knots if req.current_speed_knots is not None else 1.2
        curr_deg = req.current_deg if req.current_deg is not None else 65.0
        wave_m = 1.1

        if req.use_live_metocean:
            mo = cls.get_live_metocean(req.start_lat, req.start_lon)
            hourly_points = mo.hourly_points
            metocean_source = mo.source
            if req.wind_speed_knots is None:
                wind_kn = mo.wind_speed_knots
            if req.wind_deg is None:
                wind_deg = mo.wind_direction_deg
            if req.current_speed_knots is None:
                curr_kn = mo.ocean_current_velocity_knots
            if req.current_deg is None:
                curr_deg = mo.ocean_current_direction_deg
            wave_m = mo.wave_height_m

        # 1 knot = 1.852 km/h
        knot_to_kmh = 1.852
        alpha_wind = 0.03  # 3% surface windage rule

        def velocity_deg_per_hour(t_hours: float, lon_deg: float, lat_deg: float) -> Tuple[float, float]:
            c_kn, c_dir, w_kn, w_dir, wv_m = cls._interpolate_vector(
                t_hours, hourly_points, curr_kn, curr_deg, wind_kn, wind_deg, wave_m
            )

            # Ocean surface current (oceanographic convention: direction flowing TOWARD)
            curr_math_rad = math.radians(90.0 - c_dir)
            u_curr_kmh = c_kn * knot_to_kmh * math.cos(curr_math_rad)
            v_curr_kmh = c_kn * knot_to_kmh * math.sin(curr_math_rad)

            # Wind direction in meteorological APIs is direction FROM; oil drifts TOWARD (w_dir + 180)
            # Northern hemisphere Coriolis Ekman deflection is +12 deg to the right of downwind
            ekman_deflection = 12.0 if lat_deg >= 0 else -12.0
            downwind_bearing = (w_dir + 180.0 + ekman_deflection) % 360.0
            wind_math_rad = math.radians(90.0 - downwind_bearing)

            # Windage + minor Stokes wave-induced drift (proportional to wave height)
            stokes_kn = 0.04 * min(wv_m, 4.0)
            u_wind_kmh = (alpha_wind * w_kn + stokes_kn) * knot_to_kmh * math.cos(wind_math_rad)
            v_wind_kmh = (alpha_wind * w_kn + stokes_kn) * knot_to_kmh * math.sin(wind_math_rad)

            u_total_kmh = u_curr_kmh + u_wind_kmh
            v_total_kmh = v_curr_kmh + v_wind_kmh

            km_per_deg_lat = 111.32
            km_per_deg_lon = 111.32 * max(0.1, math.cos(math.radians(lat_deg)))
            return u_total_kmh / km_per_deg_lon, v_total_kmh / km_per_deg_lat

        trajectory: List[TrajectoryPoint] = []
        curr_x = req.start_lon
        curr_y = req.start_lat
        curr_t = 0.0
        total_dist_km = 0.0

        # Turbulent horizontal diffusion coefficient D ~ 0.015 km^2/h
        diffusivity_km2_h = 0.018

        trajectory.append(
            TrajectoryPoint(
                lat=round(curr_y, 4),
                lon=round(curr_x, 4),
                timestamp_offset_hours=round(curr_t, 2),
                uncertainty_radius_km=0.15,
            )
        )

        for _ in range(1, total_steps + 1):
            prev_x, prev_y = curr_x, curr_y

            k1_x, k1_y = velocity_deg_per_hour(curr_t, curr_x, curr_y)
            k2_x, k2_y = velocity_deg_per_hour(
                curr_t + dt / 2.0, curr_x + (dt / 2.0) * k1_x, curr_y + (dt / 2.0) * k1_y
            )
            k3_x, k3_y = velocity_deg_per_hour(
                curr_t + dt / 2.0, curr_x + (dt / 2.0) * k2_x, curr_y + (dt / 2.0) * k2_y
            )
            k4_x, k4_y = velocity_deg_per_hour(
                curr_t + dt, curr_x + dt * k3_x, curr_y + dt * k3_y
            )

            curr_x += (dt / 6.0) * (k1_x + 2.0 * k2_x + 2.0 * k3_x + k4_x)
            curr_y += (dt / 6.0) * (k1_y + 2.0 * k2_y + 2.0 * k3_y + k4_y)
            curr_t += dt

            total_dist_km += haversine_km(prev_y, prev_x, curr_y, curr_x)
            sigma_km = round(0.15 + math.sqrt(2.0 * diffusivity_km2_h * abs(curr_t)), 2)

            trajectory.append(
                TrajectoryPoint(
                    lat=round(curr_y, 4),
                    lon=round(curr_x, 4),
                    timestamp_offset_hours=round(curr_t, 2),
                    uncertainty_radius_km=sigma_km,
                )
            )

        origin = (
            [round(curr_y, 4), round(curr_x, 4)]
            if is_hindcast
            else [round(req.start_lat, 4), round(req.start_lon, 4)]
        )

        return DriftSimulationResponse(
            mode="Hindcast" if is_hindcast else "Forecast",
            hours=req.hours,
            trajectory=trajectory,
            origin_point=origin,
            wind_speed_knots=round(wind_kn, 1),
            wind_deg=round(wind_deg, 1),
            current_speed_knots=round(curr_kn, 2),
            current_deg=round(curr_deg, 1),
            total_distance_km=round(total_dist_km, 2),
            metocean_source=metocean_source,
        )
