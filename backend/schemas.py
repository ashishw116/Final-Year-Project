from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional

class SARSceneRequest(BaseModel):
    scene_id: str = Field(default="scene-mumbai", description="Identifier for the target SAR scene")
    mode: str = Field(default="sar", description="Imagery mode: sar, mask, opt")

class SlickGeometry(BaseModel):
    area_km2: float
    perimeter_km: float
    est_volume_liters: float
    slick_age_hours: float
    centroid_lat: float
    centroid_lon: float
    origin_lat: float
    origin_lon: float
    geojson_polygon: Dict[str, Any]
    confidence_score: float = 94.7
    sensor_mode: str = "IW Dual-Pol VV+VH"
    acquisition_time: str = "2026-08-30 09:30:00 UTC"
    pass_direction: str = "Descending"

class DriftSimulationRequest(BaseModel):
    start_lat: float = 18.9142
    start_lon: float = 72.4815
    hours: float = -6.0
    wind_speed_knots: float = 14.2
    wind_deg: float = 220.0
    current_speed_knots: float = 1.4
    current_deg: float = 45.0

class TrajectoryPoint(BaseModel):
    lat: float
    lon: float
    timestamp_offset_hours: float

class DriftSimulationResponse(BaseModel):
    mode: str
    hours: float
    trajectory: List[TrajectoryPoint]
    origin_point: List[float]

class AISVesselTrack(BaseModel):
    id: str
    name: str
    imo: str
    mmsi: str
    type: str
    flag: str
    score: float
    rank: int
    color: str
    dist_at_origin: str
    speed_anomaly: str
    path: List[List[float]]
    current_pos: List[float]
    ais_gap_flag: bool = False
    ais_gap_window: str = "N/A"
    risk_level: str = "LOW"

class SuspectScoreResponse(BaseModel):
    total_tracked: int
    suspects: List[AISVesselTrack]

class DossierReport(BaseModel):
    incident_id: str
    detection_timestamp: str
    sensor: str
    centroid: str
    slick_area: str
    spill_volume: str
    origin_point: str
    vessel_name: str
    vessel_imo: str
    vessel_type_flag: str
    vessel_dimensions: str
    current_draught: str
    distance_at_origin: str
    suspect_score: float
    risk_level: str = "CRITICAL"
    formula_breakdown: str
    chain_of_custody: str
    ais_gap_flag: bool = False
    ais_gap_window: str = "N/A"

class LiveAlert(BaseModel):
    id: str
    severity: str  # CRITICAL, HIGH, MEDIUM, LOW
    type: str
    message: str
    timestamp: str
    vessel_name: Optional[str] = None

class AlertFeedResponse(BaseModel):
    total_alerts: int
    alerts: List[LiveAlert]

class DashboardStats(BaseModel):
    total_vessels_tracked: int
    active_alerts: int
    slick_area_km2: float
    detection_confidence: float
    ais_gap_vessels: int
    origin_lat: float
    origin_lon: float
    hindcast_accuracy_km: float

class AISStreamStatusResponse(BaseModel):
    status: str
    connected: bool
    api_key_configured: bool
    messages_received: int
    vessels_tracked: int
    last_ping_utc: Optional[str] = None
    bounding_box: List[List[float]] = [[17.5, 71.0], [20.5, 74.5]]
    endpoint: str = "wss://stream.aisstream.io/v0/stream"

class AISConnectRequest(BaseModel):
    api_key: str
    bounding_box: Optional[List[List[float]]] = None
