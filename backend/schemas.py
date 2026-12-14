from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional


class SARSceneMetadata(BaseModel):
    id: str
    name: str
    satellite: str
    acquisition_time: str
    sensor_mode: str = "IW Dual-Pol VV+VH"
    pass_direction: str = "Descending"
    centroid_lat: float
    centroid_lon: float
    size_mb: float = 0.0
    footprint: Optional[Dict[str, Any]] = None
    quicklook_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    bbox: Optional[List[float]] = None  # [min_lon, min_lat, max_lon, max_lat]
    orbit_number: Optional[int] = None
    provider: str = "Element 84 Earth Search STAC"


class SARSceneListResponse(BaseModel):
    region: str
    total_found: int
    source: str = "Element 84 Earth Search STAC & Copernicus CDSE"
    scenes: List[SARSceneMetadata]


class MetOceanHourlyPoint(BaseModel):
    timestamp_utc: str
    offset_hours: float
    ocean_current_velocity_knots: float
    ocean_current_direction_deg: float
    wind_speed_knots: float
    wind_direction_deg: float
    wave_height_m: float = 1.1


class MetOceanResponse(BaseModel):
    latitude: float
    longitude: float
    timestamp_utc: str
    ocean_current_velocity_knots: float
    ocean_current_direction_deg: float
    wind_speed_knots: float
    wind_direction_deg: float
    wave_height_m: float = 1.1
    source: str = "Open-Meteo Marine & ERA5 Real-Time Engine"
    is_live: bool = True
    hourly_points: List[MetOceanHourlyPoint] = Field(default_factory=list)


class SARSceneRequest(BaseModel):
    scene_id: Optional[str] = Field(default=None, description="Identifier or CDSE Product ID")
    product_name: Optional[str] = Field(default=None, description="SAFE product name")
    mode: str = Field(default="sar", description="Imagery mode: sar, mask, opt")
    footprint_coords: Optional[List[List[float]]] = Field(default=None, description="GeoJSON coordinates of satellite footprint")
    acquisition_time: Optional[str] = Field(default=None, description="Acquisition timestamp")
    pass_direction: Optional[str] = Field(default=None, description="Ascending or Descending")
    centroid_lat: Optional[float] = Field(default=None, description="Custom centroid latitude")
    centroid_lon: Optional[float] = Field(default=None, description="Custom centroid longitude")
    region: Optional[str] = Field(default=None, description="Surveillance sector region key")


class SlickGeometry(BaseModel):
    scene_id: str = "SAR-LIVE"
    spill_detected: bool = False
    area_km2: float
    perimeter_km: float
    est_volume_liters: float
    slick_age_hours: float
    centroid_lat: float
    centroid_lon: float
    origin_lat: float
    origin_lon: float
    geojson_polygon: Optional[Dict[str, Any]] = None
    confidence_score: float = 0.0
    damping_db: float = 0.0
    pixel_count: int = 0
    sensor_mode: str = "IW Dual-Pol VV+VH"
    acquisition_time: str = ""
    pass_direction: str = "Descending"
    scene_name: Optional[str] = None
    satellite_footprint: Optional[Dict[str, Any]] = None
    aoi_footprint: Optional[Dict[str, Any]] = None
    analysis_method: str = "Lee 5x5 Speckle Filter + CFAR Dark-Spot Segmentation"
    analysis_summary: str = ""
    overlay_preview_b64: Optional[str] = None
    oil_thickness_um: float = 0.0
    wind_speed_knots: float = 12.5
    current_speed_knots: float = 1.2
    evidence_hash: str = ""
    origin_timestamp_utc: str = ""


class DriftSimulationRequest(BaseModel):
    start_lat: float = 18.9142
    start_lon: float = 72.4815
    hours: float = -6.0
    wind_speed_knots: Optional[float] = None
    wind_deg: Optional[float] = None
    current_speed_knots: Optional[float] = None
    current_deg: Optional[float] = None
    use_live_metocean: bool = True


class TrajectoryPoint(BaseModel):
    lat: float
    lon: float
    timestamp_offset_hours: float
    uncertainty_radius_km: float = 0.25


class DriftSimulationResponse(BaseModel):
    mode: str
    hours: float
    trajectory: List[TrajectoryPoint]
    origin_point: List[float]
    wind_speed_knots: float
    wind_deg: float
    current_speed_knots: float
    current_deg: float
    total_distance_km: float = 0.0
    metocean_source: str = "Open-Meteo Marine & ERA5"


class AISGapEvent(BaseModel):
    label: str
    timestamp_utc: str
    detail: str
    severity: str = "INFO"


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
    sog_knots: float = 0.0
    cog_deg: float = 0.0
    heading_deg: float = 0.0
    sog_history: List[float] = Field(default_factory=list)
    ping_count: int = 1
    last_seen_utc: str = ""
    dimensions: str = "Unknown"
    draught_m: str = "N/A"
    destination: str = "N/A"
    telemetry_source: str = "LIVE_AIS"
    ais_gap_flag: bool = False
    ais_gap_window: str = "Continuous transponder broadcast"
    gap_events: List[AISGapEvent] = Field(default_factory=list)
    risk_level: str = "LOW"


class SuspectScoreResponse(BaseModel):
    total_tracked: int
    ais_gap_vessels: int = 0
    telemetry_mode: str = "STANDBY"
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
    evidence_hash: str = ""
    ais_gap_flag: bool = False
    ais_gap_window: str = "N/A"
    ais_gap_events: List[AISGapEvent] = Field(default_factory=list)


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
    scene_name: Optional[str] = None
    telemetry_mode: str = "STANDBY"


class AISStreamStatusResponse(BaseModel):
    status: str
    connected: bool
    api_key_configured: bool
    messages_received: int
    vessels_tracked: int
    last_ping_utc: Optional[str] = None
    bounding_box: List[List[float]] = [[17.5, 71.0], [20.5, 74.5]]
    endpoint: str = "wss://stream.aisstream.io/v0/stream"
    mode: str = "STANDBY"  # LIVE, REPLAY, STANDBY
    error_message: Optional[str] = None


class AISConnectRequest(BaseModel):
    api_key: str
    bounding_box: Optional[List[List[float]]] = None
