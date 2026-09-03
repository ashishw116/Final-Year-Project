import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { SidebarLeft } from './components/SidebarLeft';
import { MapView } from './components/MapView';
import { SidebarRight } from './components/SidebarRight';
import { DossierModal } from './components/DossierModal';
import { ApiModal } from './components/ApiModal';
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

  const [isDossierOpen, setIsDossierOpen] = useState<boolean>(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState<boolean>(false);

  // Initial Ingestion on Load
  useEffect(() => {
    handleIngestScene();
    loadAISTracks();
  }, []);

  const handleIngestScene = async () => {
    setIsIngesting(true);
    const data = await ASOSSAPI.ingestSARScene(selectedScene, mode);
    setGeometry(data);
    setCenter([data.centroid_lat, data.centroid_lon]);
    setOriginPoint([data.origin_lat, data.origin_lon]);
    setIsIngesting(false);
  };

  const loadAISTracks = async () => {
    const data = await ASOSSAPI.correlateAISTracks();
    setVessels(data.suspects);
  };

  const handleOpenDossier = async () => {
    const report = await ASOSSAPI.getForensicDossier(selectedVesselId);
    setDossier(report);
    setIsDossierOpen(true);
  };

  const handleRecenterMap = () => {
    if (geometry) {
      setCenter([geometry.centroid_lat, geometry.centroid_lon]);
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
    </div>
  );
};
