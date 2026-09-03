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
    formula_breakdown: str
    chain_of_custody: str
