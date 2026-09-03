import React from 'react';
import { Waves, Satellite, Radio, AlertTriangle, Network, Crosshair, FileCheck2 } from 'lucide-react';

interface HeaderProps {
  onOpenApiModal: () => void;
  onOpenDossierModal: () => void;
  onRecenterMap: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenApiModal, onOpenDossierModal, onRecenterMap }) => {
  return (
    <header className="top-header">
      <div className="brand-badge">
        <div className="logo-icon">
          <Waves size={22} />
        </div>
        <div className="brand-text">
          <h1>ASOSS <span className="badge-ntro">NTRO COMMAND</span></h1>
          <p className="subtitle">Autonomous Satellite Oil Spill Sentinel & AIS Vessel Correlation Engine</p>
        </div>
      </div>

      <div className="header-metrics">
        <div className="metric-pill">
          <Satellite size={18} className="text-cyan" />
          <div>
            <span className="pill-label">Satellite Feed</span>
            <span className="pill-val">Sentinel-1 C-SAR</span>
          </div>
        </div>

        <div className="metric-pill">
          <Radio size={18} className="text-emerald" />
          <div>
            <span className="pill-label">AIS Stream</span>
            <span className="pill-val">Active (142 Vessels)</span>
          </div>
        </div>

        <div className="metric-pill alert-pill">
          <AlertTriangle size={18} className="text-crimson" />
          <div>
            <span className="pill-label">Alert Status</span>
            <span className="pill-val text-crimson">HIGH PROBABILITY</span>
          </div>
        </div>
      </div>

      <div className="header-actions">
        <button className="btn btn-outline" onClick={onOpenApiModal}>
          <Network size={16} className="text-cyan" /> Live APIs & Data Feeds
        </button>
        <button className="btn btn-outline" onClick={onRecenterMap}>
          <Crosshair size={16} /> Recenter Map
        </button>
        <button className="btn btn-primary" onClick={onOpenDossierModal}>
          <FileCheck2 size={16} /> Export NTRO Forensic Dossier
        </button>
      </div>
    </header>
  );
};
