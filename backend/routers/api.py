import asyncio
import json
from typing import Optional

from fastapi import APIRouter, Body, File, Form, HTTPException, Query, UploadFile, WebSocket, WebSocketDisconnect
from schemas import (
    AISConnectRequest,
    AlertFeedResponse,
    DashboardStats,
    DossierReport,
    DriftSimulationRequest,
    DriftSimulationResponse,
    MetOceanResponse,
    SARSceneListResponse,
    SARSceneRequest,
    SlickGeometry,
    SuspectScoreResponse,
)
from services.ais_service import AISService
from services.alert_service import AlertService
from services.drift_service import DriftService
from services.sar_service import SARService

router = APIRouter(prefix="/api/v1", tags=["ASOSS Real-Time Pipeline APIs"])


def _build_telemetry_snapshot() -> dict:
    inc = SARService.get_active_incident()
    o_lat = inc.origin_lat if inc else 18.8650
    o_lon = inc.origin_lon if inc else 72.3920

    stream_status = AISService.get_stream_status()
    suspects = AISService.correlate_suspects(origin_lat=o_lat, origin_lon=o_lon)
    alerts = AlertService.get_alert_feed()
    stats = get_dashboard_stats()

    return {
        "event": "telemetry_snapshot",
        "stream_status": stream_status.model_dump(),
        "suspects": suspects.model_dump(),
        "alerts": alerts.model_dump(),
        "stats": stats.model_dump(),
    }


@router.get("/sar/scenes/live", response_model=SARSceneListResponse)
def get_live_sar_scenes(
    region: str = Query(
        default="arabian_sea",
        description="Region key: arabian_sea, mumbai_offshore, gulf_of_khambhat, bay_of_bengal, lakshadweep",
    ),
    limit: int = Query(default=6, description="Max number of scenes to retrieve from Copernicus CDSE"),
):
    """Query live Sentinel-1 C-SAR satellite products from Copernicus Data Space Ecosystem (CDSE)."""
    return SARService.query_live_cdse_scenes(region=region, limit=limit)


@router.post("/sar/ingest", response_model=SlickGeometry)
async def ingest_sar_scene(req: SARSceneRequest):
    """Ingest a Sentinel-1 SAR scene, run real pixel dark-spot segmentation, compute RK4 origin, and sync AIS bounding box."""
    geom = await asyncio.to_thread(SARService.ingest_live_scene, req)
    await AISService.update_bounding_box_around(geom.centroid_lat, geom.centroid_lon)
    AISService._notify_listeners("sar_ingested")
    return geom


@router.post("/sar/scan-live-feed", response_model=SlickGeometry)
async def scan_live_satellite_feed(
    region: str = Query(default="mumbai_offshore"),
    limit: int = Query(default=3),
):
    """Automatically scan latest live Sentinel-1 STAC/CDSE satellite acquisitions in the sector for oil slicks."""
    geom = await asyncio.to_thread(SARService.scan_live_feed, region=region, limit=limit)
    await AISService.update_bounding_box_around(geom.centroid_lat, geom.centroid_lon)
    AISService._notify_listeners("sar_live_feed_scanned")
    return geom


