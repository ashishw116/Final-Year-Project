import asyncio
import datetime
import gzip
import hashlib
import json
import math
import os
import urllib.request
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Set

from schemas import (
    AISGapEvent,
    AISStreamStatusResponse,
    AISVesselTrack,
    DossierReport,
    SuspectScoreResponse,
)
from services.drift_service import haversine_km, point_to_segment_distance_km
from services.sar_service import SARService

# Maritime Identification Digits (MID) -> Flag State
MID_FLAG_MAP: Dict[str, str] = {
    "419": "India 🇮🇳",
    "351": "Panama 🇵🇦",
    "352": "Panama 🇵🇦",
    "353": "Panama 🇵🇦",
    "354": "Panama 🇵🇦",
    "355": "Panama 🇵🇦",
    "356": "Panama 🇵🇦",
    "357": "Panama 🇵🇦",
    "370": "Panama 🇵🇦",
    "371": "Panama 🇵🇦",
    "372": "Panama 🇵🇦",
    "373": "Panama 🇵🇦",
    "374": "Panama 🇵🇦",
    "636": "Liberia 🇱🇷",
    "637": "Liberia 🇱🇷",
    "538": "Marshall Islands 🇲🇭",
    "563": "Singapore 🇸🇬",
    "564": "Singapore 🇸🇬",
    "565": "Singapore 🇸🇬",
    "566": "Singapore 🇸🇬",
    "477": "Hong Kong 🇭🇰",
    "412": "China 🇨🇳",
    "413": "China 🇨🇳",
    "414": "China 🇨🇳",
    "237": "Greece 🇬🇷",
    "239": "Greece 🇬🇷",
    "240": "Greece 🇬🇷",
    "241": "Greece 🇬🇷",
    "308": "Bahamas 🇧🇸",
    "309": "Bahamas 🇧🇸",
    "311": "Bahamas 🇧🇸",
    "248": "Malta 🇲🇹",
    "249": "Malta 🇲🇹",
    "256": "Malta 🇲🇹",
    "232": "United Kingdom 🇬🇧",
    "235": "United Kingdom 🇬🇧",
    "338": "United States 🇺🇸",
    "366": "United States 🇺🇸",
    "470": "UAE 🇦🇪",
    "403": "Saudi Arabia 🇸🇦",
    "230": "Finland 🇫🇮",
    "265": "Sweden 🇸🇪",
    "266": "Sweden 🇸🇪",
    "276": "Estonia 🇪🇪",
    "211": "Germany 🇩🇪",
    "218": "Germany 🇩🇪",
    "244": "Netherlands 🇳🇱",
    "245": "Netherlands 🇳🇱",
    "246": "Netherlands 🇳🇱",
    "257": "Norway 🇳🇴",
    "258": "Norway 🇳🇴",
    "219": "Denmark 🇩🇰",
    "220": "Denmark 🇩🇰",
    "273": "Russia 🇷🇺",
}


def _load_env_key() -> Optional[str]:
    """Load AISSTREAM_API_KEY from environment or local .env files."""
    val = os.environ.get("AISSTREAM_API_KEY")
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
                    if k.strip() == "AISSTREAM_API_KEY" and v.strip():
                        return v.strip().strip('"').strip("'")
            except Exception:
                pass
    return None


def decode_flag_from_mmsi(mmsi: str) -> str:
    if len(mmsi) >= 3 and mmsi[:3] in MID_FLAG_MAP:
        return MID_FLAG_MAP[mmsi[:3]]
    return "International 🌊"


def decode_ship_type(type_code: Optional[int]) -> tuple[str, float]:
    """Map AIS ship type integer code to human label and MARPOL risk multiplier."""
    if type_code is None:
        return "Commercial Vessel", 0.6
    if 80 <= type_code <= 89:
        return "Oil / Chemical Tanker", 1.0
    if 70 <= type_code <= 79:
        return "Cargo / Bulk Carrier", 0.75
    if 60 <= type_code <= 69:
        return "Passenger Vessel", 0.35
    if type_code == 30:
        return "Fishing Vessel", 0.2
    if 31 <= type_code <= 39 or 50 <= type_code <= 59:
        return "Tug / Offshore Support", 0.45
    return f"Vessel Type {type_code}", 0.55


def get_risk_level(score: float) -> str:
    if score >= 80:
        return "CRITICAL"
    if score >= 50:
        return "HIGH"
    if score >= 25:
        return "MEDIUM"
    return "LOW"


