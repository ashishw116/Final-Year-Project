import datetime
import hashlib
import json
import os
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from schemas import (
    DriftSimulationRequest,
    SARSceneListResponse,
    SARSceneMetadata,
    SARSceneRequest,
    SlickGeometry,
)
from services.drift_service import DriftService
from services.sar_detector import (
    detect_oil_slick_from_image,
    generate_realistic_sar_test_swath,
)

# Regional bounding boxes: [min_lon, min_lat, max_lon, max_lat]
REGION_BBOX: Dict[str, List[float]] = {
    "arabian_sea": [68.0, 15.0, 74.0, 21.0],
    "mumbai_offshore": [71.5, 18.0, 73.5, 19.8],
    "gulf_of_khambhat": [71.5, 20.5, 73.5, 22.5],
    "bay_of_bengal": [80.0, 11.0, 86.0, 17.0],
    "lakshadweep": [71.0, 9.0, 74.5, 12.5],
    "baltic_sea": [23.2, 59.55, 26.4, 60.08],
}

REGION_BOUNDING_BOXES = {
    k: f"POLYGON(({v[0]} {v[1]}, {v[2]} {v[1]}, {v[2]} {v[3]}, {v[0]} {v[3]}, {v[0]} {v[1]}))"
    for k, v in REGION_BBOX.items()
}

REGION_DEFAULT_CENTROIDS = {
    k: (round((v[1] + v[3]) * 0.5, 4), round((v[0] + v[2]) * 0.5, 4))
    for k, v in REGION_BBOX.items()
}

EARTH_SEARCH_STAC_URL = "https://earth-search.aws.element84.com/v1/search"
CDSE_ODATA_BASE = "https://catalogue.dataspace.copernicus.eu/odata/v1/Products"
CDSE_TOKEN_URL = "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token"


def _get_env_var(name: str) -> Optional[str]:
    val = os.environ.get(name)
    if val:
        return val.strip()
    for candidate in [
        Path(__file__).resolve().parent.parent / ".env",
        Path(__file__).resolve().parent.parent.parent / ".env",
    ]:
        if candidate.is_file():
            try:
                for line in candidate.read_text(encoding="utf-8").splitlines():
                    line = line.strip()
                    if not line or line.startswith("#") or "=" not in line:
                        continue
                    k, v = line.split("=", 1)
                    if k.strip() == name and v.strip():
                        return v.strip().strip('"').strip("'")
            except Exception:
                pass
    return None


def _normalize_asset_url(href: Optional[str]) -> Optional[str]:
    if not href:
        return None
    if href.startswith("s3://sentinel-s1-l1c/"):
        return "https://sentinel-s1-l1c.s3.amazonaws.com/" + href[len("s3://sentinel-s1-l1c/"):]
    return href


