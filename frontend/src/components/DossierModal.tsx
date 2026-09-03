import React from 'react';
import { ShieldAlert, X, AlertCircle, Ship, Cpu, FileCheck, Printer, WifiOff, Clock } from 'lucide-react';
import { DossierReport } from '../types/asoss';

interface DossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  dossier: DossierReport | null;
}

// Confidence Donut Ring
const ConfidenceDonut: React.FC<{ score: number }> = ({ score }) => {
  const radius = 44;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (score / 100) * circ;
  const color = score >= 80 ? '#f43f5e' : score >= 50 ? '#f59e0b' : '#10b981';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
      <div style={{ position: 'relative', width: '104px', height: '104px' }}>
        <svg width="104" height="104" viewBox="0 0 104 104" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="52" cy="52" r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10" />
          <circle
            cx="52"
            cy="52"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 8px ${color})` }}
          />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: '1.5rem', fontWeight: 800, color, fontFamily: 'var(--font-mono)' }}>{score.toFixed(1)}</span>
          <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>SCORE %</span>
        </div>
      </div>
      <span style={{ fontSize: '0.7rem', fontWeight: 700, color, letterSpacing: '1px', textTransform: 'uppercase' }}>
        {score >= 80 ? 'CRITICAL SUSPECT' : score >= 50 ? 'HIGH SUSPECT' : 'CLEARED'}
      </span>
    </div>
  );
};

export const DossierModal: React.FC<DossierModalProps> = ({ isOpen, onClose, dossier }) => {
  if (!isOpen) return null;

  const score = dossier?.suspect_score ?? 94.2;
  const hasAisGap = dossier?.ais_gap_flag ?? false;
  const aisGapWindow = dossier?.ais_gap_window ?? 'N/A';

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title">
            <ShieldAlert size={20} className="text-crimson" />
            <h2>NTRO MARITIME INCIDENT EVIDENCE DOSSIER</h2>
            <span className="badge badge-crimson">CONFIDENTIAL / RESTRICTED</span>
          </div>
          <button className="btn-icon" onClick={onClose} id="btn-close-dossier">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {/* Score + Incident Grid */}
          <div className="dossier-grid">
            <div className="dossier-col">
              <h3><AlertCircle size={16} className="text-cyan" /> Incident Breakdown</h3>
              <table className="dossier-table">
                <tbody>
                  <tr><td>Incident ID:</td><td className="font-mono">{dossier?.incident_id || 'NTRO-OS-2026-0830-01'}</td></tr>
                  <tr><td>Detection Timestamp:</td><td className="font-mono">{dossier?.detection_timestamp || '2026-08-30 09:30:00 UTC'}</td></tr>
                  <tr><td>Satellite Sensor:</td><td className="font-mono">{dossier?.sensor || 'Sentinel-1 A (SAR IW Dual-Pol VV/VH)'}</td></tr>
                  <tr><td>Detection Centroid:</td><td className="font-mono">{dossier?.centroid || '18.9142° N, 72.4815° E'}</td></tr>
                  <tr><td>Slick Area:</td><td className="font-mono text-cyan">{dossier?.slick_area || '14.82 km²'}</td></tr>
                  <tr><td>Spill Volume:</td><td className="font-mono text-crimson">{dossier?.spill_volume || '185,000 Liters (Crude Oil)'}</td></tr>
                  <tr><td>Hindcast Origin:</td><td className="font-mono text-amber">{dossier?.origin_point || '18.8650° N, 72.3920° E'}</td></tr>
                </tbody>
              </table>
            </div>

            <div className="dossier-col" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <ConfidenceDonut score={score} />
              <div style={{ width: '100%' }}>
                <h3 style={{ marginBottom: '8px' }}><Ship size={16} className="text-crimson" /> Prime Suspect</h3>
                <table className="dossier-table">
                  <tbody>
                    <tr><td>Vessel Name:</td><td><strong className="text-crimson">{dossier?.vessel_name || 'MV PACIFIC TRADER'}</strong></td></tr>
                    <tr><td>MMSI / IMO:</td><td className="font-mono">{dossier?.vessel_imo || '538009812 / IMO 9845210'}</td></tr>
                    <tr><td>Type &amp; Flag:</td><td>{dossier?.vessel_type_flag || 'Oil Tanker | Marshall Islands 🇲🇭'}</td></tr>
                    <tr><td>Dimensions:</td><td className="font-mono">{dossier?.vessel_dimensions || '274m / 48m (Aframax)'}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* AIS Gap Timeline */}
          {hasAisGap && (
            <div className="dossier-section">
              <h3><WifiOff size={16} className="text-crimson" /> AIS Transponder Gap / Dark Ship Analysis</h3>
              <div style={{ background: 'rgba(244, 63, 94, 0.06)', border: '1px solid rgba(244, 63, 94, 0.25)', borderRadius: '8px', padding: '12px' }}>
                <div className="ais-timeline">
                  <div className="ais-timeline-item">
                    <div className="ais-timeline-dot" style={{ background: 'var(--color-emerald)' }} />
                    <div>
                      <span className="font-mono" style={{ color: 'var(--color-emerald)', fontWeight: 700 }}>02:55 UTC</span>
                      <span style={{ marginLeft: '8px', color: 'var(--text-secondary)', fontSize: '0.72rem' }}>Last AIS ping received. SOG: 14.2 knots, COG: 315°</span>
                    </div>
                  </div>
                  <div className="ais-timeline-item">
                    <div className="ais-timeline-dot" style={{ background: 'var(--color-crimson)' }} />
                    <div>
                      <span className="font-mono text-crimson" style={{ fontWeight: 700 }}>02:55 – 04:35 UTC</span>
                      <span style={{ marginLeft: '8px', color: 'var(--color-crimson)', fontSize: '0.72rem', fontWeight: 600 }}>⚠ AIS GAP WINDOW — 100 minutes blackout</span>
                    </div>
                  </div>
                  <div className="ais-timeline-item">
                    <div className="ais-timeline-dot" style={{ background: 'var(--color-amber)' }} />
                    <div>
                      <span className="font-mono" style={{ color: 'var(--color-amber)', fontWeight: 700 }}>03:10 UTC</span>
                      <span style={{ marginLeft: '8px', color: 'var(--text-secondary)', fontSize: '0.72rem' }}>Hindcast origin timestamp — vessel trajectory intersects at ±0.38 km</span>
                    </div>
                  </div>
                  <div className="ais-timeline-item">
                    <div className="ais-timeline-dot" style={{ background: 'var(--color-emerald)' }} />
                    <div>
                      <span className="font-mono" style={{ color: 'var(--color-emerald)', fontWeight: 700 }}>04:35 UTC</span>
                      <span style={{ marginLeft: '8px', color: 'var(--text-secondary)', fontSize: '0.72rem' }}>AIS resumed. SOG: 12.9 knots — trajectory resumed on original bearing</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Scoring Formula */}
          <div className="dossier-section">
            <h3><Cpu size={16} className="text-emerald" /> Suspect Scoring Formula Breakdown</h3>
            <div className="formula-box font-mono">
              {dossier?.formula_breakdown || 'S_vessel = [ 0.40 × (1 − 0.38km / 10km) + 0.30 × (1 − 4min / 120min) + 0.20 × (1.0 SOG Anomaly) + 0.10 × (1.0 Tanker Risk) ] × 100 = 94.2%'}
            </div>
          </div>

          {/* Legal Certification */}
          <div className="dossier-section">
            <h3><FileCheck size={16} className="text-cyan" /> Legal Chain of Custody Certification</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', lineHeight: 1.6 }}>
              {dossier?.chain_of_custody || 'This record has been generated autonomously by the NTRO Satellite Sentinel Pipeline. Spatiotemporal cross-referencing meets MARPOL Annex I maritime law enforcement requirements. Evidence hash: SHA-256:4a9f2b8c...'}
            </p>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Close Window</button>
          <button className="btn btn-crimson" onClick={() => window.print()} id="btn-print-dossier">
            <Printer size={16} /> Print Official Forensic Report PDF
          </button>
        </div>
      </div>
    </div>
  );
};