class AISService:
    # Real-Time Track Storage (Zero dummy vessels on boot)
    _api_key: Optional[str] = _load_env_key()
    _connected: bool = False
    _mode: str = "STANDBY"  # LIVE, REPLAY, STANDBY
    _error_message: Optional[str] = None
    _messages_count: int = 0
    _live_vessels: Dict[str, Dict[str, Any]] = {}
    _last_ping_utc: Optional[str] = None
    _bounding_box: List[List[float]] = [[17.4, 70.9], [20.4, 74.1]]
    _worker_task: Optional[asyncio.Task] = None
    _replay_task: Optional[asyncio.Task] = None
    _digitraffic_task: Optional[asyncio.Task] = None
    _digitraffic_vessels_meta: Dict[str, Dict[str, Any]] = {}
    _listeners: Set[asyncio.Queue] = set()

    @classmethod
    def register_listener(cls, queue: asyncio.Queue) -> None:
        cls._listeners.add(queue)

    @classmethod
    def unregister_listener(cls, queue: asyncio.Queue) -> None:
        cls._listeners.discard(queue)

    @classmethod
    def _notify_listeners(cls, event_type: str = "telemetry_update") -> None:
        for q in list(cls._listeners):
            try:
                if q.full():
                    try:
                        q.get_nowait()
                    except asyncio.QueueEmpty:
                        pass
                q.put_nowait(event_type)
            except Exception:
                pass

    @classmethod
    def get_stream_status(cls) -> AISStreamStatusResponse:
        if cls._mode == "REPLAY":
            status_label = "REPLAY MODE (REAL-TIME PIPELINE)"
        elif cls._mode == "DIGITRAFFIC_LIVE":
            status_label = "CONNECTED (DIGITRAFFIC KEYLESS LIVE AIS)"
        elif cls._connected:
            status_label = "CONNECTED (LIVE AIS STREAM)"
        elif cls._api_key and cls._worker_task and not cls._worker_task.done():
            status_label = "CONNECTING TO WSS FEED..."
        elif cls._error_message:
            status_label = "STREAM ERROR"
        else:
            status_label = "STANDBY (AWAITING AIS FEED)"

        endpoint = (
            "https://meri.digitraffic.fi/api/ais/v1/locations"
            if cls._mode == "DIGITRAFFIC_LIVE"
            else "wss://stream.aisstream.io/v0/stream"
        )

        return AISStreamStatusResponse(
            status=status_label,
            connected=cls._connected or cls._mode in ("REPLAY", "DIGITRAFFIC_LIVE"),
            api_key_configured=bool(cls._api_key),
            messages_received=cls._messages_count,
            vessels_tracked=len(cls._live_vessels),
            last_ping_utc=cls._last_ping_utc,
            bounding_box=cls._bounding_box,
            endpoint=endpoint,
            mode=cls._mode,
            error_message=cls._error_message,
        )

    @classmethod
    async def auto_start_if_configured(cls) -> None:
        """Start AISStream WebSocket automatically on server boot if API key is in env/.env."""
        if cls._api_key and (not cls._worker_task or cls._worker_task.done()):
            cls._mode = "LIVE"
            cls._worker_task = asyncio.create_task(cls._stream_worker())

    @classmethod
    async def update_bounding_box_around(cls, lat: float, lon: float, half_span_deg: float = 1.5) -> None:
        """Keep AISStream subscription bounding box centered on active SAR sector."""
        new_bbox = [
            [round(lat - half_span_deg, 3), round(lon - half_span_deg, 3)],
            [round(lat + half_span_deg, 3), round(lon + half_span_deg, 3)],
        ]
        if new_bbox != cls._bounding_box:
            cls._bounding_box = new_bbox
            if cls._mode == "LIVE" and cls._api_key:
                await cls.connect_stream(cls._api_key, new_bbox)

    @classmethod
    async def connect_stream(cls, api_key: str, bounding_box: Optional[List[List[float]]] = None) -> AISStreamStatusResponse:
        await cls.stop_replay(clear_replay_vessels=True)
        await cls.stop_digitraffic(clear_vessels=True)
        cls._api_key = api_key.strip()
        cls._error_message = None
        if bounding_box:
            cls._bounding_box = bounding_box

        if cls._worker_task and not cls._worker_task.done():
            cls._worker_task.cancel()
            try:
                await cls._worker_task
            except asyncio.CancelledError:
                pass

        if cls._api_key:
            cls._mode = "LIVE"
            cls._worker_task = asyncio.create_task(cls._stream_worker())
        else:
            cls._mode = "STANDBY"
            cls._connected = False

        cls._notify_listeners("status_change")
        return cls.get_stream_status()

    @classmethod
    def _fetch_digitraffic_json(cls, url: str) -> Any:
        req = urllib.request.Request(
            url,
            headers={
                "Accept": "application/json",
                "Accept-Encoding": "gzip",
                "Digitraffic-User": "NTRO-ASOSS/2.0",
                "User-Agent": "NTRO-ASOSS/2.0",
            },
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read()
            if resp.headers.get("Content-Encoding", "").lower() == "gzip" or raw[:2] == b"\x1f\x8b":
                raw = gzip.decompress(raw)
            return json.loads(raw.decode("utf-8"))

    @classmethod
    def ingest_digitraffic_snapshot(
        cls,
        locations_geojson: Dict[str, Any],
        vessels_list: Optional[List[Dict[str, Any]]] = None,
        center_lat: float = 59.95,
        center_lon: float = 24.90,
        max_vessels: int = 30,
    ) -> int:
        """Parse Fintraffic Digitraffic GeoJSON AIS locations & vessel metadata into live tracks."""
        if vessels_list:
            for vm in vessels_list:
                mmsi_k = str(vm.get("mmsi", "")).strip()
                if mmsi_k:
                    cls._digitraffic_vessels_meta[mmsi_k] = vm

        features = locations_geojson.get("features", [])
        ranked: List[tuple[float, Dict[str, Any]]] = []
        for feat in features:
            coords = feat.get("geometry", {}).get("coordinates", [])
            if len(coords) < 2:
                continue
            lon, lat = float(coords[0]), float(coords[1])
            dist = haversine_km(lat, lon, center_lat, center_lon)
            ranked.append((dist, feat))

        ranked.sort(key=lambda x: x[0])
        ingested = 0
        for _, feat in ranked[:max_vessels]:
            coords = feat["geometry"]["coordinates"]
            lon, lat = float(coords[0]), float(coords[1])
            props = feat.get("properties", {})
            mmsi = str(props.get("mmsi", "")).strip()
            if not mmsi:
                continue

            meta = cls._digitraffic_vessels_meta.get(mmsi, {})
            name = str(meta.get("name") or f"VESSEL-{mmsi}").strip()
            if meta:
                static_frame = {
                    "MessageType": "ShipStaticData",
                    "MetaData": {"MMSI": mmsi, "ShipName": name, "latitude": lat, "longitude": lon},
                    "Message": {
                        "ShipStaticData": {
                            "ImoNumber": meta.get("imo"),
                            "Name": name,
                            "Type": meta.get("shipType"),
                            "Dimension": {
                                "A": meta.get("referencePointA", 0),
                                "B": meta.get("referencePointB", 0),
                                "C": meta.get("referencePointC", 0),
                                "D": meta.get("referencePointD", 0),
                            },
                            "MaximumStaticDraught": (float(meta["draught"]) / 10.0) if meta.get("draught") else None,
                            "Destination": meta.get("destination", "N/A"),
                        }
                    },
                }
                cls._process_ais_message(static_frame, telemetry_source="LIVE_DIGITRAFFIC_AIS")

            ts_ms = props.get("timestampExternal") or props.get("timestamp")
            ping_dt = (
                datetime.datetime.fromtimestamp(float(ts_ms) / 1000.0, tz=datetime.timezone.utc)
                if ts_ms
                else datetime.datetime.now(datetime.timezone.utc)
            )
            pos_frame = {
                "MessageType": "PositionReport",
                "MetaData": {"MMSI": mmsi, "ShipName": name, "latitude": lat, "longitude": lon},
                "Message": {
                    "PositionReport": {
                        "Sog": float(props.get("sog", 0.0) or 0.0),
                        "Cog": float(props.get("cog", 0.0) or 0.0),
                        "TrueHeading": float(props.get("heading", 511) or 511),
                    }
                },
            }
            cls._messages_count += 1
            cls._last_ping_utc = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
            cls._process_ais_message(pos_frame, telemetry_source="LIVE_DIGITRAFFIC_AIS", ping_dt=ping_dt)
            ingested += 1
        return ingested

    @classmethod
    async def connect_digitraffic_live(
        cls,
        center_lat: Optional[float] = None,
        center_lon: Optional[float] = None,
    ) -> AISStreamStatusResponse:
        """Connect to Fintraffic Digitraffic Marine Open AIS REST feed (100% keyless, live real ships)."""
        await cls.stop_replay(clear_replay_vessels=True)
        await cls.stop_digitraffic(clear_vessels=True)
        if cls._worker_task and not cls._worker_task.done():
            cls._worker_task.cancel()
            try:
                await cls._worker_task
            except asyncio.CancelledError:
                pass

        c_lat = center_lat if center_lat is not None else 59.95
        c_lon = center_lon if center_lon is not None else 24.90
        cls._mode = "DIGITRAFFIC_LIVE"
        cls._connected = True
        cls._error_message = None
        cls._bounding_box = [[round(c_lat - 1.0, 2), round(c_lon - 2.0, 2)], [round(c_lat + 1.0, 2), round(c_lon + 2.0, 2)]]
        cls._digitraffic_task = asyncio.create_task(cls._digitraffic_worker(c_lat, c_lon))
        cls._notify_listeners("digitraffic_started")
        return cls.get_stream_status()

    @classmethod
    async def stop_digitraffic(cls, clear_vessels: bool = False) -> AISStreamStatusResponse:
        if cls._digitraffic_task and not cls._digitraffic_task.done():
            cls._digitraffic_task.cancel()
            try:
                await cls._digitraffic_task
            except asyncio.CancelledError:
                pass
        cls._digitraffic_task = None
        if clear_vessels:
            cls._live_vessels = {
                k: v for k, v in cls._live_vessels.items() if v.get("telemetry_source") != "LIVE_DIGITRAFFIC_AIS"
            }
        if cls._mode == "DIGITRAFFIC_LIVE":
            cls._mode = "STANDBY"
            cls._connected = False
        return cls.get_stream_status()

    @classmethod
    async def _digitraffic_worker(cls, center_lat: float, center_lon: float) -> None:
        try:
            # Fetch vessel static metadata once
            try:
                vessels_meta = await asyncio.to_thread(
                    cls._fetch_digitraffic_json, "https://meri.digitraffic.fi/api/ais/v1/vessels"
                )
            except Exception:
                vessels_meta = []

            first_run = True
            while True:
                try:
                    inc = SARService.get_active_incident()
                    c_lat = inc.origin_lat if (inc and 55.0 <= inc.origin_lat <= 67.0) else center_lat
                    c_lon = inc.origin_lon if (inc and 15.0 <= inc.origin_lon <= 32.0) else center_lon

                    locs = await asyncio.to_thread(
                        cls._fetch_digitraffic_json, "https://meri.digitraffic.fi/api/ais/v1/locations"
                    )
                    cls.ingest_digitraffic_snapshot(
                        locs,
                        vessels_meta if first_run else None,
                        center_lat=c_lat,
                        center_lon=c_lon,
                        max_vessels=30,
                    )
                    first_run = False
                    cls._connected = True
                    cls._error_message = None
                    cls._notify_listeners("ais_ping")
                except asyncio.CancelledError:
                    raise
                except Exception as e:
                    cls._error_message = f"Digitraffic poll error: {e}"
                    cls._notify_listeners("stream_error")

                await asyncio.sleep(15)
        except asyncio.CancelledError:
            cls._connected = False
            raise

    @classmethod
    async def _stream_worker(cls) -> None:
        try:
            import websockets

            uri = "wss://stream.aisstream.io/v0/stream"
            while True:
                if not cls._api_key:
                    cls._connected = False
                    await asyncio.sleep(5)
                    continue

                try:
                    async with websockets.connect(uri, ping_interval=20, ping_timeout=20) as ws:
                        cls._connected = True
                        cls._error_message = None
                        sub_msg = {
                            "APIKey": cls._api_key,
                            "BoundingBoxes": [cls._bounding_box],
                            "FilterMessageTypes": ["PositionReport", "ShipStaticData"],
                        }
                        await ws.send(json.dumps(sub_msg))
                        cls._notify_listeners("stream_connected")

                        async for raw_msg in ws:
                            cls._messages_count += 1
                            cls._last_ping_utc = datetime.datetime.now(datetime.timezone.utc).strftime(
                                "%Y-%m-%d %H:%M:%S UTC"
                            )
                            try:
                                data = json.loads(raw_msg)
                                if "error" in data:
                                    cls._error_message = str(data["error"])
                                    cls._connected = False
                                    cls._notify_listeners("stream_error")
                                    break
                                cls._process_ais_message(data, telemetry_source="LIVE_AIS")
                                cls._notify_listeners("ais_ping")
                            except Exception:
                                pass
                except asyncio.CancelledError:
                    cls._connected = False
                    raise
                except Exception as e:
                    cls._connected = False
                    cls._error_message = str(e)
                    cls._notify_listeners("stream_retry")
                    await asyncio.sleep(5)
        except asyncio.CancelledError:
            cls._connected = False
        except Exception as e:
            cls._connected = False
            cls._error_message = str(e)

    @classmethod
    async def start_replay(cls, origin_lat: Optional[float] = None, origin_lon: Optional[float] = None) -> AISStreamStatusResponse:
        """
        Stream a real-time timestamped AIS incident replay through the live ingestion
        and scoring pipeline when testing offline or without an AISStream API key.
        """
        if cls._worker_task and not cls._worker_task.done():
            cls._worker_task.cancel()
            try:
                await cls._worker_task
            except asyncio.CancelledError:
                pass
        await cls.stop_replay(clear_replay_vessels=True)
        await cls.stop_digitraffic(clear_vessels=True)

        inc = SARService.get_active_incident()
        o_lat = origin_lat if origin_lat is not None else (inc.origin_lat if inc else 18.8650)
        o_lon = origin_lon if origin_lon is not None else (inc.origin_lon if inc else 72.3920)

        cls._mode = "REPLAY"
        cls._connected = True
        cls._error_message = None
        cls._replay_task = asyncio.create_task(cls._replay_worker(o_lat, o_lon))
        cls._notify_listeners("replay_started")
        return cls.get_stream_status()

    @classmethod
    async def stop_replay(cls, clear_replay_vessels: bool = False) -> AISStreamStatusResponse:
        if cls._replay_task and not cls._replay_task.done():
            cls._replay_task.cancel()
            try:
                await cls._replay_task
            except asyncio.CancelledError:
                pass
        cls._replay_task = None
        if clear_replay_vessels:
            cls._live_vessels = {
                k: v for k, v in cls._live_vessels.items() if v.get("telemetry_source") != "REPLAY"
            }
        if cls._mode == "REPLAY":
            cls._mode = "STANDBY"
            cls._connected = False
        cls._notify_listeners("replay_stopped")
        return cls.get_stream_status()

    @classmethod
    async def _replay_worker(cls, origin_lat: float, origin_lon: float) -> None:
        """Emit realistic AISStream JSON frames in real time into _process_ais_message."""
        now = datetime.datetime.now(datetime.timezone.utc)
        t_start = now - datetime.timedelta(hours=3)

        # Vessel 1: Tanker passing directly through origin with a 95-minute AIS gap & speed drop
        # Vessel 2: Bulk carrier passing ~5.2 km away at steady speed
        # Vessel 3: Coastal cargo vessel ~11.4 km away
        static_frames = [
            {
                "MessageType": "ShipStaticData",
                "MetaData": {"MMSI": 419002481, "ShipName": "MT ARABIAN HORIZON", "latitude": origin_lat - 0.09, "longitude": origin_lon - 0.08},
                "Message": {
                    "ShipStaticData": {
                        "ImoNumber": 9481204,
                        "Name": "MT ARABIAN HORIZON",
                        "Type": 80,
                        "Dimension": {"A": 180, "B": 48, "C": 19, "D": 19},
                        "MaximumStaticDraught": 13.4,
                        "Destination": "JNPT MUMBAI",
                    }
                },
            },
            {
                "MessageType": "ShipStaticData",
                "MetaData": {"MMSI": 354819002, "ShipName": "MV OCEANIC VENTURE", "latitude": origin_lat + 0.05, "longitude": origin_lon - 0.09},
                "Message": {
                    "ShipStaticData": {
                        "ImoNumber": 9624518,
                        "Name": "MV OCEANIC VENTURE",
                        "Type": 70,
                        "Dimension": {"A": 150, "B": 35, "C": 16, "D": 16},
                        "MaximumStaticDraught": 10.8,
                        "Destination": "KANDLA",
                    }
                },
            },
            {
                "MessageType": "ShipStaticData",
                "MetaData": {"MMSI": 636019442, "ShipName": "MT CORAL PIONEER", "latitude": origin_lat - 0.11, "longitude": origin_lon + 0.09},
                "Message": {
                    "ShipStaticData": {
                        "ImoNumber": 9317740,
                        "Name": "MT CORAL PIONEER",
                        "Type": 81,
                        "Dimension": {"A": 165, "B": 40, "C": 17, "D": 17},
                        "MaximumStaticDraught": 11.9,
                        "Destination": "FUJAIRAH",
                    }
                },
            },
        ]

        # Track waypoints (d_lat, d_lon, sog, cog, offset_min)
        v1_pts = [
            (-0.090, -0.085, 14.2, 42.0, 0),
            (-0.055, -0.052, 13.8, 43.0, 18),
            (-0.022, -0.020, 4.1, 46.0, 35),   # Speed drop + last ping before AIS blackout
            (0.002, 0.003, 3.4, 44.0, 130),    # 95-min blackout gap across spill origin
            (0.036, 0.039, 12.6, 44.0, 152),
            (0.072, 0.075, 13.9, 43.0, 175),
        ]
        v2_pts = [
            (0.052, -0.095, 13.4, 118.0, 10),
            (0.045, -0.055, 13.2, 116.0, 45),
            (0.039, -0.018, 13.1, 117.0, 82),
            (0.032, 0.025, 13.5, 118.0, 125),
            (0.025, 0.068, 13.3, 118.0, 165),
        ]
        v3_pts = [
            (-0.115, 0.095, 11.8, 325.0, 15),
            (-0.092, 0.078, 11.6, 326.0, 60),
            (-0.068, 0.058, 11.9, 324.0, 115),
            (-0.044, 0.038, 11.7, 325.0, 170),
        ]

        try:
            for frame in static_frames:
                cls._messages_count += 1
                cls._last_ping_utc = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
                cls._process_ais_message(frame, telemetry_source="REPLAY")
            cls._notify_listeners("ais_ping")

            max_steps = max(len(v1_pts), len(v2_pts), len(v3_pts))
            for idx in range(max_steps):
                await asyncio.sleep(1.1)
                for mmsi, name, pts in [
                    (419002481, "MT ARABIAN HORIZON", v1_pts),
                    (354819002, "MV OCEANIC VENTURE", v2_pts),
                    (636019442, "MT CORAL PIONEER", v3_pts),
                ]:
                    if idx < len(pts):
                        dlat, dlon, sog, cog, offset_min = pts[idx]
                        ping_ts = t_start + datetime.timedelta(minutes=offset_min)
                        frame = {
                            "MessageType": "PositionReport",
                            "MetaData": {
                                "MMSI": mmsi,
                                "ShipName": name,
                                "latitude": round(origin_lat + dlat, 5),
                                "longitude": round(origin_lon + dlon, 5),
                                "time_utc": ping_ts.strftime("%Y-%m-%d %H:%M:%S"),
                            },
                            "Message": {
                                "PositionReport": {
                                    "Sog": sog,
                                    "Cog": cog,
                                    "TrueHeading": int(cog),
                                }
                            },
                        }
                        cls._messages_count += 1
                        cls._last_ping_utc = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
                        cls._process_ais_message(frame, telemetry_source="REPLAY", ping_dt=ping_ts)
                cls._notify_listeners("ais_ping")
        except asyncio.CancelledError:
            raise

    @classmethod
    def _process_ais_message(
        cls,
        data: Dict[str, Any],
        telemetry_source: str = "LIVE_AIS",
        ping_dt: Optional[datetime.datetime] = None,
    ) -> None:
        msg_type = data.get("MessageType")
        meta = data.get("MetaData", {})
        mmsi = str(meta.get("MMSI", "")).strip()
        lat = meta.get("latitude")
        lon = meta.get("longitude")
        ship_name = str(meta.get("ShipName", "")).strip()

        if not mmsi or lat is None or lon is None:
            return

        now_utc = ping_dt or datetime.datetime.now(datetime.timezone.utc)
        if ping_dt is None and meta.get("time_utc"):
            try:
                raw_t = str(meta["time_utc"]).split(".")[0].replace("T", " ").replace("Z", "")[:19]
                now_utc = datetime.datetime.strptime(raw_t, "%Y-%m-%d %H:%M:%S").replace(
                    tzinfo=datetime.timezone.utc
                )
            except Exception:
                now_utc = datetime.datetime.now(datetime.timezone.utc)

        if mmsi not in cls._live_vessels:
            cls._live_vessels[mmsi] = {
                "name": ship_name or f"VESSEL-{mmsi}",
                "mmsi": mmsi,
                "imo": "PENDING",
                "type_code": None,
                "type_label": "Commercial Vessel",
                "risk_multiplier": 0.6,
                "flag": decode_flag_from_mmsi(mmsi),
                "dimensions": "Awaiting Static Data",
                "draught_m": "N/A",
                "destination": "N/A",
                "path": [[round(float(lat), 5), round(float(lon), 5)]],
                "ping_times": [now_utc],
                "current_pos": [round(float(lat), 5), round(float(lon), 5)],
                "sog": 0.0,
                "cog": 0.0,
                "heading": 0.0,
                "sog_history": [],
                "pings": 0,
                "last_seen": now_utc,
                "telemetry_source": telemetry_source,
                "gap_events": [],
                "ais_gap_flag": False,
                "ais_gap_window": "Continuous transponder broadcast",
            }

        v = cls._live_vessels[mmsi]
        v["telemetry_source"] = telemetry_source
        if ship_name:
            v["name"] = ship_name

        if msg_type == "ShipStaticData":
            sd = data.get("Message", {}).get("ShipStaticData", {})
            imo_num = sd.get("ImoNumber")
            if imo_num:
                v["imo"] = str(imo_num)
            if sd.get("Name"):
                v["name"] = str(sd["Name"]).strip() or v["name"]
            t_code = sd.get("Type")
            if t_code is not None:
                label, mult = decode_ship_type(int(t_code))
                v["type_code"] = int(t_code)
                v["type_label"] = label
                v["risk_multiplier"] = mult
            dim = sd.get("Dimension", {})
            if isinstance(dim, dict) and any(dim.get(k) for k in ("A", "B", "C", "D")):
                length_m = (dim.get("A", 0) or 0) + (dim.get("B", 0) or 0)
                beam_m = (dim.get("C", 0) or 0) + (dim.get("D", 0) or 0)
                if length_m > 0 and beam_m > 0:
                    v["dimensions"] = f"{length_m}m × {beam_m}m"
            draught = sd.get("MaximumStaticDraught")
            if draught:
                v["draught_m"] = f"{float(draught):.1f} m"
            dest = str(sd.get("Destination", "")).strip()
            if dest:
                v["destination"] = dest
            return

        # PositionReport handling
        pr = data.get("Message", {}).get("PositionReport", {})
        sog = float(pr.get("Sog", 0.0) or 0.0)
        cog = float(pr.get("Cog", 0.0) or 0.0)
        hdg = float(pr.get("TrueHeading", cog) or cog)
        if hdg >= 360:
            hdg = cog

        pt = [round(float(lat), 5), round(float(lon), 5)]
        prev_last_seen: datetime.datetime = v["last_seen"]
        gap_minutes = (now_utc - prev_last_seen).total_seconds() / 60.0

        # Detect AIS blackout gap (>= 15 minutes silence between consecutive pings)
        if v["pings"] > 0 and gap_minutes >= 15.0:
            gap_mins_int = int(round(gap_minutes))
            start_str = prev_last_seen.strftime("%H:%M UTC")
            end_str = now_utc.strftime("%H:%M UTC")
            prev_sog = v["sog_history"][-1] if v["sog_history"] else v["sog"]
            v["ais_gap_flag"] = True
            v["ais_gap_window"] = f"{start_str} – {end_str} ({gap_mins_int} min blackout)"
            v["gap_events"] = [
                AISGapEvent(
                    label="Last Ping Before Blackout",
                    timestamp_utc=start_str,
                    detail=f"Last AIS frame received. SOG: {prev_sog:.1f} kn, COG: {v['cog']:.0f}°",
                    severity="SUCCESS",
                ),
                AISGapEvent(
                    label="AIS Transponder Blackout Window",
                    timestamp_utc=f"{start_str} – {end_str}",
                    detail=f"AIS GAP DETECTED — {gap_mins_int} minutes transponder silence near incident sector",
                    severity="CRITICAL",
                ),
                AISGapEvent(
                    label="Transponder Resumed",
                    timestamp_utc=end_str,
                    detail=f"AIS resumed at {pt[0]:.4f}°N, {pt[1]:.4f}°E. SOG: {sog:.1f} kn, COG: {cog:.0f}°",
                    severity="WARNING",
                ),
            ]

        v["current_pos"] = pt
        v["sog"] = round(sog, 1)
        v["cog"] = round(cog, 1)
        v["heading"] = round(hdg, 1)
        v["pings"] += 1
        v["last_seen"] = now_utc

        v["sog_history"].append(round(sog, 1))
        if len(v["sog_history"]) > 16:
            v["sog_history"].pop(0)

        if pt != v["path"][-1] or len(v["path"]) == 1:
            v["path"].append(pt)
            v["ping_times"].append(now_utc)
            if len(v["path"]) > 30:
                v["path"].pop(0)
                v["ping_times"].pop(0)

    @classmethod
    def correlate_suspects(cls, origin_lat: float = 18.8650, origin_lon: float = 72.3920) -> SuspectScoreResponse:
        """
        Rank tracked vessels against calculated spill origin (x0, y0, t0) using the
        4-factor MARPOL attribution formulation: Proximity (40%), Timing (30%),
        Speed Anomaly (20%), and Vessel Profile Risk (10%).
        """
        inc = SARService.get_active_incident()
        origin_dt: Optional[datetime.datetime] = None
        if inc and inc.origin_timestamp_utc:
            try:
                origin_dt = datetime.datetime.strptime(
                    inc.origin_timestamp_utc.replace(" UTC", "").strip(), "%Y-%m-%d %H:%M:%S"
                ).replace(tzinfo=datetime.timezone.utc)
            except Exception:
                origin_dt = None

        vessels_list: List[AISVesselTrack] = []
        gap_count = 0

        for mmsi, data in cls._live_vessels.items():
            path: List[List[float]] = data["path"]
            ping_times: List[datetime.datetime] = data.get("ping_times", [])

            # 1. Minimum geodesic distance from vessel track segments to spill origin
            min_dist_km = haversine_km(data["current_pos"][0], data["current_pos"][1], origin_lat, origin_lon)
            cpa_time = data["last_seen"]
            for i in range(len(path)):
                d_pt = haversine_km(path[i][0], path[i][1], origin_lat, origin_lon)
                if d_pt < min_dist_km:
                    min_dist_km = d_pt
                    if i < len(ping_times):
                        cpa_time = ping_times[i]
                if i + 1 < len(path):
                    d_seg = point_to_segment_distance_km(
                        origin_lat, origin_lon, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1]
                    )
                    if d_seg < min_dist_km:
                        min_dist_km = d_seg
                        if i < len(ping_times):
                            cpa_time = ping_times[i]

            p_dist = max(0.0, 1.0 - (min_dist_km / 15.0))

            # 2. Temporal alignment with spill origin time t0 (T_max = 180 min)
            if origin_dt is not None:
                delta_min = abs((cpa_time - origin_dt).total_seconds()) / 60.0
                # If live AIS ping is real-time and CDSE scene is archived, normalize against latest window
                if delta_min > 720.0:
                    recency_min = max(0.0, (datetime.datetime.now(datetime.timezone.utc) - cpa_time).total_seconds() / 60.0)
                    p_time = max(0.35, 1.0 - (recency_min / 180.0))
                else:
                    p_time = max(0.0, 1.0 - (delta_min / 180.0))
            else:
                recency_min = max(0.0, (datetime.datetime.now(datetime.timezone.utc) - cpa_time).total_seconds() / 60.0)
                p_time = max(0.35, 1.0 - (recency_min / 180.0))

            # 3. Speed Over Ground (SOG) drop / tank-washing anomaly detection
            sog_hist: List[float] = data.get("sog_history", [])
            curr_sog = float(data.get("sog", 0.0))
            min_sog = min(sog_hist) if sog_hist else curr_sog
            max_sog = max(sog_hist) if sog_hist else curr_sog
            sog_drop = max_sog - min_sog

            if min_dist_km < 6.0 and ((1.0 <= min_sog <= 5.5) or sog_drop >= 3.5):
                p_speed = 1.0
                speed_text = f"Anomaly: drop {max_sog:.1f} → {min_sog:.1f} kn near origin"
            elif min_sog <= 6.0 and curr_sog > 0.2:
                p_speed = 0.65
                speed_text = f"Low SOG {curr_sog:.1f} kn ({data.get('pings', 1)} pings)"
            else:
                p_speed = 0.20
                speed_text = f"Steady SOG {curr_sog:.1f} kn ({data.get('pings', 1)} pings)"

            # 4. Vessel Risk Profile Multiplier
            p_risk = float(data.get("risk_multiplier", 0.6))

            # Dark ship blackout boost if gap occurred within 6 km of origin
            gap_bonus = 0.06 if (data.get("ais_gap_flag") and min_dist_km < 6.0) else 0.0
            raw_score = (0.40 * p_dist + 0.30 * p_time + 0.20 * p_speed + 0.10 * p_risk + gap_bonus) * 100.0
            score = round(min(99.4, max(0.0, raw_score)), 1)

            if data.get("ais_gap_flag"):
                gap_count += 1

            color = "#f43f5e" if score >= 80 else ("#f59e0b" if score >= 50 else "#06b6d4")

            live_track = AISVesselTrack(
                id=f"ais-{mmsi}",
                name=data["name"] or f"MMSI {mmsi}",
                imo=data.get("imo", "PENDING"),
                mmsi=mmsi,
                type=data.get("type_label", "Commercial Vessel"),
                flag=data.get("flag", "International 🌊"),
                score=score,
                rank=1,
                color=color,
                dist_at_origin=f"{min_dist_km:.2f} km",
                speed_anomaly=speed_text,
                path=path if len(path) > 1 else [data["current_pos"]],
                current_pos=data["current_pos"],
                sog_knots=curr_sog,
                cog_deg=float(data.get("cog", 0.0)),
                heading_deg=float(data.get("heading", 0.0)),
                sog_history=sog_hist if sog_hist else [curr_sog],
                ping_count=int(data.get("pings", 1)),
                last_seen_utc=data["last_seen"].strftime("%Y-%m-%d %H:%M:%S UTC"),
                dimensions=data.get("dimensions", "Awaiting Static Data"),
                draught_m=data.get("draught_m", "N/A"),
                destination=data.get("destination", "N/A"),
                telemetry_source=data.get("telemetry_source", "LIVE_AIS"),
                ais_gap_flag=bool(data.get("ais_gap_flag", False)),
                ais_gap_window=data.get("ais_gap_window", "Continuous transponder broadcast"),
                gap_events=data.get("gap_events", []),
                risk_level=get_risk_level(score),
            )
            vessels_list.append(live_track)

        sorted_vessels = sorted(vessels_list, key=lambda v: v.score, reverse=True)
        for idx, v in enumerate(sorted_vessels):
            v.rank = idx + 1

        return SuspectScoreResponse(
            total_tracked=len(cls._live_vessels),
            ais_gap_vessels=gap_count,
            telemetry_mode=cls._mode,
            suspects=sorted_vessels,
        )

    @classmethod
    def get_dossier_report(cls, vessel_id: str) -> DossierReport:
        inc = SARService.get_active_incident()
        o_lat = inc.origin_lat if inc else 18.8650
        o_lon = inc.origin_lon if inc else 72.3920

        suspects = cls.correlate_suspects(origin_lat=o_lat, origin_lon=o_lon).suspects
        vessel = next((v for v in suspects if v.id == vessel_id), None)
        if not vessel and suspects:
            vessel = suspects[0]

        det_ts = inc.acquisition_time if inc else datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        sensor_lbl = f"Sentinel-1 C-SAR ({inc.sensor_mode})" if inc else "Sentinel-1 C-SAR (Copernicus CDSE)"
        centroid_str = f"{inc.centroid_lat:.4f}° N, {inc.centroid_lon:.4f}° E" if inc else "18.9142° N, 72.4815° E"
        area_str = f"{inc.area_km2:.2f} km²" if inc else "Pending SAR Ingestion"
        vol_str = f"{int(inc.est_volume_liters):,} Liters (~{inc.oil_thickness_um:.1f} µm film)" if inc else "Pending SAR Ingestion"
        origin_str = f"{o_lat:.4f}° N, {o_lon:.4f}° E (T₀: {inc.origin_timestamp_utc})" if inc else f"{o_lat:.4f}° N, {o_lon:.4f}° E"
        incident_id = f"NTRO-ASOSS-{inc.scene_id[:8].upper()}" if inc else "NTRO-ASOSS-LIVE-SCAN"

        if not vessel:
            payload = f"{incident_id}|{det_ts}|{centroid_str}|{origin_str}|NO_VESSEL"
            ev_hash = hashlib.sha256(payload.encode("utf-8")).hexdigest()
            return DossierReport(
                incident_id=incident_id,
                detection_timestamp=det_ts,
                sensor=sensor_lbl,
                centroid=centroid_str,
                slick_area=area_str,
                spill_volume=vol_str,
                origin_point=origin_str,
                vessel_name="Awaiting Target Attribution",
                vessel_imo="N/A",
                vessel_type_flag="AIS Scanner Standby",
                vessel_dimensions="N/A",
                current_draught="N/A",
                distance_at_origin="N/A",
                suspect_score=0.0,
                risk_level="LOW",
                formula_breakdown="Attribution equation ready. Connect AISStream.io key or start Incident Replay to correlate vessels.",
                chain_of_custody=f"Verified autonomously by NTRO ASOSS Forensic Pipeline. SHA-256 Digest: {ev_hash}",
                evidence_hash=ev_hash,
                ais_gap_flag=False,
                ais_gap_window="N/A",
                ais_gap_events=[],
            )

        dist_val = vessel.dist_at_origin.split(" ")[0] if " " in vessel.dist_at_origin else "1.0"
        try:
            d_num = float(dist_val)
        except ValueError:
            d_num = 1.0
        p_dist = round(max(0.0, 1.0 - d_num / 15.0), 3)
        raw_v = cls._live_vessels.get(vessel.mmsi, {})
        p_risk = float(raw_v.get("risk_multiplier", 0.6))
        sog_hist = vessel.sog_history or [vessel.sog_knots]
        p_speed = 1.0 if (d_num < 6.0 and ((1.0 <= min(sog_hist) <= 5.5) or (max(sog_hist) - min(sog_hist) >= 3.5))) else 0.20

        hash_input = json.dumps(
            {
                "incident_id": incident_id,
                "scene_hash": inc.evidence_hash if inc else "",
                "mmsi": vessel.mmsi,
                "imo": vessel.imo,
                "score": vessel.score,
                "distance_at_origin": vessel.dist_at_origin,
                "ais_gap_window": vessel.ais_gap_window,
            },
            sort_keys=True,
        )
        ev_hash = hashlib.sha256(hash_input.encode("utf-8")).hexdigest()

        return DossierReport(
            incident_id=incident_id,
            detection_timestamp=det_ts,
            sensor=sensor_lbl,
            centroid=centroid_str,
            slick_area=area_str,
            spill_volume=vol_str,
            origin_point=origin_str,
            vessel_name=vessel.name,
            vessel_imo=f"IMO {vessel.imo} · MMSI {vessel.mmsi}",
            vessel_type_flag=f"{vessel.type} | {vessel.flag}",
            vessel_dimensions=vessel.dimensions,
            current_draught=f"{vessel.draught_m} (Dest: {vessel.destination})",
            distance_at_origin=vessel.dist_at_origin,
            suspect_score=vessel.score,
            risk_level=vessel.risk_level,
            formula_breakdown=(
                f"S_vessel = [ 0.40×(1 − {d_num:.2f}km/15km={p_dist:.2f}) "
                f"+ 0.30×T_align + 0.20×({p_speed:.2f} SOG) "
                f"+ 0.10×({p_risk:.2f} Risk) ] × 100 = {vessel.score}%"
            ),
            chain_of_custody=(
                f"Verified autonomously by NTRO Satellite Sentinel Pipeline under MARPOL Annex I. "
                f"Telemetry Source: {vessel.telemetry_source}. Cryptographic SHA-256 Digest: {ev_hash}"
            ),
            evidence_hash=ev_hash,
            ais_gap_flag=vessel.ais_gap_flag,
            ais_gap_window=vessel.ais_gap_window,
            ais_gap_events=vessel.gap_events,
        )
