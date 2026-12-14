export interface SlickGeometry {
  scene_id?: string;
  spill_detected?: boolean;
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
  damping_db?: number;
  pixel_count?: number;
  sensor_mode?: string;
  acquisition_time?: string;
  pass_direction?: string;
  scene_name?: string;
  satellite_footprint?: any;
  aoi_footprint?: any;
  analysis_method?: string;
  analysis_summary?: string;
  overlay_preview_b64?: string | null;
  oil_thickness_um?: number;
  wind_speed_knots?: number;
  current_speed_knots?: number;
  evidence_hash?: string;
  origin_timestamp_utc?: string;
}

export interface LiveSARScene {
  id: string;
  name: string;
  satellite: string;
  acquisition_time: string;
  sensor_mode: string;
  pass_direction: string;
  centroid_lat: number;
  centroid_lon: number;
  size_mb: number;
  footprint?: any;
  quicklook_url?: string;
  thumbnail_url?: string;
  bbox?: number[];
  orbit_number?: number;
  provider?: string;
}

export interface LiveSARSceneResponse {
  region: string;
  total_found: number;
  source?: string;
  scenes: LiveSARScene[];
}

export interface MetOceanHourlyPoint {
  timestamp_utc: string;
  offset_hours: number;
  ocean_current_velocity_knots: number;
  ocean_current_direction_deg: number;
  wind_speed_knots: number;
  wind_direction_deg: number;
  wave_height_m: number;
}

export interface MetOceanData {
  latitude: number;
  longitude: number;
  timestamp_utc: string;
  ocean_current_velocity_knots: number;
  ocean_current_direction_deg: number;
  wind_speed_knots: number;
  wind_direction_deg: number;
  wave_height_m?: number;
  source: string;
  is_live?: boolean;
  hourly_points?: MetOceanHourlyPoint[];
}

export interface TrajectoryPoint {
  lat: number;
  lon: number;
  timestamp_offset_hours: number;
  uncertainty_radius_km?: number;
}

export interface DriftSimulationResponse {
  mode: string;
  hours: number;
  trajectory: TrajectoryPoint[];
  origin_point: [number, number];
  wind_speed_knots?: number;
  wind_deg?: number;
  current_speed_knots?: number;
  current_deg?: number;
  total_distance_km?: number;
  metocean_source?: string;
}

export interface AISGapEvent {
  label: string;
  timestamp_utc: string;
  detail: string;
  severity: string;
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
  sog_knots?: number;
  cog_deg?: number;
  heading_deg?: number;
  sog_history?: number[];
  ping_count?: number;
  last_seen_utc?: string;
  dimensions?: string;
  draught_m?: string;
  destination?: string;
  telemetry_source?: string;
  ais_gap_flag?: boolean;
  ais_gap_window?: string;
  gap_events?: AISGapEvent[];
  risk_level?: string;
}

export interface SuspectScoreResponse {
  total_tracked: number;
  ais_gap_vessels?: number;
  telemetry_mode?: string;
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
  evidence_hash?: string;
  ais_gap_flag?: boolean;
  ais_gap_window?: string;
  ais_gap_events?: AISGapEvent[];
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
  scene_name?: string | null;
  telemetry_mode?: string;
}

export interface AISStreamStatus {
  status: string;
  connected: boolean;
  api_key_configured: boolean;
  messages_received: number;
  vessels_tracked: number;
  last_ping_utc?: string | null;
  bounding_box: [number, number][];
  endpoint: string;
  mode?: string;
  error_message?: string | null;
}

export interface TelemetrySnapshot {
  event: string;
  stream_status: AISStreamStatus;
  suspects: SuspectScoreResponse;
  alerts: AlertFeedResponse;
  stats: DashboardStats;
}
