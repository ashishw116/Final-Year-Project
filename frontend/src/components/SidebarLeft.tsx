import React, { useRef } from 'react';
import {
  Compass,
  Layers,
  Radar,
  RefreshCw,
  Satellite,
  Sparkles,
  Upload,
  Waves,
  Wind,
} from 'lucide-react';
import { LiveSARScene, MetOceanData, SlickGeometry } from '../types/asoss';

interface SidebarLeftProps {
  geometry: SlickGeometry | null;
  selectedScene: string;
  onSceneChange: (sceneId: string) => void;
  onIngestScene: () => void;
  onScanLiveFeed?: () => void;
  onUploadSAR?: (file: File) => void;
  onRunDrill?: () => void;
  isIngesting: boolean;
  mode: string;
  setMode: (mode: string) => void;
  layers: {
    slickPoly: boolean;
    driftVectors: boolean;
    aisTracks: boolean;
    originPin: boolean;
    satelliteFootprint?: boolean;
  };
  setLayers: React.Dispatch<React.SetStateAction<any>>;
  driftHours: number;
  setDriftHours: (hours: number) => void;
  liveScenes?: LiveSARScene[];
  selectedRegion?: string;
  onRegionChange?: (region: string) => void;
  metOcean?: MetOceanData | null;
  onRefreshMetOcean?: () => void;
}

const LAYER_ITEMS = [
  { key: 'slickPoly' as const, label: 'AI Slick Polygon', color: 'var(--color-crimson)' },
  { key: 'driftVectors' as const, label: 'RK4 Drift Path', color: 'var(--color-amber)' },
  { key: 'aisTracks' as const, label: 'AIS Vessel Tracks', color: 'var(--color-cyan)' },
  { key: 'originPin' as const, label: 'Origin Point (x₀,y₀)', color: 'var(--color-crimson)' },
  { key: 'satelliteFootprint' as const, label: 'Satellite Swath', color: '#06b6d4' },
] as const;

