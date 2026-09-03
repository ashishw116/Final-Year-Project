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
  formula_breakdown: string;
  chain_of_custody: string;
}
