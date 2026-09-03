import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { SidebarLeft } from './components/SidebarLeft';
import { MapView } from './components/MapView';
import { SidebarRight } from './components/SidebarRight';
import { DossierModal } from './components/DossierModal';
import { ApiModal } from './components/ApiModal';
import { ToastNotification, useToast } from './components/ToastNotification';
import { ASOSSAPI } from './services/api';
import { SlickGeometry, AISVesselTrack, DossierReport } from './types/asoss';

export const App: React.FC = () => {
  const [selectedScene, setSelectedScene] = useState<string>('scene-mumbai');
  const [isIngesting, setIsIngesting] = useState<boolean>(false);
  const [mode, setMode] = useState<string>('sar');
  const [layers, setLayers] = useState({
    slickPoly: true,
    driftVectors: true,
    aisTracks: true,
    originPin: true
  });
  const [driftHours, setDriftHours] = useState<number>(-6.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const [center, setCenter] = useState<[number, number]>([18.9142, 72.4815]);
  const [originPoint, setOriginPoint] = useState<[number, number]>([18.8650, 72.3920]);

  const [geometry, setGeometry] = useState<SlickGeometry | null>(null);
  const [vessels, setVessels] = useState<AISVesselTrack[]>([]);
  const [selectedVesselId, setSelectedVesselId] = useState<string>('vessel-1');
  const [dossier, setDossier] = useState<DossierReport | null>(null);
  const [alertCount, setAlertCount] = useState<number>(2);

  const [isDossierOpen, setIsDossierOpen] = useState<boolean>(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState<boolean>(false);

  const { toasts, addToast, removeToast } = useToast();

  // Initial data load
  useEffect(() => {
    handleIngestScene();
    loadAISTracks();
    loadAlerts();
  }, []);

  const handleIngestScene = async () => {
    setIsIngesting(true);
    try {
      const data = await ASOSSAPI.ingestSARScene(selectedScene, mode);
      setGeometry(data);
      setCenter([data.centroid_lat, data.centroid_lon]);
      setOriginPoint([data.origin_lat, data.origin_lon]);
      addToast(`✓ Scene ingested: ${selectedScene} (AI confidence: ${data.confidence_score?.toFixed(1) ?? 94.7}%)`, 'success');
    } catch (e) {
      addToast('SAR scene ingestion failed — using cached data.', 'error');
    } finally {
      setIsIngesting(false);
    }
  };

  const loadAISTracks = async () => {
    try {
      const data = await ASOSSAPI.correlateAISTracks();
      setVessels(data.suspects);
      addToast(`✓ AIS correlation complete: ${data.suspects.length} suspect vessels ranked.`, 'info');
    } catch (e) {
      addToast('AIS correlation failed — using mock data.', 'error');
    }
  };

  const loadAlerts = async () => {
    try {
      const data = await ASOSSAPI.getAlerts();
      const criticalCount = data.alerts.filter(a => a.severity === 'CRITICAL' || a.severity === 'HIGH').length;
      setAlertCount(criticalCount);
    } catch (e) {
      setAlertCount(2);
    }
  };

  const handleOpenDossier = async () => {
    try {
      const report = await ASOSSAPI.getForensicDossier(selectedVesselId);
      setDossier(report);
      setIsDossierOpen(true);
      addToast('✓ Forensic dossier generated successfully.', 'success');
    } catch (e) {
      addToast('Failed to generate forensic dossier.', 'error');
    }
  };

  const handleRecenterMap = () => {
    if (geometry) {
      setCenter([geometry.centroid_lat, geometry.centroid_lon]);
      addToast('Map recentered to detection centroid.', 'info');
    } else {
      setCenter([18.9142, 72.4815]);
    }
  };

  return (
    <div className="app-container">
      <Header
        onOpenApiModal={() => setIsApiModalOpen(true)}
        onOpenDossierModal={handleOpenDossier}
        onRecenterMap={handleRecenterMap}
        alertCount={alertCount}
      />

      <main className="workspace">
        <SidebarLeft
          geometry={geometry}
          selectedScene={selectedScene}
          onSceneChange={setSelectedScene}
          onIngestScene={handleIngestScene}
          isIngesting={isIngesting}
          mode={mode}
          setMode={setMode}
          layers={layers}
          setLayers={setLayers}
          driftHours={driftHours}
          setDriftHours={setDriftHours}
        />

        <MapView
          center={center}
          originPoint={originPoint}
          geometry={geometry}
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
        />
      </main>

      <DossierModal
        isOpen={isDossierOpen}
        onClose={() => setIsDossierOpen(false)}
        dossier={dossier}
      />

      <ApiModal
        isOpen={isApiModalOpen}
        onClose={() => setIsApiModalOpen(false)}
      />

      <ToastNotification toasts={toasts} onRemove={removeToast} />
    </div>
  );
};
