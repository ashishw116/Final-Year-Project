import React from 'react';
import {
  AlertCircle,
  Cpu,
  FileCheck,
  Printer,
  ShieldAlert,
  Ship,
  WifiOff,
  X,
} from 'lucide-react';
import { DossierReport } from '../types/asoss';

interface DossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  dossier: DossierReport | null;
}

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
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span style={{ fontSize: '1.5rem', fontWeight: 800, color, fontFamily: 'var(--font-mono)' }}>
            {score.toFixed(1)}
          </span>
          <span
            style={{
              fontSize: '0.6rem',
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '1px',
            }}
          >
            SCORE %
          </span>
        </div>
      </div>
      <span
        style={{
          fontSize: '0.7rem',
          fontWeight: 700,
          color,
          letterSpacing: '1px',
          textTransform: 'uppercase',
        }}
      >
        {score >= 80 ? 'CRITICAL SUSPECT' : score >= 50 ? 'HIGH SUSPECT' : score > 0 ? 'MONITORED' : 'STANDBY'}
      </span>
    </div>
  );
};

export const DossierModal: React.FC<DossierModalProps> = ({ isOpen, onClose, dossier }) => {
  if (!isOpen) return null;

  const score = dossier?.suspect_score ?? 0;
  const hasAisGap = dossier?.ais_gap_flag ?? false;
  const gapEvents = dossier?.ais_gap_events ?? [];

  return (
    <div
      className="modal-overlay dossier-print-root"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title">
            <ShieldAlert size={20} className="text-crimson" />
            <h2>NTRO MARITIME INCIDENT EVIDENCE DOSSIER</h2>
            <span className="badge badge-crimson">MARPOL ANNEX I</span>
          </div>
          <button className="btn-icon no-print" onClick={onClose} id="btn-close-dossier">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {/* Score + Incident Grid */}
          <div className="dossier-grid">
            <div className="dossier-col">
              <h3>
                <AlertCircle size={16} className="text-cyan" /> Incident Breakdown
              </h3>
              <table className="dossier-table">
                <tbody>
                  <tr>
                    <td>Incident ID:</td>
                    <td className="font-mono">{dossier?.incident_id || 'NTRO-ASOSS-LIVE-SCAN'}</td>
                  </tr>
                  <tr>
                    <td>Detection Timestamp:</td>
                    <td className="font-mono">{dossier?.detection_timestamp || 'N/A'}</td>
                  </tr>
                  <tr>
                    <td>Satellite Sensor:</td>
                    <td className="font-mono">{dossier?.sensor || 'Sentinel-1 C-SAR'}</td>
                  </tr>
                  <tr>
                    <td>Detection Centroid:</td>
                    <td className="font-mono">{dossier?.centroid || 'N/A'}</td>
                  </tr>
                  <tr>
                    <td>Slick Area:</td>
                    <td className="font-mono text-cyan">{dossier?.slick_area || 'N/A'}</td>
                  </tr>
                  <tr>
                    <td>Spill Volume:</td>
                    <td className="font-mono text-crimson">{dossier?.spill_volume || 'N/A'}</td>
                  </tr>
                  <tr>
                    <td>Hindcast Origin:</td>
                    <td className="font-mono text-amber">{dossier?.origin_point || 'N/A'}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="dossier-col" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <ConfidenceDonut score={score} />
              <div style={{ width: '100%' }}>
                <h3 style={{ marginBottom: '8px' }}>
                  <Ship size={16} className="text-crimson" /> Prime Suspect
                </h3>
                <table className="dossier-table">
                  <tbody>
                    <tr>
                      <td>Vessel Name:</td>
                      <td>
                        <strong className="text-crimson">{dossier?.vessel_name || 'Awaiting Target'}</strong>
                      </td>
                    </tr>
                    <tr>
                      <td>IMO / MMSI:</td>
                      <td className="font-mono">{dossier?.vessel_imo || 'N/A'}</td>
                    </tr>
                    <tr>
                      <td>Type &amp; Flag:</td>
                      <td>{dossier?.vessel_type_flag || 'N/A'}</td>
                    </tr>
                    <tr>
                      <td>Dimensions:</td>
                      <td className="font-mono">{dossier?.vessel_dimensions || 'N/A'}</td>
                    </tr>
                    <tr>
                      <td>Draught &amp; Dest:</td>
                      <td className="font-mono">{dossier?.current_draught || 'N/A'}</td>
                    </tr>
                    <tr>
                      <td>CPA Distance:</td>
                      <td className="font-mono text-amber">{dossier?.distance_at_origin || 'N/A'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Dynamic AIS Gap Timeline */}
          {hasAisGap && (
            <div className="dossier-section">
              <h3>
                <WifiOff size={16} className="text-crimson" /> AIS Transponder Gap / Dark Ship Analysis
              </h3>
              <div
                style={{
                  background: 'rgba(244, 63, 94, 0.06)',
                  border: '1px solid rgba(244, 63, 94, 0.25)',
                  borderRadius: '8px',
                  padding: '12px',
                }}
              >
                {gapEvents.length > 0 ? (
                  <div className="ais-timeline">
                    {gapEvents.map((ev, idx) => {
                      const dotColor =
                        ev.severity === 'CRITICAL'
                          ? 'var(--color-crimson)'
                          : ev.severity === 'WARNING'
                            ? 'var(--color-amber)'
                            : 'var(--color-emerald)';
                      return (
                        <div className="ais-timeline-item" key={idx}>
                          <div className="ais-timeline-dot" style={{ background: dotColor }} />
                          <div>
                            <span className="font-mono" style={{ color: dotColor, fontWeight: 700 }}>
                              {ev.timestamp_utc}
                            </span>
                            <span
                              style={{
                                marginLeft: '8px',
                                color:
                                  ev.severity === 'CRITICAL'
                                    ? 'var(--color-crimson)'
                                    : 'var(--text-secondary)',
                                fontSize: '0.72rem',
                                fontWeight: ev.severity === 'CRITICAL' ? 600 : 400,
                              }}
                            >
                              {ev.detail}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="font-mono text-crimson" style={{ fontSize: '0.74rem' }}>
                    {dossier?.ais_gap_window}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Scoring Formula */}
          <div className="dossier-section">
            <h3>
              <Cpu size={16} className="text-emerald" /> Suspect Scoring Formula Breakdown
            </h3>
            <div className="formula-box font-mono">{dossier?.formula_breakdown}</div>
          </div>

          {/* Legal Certification */}
          <div className="dossier-section">
            <h3>
              <FileCheck size={16} className="text-cyan" /> Legal Chain of Custody Certification
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.74rem', lineHeight: 1.6 }}>
              {dossier?.chain_of_custody}
            </p>
            {dossier?.evidence_hash && (
              <div
                className="font-mono"
                style={{
                  marginTop: '6px',
                  fontSize: '0.66rem',
                  color: 'var(--color-emerald)',
                  background: 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  wordBreak: 'break-all',
                }}
              >
                SHA-256: {dossier.evidence_hash}
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer no-print">
          <button className="btn btn-outline" onClick={onClose}>
            Close Window
          </button>
          <button className="btn btn-crimson" onClick={() => window.print()} id="btn-print-dossier">
            <Printer size={16} /> Print Official Forensic Report PDF
          </button>
        </div>
      </div>
    </div>
  );
};
