import React from 'react';
import { Satellite, RefreshCw, Layers, Sparkles, Compass, CheckSquare, Square } from 'lucide-react';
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

const LAYER_ITEMS = [
  { key: 'slickPoly'    as const, label: 'AI Slick Polygon',    color: 'var(--color-crimson)' },
  { key: 'driftVectors' as const, label: 'RK4 Drift Path',      color: 'var(--color-amber)'   },
  { key: 'aisTracks'   as const, label: 'AIS Vessel Tracks',    color: 'var(--color-cyan)'    },
  { key: 'originPin'   as const, label: 'Origin Point (x₀,y₀)', color: 'var(--color-crimson)' },
] as const;

export const SidebarLeft: React.FC<SidebarLeftProps> = ({
  geometry, selectedScene, onSceneChange, onIngestScene, isIngesting,
  mode, setMode, layers, setLayers, driftHours, setDriftHours
}) => {
  const confidence  = geometry?.confidence_score ?? 94.7;
  const centroidLat = geometry?.centroid_lat     ?? 18.9142;
  const centroidLon = geometry?.centroid_lon     ?? 72.4815;
  const originLat   = geometry?.origin_lat       ?? 18.8650;
  const originLon   = geometry?.origin_lon       ?? 72.3920;

  const isHindcast = driftHours < 0;

  return (
    <aside className="sidebar" style={{ gap: '6px', padding: '8px' }}>

      {/* ── 1. SAR Ingestion ───────────────────────────────── */}
      <div className="card highlight-cyan" style={{ flexShrink: 0 }}>
        <div className="card-header" style={{ padding: '7px 10px' }}>
          <h3 style={{ fontSize: '0.62rem' }}><Satellite size={12} className="text-cyan" /> SAR INGESTION</h3>
          <span className="badge badge-cyan">CDSE</span>
        </div>
        <div className="card-body" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span className="field-label">SCENE</span>
            <select value={selectedScene} onChange={e => onSceneChange(e.target.value)} className="custom-select">
              <option value="scene-mumbai">S-1A · Mumbai High · 30-Aug 09:30</option>
              <option value="scene-khambhat">S-1B · Khambhat · 29-Aug 14:15</option>
              <option value="scene-darkship">S-1A · Lakshadweep · AIS Gap</option>
              <option value="scene-bay-bengal">S-1B · Bay of Bengal · Dark Ship</option>
            </select>
          </div>
          <button
            className="btn btn-outline active btn-full"
            style={{ padding: '6px', fontSize: '0.68rem', gap: '5px' }}
            onClick={onIngestScene}
            disabled={isIngesting}
            id="btn-ingest-scene"
          >
            <RefreshCw size={11} className={isIngesting ? 'spinning' : ''} />
            {isIngesting ? 'Fetching Scene…' : 'Ingest & Run AI Pipeline'}
          </button>
          {/* Metadata row */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', fontSize: '0.6rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-color)', paddingTop: '5px' }}>
            <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>{geometry?.sensor_mode ?? 'IW VV+VH'}</span>
            <span style={{ color: 'var(--text-dim)' }}>·</span>
            <span>{geometry?.pass_direction ?? 'Descending'}</span>
            {geometry?.acquisition_time && <>
              <span style={{ color: 'var(--text-dim)' }}>·</span>
              <span className="text-cyan font-mono">{geometry.acquisition_time.split(' ').slice(0,2).join(' ')}</span>
            </>}
          </div>
        </div>
      </div>

      {/* ── 2. Detection Controls ──────────────────────────── */}
      <div className="card" style={{ flexShrink: 0 }}>
        <div className="card-header" style={{ padding: '7px 10px' }}>
          <h3 style={{ fontSize: '0.62rem' }}><Layers size={12} className="text-cyan" /> DETECTION CONTROLS</h3>
        </div>
        <div className="card-body" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
          {/* Mode buttons */}
          <div>
            <span className="field-label">IMAGERY MODE</span>
            <div className="btn-segmented" style={{ marginTop: '4px' }}>
              <button className={`segment-btn ${mode === 'sar'  ? 'active' : ''}`} onClick={() => setMode('sar')}>SAR</button>
              <button className={`segment-btn ${mode === 'mask' ? 'active' : ''}`} onClick={() => setMode('mask')}>AI Mask</button>
              <button className={`segment-btn ${mode === 'opt'  ? 'active' : ''}`} onClick={() => setMode('opt')}>EO</button>
            </div>
          </div>
          {/* Layer toggles — 2×2 grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
            {LAYER_ITEMS.map(({ key, label, color }) => (
              <label
                key={key}
                onClick={() => setLayers(l => ({ ...l, [key]: !l[key] }))}
                style={{
                  display: 'flex', alignItems: 'center', gap: '5px',
                  fontSize: '0.64rem', cursor: 'pointer',
                  padding: '5px 7px',
                  borderRadius: '5px',
                  background: layers[key] ? 'rgba(255,255,255,0.04)' : 'transparent',
                  border: `1px solid ${layers[key] ? 'rgba(255,255,255,0.1)' : 'transparent'}`,
                  color: layers[key] ? 'var(--text-primary)' : 'var(--text-muted)',
                  transition: 'all 0.15s ease',
                  userSelect: 'none',
                }}
              >
                <span style={{ color, flexShrink: 0, fontSize: '0.85rem', lineHeight: 1 }}>
                  {layers[key] ? '◆' : '◇'}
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
          <h3 style={{ fontSize: '0.62rem' }}><Sparkles size={12} className="text-amber" /> SLICK GEOMETRY</h3>
          <span className="badge badge-amber">U-NET</span>
        </div>
        <div className="card-body" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
          {/* 2×2 stat grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
            {[
              { lbl: 'AREA',    val: `${geometry?.area_km2 ?? 14.82} km²`,   color: 'var(--color-cyan)'    },
              { lbl: 'PERIM.',  val: `${geometry?.perimeter_km ?? 28.4} km`, color: 'var(--text-primary)'  },
              { lbl: 'VOLUME',  val: `~${(geometry?.est_volume_liters ?? 185000).toLocaleString()} L`, color: 'var(--color-crimson)' },
              { lbl: 'AGE',     val: `${geometry?.slick_age_hours ?? 6.4} h`, color: 'var(--color-emerald)' },
            ].map(s => (
              <div key={s.lbl} style={{
                background: 'rgba(0,0,0,0.28)', borderRadius: '5px',
                border: '1px solid var(--border-color)', padding: '6px 8px',
              }}>
                <div style={{ fontSize: '0.55rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '2px' }}>{s.lbl}</div>
                <div className="font-mono" style={{ fontSize: '0.82rem', fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.val}</div>
              </div>
            ))}
          </div>

          {/* Confidence */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span style={{ fontSize: '0.58rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>AI Confidence</span>
              <span className="font-mono text-emerald" style={{ fontSize: '0.68rem', fontWeight: 800 }}>{confidence.toFixed(1)}%</span>
            </div>
            <div style={{ height: '4px', background: 'rgba(255,255,255,0.07)', borderRadius: '2px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${confidence}%`, background: 'linear-gradient(90deg, var(--color-emerald), var(--color-cyan))', borderRadius: '2px', boxShadow: '0 0 6px rgba(6,182,212,0.4)', transition: 'width 0.9s ease' }} />
            </div>
          </div>

          {/* Coords — 2×2 */}
          <div>
            <div style={{ fontSize: '0.55rem', fontWeight: 700, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.7px', marginBottom: '4px' }}>Spatial Reference</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              {[
                { lbl: 'CENTROID N', val: `${centroidLat.toFixed(4)}°`, color: 'var(--color-cyan)', bc: 'transparent' },
                { lbl: 'CENTROID E', val: `${centroidLon.toFixed(4)}°`, color: 'var(--color-cyan)', bc: 'transparent' },
                { lbl: 'ORIGIN N',   val: `${originLat.toFixed(4)}°`,   color: 'var(--color-crimson)', bc: 'rgba(244,63,94,0.12)' },
                { lbl: 'ORIGIN E',   val: `${originLon.toFixed(4)}°`,   color: 'var(--color-crimson)', bc: 'rgba(244,63,94,0.12)' },
              ].map(c => (
                <div key={c.lbl} style={{
                  background: c.bc || 'rgba(0,0,0,0.22)',
                  borderRadius: '5px', border: `1px solid ${c.color === 'var(--color-crimson)' ? 'rgba(244,63,94,0.22)' : 'var(--border-color)'}`,
                  padding: '5px 7px',
                }}>
                  <div style={{ fontSize: '0.52rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '1px' }}>{c.lbl}</div>
                  <div className="font-mono" style={{ fontSize: '0.74rem', fontWeight: 700, color: c.color, lineHeight: 1.2 }}>{c.val}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── 4. RK4 Drift Simulator ────────────────────────── */}
      <div className="card" style={{ flexShrink: 0 }}>
        <div className="card-header" style={{ padding: '7px 10px' }}>
          <h3 style={{ fontSize: '0.62rem' }}><Compass size={12} className="text-emerald" /> RK4 DRIFT SIMULATOR</h3>
          <span className="badge" style={{
            background: isHindcast ? 'rgba(245,158,11,0.13)' : 'rgba(6,182,212,0.13)',
            color:      isHindcast ? 'var(--color-amber)'    : 'var(--color-cyan)',
            border:    `1px solid ${isHindcast ? 'rgba(245,158,11,0.35)' : 'rgba(6,182,212,0.35)'}`,
          }}>
            {isHindcast ? 'HINDCAST' : 'FORECAST'}
          </span>
        </div>
        <div className="card-body" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {/* Value row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>Drift Window</span>
            <span className="font-mono" style={{ fontSize: '0.88rem', fontWeight: 800, color: isHindcast ? 'var(--color-amber)' : 'var(--color-cyan)' }}>
              T{driftHours > 0 ? '+' : ''}{driftHours.toFixed(1)}h
            </span>
          </div>
          {/* Slider */}
          <input
            type="range" min="-12" max="24" step="0.5"
            value={driftHours}
            onChange={e => setDriftHours(parseFloat(e.target.value))}
            id="drift-slider"
          />
          {/* Labels */}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.56rem', color: 'var(--text-dim)', marginTop: '-2px' }}>
            <span>T−12h</span><span>Now</span><span>T+24h</span>
          </div>
          {/* Hint box */}
          {isHindcast && (
            <div style={{
              padding: '6px 8px', borderRadius: '5px',
              background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.2)',
              fontSize: '0.62rem', color: 'var(--color-amber)', lineHeight: 1.5,
            }}>
              ⚡ Origin → <span className="font-mono">{originLat.toFixed(4)}°N, {originLon.toFixed(4)}°E</span>
            </div>
          )}
        </div>
      </div>

    </aside>
  );
};
