import React, { useState, useEffect } from 'react';
import { Waves, Satellite, Radio, AlertTriangle, Network, Crosshair, FileCheck2 } from 'lucide-react';

interface HeaderProps {
  onOpenApiModal: () => void;
  onOpenDossierModal: () => void;
  onRecenterMap: () => void;
  alertCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenApiModal,
  onOpenDossierModal,
  onRecenterMap,
  alertCount = 2
}) => {
  const [utcTime, setUtcTime] = useState<string>('');

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const h = String(now.getUTCHours()).padStart(2, '0');
      const m = String(now.getUTCMinutes()).padStart(2, '0');
      const s = String(now.getUTCSeconds()).padStart(2, '0');
      setUtcTime(`${h}:${m}:${s} UTC`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="top-header">
      {/* Brand */}
      <div className="brand-badge">
        <div className="logo-icon">
          <Waves size={19} />
        </div>
        <div className="brand-text">
          <h1>
            ASOSS <span className="badge-ntro">NTRO</span>
          </h1>
          <p className="subtitle">Autonomous Satellite Oil Spill Sentinel &amp; AIS Correlation Engine</p>
        </div>
      </div>

      {/* Metrics */}
      <div className="header-metrics">
        <div className="metric-pill">
          <Satellite size={14} className="text-cyan" />
          <div>
            <span className="pill-label">Satellite</span>
            <span className="pill-val">Sentinel-1 SAR</span>
          </div>
        </div>

        <div className="metric-pill">
          <Radio size={14} className="text-emerald" />
          <div>
            <span className="pill-label">AIS Stream</span>
            <span className="pill-val text-emerald">142 Vessels Live</span>
          </div>
        </div>

        <div className="metric-pill alert-pill" style={{ position: 'relative' }}>
          <AlertTriangle size={14} className="text-crimson" />
          <div>
            <span className="pill-label">Alert Status</span>
            <span className="pill-val text-crimson">HIGH PROBABILITY</span>
          </div>
          <span className="alert-counter-badge">{alertCount}</span>
        </div>

        <div className="header-clock">{utcTime || '--:--:-- UTC'}</div>
      </div>

      {/* Actions */}
      <div className="header-actions">
        <button className="btn btn-outline btn-sm" onClick={onOpenApiModal} id="btn-api-modal">
          <Network size={13} className="text-cyan" /> APIs &amp; Feeds
        </button>
        <button className="btn btn-outline btn-sm" onClick={onRecenterMap} id="btn-recenter">
          <Crosshair size={13} /> Recenter
        </button>
        <button className="btn btn-primary btn-sm" onClick={onOpenDossierModal} id="btn-dossier">
          <FileCheck2 size={13} /> Export Dossier
        </button>
      </div>
    </header>
  );
};
