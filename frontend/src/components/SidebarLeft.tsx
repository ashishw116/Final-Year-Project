import React, { useState } from 'react';
import { Satellite, RefreshCw, Layers, Sparkles, Compass, RotateCcw, FastForward, CheckCircle } from 'lucide-react';
import { SlickGeometry } from '../types/asoss';

interface SidebarLeftProps {
  geometry: SlickGeometry | null;
  selectedScene: string;
  onSceneChange: (sceneId: string) => void;
  onIngestScene: () => void;
  isIngesting: boolean;
  mode: string;
  setMode: (mode: string) => void;
  layers: {
    slickPoly: boolean;
    driftVectors: boolean;
    aisTracks: boolean;
    originPin: boolean;
  };
  setLayers: React.Dispatch<React.SetStateAction<{
    slickPoly: boolean;
    driftVectors: boolean;
    aisTracks: boolean;
    originPin: boolean;
  }>>;
  driftHours: number;
  setDriftHours: (hours: number) => void;
}

export const SidebarLeft: React.FC<SidebarLeftProps> = ({
  geometry,
  selectedScene,
  onSceneChange,
  onIngestScene,
  isIngesting,
  mode,
  setMode,
  layers,
  setLayers,
  driftHours,
  setDriftHours
}) => {
  return (
    <aside className="sidebar left-sidebar">
      {/* SAR API Scene Ingestion Card */}
      <div className="card panel-card highlight-cyan">
        <div className="card-header">
          <h3><Satellite size={16} className="text-cyan" /> SAR Scene & API Data Ingestion</h3>
          <span className="badge badge-cyan">Copernicus CDSE</span>
        </div>
        <div className="card-body">
          <div className="input-field-group">
            <label className="field-label">Active Satellite Dataset Scene</label>
            <select
              value={selectedScene}
              onChange={(e) => onSceneChange(e.target.value)}
              className="custom-select font-mono"
            >
              <option value="scene-mumbai">Sentinel-1 A | Mumbai High (2026-08-30 09:30 UTC)</option>
              <option value="scene-khambhat">Sentinel-1 B | Gulf of Khambhat (2026-08-29 14:15 UTC)</option>
              <option value="scene-darkship">Sentinel-1 A | Lakshadweep Sea (AIS Gap Anomaly)</option>
            </select>
          </div>

          <div className="api-fetch-row">
            <button className="btn btn-sm btn-outline active" onClick={onIngestScene} disabled={isIngesting}>
              <RefreshCw size={14} className={isIngesting ? 'spinning' : ''} />
              {isIngesting ? ' Fetching Sentinel-1 Scene...' : ' Ingest & Run AI Pipeline'}
            </button>
          </div>
        </div>
      </div>

      {/* Satellite Detection Controls Card */}
      <div className="card panel-card">
        <div className="card-header">
          <h3><Layers size={16} className="text-cyan" /> Satellite Detection Controls</h3>
        </div>
        <div className="card-body">
          <div className="toggle-group">
            <label className="toggle-label">Imagery Mode</label>
            <div className="btn-segmented">
              <button className={`segment-btn ${mode === 'sar' ? 'active' : ''}`} onClick={() => setMode('sar')}>Dual-Pol SAR</button>
              <button className={`segment-btn ${mode === 'mask' ? 'active' : ''}`} onClick={() => setMode('mask')}>AI U-Net Mask</button>
              <button className={`segment-btn ${mode === 'opt' ? 'active' : ''}`} onClick={() => setMode('opt')}>Sentinel-2 EO</button>
            </div>
          </div>

          <div className="layer-switches" style={{ marginTop: '10px' }}>
            <label className="switch-item" style={{ display: 'flex', gap: '8px', marginBottom: '6px', fontSize: '0.78rem' }}>
              <input type="checkbox" checked={layers.slickPoly} onChange={(e) => setLayers(l => ({ ...l, slickPoly: e.target.checked }))} />
              <span>AI Slick Segmentation Polygon</span>
            </label>
            <label className="switch-item" style={{ display: 'flex', gap: '8px', marginBottom: '6px', fontSize: '0.78rem' }}>
              <input type="checkbox" checked={layers.driftVectors} onChange={(e) => setLayers(l => ({ ...l, driftVectors: e.target.checked }))} />
              <span>Hydrodynamic Drift Particles</span>
            </label>
            <label className="switch-item" style={{ display: 'flex', gap: '8px', marginBottom: '6px', fontSize: '0.78rem' }}>
              <input type="checkbox" checked={layers.aisTracks} onChange={(e) => setLayers(l => ({ ...l, aisTracks: e.target.checked }))} />
              <span>Historic AIS Vessel Trajectories</span>
            </label>
            <label className="switch-item" style={{ display: 'flex', gap: '8px', fontSize: '0.78rem' }}>
              <input type="checkbox" checked={layers.originPin} onChange={(e) => setLayers(l => ({ ...l, originPin: e.target.checked }))} />
              <span>Estimated Origin Point (x₀, y₀)</span>
            </label>
          </div>
        </div>
      </div>

      {/* Geometry Stats Card */}
      <div className="card panel-card highlight-card">
        <div className="card-header">
          <h3><Sparkles size={16} className="text-amber" /> Slick Geometry & Stats</h3>
          <span className="badge badge-amber">U-Net Segmented</span>
        </div>
        <div className="card-body">
          <div className="geo-stats-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.78rem' }}>
            <div className="geo-stat-box">
              <span className="stat-lbl" style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.65rem' }}>Area</span>
              <strong className="text-cyan">{geometry?.area_km2 || 14.82} km²</strong>
            </div>
            <div className="geo-stat-box">
              <span className="stat-lbl" style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.65rem' }}>Perimeter</span>
              <strong>{geometry?.perimeter_km || 28.4} km</strong>
            </div>
            <div className="geo-stat-box">
              <span className="stat-lbl" style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.65rem' }}>Volume</span>
              <strong className="text-crimson">~{geometry?.est_volume_liters ? geometry.est_volume_liters.toLocaleString() : '185,000'} L</strong>
            </div>
            <div className="geo-stat-box">
              <span className="stat-lbl" style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.65rem' }}>Slick Age</span>
              <strong className="text-emerald">{geometry?.slick_age_hours || 6.4} Hours</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Drift Controls Card */}
      <div className="card panel-card">
        <div className="card-header">
          <h3><Compass size={16} className="text-emerald" /> RK4 Drift Simulator</h3>
          <span className="badge badge-cyan">RK4 Physics Engine</span>
        </div>
        <div className="card-body">
          <div className="simulation-slider-box" style={{ fontSize: '0.78rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span>Drift Window</span>
              <span className="font-mono text-cyan">{driftHours.toFixed(1)} Hours ({driftHours < 0 ? 'Hindcast' : 'Forecast'})</span>
            </div>
            <input
              type="range"
              min="-12"
              max="24"
              step="0.5"
              value={driftHours}
              onChange={(e) => setDriftHours(parseFloat(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
};
