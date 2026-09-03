import React from 'react';
import { ShieldAlert, X, AlertCircle, Ship, Cpu, FileCheck, Printer } from 'lucide-react';
import { DossierReport } from '../types/asoss';

interface DossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  dossier: DossierReport | null;
}

export const DossierModal: React.FC<DossierModalProps> = ({ isOpen, onClose, dossier }) => {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay active">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title">
            <ShieldAlert size={20} className="text-crimson" />
            <h2>NTRO MARITIME INCIDENT EVIDENCE DOSSIER</h2>
            <span className="badge badge-crimson">CONFIDENTIAL / RESTRICTED</span>
          </div>
          <button className="btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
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

            <div className="dossier-col">
              <h3><Ship size={16} className="text-crimson" /> Prime Suspect Vessel Specifications</h3>
              <table className="dossier-table">
                <tbody>
                  <tr><td>Vessel Name:</td><td><strong className="text-crimson">{dossier?.vessel_name || 'MV PACIFIC TRADER'}</strong></td></tr>
                  <tr><td>MMSI / IMO:</td><td className="font-mono">{dossier?.vessel_imo || '538009812 / IMO 9845210'}</td></tr>
                  <tr><td>Type & Flag:</td><td>{dossier?.vessel_type_flag || 'Oil Tanker | Marshall Islands 🇲🇭'}</td></tr>
                  <tr><td>Dimensions:</td><td className="font-mono">{dossier?.vessel_dimensions || '274 m / 48 m (Aframax Class)'}</td></tr>
                  <tr><td>Draught:</td><td className="font-mono">{dossier?.current_draught || '14.2 meters'}</td></tr>
                  <tr><td>Distance at Origin:</td><td className="font-mono text-crimson">{dossier?.distance_at_origin || '0.38 km (Direct Overlap)'}</td></tr>
                  <tr><td>Suspect Score:</td><td><strong className="text-crimson font-mono" style={{ fontSize: '1.1rem' }}>{dossier?.suspect_score || 94.2}% (CRITICAL)</strong></td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="dossier-section">
            <h3><Cpu size={16} className="text-emerald" /> Suspect Scoring Formula Breakdown</h3>
            <div className="formula-box font-mono">
              {dossier?.formula_breakdown || 'S_vessel = [ 0.40 * (1 - 0.38km / 10km) + 0.30 * (1 - 4min / 120min) + 0.20 * (1.0 Anomaly) + 0.10 * (1.0 Risk) ] × 100 = 94.2%'}
            </div>
          </div>

          <div className="dossier-section">
            <h3><FileCheck size={16} className="text-cyan" /> Legal Certification</h3>
            <p className="text-muted" style={{ fontSize: '0.75rem' }}>{dossier?.chain_of_custody || 'Verified autonomously by NTRO Satellite Sentinel Pipeline.'}</p>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Close Window</button>
          <button className="btn btn-crimson" onClick={() => window.print()}>
            <Printer size={16} /> Print Official Forensic Report PDF
          </button>
        </div>
      </div>
    </div>
  );
};
