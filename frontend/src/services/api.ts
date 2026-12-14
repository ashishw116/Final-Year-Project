import axios from 'axios';
import {
  AISStreamStatus,
  AlertFeedResponse,
  DashboardStats,
  DossierReport,
  DriftSimulationResponse,
  LiveSARSceneResponse,
  MetOceanData,
  SlickGeometry,
  SuspectScoreResponse,
} from '../types/asoss';

const API_BASE_URL =
  (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

export function getTelemetryWebSocketUrl(): string {
  const wsBase = API_BASE_URL.replace(/^http/, 'ws');
  return `${wsBase}/ws/telemetry`;
}

export const ASOSSAPI = {
  /**
   * Fetch live Sentinel-1 C-SAR satellite scenes from Copernicus Data Space Ecosystem (CDSE)
   */
  async fetchLiveSARScenes(region: string = 'arabian_sea', limit: number = 6): Promise<LiveSARSceneResponse> {
    const response = await apiClient.get<LiveSARSceneResponse>('/sar/scenes/live', {
      params: { region, limit },
    });
    return response.data;
  },

  /**
   * Fetch real-time ocean current velocity & direction, wave height, and ERA5 wind vectors from Open-Meteo
   */
  async fetchLiveMetOcean(
    lat: number = 18.9142,
    lon: number = 72.4815,
    refresh: boolean = false
  ): Promise<MetOceanData> {
    const response = await apiClient.get<MetOceanData>('/metocean/live', {
      params: { lat, lon, refresh },
    });
    return response.data;
  },

  /**
   * Ingest a Copernicus Sentinel-1 SAR acquisition and compute geodesic geometry + RK4 origin
   */
  async ingestSARScene(payload: {
    scene_id?: string;
    product_name?: string;
    mode?: string;
    footprint_coords?: number[][];
    acquisition_time?: string;
    pass_direction?: string;
    centroid_lat?: number;
    centroid_lon?: number;
    region?: string;
  }): Promise<SlickGeometry> {
    const response = await apiClient.post<SlickGeometry>('/sar/ingest', payload);
    return response.data;
  },

  /**
   * Automatically scan latest live Sentinel-1 STAC/CDSE satellite acquisitions in a sector
   */
  async scanLiveFeed(region: string = 'mumbai_offshore', limit: number = 3): Promise<SlickGeometry> {
    const response = await apiClient.post<SlickGeometry>('/sar/scan-live-feed', null, {
      params: { region, limit },
      timeout: 60000,
    });
    return response.data;
  },

  /**
   * Upload a real Sentinel-1 / SAR image (PNG, JPG, TIFF) and run Lee 5x5 + CFAR oil slick detection
   */
  async analyzeUploadedSAR(
    file: File,
    centerLat: number = 18.9142,
    centerLon: number = 72.4815,
    spanDeg: number = 0.45
  ): Promise<SlickGeometry> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('center_lat', String(centerLat));
    formData.append('center_lon', String(centerLon));
    formData.append('span_deg', String(spanDeg));

    const response = await apiClient.post<SlickGeometry>('/sar/analyze-upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    });
    return response.data;
  },

  /**
   * Run C-SAR spill detection drill (Lee 5x5 + CFAR pixel segmentation + RK4 + optional culprit AIS replay)
   */
  async runSpillDrill(
    centerLat?: number,
    centerLon?: number,
    autoReplayAIS: boolean = false
  ): Promise<SlickGeometry> {
    const response = await apiClient.post<SlickGeometry>('/sar/drill', null, {
      params: {
        center_lat: centerLat,
        center_lon: centerLon,
        auto_replay_ais: autoReplayAIS,
      },
    });
    return response.data;
  },

  /**
   * Run 4th-Order Runge-Kutta hydrodynamic drift integration using live hourly surface currents & wind
   */
  async simulateDrift(
    hours: number = -6.0,
    startLat: number = 18.9142,
    startLon: number = 72.4815,
    windSpeed?: number,
    windDeg?: number,
    currentSpeed?: number,
    currentDeg?: number
  ): Promise<DriftSimulationResponse> {
    const response = await apiClient.post<DriftSimulationResponse>('/drift/simulate', {
      start_lat: startLat,
      start_lon: startLon,
      hours,
      wind_speed_knots: windSpeed ?? null,
      wind_deg: windDeg ?? null,
      current_speed_knots: currentSpeed ?? null,
      current_deg: currentDeg ?? null,
      use_live_metocean: true,
    });
    return response.data;
  },

  /**
   * Correlate AIS transponder positions against computed incident origin
   */
  async correlateAISTracks(originLat: number = 18.8650, originLon: number = 72.3920): Promise<SuspectScoreResponse> {
    const response = await apiClient.get<SuspectScoreResponse>('/ais/correlate', {
      params: { origin_lat: originLat, origin_lon: originLon },
    });
    return response.data;
  },

  /**
   * Generate official forensic evidence dossier for a given vessel
   */
  async getForensicDossier(vesselId: string): Promise<DossierReport> {
    const response = await apiClient.get<DossierReport>(`/dossier/${encodeURIComponent(vesselId)}`);
    return response.data;
  },

  /**
   * Retrieve dynamic maritime intelligence alert feed
   */
  async getAlerts(): Promise<AlertFeedResponse> {
    const response = await apiClient.get<AlertFeedResponse>('/alerts');
    return response.data;
  },

  /**
   * Retrieve real-time dashboard summary telemetry
   */
  async getDashboardStats(): Promise<DashboardStats> {
    const response = await apiClient.get<DashboardStats>('/stats');
    return response.data;
  },

  /**
   * Retrieve live AISStream.io connection telemetry
   */
  async getAISStreamStatus(): Promise<AISStreamStatus> {
    const response = await apiClient.get<AISStreamStatus>('/ais/stream/status');
    return response.data;
  },

  /**
   * Connect live AISStream.io WebSocket client
   */
  async connectAISStream(apiKey: string, boundingBox?: number[][]): Promise<AISStreamStatus> {
    const response = await apiClient.post<AISStreamStatus>('/ais/stream/connect', {
      api_key: apiKey,
      bounding_box: boundingBox ?? null,
    });
    return response.data;
  },

  /**
   * Start real-time AIS incident replay stream (for offline demonstration without an AISStream key)
   */
  async startAISReplay(originLat?: number, originLon?: number): Promise<AISStreamStatus> {
    const response = await apiClient.post<AISStreamStatus>('/ais/replay/start', null, {
      params: { origin_lat: originLat, origin_lon: originLon },
    });
    return response.data;
  },

  /**
   * Stop AIS incident replay stream and clear replay tracks
   */
  async stopAISReplay(): Promise<AISStreamStatus> {
    const response = await apiClient.post<AISStreamStatus>('/ais/replay/stop');
    return response.data;
  },

  /**
   * Connect to keyless Fintraffic Digitraffic Marine live AIS feed (Baltic / Gulf of Finland)
   */
  async connectDigitrafficLive(centerLat?: number, centerLon?: number): Promise<AISStreamStatus> {
    const response = await apiClient.post<AISStreamStatus>('/ais/digitraffic/connect', null, {
      params: { center_lat: centerLat, center_lon: centerLon },
    });
    return response.data;
  },

  /**
   * Stop keyless Digitraffic live AIS feed
   */
  async stopDigitrafficLive(): Promise<AISStreamStatus> {
    const response = await apiClient.post<AISStreamStatus>('/ais/digitraffic/stop');
    return response.data;
  },
};
