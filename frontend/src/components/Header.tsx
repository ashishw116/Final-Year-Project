import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  FileCheck2,
  Network,
  Radio,
  Satellite,
  Waves,
} from 'lucide-react';

interface HeaderProps {
  onOpenApiModal: () => void;
  onOpenDossierModal: () => void;
  onOpenAlertsModal: () => void;
  onRecenterMap: () => void;
  alertCount?: number;
  vesselsTracked?: number;
  isStreamConnected?: boolean;
  telemetryMode?: string;
  wsConnected?: boolean;
  spillDetected?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenApiModal,
  onOpenDossierModal,
  onOpenAlertsModal,
  onRecenterMap,
  alertCount = 0,
  vesselsTracked = 0,
  isStreamConnected = false,
  telemetryMode = 'STANDBY',
  wsConnected = false,
  spillDetected = false,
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

  const streamLabel =
    telemetryMode === 'REPLAY'
      ? `${vesselsTracked} Replay Targets`
      : vesselsTracked > 0
        ? `${vesselsTracked} Vessels Live`
        : isStreamConnected
          ? 'Stream Active (0 Targets)'
          : 'Scanner Standby';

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
          <p className="subtitle">
            Autonomous Satellite Oil Spill Sentinel &amp; Real-Time AIS Attribution Engine
          </p>
        </div>
      </div>

      {/* Metrics */}
      <div className="header-metrics">
        <div className="metric-pill">
          <Satellite size={14} className="text-cyan" />
          <div>
            <span className="pill-label">Satellite</span>
            <span className="pill-val">Sentinel-1 C-SAR</span>
          </div>
        </div>

        <div
          className="metric-pill"
          onClick={onOpenApiModal}
          style={{ cursor: 'pointer' }}
          title="Configure Live AIS Stream or Incident Replay"
        >
          <Radio
            size={14}
            className={
              telemetryMode === 'REPLAY'
                ? 'text-cyan'
                : isStreamConnected
                  ? 'text-emerald'
                  : 'text-amber'
            }
          />
          <div>
            <span className="pill-label">
              AIS Stream {wsConnected ? '· WS' : ''}
            </span>
            <span
              className={`pill-val ${
                telemetryMode === 'REPLAY'
                  ? 'text-cyan'
                  : isStreamConnected
                    ? 'text-emerald'
                    : 'text-amber'
              }`}
            >
              {streamLabel}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="metric-pill alert-pill"
          onClick={onOpenAlertsModal}
          style={{ position: 'relative', cursor: 'pointer', fontFamily: 'inherit' }}
          title="View Live Maritime Intelligence Alerts"
          id="btn-alerts-modal"
        >
          <AlertTriangle size={14} className="text-crimson" />
          <div style={{ textAlign: 'left' }}>
            <span className="pill-label">Live Alerts</span>
            <span className={`pill-val ${spillDetected || alertCount > 0 ? 'text-crimson' : 'text-emerald'}`}>
              {spillDetected ? 'SPILL DETECTED' : alertCount > 0 ? 'ACTIVE THREATS' : 'CLEAN OCEAN'}
            </span>
          </div>
          <span className="alert-counter-badge">{alertCount}</span>
        </button>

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
