import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertsModal } from './components/AlertsModal';
import { ApiModal } from './components/ApiModal';
import { DossierModal } from './components/DossierModal';
import { Header } from './components/Header';
import { MapView } from './components/MapView';
import { SidebarLeft } from './components/SidebarLeft';
import { SidebarRight } from './components/SidebarRight';
import { ToastNotification, useToast } from './components/ToastNotification';
import { ASOSSAPI, getTelemetryWebSocketUrl } from './services/api';
import {
  AISStreamStatus,
  AISVesselTrack,
  DossierReport,
  LiveAlert,
  LiveSARScene,
  MetOceanData,
  SlickGeometry,
  TelemetrySnapshot,
} from './types/asoss';

export const App: React.FC = () => {
  const [selectedRegion, setSelectedRegion] = useState<string>('mumbai_offshore');
  const [liveScenes, setLiveScenes] = useState<LiveSARScene[]>([]);
  const [selectedScene, setSelectedScene] = useState<string>('');
  const [isIngesting, setIsIngesting] = useState<boolean>(false);
  const [mode, setMode] = useState<string>('sar');
  const [metOcean, setMetOcean] = useState<MetOceanData | null>(null);
  const [streamStatus, setStreamStatus] = useState<AISStreamStatus | null>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  const [layers, setLayers] = useState({
    slickPoly: true,
    driftVectors: true,
    aisTracks: true,
    originPin: true,
    satelliteFootprint: true,
  });
  const [driftHours, setDriftHours] = useState<number>(-6.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const [center, setCenter] = useState<[number, number]>([18.9142, 72.4815]);
  const [originPoint, setOriginPoint] = useState<[number, number]>([18.865, 72.392]);

  const [geometry, setGeometry] = useState<SlickGeometry | null>(null);
  const [vessels, setVessels] = useState<AISVesselTrack[]>([]);
  const [selectedVesselId, setSelectedVesselId] = useState<string>('');
  const [dossier, setDossier] = useState<DossierReport | null>(null);
  const [alerts, setAlerts] = useState<LiveAlert[]>([]);
  const [alertCount, setAlertCount] = useState<number>(0);

  const [isDossierOpen, setIsDossierOpen] = useState<boolean>(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState<boolean>(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState<boolean>(false);

  const { toasts, addToast, removeToast } = useToast();
  const selectedVesselIdRef = useRef(selectedVesselId);
  selectedVesselIdRef.current = selectedVesselId;

  // Real-time WebSocket Telemetry Subscription (with automatic reconnect)
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let unmounted = false;

    const connectWs = () => {
      if (unmounted) return;
      try {
        ws = new WebSocket(getTelemetryWebSocketUrl());
        ws.onopen = () => {
          if (!unmounted) setWsConnected(true);
        };
        ws.onmessage = (ev) => {
          if (unmounted) return;
          try {
            const snap: TelemetrySnapshot = JSON.parse(ev.data);
            if (snap.stream_status) setStreamStatus(snap.stream_status);
            if (snap.suspects) {
              setVessels(snap.suspects.suspects);
              if (snap.suspects.suspects.length > 0 && !selectedVesselIdRef.current) {
                setSelectedVesselId(snap.suspects.suspects[0].id);
              }
            }
            if (snap.alerts) {
              setAlerts(snap.alerts.alerts);
              const critical = snap.alerts.alerts.filter(
                (a) => a.severity === 'CRITICAL' || a.severity === 'HIGH'
              ).length;
              setAlertCount(critical);
            }
          } catch {
            // ignore malformed frame
          }
        };
        ws.onclose = () => {
          if (!unmounted) {
            setWsConnected(false);
            reconnectTimer = setTimeout(connectWs, 3000);
          }
        };
        ws.onerror = () => {
          ws?.close();
        };
      } catch {
        reconnectTimer = setTimeout(connectWs, 3000);
      }
    };

    connectWs();
    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  // Query Open-Meteo Real-time Marine Current & Wind
  const loadLiveMetOcean = useCallback(
    async (lat: number, lon: number, forceRefresh: boolean = false) => {
      try {
        const mo = await ASOSSAPI.fetchLiveMetOcean(lat, lon, forceRefresh);
        setMetOcean(mo);
        addToast(
          `✓ Live MetOcean: ${mo.ocean_current_velocity_knots}kn current, ${mo.wind_speed_knots}kn wind`,
          'info'
        );
      } catch (e) {
        console.warn('MetOcean query error:', e);
      }
    },
    [addToast]
  );

  // Correlate AIS tracks
  const loadLiveAISTracks = useCallback(
    async (originLat: number, originLon: number) => {
      try {
        const data = await ASOSSAPI.correlateAISTracks(originLat, originLon);
        setVessels(data.suspects);
        if (data.suspects.length > 0) {
          setSelectedVesselId(data.suspects[0].id);
          addToast(`✓ AIS Correlation: ${data.suspects.length} vessels ranked against origin.`, 'info');
        }
      } catch (e) {
        console.warn('AIS correlation error:', e);
      }
    },
    [addToast]
  );

  // Load dynamic alerts
  const loadAlerts = useCallback(async () => {
    try {
      const data = await ASOSSAPI.getAlerts();
      setAlerts(data.alerts);
      const criticalCount = data.alerts.filter((a) => a.severity === 'CRITICAL' || a.severity === 'HIGH').length;
      setAlertCount(criticalCount);
    } catch {
      setAlertCount(0);
    }
  }, []);

  // Ingest selected scene
  const ingestSceneData = useCallback(
    async (sc: LiveSARScene | null, regionKey?: string) => {
      setIsIngesting(true);
      try {
        const payload = {
          scene_id: sc?.id || selectedScene || 'CDSE-LIVE-SCENE',
          product_name: sc?.name || undefined,
          acquisition_time: sc?.acquisition_time || undefined,
          pass_direction: sc?.pass_direction || undefined,
          centroid_lat: sc?.centroid_lat || undefined,
          centroid_lon: sc?.centroid_lon || undefined,
          footprint_coords: sc?.footprint?.coordinates?.[0] || undefined,
          region: regionKey || selectedRegion,
        };

        const data = await ASOSSAPI.ingestSARScene(payload);
        setGeometry(data);
        setCenter([data.centroid_lat, data.centroid_lon]);
        setOriginPoint([data.origin_lat, data.origin_lon]);
        setDriftHours(-data.slick_age_hours);

        if (data.spill_detected) {
          addToast(
            `⚠ OIL SPILL DETECTED: ${data.area_km2.toFixed(2)} km² (${data.confidence_score?.toFixed(1)}% conf.)`,
            'error'
          );
        } else {
          addToast(`✓ SAR Scan Complete: Clean Ocean (no anomaly in swath)`, 'info');
        }

        loadLiveMetOcean(data.centroid_lat, data.centroid_lon);
        loadLiveAISTracks(data.origin_lat, data.origin_lon);
        loadAlerts();
      } catch {
        addToast('Real-time SAR ingestion failed. Check backend connection on port 8000.', 'error');
      } finally {
        setIsIngesting(false);
      }
    },
    [selectedScene, selectedRegion, addToast, loadLiveMetOcean, loadLiveAISTracks, loadAlerts]
  );

  // Fetch live scenes from Copernicus CDSE OData API
  const loadLiveScenes = useCallback(
    async (region: string) => {
      try {
        const res = await ASOSSAPI.fetchLiveSARScenes(region, 6);
        setLiveScenes(res.scenes);
        if (res.scenes.length > 0) {
          const topScene = res.scenes[0];
          const sceneKey = topScene.id || topScene.name;
          setSelectedScene(sceneKey);
          ingestSceneData(topScene, region);
        }
      } catch (e) {
        console.warn('Live CDSE scene query error:', e);
        ingestSceneData(null, region);
      }
    },
    [ingestSceneData]
  );

  // Initial boot
  useEffect(() => {
    loadLiveScenes(selectedRegion);
    loadAlerts();
  }, []);

  const handleRegionChange = (newRegion: string) => {
    setSelectedRegion(newRegion);
    addToast(`Scanning Copernicus CDSE catalogue for: ${newRegion.replace(/_/g, ' ').toUpperCase()}...`, 'info');
    loadLiveScenes(newRegion);
  };

  const handleIngestSceneClick = () => {
    const sc = liveScenes.find((s) => s.id === selectedScene || s.name === selectedScene) || null;
    ingestSceneData(sc, selectedRegion);
  };

  const handleScanLiveFeed = async () => {
    setIsIngesting(true);
    addToast(`Auto-scanning live Sentinel-1 satellite feed for ${selectedRegion.replace(/_/g, ' ')}...`, 'info');
    try {
      const data = await ASOSSAPI.scanLiveFeed(selectedRegion, 3);
      setGeometry(data);
      setCenter([data.centroid_lat, data.centroid_lon]);
      setOriginPoint([data.origin_lat, data.origin_lon]);
      setDriftHours(-data.slick_age_hours);
      if (data.scene_id) setSelectedScene(data.scene_id);

      if (data.spill_detected) {
        addToast(
          `⚠ LIVE SATELLITE SPILL DETECTED: ${data.area_km2.toFixed(2)} km² (${data.confidence_score?.toFixed(1)}% conf.)`,
          'error'
        );
      } else {
        addToast(`✓ Live Satellite Feed Scanned: Clean Ocean (no anomaly detected)`, 'info');
      }

      loadLiveMetOcean(data.centroid_lat, data.centroid_lon);
      loadLiveAISTracks(data.origin_lat, data.origin_lon);
      loadAlerts();
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || 'Backend unreachable';
      addToast(`Live satellite feed scan failed (${msg}).`, 'error');
    } finally {
      setIsIngesting(false);
    }
  };

  const handleStartReplay = async () => {
    try {
      const st = await ASOSSAPI.startAISReplay(originPoint[0], originPoint[1]);
      setStreamStatus(st);
      addToast('✓ Real-time AIS incident replay started around spill origin.', 'success');
    } catch {
      addToast('Could not start AIS replay stream.', 'error');
    }
  };

  const handleConnectKeylessAIS = async () => {
    try {
      setSelectedRegion('baltic_sea');
      addToast('Connecting to Fintraffic Digitraffic Keyless Live AIS (Baltic Sea)...', 'info');
      const st = await ASOSSAPI.connectDigitrafficLive(59.95, 24.9);
      setStreamStatus(st);
      await loadLiveScenes('baltic_sea');
      addToast('✓ Live Keyless AIS connected! Streaming real ships with zero API key.', 'success');
    } catch {
      addToast('Could not connect to Digitraffic Live AIS.', 'error');
    }
  };

  const handleUploadSAR = async (file: File) => {
    setIsIngesting(true);
    addToast(`Running Lee 5x5 + CFAR oil slick detector on ${file.name}...`, 'info');
    try {
      const data = await ASOSSAPI.analyzeUploadedSAR(file, center[0], center[1]);
      setGeometry(data);
      setCenter([data.centroid_lat, data.centroid_lon]);
      setOriginPoint([data.origin_lat, data.origin_lon]);
      setDriftHours(-data.slick_age_hours);

      if (data.spill_detected) {
        addToast(
          `⚠ OIL SPILL DETECTED in ${file.name}: ${data.area_km2.toFixed(2)} km² (${data.damping_db?.toFixed(1)} dB)!`,
          'error'
        );
      } else {
        addToast(`✓ ${file.name} analyzed: No oil spill anomaly detected.`, 'success');
      }

      loadLiveMetOcean(data.centroid_lat, data.centroid_lon);
      loadLiveAISTracks(data.origin_lat, data.origin_lon);
      loadAlerts();
    } catch {
      addToast(`Failed to analyze uploaded SAR image ${file.name}.`, 'error');
    } finally {
      setIsIngesting(false);
    }
  };

  const handleRunDrill = async () => {
    setIsIngesting(true);
    addToast('Running Lee 5x5 + CFAR SAR Spill Detection + Culprit Trace Drill...', 'info');
    try {
      const autoReplay = !streamStatus?.connected;
      const data = await ASOSSAPI.runSpillDrill(center[0], center[1], autoReplay);
      setGeometry(data);
      setCenter([data.centroid_lat, data.centroid_lon]);
      setOriginPoint([data.origin_lat, data.origin_lon]);
      setDriftHours(-data.slick_age_hours);

      addToast(
        `⚠ SPILL DETECTED (${data.area_km2.toFixed(2)} km², ${data.damping_db?.toFixed(1)} dB) → RK4 Origin & Culprit Track Active`,
        'error'
      );
      loadLiveMetOcean(data.centroid_lat, data.centroid_lon);
      loadLiveAISTracks(data.origin_lat, data.origin_lon);
      loadAlerts();
    } catch {
      addToast('Failed to execute spill detection drill.', 'error');
    } finally {
      setIsIngesting(false);
    }
  };

  const handleOpenDossier = async () => {
    try {
      const report = await ASOSSAPI.getForensicDossier(selectedVesselId || 'target');
      setDossier(report);
      setIsDossierOpen(true);
      addToast('✓ Forensic evidence dossier compiled with SHA-256 hash.', 'success');
    } catch {
      addToast('Failed to compile forensic dossier.', 'error');
    }
  };

  const handleRecenterMap = () => {
    if (geometry) {
      setCenter([geometry.centroid_lat, geometry.centroid_lon]);
      addToast('Map recentered to incident centroid.', 'info');
    } else {
      setCenter([18.9142, 72.4815]);
    }
  };

  return (
    <div className="app-container">
      <Header
        onOpenApiModal={() => setIsApiModalOpen(true)}
        onOpenDossierModal={handleOpenDossier}
        onOpenAlertsModal={() => setIsAlertsOpen(true)}
        onRecenterMap={handleRecenterMap}
        alertCount={alertCount}
        vesselsTracked={streamStatus?.vessels_tracked ?? vessels.length}
        isStreamConnected={streamStatus?.connected ?? false}
        telemetryMode={streamStatus?.mode ?? 'STANDBY'}
        wsConnected={wsConnected}
        spillDetected={geometry?.spill_detected ?? false}
      />

      <main className="workspace">
        <SidebarLeft
          geometry={geometry}
          selectedScene={selectedScene}
          onSceneChange={(scKey) => {
            setSelectedScene(scKey);
            const found = liveScenes.find((s) => s.id === scKey || s.name === scKey);
            if (found) ingestSceneData(found, selectedRegion);
          }}
          onIngestScene={handleIngestSceneClick}
          onScanLiveFeed={handleScanLiveFeed}
          onUploadSAR={handleUploadSAR}
          onRunDrill={handleRunDrill}
          isIngesting={isIngesting}
          mode={mode}
          setMode={setMode}
          layers={layers}
          setLayers={setLayers}
          driftHours={driftHours}
          setDriftHours={setDriftHours}
          liveScenes={liveScenes}
          selectedRegion={selectedRegion}
          onRegionChange={handleRegionChange}
          metOcean={metOcean}
          onRefreshMetOcean={() => loadLiveMetOcean(center[0], center[1], true)}
        />

        <MapView
          center={center}
          originPoint={originPoint}
          geometry={geometry}
          metOcean={metOcean}
          vessels={vessels}
          selectedVesselId={selectedVesselId}
          onSelectVessel={setSelectedVesselId}
          layers={layers}
          mode={mode}
          driftHours={driftHours}
          setDriftHours={setDriftHours}
          isPlaying={isPlaying}
          setIsPlaying={setIsPlaying}
        />

        <SidebarRight
          vessels={vessels}
          selectedVesselId={selectedVesselId}
          onSelectVessel={setSelectedVesselId}
          onOpenDossier={handleOpenDossier}
          onOpenApiModal={() => setIsApiModalOpen(true)}
          onStartReplay={handleStartReplay}
          onConnectKeylessAIS={handleConnectKeylessAIS}
          telemetryMode={streamStatus?.mode ?? 'STANDBY'}
        />
      </main>

      <DossierModal isOpen={isDossierOpen} onClose={() => setIsDossierOpen(false)} dossier={dossier} />

      <ApiModal
        isOpen={isApiModalOpen}
        onClose={() => setIsApiModalOpen(false)}
        metOcean={metOcean}
        originPoint={originPoint}
        onStatusUpdated={(st) => setStreamStatus(st)}
        onConnectKeylessAIS={handleConnectKeylessAIS}
      />

      <AlertsModal isOpen={isAlertsOpen} onClose={() => setIsAlertsOpen(false)} alerts={alerts} />

      <ToastNotification toasts={toasts} onRemove={removeToast} />
    </div>
  );
};