class SARService:
    _cached_scenes: Dict[str, SARSceneMetadata] = {}
    _active_incident: Optional[SlickGeometry] = None
    _active_region: str = "mumbai_offshore"

    @classmethod
    def get_active_incident(cls) -> Optional[SlickGeometry]:
        return cls._active_incident

    @classmethod
    def get_active_region(cls) -> str:
        return cls._active_region

    @classmethod
    def _query_earth_search_stac(cls, region: str, limit: int) -> List[SARSceneMetadata]:
        """Query Element 84 Earth Search STAC (sentinel-1-grd) for real public Sentinel-1 scenes + thumbnails."""
        bbox = REGION_BBOX.get(region, REGION_BBOX["mumbai_offshore"])
        payload = json.dumps(
            {
                "collections": ["sentinel-1-grd"],
                "bbox": bbox,
                "limit": limit,
            }
        ).encode("utf-8")

        scenes: List[SARSceneMetadata] = []
        req = urllib.request.Request(
            EARTH_SEARCH_STAC_URL,
            data=payload,
            headers={
                "User-Agent": "NTRO-ASOSS-Pipeline/2.0",
                "Content-Type": "application/json",
                "Accept": "application/geo+json, application/json",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            for feat in data.get("features", []):
                pid = str(feat.get("id", ""))
                props = feat.get("properties", {})
                geom = feat.get("geometry")
                f_bbox = feat.get("bbox")
                assets = feat.get("assets", {})

                dt_raw = props.get("datetime", "")
                acq_str = (
                    dt_raw.replace("T", " ")[:19] + " UTC"
                    if dt_raw
                    else datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
                )

                platform = str(props.get("platform", "sentinel-1a")).upper()
                sat_name = (
                    "Sentinel-1A"
                    if "1A" in platform
                    else "Sentinel-1B"
                    if "1B" in platform
                    else "Sentinel-1C"
                    if "1C" in platform
                    else "Sentinel-1 C-SAR"
                )

                orbit_state = str(props.get("sat:orbit_state", "descending")).capitalize()
                orbit_num = props.get("sat:absolute_orbit")
                pols = props.get("sar:polarizations", ["VV", "VH"])
                inst_mode = props.get("sar:instrument_mode", "IW")
                sensor_mode = f"{inst_mode} {'+'.join(pols)}" if pols else "IW Dual-Pol VV+VH"

                thumb_href = None
                for key in ("thumbnail", "rendered_preview", "overview"):
                    if key in assets and assets[key].get("href"):
                        thumb_href = _normalize_asset_url(assets[key]["href"])
                        break
                if not thumb_href:
                    for lnk in feat.get("links", []):
                        if lnk.get("rel") in ("thumbnail", "preview", "rendered_preview") and lnk.get("href"):
                            thumb_href = _normalize_asset_url(lnk["href"])
                            break

                if f_bbox and len(f_bbox) == 4:
                    c_lon = round((f_bbox[0] + f_bbox[2]) * 0.5, 4)
                    c_lat = round((f_bbox[1] + f_bbox[3]) * 0.5, 4)
                else:
                    c_lat, c_lon = REGION_DEFAULT_CENTROIDS.get(region, (18.9142, 72.4815))
                    f_bbox = list(bbox)

                sc = SARSceneMetadata(
                    id=pid,
                    name=pid,
                    satellite=sat_name,
                    acquisition_time=acq_str,
                    sensor_mode=sensor_mode,
                    pass_direction=orbit_state,
                    centroid_lat=c_lat,
                    centroid_lon=c_lon,
                    size_mb=950.0,
                    footprint=geom,
                    thumbnail_url=thumb_href,
                    bbox=[round(float(x), 4) for x in f_bbox[:4]],
                    orbit_number=int(orbit_num) if orbit_num else None,
                    provider="Element 84 Earth Search STAC",
                )
                scenes.append(sc)
                cls._cached_scenes[pid] = sc
        return scenes

    @classmethod
    def _query_cdse_odata(cls, region: str, limit: int) -> List[SARSceneMetadata]:
        """Fallback query to Copernicus Data Space Ecosystem (CDSE) OData v1."""
        poly = REGION_BOUNDING_BOXES.get(region, REGION_BOUNDING_BOXES["arabian_sea"])
        default_lat, default_lon = REGION_DEFAULT_CENTROIDS.get(region, (18.9142, 72.4815))

        odata_filter = (
            f"OData.CSC.Intersects(area=geography'SRID=4326;{poly}') "
            f"and Collection/Name eq 'SENTINEL-1' and contains(Name,'GRD')"
        )
        params = {
            "$filter": odata_filter,
            "$top": str(limit),
            "$orderby": "ContentDate/Start desc",
        }
        url = f"{CDSE_ODATA_BASE}?{urllib.parse.urlencode(params)}"
        scenes: List[SARSceneMetadata] = []

        req = urllib.request.Request(
            url,
            headers={"User-Agent": "NTRO-ASOSS-Pipeline/2.0", "Accept": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            data = json.loads(response.read().decode("utf-8"))
            for item in data.get("value", []):
                name = item.get("Name", "Sentinel-1 Acquisition")
                pid = str(item.get("Id", ""))
                content_len = item.get("ContentLength", 0)
                size_mb = round(content_len / (1024 * 1024), 1) if content_len else 0.0

                raw_start = item.get("ContentDate", {}).get("Start", "")
                acq_start = (
                    raw_start.replace("T", " ")[:19] + " UTC"
                    if raw_start
                    else datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
                )

                sat_code = name[:3] if len(name) >= 3 else "S1"
                sat_map = {"S1A": "Sentinel-1A", "S1B": "Sentinel-1B", "S1C": "Sentinel-1C", "S1D": "Sentinel-1D"}
                sat_name = sat_map.get(sat_code, "Sentinel-1 C-SAR")

                geo = item.get("GeoFootprint", {})
                coords = geo.get("coordinates", [[]])
                poly_coords = coords[0] if coords and len(coords) > 0 else []
                if poly_coords and isinstance(poly_coords[0][0], list):
                    poly_coords = poly_coords[0]

                if poly_coords:
                    lons = [pt[0] for pt in poly_coords]
                    lats = [pt[1] for pt in poly_coords]
                    bbox = [round(min(lons), 4), round(min(lats), 4), round(max(lons), 4), round(max(lats), 4)]
                    centroid_lon = round((bbox[0] + bbox[2]) * 0.5, 4)
                    centroid_lat = round((bbox[1] + bbox[3]) * 0.5, 4)
                else:
                    centroid_lat, centroid_lon = default_lat, default_lon
                    bbox = list(REGION_BBOX.get(region, REGION_BBOX["mumbai_offshore"]))

                sc = SARSceneMetadata(
                    id=pid,
                    name=name,
                    satellite=sat_name,
                    acquisition_time=acq_start,
                    sensor_mode="IW Dual-Pol VV+VH",
                    pass_direction="Descending",
                    centroid_lat=centroid_lat,
                    centroid_lon=centroid_lon,
                    size_mb=size_mb,
                    footprint=geo if geo else None,
                    quicklook_url=f"{CDSE_ODATA_BASE}({pid})/Assets" if pid else None,
                    bbox=bbox,
                    provider="Copernicus CDSE OData",
                )
                scenes.append(sc)
                cls._cached_scenes[pid] = sc
        return scenes

    @classmethod
    def query_live_cdse_scenes(cls, region: str = "arabian_sea", limit: int = 6) -> SARSceneListResponse:
        """
        Query real-time Sentinel-1 GRD acquisitions from Element 84 Earth Search STAC (with public
        quicklook imagery) and Copernicus CDSE OData API.
        """
        cls._active_region = region
        scenes: List[SARSceneMetadata] = []
        source_label = "Element 84 Earth Search STAC (Public Sentinel-1 GRD)"

        try:
            scenes = cls._query_earth_search_stac(region, max(limit * 2, 10))
        except Exception as e:
            print(f"[WARN] Earth Search STAC query fallback ({region}): {e}")

        if not scenes:
            try:
                scenes = cls._query_cdse_odata(region, max(limit * 2, 10))
                if scenes:
                    source_label = "Copernicus Data Space Ecosystem (CDSE OData)"
            except Exception as e:
                print(f"[WARN] Copernicus CDSE OData fallback ({region}): {e}")

        # Prioritize Sentinel-1 passes whose swath covers the marine AOI center (not inland land edges)
        if scenes:
            reg_lat, reg_lon = REGION_DEFAULT_CENTROIDS.get(region, (18.9142, 72.4815))
            from services.drift_service import haversine_km

            scenes.sort(key=lambda s: haversine_km(s.centroid_lat, s.centroid_lon, reg_lat, reg_lon))
            scenes = scenes[:limit]

        if not scenes:
            source_label = "Offline Regional Swath (No Network)"
            bbox = REGION_BBOX.get(region, REGION_BBOX["mumbai_offshore"])
            c_lat, c_lon = REGION_DEFAULT_CENTROIDS.get(region, (18.9142, 72.4815))
            now_utc = datetime.datetime.now(datetime.timezone.utc)
            sc = SARSceneMetadata(
                id=f"offline-s1-{region}",
                name=f"S1A_IW_GRDH_1SDV_{now_utc.strftime('%Y%m%dT%H%M%S')}_OFFLINE",
                satellite="Sentinel-1A",
                acquisition_time=now_utc.strftime("%Y-%m-%d %H:%M:%S UTC"),
                sensor_mode="IW Dual-Pol VV+VH",
                pass_direction="Descending",
                centroid_lat=c_lat,
                centroid_lon=c_lon,
                size_mb=0.0,
                bbox=list(bbox),
                footprint={
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [bbox[0], bbox[1]],
                            [bbox[2], bbox[1]],
                            [bbox[2], bbox[3]],
                            [bbox[0], bbox[3]],
                            [bbox[0], bbox[1]],
                        ]
                    ],
                },
                provider="Offline Standby",
            )
            scenes.append(sc)
            cls._cached_scenes[sc.id] = sc

        return SARSceneListResponse(
            region=region,
            total_found=len(scenes),
            source=source_label,
            scenes=scenes,
        )

    @classmethod
    def _estimate_slick_age_hours(cls, acq_time_str: str) -> float:
        try:
            clean = acq_time_str.replace(" UTC", "").strip()
            acq_dt = datetime.datetime.strptime(clean, "%Y-%m-%d %H:%M:%S").replace(
                tzinfo=datetime.timezone.utc
            )
            elapsed = (datetime.datetime.now(datetime.timezone.utc) - acq_dt).total_seconds() / 3600.0
            if 0.5 <= elapsed <= 18.0:
                return round(elapsed, 1)
        except Exception:
            pass
        return 6.0

    @classmethod
    def _build_incident_from_detection(
        cls,
        image_bytes: bytes,
        bbox: Tuple[float, float, float, float],
        scene_id: str,
        scene_name: str,
        acq_time: str,
        sensor_mode: str,
        pass_dir: str,
        footprint_geojson: Optional[Dict[str, Any]],
        method_label: str,
    ) -> SlickGeometry:
        c_lon_box = (bbox[0] + bbox[2]) * 0.5
        c_lat_box = (bbox[1] + bbox[3]) * 0.5
        metocean = DriftService.get_live_metocean(c_lat_box, c_lon_box)

        det = detect_oil_slick_from_image(
            image_bytes=image_bytes,
            bbox_lon_lat=bbox,
            wind_speed_knots=metocean.wind_speed_knots,
            ocean_checker=DriftService.filter_ocean_coordinates,
        )

        # If no spill detected and swath centroid happened to fall inland, snap map center to sea in active sector
        if not det.spill_detected:
            reg_bbox = REGION_BBOX.get(cls._active_region, REGION_BBOX["mumbai_offshore"])
            reg_lat, reg_lon = REGION_DEFAULT_CENTROIDS.get(cls._active_region, (18.9142, 72.4815))
            det.centroid_lat, det.centroid_lon = DriftService.find_ocean_point_in_bbox(
                (reg_bbox[0], reg_bbox[1], reg_bbox[2], reg_bbox[3]), reg_lat, reg_lon
            )

        slick_age_hours = cls._estimate_slick_age_hours(acq_time)

        if det.spill_detected:
            drift_res = DriftService.run_rk4_simulation(
                DriftSimulationRequest(
                    start_lat=det.centroid_lat,
                    start_lon=det.centroid_lon,
                    hours=-slick_age_hours,
                    wind_speed_knots=metocean.wind_speed_knots,
                    wind_deg=metocean.wind_direction_deg,
                    current_speed_knots=metocean.ocean_current_velocity_knots,
                    current_deg=metocean.ocean_current_direction_deg,
                    use_live_metocean=True,
                )
            )
            origin_lat, origin_lon = drift_res.origin_point[0], drift_res.origin_point[1]
            est_volume = round(det.area_km2 * det.oil_thickness_um * 1000.0, 0)
        else:
            origin_lat, origin_lon = det.centroid_lat, det.centroid_lon
            est_volume = 0.0

        try:
            clean_acq = acq_time.replace(" UTC", "").strip()
            acq_dt = datetime.datetime.strptime(clean_acq, "%Y-%m-%d %H:%M:%S").replace(
                tzinfo=datetime.timezone.utc
            )
            origin_ts_str = (acq_dt - datetime.timedelta(hours=slick_age_hours)).strftime("%Y-%m-%d %H:%M:%S UTC")
        except Exception:
            origin_ts_str = (
                datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=slick_age_hours)
            ).strftime("%Y-%m-%d %H:%M:%S UTC")

        hash_payload = json.dumps(
            {
                "scene_id": scene_id,
                "scene_name": scene_name,
                "spill_detected": det.spill_detected,
                "centroid": [det.centroid_lat, det.centroid_lon],
                "origin": [origin_lat, origin_lon],
                "area_km2": det.area_km2,
                "pixel_count": det.pixel_count,
                "damping_db": det.damping_db,
            },
            sort_keys=True,
        )
        evidence_hash = hashlib.sha256(hash_payload.encode("utf-8")).hexdigest()

        reg_bbox = REGION_BBOX.get(cls._active_region, REGION_BBOX["mumbai_offshore"])
        aoi_geojson = {
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [
                    [
                        [reg_bbox[0], reg_bbox[1]],
                        [reg_bbox[2], reg_bbox[1]],
                        [reg_bbox[2], reg_bbox[3]],
                        [reg_bbox[0], reg_bbox[3]],
                        [reg_bbox[0], reg_bbox[1]],
                    ]
                ],
            },
            "properties": {"region": cls._active_region},
        }

        incident = SlickGeometry(
            scene_id=scene_id,
            spill_detected=det.spill_detected,
            area_km2=det.area_km2,
            perimeter_km=det.perimeter_km,
            est_volume_liters=est_volume,
            slick_age_hours=slick_age_hours,
            centroid_lat=det.centroid_lat,
            centroid_lon=det.centroid_lon,
            origin_lat=origin_lat,
            origin_lon=origin_lon,
            geojson_polygon=det.geojson_polygon,
            confidence_score=det.confidence_score,
            damping_db=det.damping_db,
            pixel_count=det.pixel_count,
            sensor_mode=sensor_mode,
            acquisition_time=acq_time,
            pass_direction=pass_dir,
            scene_name=scene_name,
            satellite_footprint=footprint_geojson,
            aoi_footprint=aoi_geojson,
            analysis_method=method_label,
            analysis_summary=det.analysis_summary,
            overlay_preview_b64=det.overlay_preview_b64,
            oil_thickness_um=det.oil_thickness_um,
            wind_speed_knots=metocean.wind_speed_knots,
            current_speed_knots=metocean.ocean_current_velocity_knots,
            evidence_hash=evidence_hash,
            origin_timestamp_utc=origin_ts_str,
        )
        cls._active_incident = incident
        return incident

    @classmethod
    def ingest_live_scene(cls, req: SARSceneRequest) -> SlickGeometry:
        """
        Ingest a Sentinel-1 acquisition, fetch its public quicklook/thumbnail imagery if available,
        and run real Lee 5x5 + CFAR dark-spot oil spill detection on the actual raster pixels.
        Never fabricates a hardcoded spill when no anomaly is detected.
        """
        if req.region:
            cls._active_region = req.region

        cached_sc = cls._cached_scenes.get(req.scene_id) if req.scene_id else None
        if not cached_sc and not req.centroid_lat:
            res = cls.query_live_cdse_scenes(region=cls._active_region, limit=1)
            cached_sc = res.scenes[0] if res.scenes else None

        if cached_sc:
            scene_id = cached_sc.id
            name = cached_sc.name
            acq_time = cached_sc.acquisition_time
            sensor_mode = cached_sc.sensor_mode
            pass_dir = cached_sc.pass_direction
            bbox_list = cached_sc.bbox or REGION_BBOX.get(cls._active_region, REGION_BBOX["mumbai_offshore"])
            bbox = (float(bbox_list[0]), float(bbox_list[1]), float(bbox_list[2]), float(bbox_list[3]))
            thumb_url = cached_sc.thumbnail_url
            footprint_geo = cached_sc.footprint
        else:
            c_lat = req.centroid_lat or 18.9142
            c_lon = req.centroid_lon or 72.4815
            scene_id = req.scene_id or "CUSTOM-AOI"
            name = req.product_name or scene_id
            acq_time = req.acquisition_time or datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
            sensor_mode = "IW Dual-Pol VV+VH"
            pass_dir = req.pass_direction or "Descending"
            bbox = (c_lon - 0.35, c_lat - 0.35, c_lon + 0.35, c_lat + 0.35)
            thumb_url = None
            footprint_geo = None

        footprint_geojson = None
        if footprint_geo:
            if footprint_geo.get("type") == "Feature":
                footprint_geojson = footprint_geo
            elif footprint_geo.get("type") in ("Polygon", "MultiPolygon"):
                footprint_geojson = {
                    "type": "Feature",
                    "geometry": footprint_geo,
                    "properties": {"name": name, "satellite": "Sentinel-1"},
                }

        # Download real Sentinel-1 quicklook/thumbnail raster if available
        image_bytes: Optional[bytes] = None
        if thumb_url:
            try:
                img_req = urllib.request.Request(thumb_url, headers={"User-Agent": "NTRO-ASOSS/2.0"})
                with urllib.request.urlopen(img_req, timeout=8) as resp:
                    image_bytes = resp.read()
            except Exception as e:
                print(f"[WARN] Could not download STAC thumbnail {thumb_url}: {e}")

        # Optional Copernicus CDSE OAuth2 Quicklook fetch when credentials are provided in .env
        if not image_bytes and cached_sc and cached_sc.quicklook_url:
            image_bytes = cls._download_cdse_quicklook(cached_sc.quicklook_url)

        if image_bytes:
            return cls._build_incident_from_detection(
                image_bytes=image_bytes,
                bbox=bbox,
                scene_id=scene_id,
                scene_name=name,
                acq_time=acq_time,
                sensor_mode=sensor_mode,
                pass_dir=pass_dir,
                footprint_geojson=footprint_geojson,
                method_label="Live Sentinel-1 Quicklook · Lee 5x5 + CFAR Detector",
            )

        # No downloadable quicklook raster available (e.g., CDSE auth-only or offline):
        # Scan clean baseline ocean raster cleanly without fabricating a fake spill
        c_lat = round((bbox[1] + bbox[3]) * 0.5, 4)
        c_lon = round((bbox[0] + bbox[2]) * 0.5, 4)
        clean_swath = generate_realistic_sar_test_swath(include_spill=False, seed=101)
        inc = cls._build_incident_from_detection(
            image_bytes=clean_swath,
            bbox=bbox,
            scene_id=scene_id,
            scene_name=name,
            acq_time=acq_time,
            sensor_mode=sensor_mode,
            pass_dir=pass_dir,
            footprint_geojson=footprint_geojson,
            method_label="Swath Standby (Upload SAR Image or Run Detection Drill)",
        )
        inc.analysis_summary = (
            f"Scene {name} footprint loaded at {c_lat:.3f}°N, {c_lon:.3f}°E. "
            "No public quicklook raster attached; upload a Sentinel-1 SAR image or trigger a Spill Detection Drill to run pixel segmentation."
        )
        cls._active_incident = inc
        return inc

    @classmethod
    def analyze_uploaded_sar(
        cls,
        image_bytes: bytes,
        filename: str,
        center_lat: float = 18.9142,
        center_lon: float = 72.4815,
        span_deg: float = 0.45,
    ) -> SlickGeometry:
        """Run real Lee 5x5 + CFAR dark-spot segmentation on a user-uploaded SAR image."""
        bbox = (
            round(center_lon - span_deg, 4),
            round(center_lat - span_deg, 4),
            round(center_lon + span_deg, 4),
            round(center_lat + span_deg, 4),
        )
        footprint_geojson = {
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [
                    [
                        [bbox[0], bbox[1]],
                        [bbox[2], bbox[1]],
                        [bbox[2], bbox[3]],
                        [bbox[0], bbox[3]],
                        [bbox[0], bbox[1]],
                    ]
                ],
            },
            "properties": {"name": filename},
        }
        now_str = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        scene_id = f"UPLOAD-{hashlib.md5(image_bytes[:1024]).hexdigest()[:8].upper()}"

        return cls._build_incident_from_detection(
            image_bytes=image_bytes,
            bbox=bbox,
            scene_id=scene_id,
            scene_name=filename,
            acq_time=now_str,
            sensor_mode="Uploaded SAR Raster",
            pass_dir="Analyzed",
            footprint_geojson=footprint_geojson,
            method_label="Uploaded SAR Raster · Lee 5x5 + CFAR Pixel Detector",
        )

    @classmethod
    def run_spill_detection_drill(
        cls,
        center_lat: Optional[float] = None,
        center_lon: Optional[float] = None,
        seed: int = 42,
    ) -> SlickGeometry:
        """
        Generate a physically modeled Sentinel-1 Gamma-speckle SAR raster containing a
        Bragg-damped oil slick filament and pass it through the real Lee 5x5 + CFAR detector,
        RK4 hindcast, alert engine, and culprit correlation pipeline.
        """
        reg_lat, reg_lon = REGION_DEFAULT_CENTROIDS.get(cls._active_region, (18.9142, 72.4815))
        reg_bbox = REGION_BBOX.get(cls._active_region, REGION_BBOX["mumbai_offshore"])

        if center_lat is None or center_lon is None:
            center_lat, center_lon = reg_lat, reg_lon
        else:
            # Verify passed coordinate is over open water; if on land, snap to open sea in active sector
            sea_ok = DriftService.filter_ocean_coordinates([(center_lat, center_lon)])
            if not sea_ok or not sea_ok[0]:
                center_lat, center_lon = DriftService.find_ocean_point_in_bbox(
                    (reg_bbox[0], reg_bbox[1], reg_bbox[2], reg_bbox[3]), reg_lat, reg_lon
                )

        span_deg = 0.25
        bbox = (
            round(center_lon - span_deg, 4),
            round(center_lat - span_deg, 4),
            round(center_lon + span_deg, 4),
            round(center_lat + span_deg, 4),
        )
        swath_png = generate_realistic_sar_test_swath(width=380, height=300, include_spill=True, seed=seed)
        now_str = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        footprint_geojson = {
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [
                    [
                        [bbox[0], bbox[1]],
                        [bbox[2], bbox[1]],
                        [bbox[2], bbox[3]],
                        [bbox[0], bbox[3]],
                        [bbox[0], bbox[1]],
                    ]
                ],
            },
            "properties": {"name": "SAR-DRILL-SWATH"},
        }
        return cls._build_incident_from_detection(
            image_bytes=swath_png,
            bbox=bbox,
            scene_id=f"DRILL-S1-{seed}",
            scene_name=f"S1C_IW_GRDH_DRILL_{datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S')}",
            acq_time=now_str,
            sensor_mode="C-SAR VV Gamma Speckle",
            pass_dir="Descending",
            footprint_geojson=footprint_geojson,
            method_label="C-Band SAR Drill · Real Lee 5x5 + CFAR Pixel Segmentation",
        )

    @classmethod
    def _download_cdse_quicklook(cls, assets_url: str) -> Optional[bytes]:
        """Download CDSE QUICKLOOK binary stream using optional CDSE_USERNAME/CDSE_PASSWORD OAuth2."""
        user = _get_env_var("CDSE_USERNAME")
        pwd = _get_env_var("CDSE_PASSWORD")
        if not user or not pwd:
            return None
        try:
            body = urllib.parse.urlencode(
                {
                    "client_id": "cdse-public",
                    "username": user,
                    "password": pwd,
                    "grant_type": "password",
                }
            ).encode("utf-8")
            tok_req = urllib.request.Request(
                CDSE_TOKEN_URL,
                data=body,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
                method="POST",
            )
            with urllib.request.urlopen(tok_req, timeout=10) as tok_resp:
                access_token = json.loads(tok_resp.read().decode("utf-8")).get("access_token")
            if not access_token:
                return None

            meta_req = urllib.request.Request(
                assets_url,
                headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
            )
            with urllib.request.urlopen(meta_req, timeout=10) as meta_resp:
                assets = json.loads(meta_resp.read().decode("utf-8")).get("value", [])
            ql = next((a for a in assets if str(a.get("Type", "")).upper() == "QUICKLOOK"), None)
            if not ql or not ql.get("Id"):
                return None

            dl_url = f"https://catalogue.dataspace.copernicus.eu/odata/v1/Assets({ql['Id']})/$value"
            dl_req = urllib.request.Request(dl_url, headers={"Authorization": f"Bearer {access_token}"})
            with urllib.request.urlopen(dl_req, timeout=15) as dl_resp:
                return dl_resp.read()
        except Exception as e:
            print(f"[WARN] CDSE OAuth2 quicklook fetch error: {e}")
            return None

    @classmethod
    def scan_live_feed(cls, region: str = "mumbai_offshore", limit: int = 3) -> SlickGeometry:
        """
        Automatically fetch the latest Sentinel-1 acquisitions from live Earth Search STAC / CDSE
        and scan available satellite rasters with Lee 5x5 + CFAR until an anomaly is found
        (or return the latest clean-ocean scan).
        """
        res = cls.query_live_cdse_scenes(region=region, limit=max(limit, 4))
        has_cdse_auth = bool(_get_env_var("CDSE_USERNAME") and _get_env_var("CDSE_PASSWORD"))
        scannable = [
            sc for sc in res.scenes
            if sc.thumbnail_url or (has_cdse_auth and sc.quicklook_url)
        ][:min(limit, 3)]

        # If no public quicklook attached to any scene, inspect top scene once instead of redundant retries
        if not scannable and res.scenes:
            scannable = [res.scenes[0]]

        latest_result: Optional[SlickGeometry] = None
        for sc in scannable:
            geom = cls.ingest_live_scene(SARSceneRequest(scene_id=sc.id, region=region))
            if latest_result is None:
                latest_result = geom
            if geom.spill_detected:
                return geom

        if latest_result is not None:
            cls._active_incident = latest_result
            return latest_result

        return cls.ingest_live_scene(SARSceneRequest(region=region))

    @classmethod
    def get_scene_geometry(cls, scene_id: str) -> SlickGeometry:
        return cls.ingest_live_scene(SARSceneRequest(scene_id=scene_id))