export const SidebarLeft: React.FC<SidebarLeftProps> = ({
  geometry,
  selectedScene,
  onSceneChange,
  onIngestScene,
  onScanLiveFeed,
  onUploadSAR,
  onRunDrill,
  isIngesting,
  mode,
  setMode,
  layers,
  setLayers,
  driftHours,
  setDriftHours,
  liveScenes = [],
  selectedRegion = 'mumbai_offshore',
  onRegionChange,
  metOcean,
  onRefreshMetOcean,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const spillDetected = geometry?.spill_detected ?? false;
  const confidence = geometry?.confidence_score ?? 0;
  const centroidLat = geometry?.centroid_lat ?? 18.9142;
  const centroidLon = geometry?.centroid_lon ?? 72.4815;
  const originLat = geometry?.origin_lat ?? 18.865;
  const originLon = geometry?.origin_lon ?? 72.392;

  const isHindcast = driftHours < 0;

  return (
    <aside className="sidebar" style={{ gap: '6px', padding: '8px' }}>
      {/* ── 1. SAR Ingestion & Real Pixel Detector ───────────────── */}
      <div className="card highlight-cyan" style={{ flexShrink: 0 }}>
        <div className="card-header" style={{ padding: '7px 10px' }}>
          <h3 style={{ fontSize: '0.62rem' }}>
            <Satellite size={12} className="text-cyan" /> SAR DETECTION ENGINE
          </h3>
          <span className={`badge ${spillDetected ? 'badge-crimson' : 'badge-emerald'}`}>
            {geometry ? (spillDetected ? 'SPILL DETECTED' : 'CLEAN OCEAN') : 'READY'}
          </span>
        </div>
        <div className="card-body" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <span className="field-label">SURVEILLANCE SECTOR (AOI)</span>
            <select
              value={selectedRegion}
              onChange={(e) => onRegionChange && onRegionChange(e.target.value)}
              className="custom-select"
              style={{ fontSize: '0.68rem', padding: '4px 6px' }}
            >
              <option value="mumbai_offshore">Mumbai Offshore / Arabian Sea</option>
              <option value="arabian_sea">Arabian Sea (Deep EEZ)</option>
              <option value="gulf_of_khambhat">Gulf of Khambhat</option>
              <option value="bay_of_bengal">Bay of Bengal Sector</option>
              <option value="lakshadweep">Lakshadweep Offshore</option>
              <option value="baltic_sea">Baltic Sea / Gulf of Finland (Keyless Live AIS)</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <span className="field-label">SENTINEL-1 ACQUISITION (STAC / CDSE)</span>
            <select
              value={selectedScene}
              onChange={(e) => onSceneChange(e.target.value)}
              className="custom-select"
              style={{ fontSize: '0.68rem', padding: '4px 6px' }}
            >
              {liveScenes.length > 0 ? (
                liveScenes.map((sc) => (
                  <option key={sc.id || sc.name} value={sc.id || sc.name}>
                    {sc.satellite} · {sc.acquisition_time.split(' ')[0]} {sc.acquisition_time.split(' ')[1]?.slice(0, 5)} ·{' '}
                    {sc.pass_direction}
                  </option>
                ))
              ) : (
                <option value="">Scanning STAC / CDSE...</option>
              )}
            </select>
          </div>

          <button
            className="btn btn-outline active btn-full"
            style={{ padding: '6px', fontSize: '0.68rem', gap: '5px' }}
            onClick={onScanLiveFeed || onIngestScene}
            disabled={isIngesting}
            id="btn-ingest-scene"
          >
            <RefreshCw size={11} className={isIngesting ? 'spinning' : ''} />
            {isIngesting ? 'Scanning Live Satellite Feed…' : 'Auto-Scan Live Satellite Feed'}
          </button>

          {/* Upload Real SAR Image + Run Full Detection Drill */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.tif,.tiff"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f && onUploadSAR) onUploadSAR(f);
                e.target.value = '';
              }}
            />
            {onUploadSAR && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ fontSize: '0.62rem', padding: '5px 6px', gap: '4px' }}
                onClick={() => fileInputRef.current?.click()}
                disabled={isIngesting}
                id="btn-upload-sar"
                title="Upload any Sentinel-1 PNG/JPG/TIFF raster to detect oil slicks"
              >
                <Upload size={11} className="text-cyan" /> Upload SAR
              </button>
            )}
            {onRunDrill && (
              <button
                type="button"
                className="btn btn-crimson btn-sm"
                style={{ fontSize: '0.62rem', padding: '5px 6px', gap: '4px' }}
                onClick={onRunDrill}
                disabled={isIngesting}
                id="btn-run-drill"
                title="Run real Lee 5x5 + CFAR spill detection + alert + culprit trace drill"
              >
                <Radar size={11} /> Spill Drill
              </button>
            )}
          </div>

          {/* Real SAR Backscatter Mask Preview */}
          {geometry?.overlay_preview_b64 && (
            <div
              style={{
                border: `1px solid ${spillDetected ? 'rgba(244,63,94,0.35)' : 'var(--border-color)'}`,
                borderRadius: '6px',
                overflow: 'hidden',
                background: '#05080f',
              }}
            >
              <img
                src={geometry.overlay_preview_b64}
                alt="SAR Lee + CFAR Scan Preview"
                style={{ width: '100%', height: '84px', objectFit: 'cover', display: 'block' }}
              />
              <div
                style={{
                  padding: '4px 6px',
                  fontSize: '0.57rem',
                  color: spillDetected ? 'var(--color-crimson)' : 'var(--text-muted)',
                  lineHeight: 1.35,
                }}
              >
                {geometry.analysis_summary || geometry.analysis_method}
              </div>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              gap: '6px',
              flexWrap: 'wrap',
              fontSize: '0.6rem',
              color: 'var(--text-muted)',
              borderTop: '1px solid var(--border-color)',
              paddingTop: '5px',
            }}
          >
            <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>
              {geometry?.sensor_mode ?? 'IW Dual-Pol'}
            </span>
            <span style={{ color: 'var(--text-dim)' }}>·</span>
            <span>{geometry?.pass_direction ?? 'Descending'}</span>
            {geometry?.acquisition_time && (
              <>
                <span style={{ color: 'var(--text-dim)' }}>·</span>
                <span className="text-cyan font-mono">{geometry.acquisition_time.split(' ').slice(0, 2).join(' ')}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── 2. Detection Controls ──────────────────────────── */}
      <div className="card" style={{ flexShrink: 0 }}>
        <div className="card-header" style={{ padding: '7px 10px' }}>
          <h3 style={{ fontSize: '0.62rem' }}>
            <Layers size={12} className="text-cyan" /> DETECTION CONTROLS
          </h3>
        </div>
        <div className="card-body" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div>
            <span className="field-label">IMAGERY MODE</span>
            <div className="btn-segmented" style={{ marginTop: '4px' }}>
              <button className={`segment-btn ${mode === 'sar' ? 'active' : ''}`} onClick={() => setMode('sar')}>
                SAR
              </button>
              <button className={`segment-btn ${mode === 'mask' ? 'active' : ''}`} onClick={() => setMode('mask')}>
                AI Mask
              </button>
              <button className={`segment-btn ${mode === 'opt' ? 'active' : ''}`} onClick={() => setMode('opt')}>
                EO
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
            {LAYER_ITEMS.map(({ key, label, color }) => (
              <label
                key={key}
                onClick={() => setLayers((l: any) => ({ ...l, [key]: !(l as any)[key] }))}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '0.64rem',
                  cursor: 'pointer',
                  padding: '5px 7px',
                  borderRadius: '5px',
                  background: (layers as any)[key] ? 'rgba(255,255,255,0.04)' : 'transparent',
                  border: `1px solid ${(layers as any)[key] ? 'rgba(255,255,255,0.1)' : 'transparent'}`,
                  color: (layers as any)[key] ? 'var(--text-primary)' : 'var(--text-muted)',
                  transition: 'all 0.15s ease',
                  userSelect: 'none',
                }}
              >
                <span style={{ color, flexShrink: 0, fontSize: '0.85rem', lineHeight: 1 }}>
                  {(layers as any)[key] ? '◆' : '◇'}
                </span>
                {label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* ── 3. Slick Geometry ──────────────────────────────── */}
      <div className="card highlight-amber" style={{ flexShrink: 0 }}>
        <div className="card-header" style={{ padding: '7px 10px' }}>
          <h3 style={{ fontSize: '0.62rem' }}>
            <Sparkles size={12} className="text-amber" /> SLICK GEOMETRY
          </h3>
          <span className="badge badge-amber">LEE + CFAR</span>
        </div>
        <div className="card-body" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            <div className="stat-card">
              <span className="stat-label">AREA</span>
              <span className="stat-value font-mono text-cyan" style={{ fontSize: '1.05rem' }}>
                {spillDetected && geometry ? geometry.area_km2.toFixed(2) : '0.00'}
                <span style={{ fontSize: '0.55rem', fontWeight: 400, color: 'var(--text-muted)', marginLeft: '2px' }}>km²</span>
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">PERIMETER</span>
              <span className="stat-value font-mono text-cyan" style={{ fontSize: '1.05rem' }}>
                {spillDetected && geometry ? geometry.perimeter_km.toFixed(1) : '0.0'}
                <span style={{ fontSize: '0.55rem', fontWeight: 400, color: 'var(--text-muted)', marginLeft: '2px' }}>km</span>
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">EST. VOLUME</span>
              <span className="stat-value font-mono text-amber" style={{ fontSize: '0.92rem' }}>
                {spillDetected && geometry ? Math.round(geometry.est_volume_liters).toLocaleString() : '0'}
                <span style={{ fontSize: '0.52rem', fontWeight: 400, color: 'var(--text-muted)', marginLeft: '2px' }}>L</span>
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">DAMPING</span>
              <span className="stat-value font-mono text-amber" style={{ fontSize: '1.05rem' }}>
                {spillDetected && geometry?.damping_db ? geometry.damping_db.toFixed(1) : '0.0'}
                <span style={{ fontSize: '0.55rem', fontWeight: 400, color: 'var(--text-muted)', marginLeft: '2px' }}>dB</span>
              </span>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px', fontSize: '0.62rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>Detection Confidence</span>
              <span className="font-mono text-emerald" style={{ fontWeight: 700 }}>
                {spillDetected && confidence > 0 ? `${confidence.toFixed(1)}%` : '0.0%'}
              </span>
            </div>
            <div className="confidence-bar">
              <div className="confidence-bar-fill" style={{ width: `${spillDetected ? confidence : 0}%` }} />
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '6px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
              {[
                {
                  lbl: 'DETECTION CENTROID',
                  val: spillDetected ? `${centroidLat.toFixed(3)}°N, ${centroidLon.toFixed(3)}°E` : 'None Detected',
                  color: 'var(--color-cyan)',
                },
                {
                  lbl: 'RK4 ORIGIN (T₀)',
                  val: spillDetected ? `${originLat.toFixed(3)}°N, ${originLon.toFixed(3)}°E` : 'Standby',
                  color: 'var(--color-crimson)',
                  bc: 'rgba(244,63,94,0.06)',
                },
              ].map((c) => (
                <div
                  key={c.lbl}
                  style={{
                    background: c.bc || 'rgba(0,0,0,0.22)',
                    borderRadius: '5px',
                    border: `1px solid ${c.color === 'var(--color-crimson)' ? 'rgba(244,63,94,0.22)' : 'var(--border-color)'}`,
                    padding: '5px 7px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.52rem',
                      color: 'var(--text-muted)',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      marginBottom: '1px',
                    }}
                  >
                    {c.lbl}
                  </div>
                  <div className="font-mono" style={{ fontSize: '0.7rem', fontWeight: 700, color: c.color, lineHeight: 1.2 }}>
                    {c.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── 4. Live MetOcean & RK4 Drift Simulator ───────────── */}
      <div className="card" style={{ flexShrink: 0 }}>
        <div className="card-header" style={{ padding: '7px 10px' }}>
          <h3 style={{ fontSize: '0.62rem' }}>
            <Compass size={12} className="text-emerald" /> METOCEAN &amp; RK4 DRIFT
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span className={`badge ${metOcean?.is_live === false ? 'badge-amber' : 'badge-emerald'}`}>
              {metOcean?.is_live === false ? 'FALLBACK' : 'OPEN-METEO'}
            </span>
            {onRefreshMetOcean && (
              <button
                type="button"
                className="btn-icon"
                onClick={onRefreshMetOcean}
                title="Refresh live Open-Meteo Marine & Wind vectors"
                style={{ width: '20px', height: '20px' }}
              >
                <RefreshCw size={10} />
              </button>
            )}
          </div>
        </div>
        <div className="card-body" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {metOcean && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '4px',
                padding: '6px 7px',
                borderRadius: '5px',
                background: 'rgba(16,185,129,0.04)',
                border: '1px solid rgba(16,185,129,0.18)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                <span style={{ fontSize: '0.54rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                  <Waves size={10} className="text-cyan" /> CURRENT · WAVE {metOcean.wave_height_m ?? 1.1}m
                </span>
                <span className="font-mono text-cyan" style={{ fontSize: '0.73rem', fontWeight: 700 }}>
                  {metOcean.ocean_current_velocity_knots.toFixed(2)} kn @ {metOcean.ocean_current_direction_deg}°
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                <span style={{ fontSize: '0.54rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                  <Wind size={10} className="text-amber" /> 10M WIND
                </span>
                <span className="font-mono text-amber" style={{ fontSize: '0.73rem', fontWeight: 700 }}>
                  {metOcean.wind_speed_knots.toFixed(1)} kn @ {metOcean.wind_direction_deg}°
                </span>
              </div>
            </div>
          )}

          <div className="btn-segmented" style={{ marginTop: 0 }}>
            <button
              className={`segment-btn ${isHindcast ? 'active' : ''}`}
              onClick={() => setDriftHours(-(geometry?.slick_age_hours ?? 6.0))}
            >
              HINDCAST
            </button>
            <button className={`segment-btn ${!isHindcast ? 'active' : ''}`} onClick={() => setDriftHours(12.0)}>
              FORECAST +12h
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
            <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>Simulation Window</span>
            <span
              className="font-mono"
              style={{ fontSize: '0.88rem', fontWeight: 800, color: isHindcast ? 'var(--color-amber)' : 'var(--color-cyan)' }}
            >
              T{driftHours > 0 ? '+' : ''}
              {driftHours.toFixed(1)}h
            </span>
          </div>
          <input
            type="range"
            min="-12"
            max="24"
            step="0.5"
            value={driftHours}
            onChange={(e) => setDriftHours(parseFloat(e.target.value))}
            id="drift-slider"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.56rem', color: 'var(--text-dim)', marginTop: '-2px' }}>
            <span>T−12h (Hindcast)</span>
            <span>Now</span>
            <span>T+24h (Forecast)</span>
          </div>

          {isHindcast && spillDetected && (
            <div
              style={{
                padding: '6px 8px',
                borderRadius: '5px',
                background: 'rgba(245,158,11,0.07)',
                border: '1px solid rgba(245,158,11,0.2)',
                fontSize: '0.62rem',
                color: 'var(--color-amber)',
                lineHeight: 1.5,
              }}
            >
              ⚡ Backpropagated Origin →{' '}
              <span className="font-mono">
                {originLat.toFixed(4)}°N, {originLon.toFixed(4)}°E
              </span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