@router.post("/sar/analyze-upload", response_model=SlickGeometry)
async def analyze_uploaded_sar_image(
    file: UploadFile = File(...),
    center_lat: float = Form(default=18.9142),
    center_lon: float = Form(default=72.4815),
    span_deg: float = Form(default=0.45),
):
    """Upload a real Sentinel-1 / SAR image (PNG, JPG, TIFF) and run Lee 5x5 + CFAR oil slick detection."""
    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded SAR file is empty.")
    try:
        geom = await asyncio.to_thread(
            SARService.analyze_uploaded_sar,
            image_bytes=image_bytes,
            filename=file.filename or "uploaded_sar.png",
            center_lat=center_lat,
            center_lon=center_lon,
            span_deg=span_deg,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not decode uploaded SAR image: {exc}")

    await AISService.update_bounding_box_around(geom.centroid_lat, geom.centroid_lon)
    AISService._notify_listeners("sar_uploaded_analyzed")
    return geom


@router.post("/sar/drill", response_model=SlickGeometry)
async def run_sar_spill_drill(
    center_lat: Optional[float] = Query(default=None),
    center_lon: Optional[float] = Query(default=None),
    seed: int = Query(default=42),
    auto_replay_ais: bool = Query(default=False),
):
    """Run real Lee 5x5 + CFAR detection on a physically modeled C-SAR swath and optionally start culprit AIS replay."""
    geom = await asyncio.to_thread(
        SARService.run_spill_detection_drill,
        center_lat=center_lat,
        center_lon=center_lon,
        seed=seed,
    )
    await AISService.update_bounding_box_around(geom.centroid_lat, geom.centroid_lon)
    if auto_replay_ais and geom.spill_detected and not AISService._api_key and AISService._mode == "STANDBY":
        await AISService.start_replay(origin_lat=geom.origin_lat, origin_lon=geom.origin_lon)
    AISService._notify_listeners("sar_drill_completed")
    return geom


@router.get("/metocean/live", response_model=MetOceanResponse)
def get_live_metocean(
    lat: float = Query(default=18.9142, description="Centroid Latitude"),
    lon: float = Query(default=72.4815, description="Centroid Longitude"),
    refresh: bool = Query(default=False, description="Bypass 5-minute spatial cache"),
):
    """Query live real-time ocean current velocity/direction, wave height, and ERA5 10m wind from Open-Meteo."""
    return DriftService.get_live_metocean(lat=lat, lon=lon, force_refresh=refresh)


@router.post("/drift/simulate", response_model=DriftSimulationResponse)
def simulate_drift(req: DriftSimulationRequest):
    """Run time-varying RK4 hydrodynamic drift simulation (hindcast or forecast)."""
    return DriftService.run_rk4_simulation(req)


@router.get("/ais/correlate", response_model=SuspectScoreResponse)
def correlate_ais_tracks(
    origin_lat: Optional[float] = Query(default=None),
    origin_lon: Optional[float] = Query(default=None),
):
    """Correlate AIS vessel tracks against calculated spill origin."""
    inc = SARService.get_active_incident()
    o_lat = origin_lat if origin_lat is not None else (inc.origin_lat if inc else 18.8650)
    o_lon = origin_lon if origin_lon is not None else (inc.origin_lon if inc else 72.3920)
    return AISService.correlate_suspects(origin_lat=o_lat, origin_lon=o_lon)


@router.get("/ais/stream/status")
def get_ais_stream_status():
    """Return live AISStream.io connection status, received messages count, and tracked vessels."""
    return AISService.get_stream_status()


@router.post("/ais/stream/connect")
async def connect_ais_stream(
    api_key: str = Query(default=""),
    bounding_box: str = Query(default=""),
    body: Optional[AISConnectRequest] = Body(default=None),
):
    """Connect to live AISStream.io WebSocket with provided API key."""
    key = body.api_key if body and body.api_key else api_key
    bbox = body.bounding_box if body and body.bounding_box else None
    if not bbox and bounding_box:
        try:
            bbox = json.loads(bounding_box)
        except Exception:
            pass
    return await AISService.connect_stream(key, bbox)


@router.post("/ais/replay/start")
async def start_ais_replay(
    origin_lat: Optional[float] = Query(default=None),
    origin_lon: Optional[float] = Query(default=None),
):
    """Start real-time incident AIS telemetry replay for offline evaluation without an AISStream key."""
    return await AISService.start_replay(origin_lat=origin_lat, origin_lon=origin_lon)


@router.post("/ais/replay/stop")
async def stop_ais_replay():
    """Stop real-time incident AIS telemetry replay and clear replay tracks."""
    return await AISService.stop_replay(clear_replay_vessels=True)


@router.post("/ais/digitraffic/connect")
async def connect_digitraffic_ais(
    center_lat: Optional[float] = Query(default=None),
    center_lon: Optional[float] = Query(default=None),
):
    """Connect to Fintraffic Digitraffic Marine Open AIS feed (keyless, real-time Baltic/Gulf of Finland ships)."""
    return await AISService.connect_digitraffic_live(center_lat=center_lat, center_lon=center_lon)


@router.post("/ais/digitraffic/stop")
async def stop_digitraffic_ais():
    """Stop Digitraffic live AIS polling and clear Digitraffic tracks."""
    return await AISService.stop_digitraffic(clear_vessels=True)


@router.get("/dossier/{vessel_id}", response_model=DossierReport)
def get_forensic_dossier(vessel_id: str):
    """Generate official NTRO maritime forensic evidence dossier for a vessel."""
    return AISService.get_dossier_report(vessel_id)


@router.get("/alerts", response_model=AlertFeedResponse)
def get_alert_feed():
    """Return live maritime intelligence alert feed generated from active telemetry."""
    return AlertService.get_alert_feed()


@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats():
    """Return real-time dashboard summary statistics derived from active incident & AIS telemetry."""
    inc = SARService.get_active_incident()
    o_lat = inc.origin_lat if inc else 18.8650
    o_lon = inc.origin_lon if inc else 72.3920

    stream_status = AISService.get_stream_status()
    suspects_res = AISService.correlate_suspects(origin_lat=o_lat, origin_lon=o_lon)
    alert_feed = AlertService.get_alert_feed()
    critical_alerts = sum(1 for a in alert_feed.alerts if a.severity in ("CRITICAL", "HIGH"))

    return DashboardStats(
        total_vessels_tracked=stream_status.vessels_tracked,
        active_alerts=critical_alerts,
        slick_area_km2=inc.area_km2 if inc else 0.0,
        detection_confidence=inc.confidence_score if inc else 0.0,
        ais_gap_vessels=suspects_res.ais_gap_vessels,
        origin_lat=o_lat,
        origin_lon=o_lon,
        hindcast_accuracy_km=round(0.35 + (inc.slick_age_hours * 0.14 if inc else 0.85), 2),
        scene_name=inc.scene_name if inc else None,
        telemetry_mode=stream_status.mode,
    )


@router.websocket("/ws/telemetry")
async def telemetry_websocket(websocket: WebSocket):
    """Push real-time AIS tracks, suspect scores, alerts, and stream stats over WebSocket."""
    await websocket.accept()
    queue: asyncio.Queue = asyncio.Queue(maxsize=16)
    AISService.register_listener(queue)
    try:
        await websocket.send_json(_build_telemetry_snapshot())
        while True:
            try:
                await asyncio.wait_for(queue.get(), timeout=4.0)
            except asyncio.TimeoutError:
                pass
            await websocket.send_json(_build_telemetry_snapshot())
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        AISService.unregister_listener(queue)
