export interface SlickGeometry {
  area_km2: number;
  perimeter_km: number;
  est_volume_liters: number;
  slick_age_hours: number;
  centroid_lat: number;
  centroid_lon: number;
  origin_lat: number;
  origin_lon: number;
  geojson_polygon: any;
  confidence_score?: number;
  sensor_mode?: string;
  acquisition_time?: string;
  pass_direction?: string;
}

export interface TrajectoryPoint {
  lat: number;
  lon: number;
  timestamp_offset_hours: number;
}

export interface DriftSimulationResponse {
  mode: string;
  hours: number;
  trajectory: TrajectoryPoint[];
  origin_point: [number, number];
}

export interface AISVesselTrack {
  id: string;
  name: string;
  imo: string;
  mmsi: string;
  type: string;
  flag: string;
  score: number;
  rank: number;
  color: string;
  dist_at_origin: string;
  speed_anomaly: string;
  path: [number, number][];
  current_pos: [number, number];
  ais_gap_flag?: boolean;
  ais_gap_window?: string;
  risk_level?: string;
}

export interface SuspectScoreResponse {
  total_tracked: number;
  suspects: AISVesselTrack[];
}

export interface DossierReport {
  incident_id: string;
  detection_timestamp: string;
  sensor: string;
  centroid: string;
  slick_area: string;
  spill_volume: string;
  origin_point: string;
  vessel_name: string;
  vessel_imo: string;
  vessel_type_flag: string;
  vessel_dimensions: string;
  current_draught: string;
  distance_at_origin: string;
  suspect_score: number;
  risk_level?: string;
  formula_breakdown: string;
  chain_of_custody: string;
  ais_gap_flag?: boolean;
  ais_gap_window?: string;
}

export interface LiveAlert {
  id: string;
  severity: string;
  type: string;
  message: string;
  timestamp: string;
  vessel_name?: string | null;
}

export interface AlertFeedResponse {
  total_alerts: number;
  alerts: LiveAlert[];
}

export interface DashboardStats {
  total_vessels_tracked: number;
  active_alerts: number;
  slick_area_km2: number;
  detection_confidence: number;
  ais_gap_vessels: number;
  origin_lat: number;
  origin_lon: number;
  hindcast_accuracy_km: number;
}

export interface AISStreamStatus {
  status: string;
  connected: boolean;
  api_key_configured: boolean;
  messages_received: number;
  vessels_tracked: number;
  last_ping_utc?: string;
  bounding_box: number[][];
  endpoint: string;
}
