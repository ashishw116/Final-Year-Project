import React from 'react';
import { Waves, Satellite, Radio, AlertTriangle, Network, Crosshair, FileCheck2 } from 'lucide-react';

interface HeaderProps {
  onOpenApiModal: () => void;
  onOpenDossierModal: () => void;
  onRecenterMap: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenApiModal, onOpenDossierModal, onRecenterMap }) => {
  return (
    <header class="top-header">
      <div class="brand-badge">
        <div class="logo-icon">
          <Waves size={22} />
        </div>
        <div class="brand-text">
          <h1>ASOSS <span class="badge-ntro">NTRO COMMAND</span></h1>
          <p class="subtitle">Autonomous Satellite Oil Spill Sentinel & AIS Vessel Correlation Engine</p>
        </div>
      </div>

      <div class="header-metrics">
        <div class="metric-pill">
          <Satellite size={18} class="text-cyan" />
          <div>
            <span class="pill-label">Satellite Feed</span>
            <span class="pill-val">Sentinel-1 C-SAR</span>
          </div>
        </div>

        <div class="metric-pill">
          <Radio size={18} class="text-emerald" />
          <div>
            <span class="pill-label">AIS Stream</span>
            <span class="pill-val">Active (142 Vessels)</span>
          </div>
        </div>

        <div class="metric-pill alert-pill">
          <AlertTriangle size={18} class="text-crimson" />
          <div>
            <span class="pill-label">Alert Status</span>
            <span class="pill-val text-crimson">HIGH PROBABILITY</span>
          </div>
        </div>
      </div>

      <div class="header-actions">
        <button class="btn btn-outline" onClick={onOpenApiModal}>
          <Network size={16} class="text-cyan" /> Live APIs & Data Feeds
        </button>
        <button class="btn btn-outline" onClick={onRecenterMap}>
          <Crosshair size={16} /> Recenter Map
        </button>
        <button class="btn btn-primary" onClick={onOpenDossierModal}>
          <FileCheck2 size={16} /> Export NTRO Forensic Dossier
        </button>
      </div>
    </header>
  );
};
