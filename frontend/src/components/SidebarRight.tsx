import React from 'react';
import {
  Activity,
  CheckCircle2,
  FileText,
  KeyRound,
  Play,
  Radio,
  ShieldAlert,
  Ship,
  WifiOff,
} from 'lucide-react';
import { AISVesselTrack } from '../types/asoss';

interface SidebarRightProps {
  vessels: AISVesselTrack[];
  selectedVesselId: string;
  onSelectVessel: (vesselId: string) => void;
  onOpenDossier: () => void;
  onOpenApiModal?: () => void;
  onStartReplay?: () => void;
  onConnectKeylessAIS?: () => void;
  telemetryMode?: string;
}

function getScoreColor(score: number): string {
  if (score >= 80) return 'var(--color-crimson)';
  if (score >= 50) return 'var(--color-amber)';
  return 'var(--color-emerald)';
}

function getRiskBadgeClass(risk?: string): string {
  if (!risk || risk === 'CRITICAL') return 'badge-crimson';
  if (risk === 'HIGH' || risk === 'MEDIUM') return 'badge-amber';
  return 'badge-emerald';
}

const ScoreRing: React.FC<{ score: number; color: string }> = ({ score, color }) => {
  const r = 34;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  return (
    <div className="score-ring-container">
      <div className="score-ring">
        <svg width="80" height="80" viewBox="0 0 80 80">
          <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 0.8s ease', filter: `drop-shadow(0 0 5px ${color})` }}
          />
        </svg>
        <div className="score-ring-value">
          <span style={{ fontSize: '1.05rem', fontWeight: 800, color, fontFamily: 'var(--font-mono)', lineHeight: 1 }}>
            {score.toFixed(1)}
          </span>
          <span
            style={{
              fontSize: '0.5rem',
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              marginTop: '2px',
            }}
          >
            score %
          </span>
        </div>
      </div>
    </div>
  );
};

export const SidebarRight: React.FC<SidebarRightProps> = ({
  vessels,
  selectedVesselId,
  onSelectVessel,
  onOpenDossier,
  onOpenApiModal,
  onStartReplay,
  onConnectKeylessAIS,
  telemetryMode = 'STANDBY',
}) => {
  const topVessel = vessels.find((v) => v.id === selectedVesselId) || vessels[0];
  const scoreColor = topVessel ? getScoreColor(topVessel.score) : 'var(--color-crimson)';
  const sogHistory = topVessel?.sog_history && topVessel.sog_history.length > 0 ? topVessel.sog_history : [];
  const maxSog = Math.max(18, ...sogHistory, 1);

  return (
    <aside className="sidebar right-sidebar">
      {/* ── Suspect Leaderboard ── */}
      <div className="card highlight-crimson">
        <div className="card-header">
          <h3>
            <ShieldAlert size={13} className="text-crimson" /> Real-Time Suspects ({vessels.length})
          </h3>
          <span className={`badge ${telemetryMode === 'REPLAY' ? 'badge-amber' : 'badge-cyan'}`}>
            {telemetryMode === 'REPLAY' ? 'REPLAY' : 'LIVE AIS'}
          </span>
        </div>
        <div className="card-body" style={{ maxHeight: '220px', overflowY: 'auto', paddingRight: '6px' }}>
          {vessels.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {vessels.map((v) => (
                <div
                  key={v.id}
                  className={`suspect-item ${v.id === selectedVesselId ? 'selected' : ''}`}
                  onClick={() => onSelectVessel(v.id)}
                  id={`vessel-item-${v.id}`}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '2px', flexWrap: 'wrap' }}>
                      <span style={{ color: v.color, fontWeight: 800, fontSize: '0.76rem', whiteSpace: 'nowrap' }}>{v.name}</span>
                      {v.ais_gap_flag && (
                        <span className="ais-gap-badge">
                          <WifiOff size={8} /> DARK
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.63rem', color: 'var(--text-muted)', marginBottom: '2px' }}>
                      {v.type} · {v.flag}
                    </div>
                    <div className="font-mono" style={{ fontSize: '0.6rem', color: 'var(--text-dim)' }}>
                      ⊙ {v.dist_at_origin} · {v.sog_knots?.toFixed(1) ?? '0.0'} kn
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '6px' }}>
                    <div className="font-mono" style={{ color: getScoreColor(v.score), fontWeight: 800, fontSize: '0.92rem', lineHeight: 1 }}>
                      {v.score}%
                    </div>
                    <div style={{ fontSize: '0.58rem', color: 'var(--text-muted)', margin: '2px 0' }}>Rank #{v.rank}</div>
                    <span className={`badge ${getRiskBadgeClass(v.risk_level)}`}>{v.risk_level || 'LOW'}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                padding: '14px 8px',
                gap: '8px',
                color: 'var(--text-muted)',
              }}
            >
              <Radio size={22} className="text-cyan spinning" />
              <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-primary)' }}>AIS Scanner Standby</div>
              <div style={{ fontSize: '0.62rem', lineHeight: 1.4, color: 'var(--text-muted)' }}>
                Zero dummy vessels. Connect <code className="font-mono text-cyan">AISStream.io</code> for live ocean traffic or stream an incident replay.
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                {onConnectKeylessAIS && (
                  <button
                    className="btn btn-primary btn-sm"
                    style={{ fontSize: '0.62rem', padding: '4px 8px', gap: '4px', width: '100%' }}
                    onClick={onConnectKeylessAIS}
                    id="btn-sidebar-keyless-ais"
                  >
                    <Radio size={11} /> Live Keyless AIS (No Key Needed)
                  </button>
                )}
                {onOpenApiModal && (
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ fontSize: '0.62rem', padding: '4px 8px', gap: '4px' }}
                    onClick={onOpenApiModal}
                  >
                    <KeyRound size={11} /> API Key
                  </button>
                )}
                {onStartReplay && (
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ fontSize: '0.62rem', padding: '4px 8px', gap: '4px' }}
                    onClick={onStartReplay}
                    id="btn-sidebar-replay"
                  >
                    <Play size={11} /> Run Replay
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Top Culprit Telemetry ── */}
      <div className="card">
        <div className="card-header">
          <h3>
            <Activity size={13} className="text-cyan" /> Top Culprit Telemetry
          </h3>
          <span className="badge badge-emerald">{topVessel?.telemetry_source === 'REPLAY' ? 'REPLAY' : 'REAL-TIME'}</span>
        </div>
        <div className="card-body">
          {topVessel ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <Ship size={16} className="text-crimson" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {topVessel.name}
                  </div>
                  <div className="font-mono" style={{ fontSize: '0.61rem', color: 'var(--text-muted)' }}>
                    IMO {topVessel.imo} · MMSI {topVessel.mmsi}
                  </div>
                </div>
                {topVessel.ais_gap_flag && (
                  <span className="ais-gap-badge">
                    <WifiOff size={9} /> GAP
                  </span>
                )}
              </div>

              <ScoreRing score={topVessel.score} color={scoreColor} />

              {/* Real SOG Speed Profile Bar Chart */}
              <div style={{ background: 'rgba(0,0,0,0.28)', padding: '9px 10px', borderRadius: 'var(--radius-sm)', marginBottom: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                  <span style={{ fontSize: '0.58rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    SOG Profile ({sogHistory.length} pings)
                  </span>
                  <span className="font-mono text-cyan" style={{ fontSize: '0.66rem', fontWeight: 700 }}>
                    {topVessel.sog_knots?.toFixed(1) ?? '0.0'} kn
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '40px', marginBottom: '6px', paddingTop: '4px' }}>
                  {sogHistory.map((spd, idx) => {
                    const heightPct = Math.max(12, Math.min(100, (spd / maxSog) * 100));
                    const barColor = spd <= 5.5 && spd >= 0.5 ? 'var(--color-crimson)' : 'var(--color-cyan)';
                    return (
                      <div
                        key={idx}
                        className="speed-bar"
                        title={`Ping #${idx + 1}: ${spd.toFixed(1)} kn`}
                        style={{
                          flex: 1,
                          height: `${heightPct}%`,
                          background: barColor,
                          opacity: idx === sogHistory.length - 1 ? 1 : 0.78,
                        }}
                      />
                    );
                  })}
                </div>
                <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--color-amber)', marginBottom: '3px' }}>
                  {topVessel.speed_anomaly}
                </div>
                <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>
                  Pos:{' '}
                  <span className="font-mono text-secondary">
                    {topVessel.current_pos[0].toFixed(4)}°N, {topVessel.current_pos[1].toFixed(4)}°E
                  </span>
                </div>
              </div>

              {/* Static & Evidence bullets */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '10px' }}>
                <div style={{ display: 'flex', gap: '7px', alignItems: 'flex-start', fontSize: '0.68rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  <CheckCircle2 size={12} className="text-crimson" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>
                    Origin CPA: <strong>{topVessel.dist_at_origin}</strong> · Dest: <strong>{topVessel.destination || 'N/A'}</strong>
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '7px', alignItems: 'flex-start', fontSize: '0.68rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  <CheckCircle2 size={12} className="text-crimson" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>
                    Hull: <strong>{topVessel.dimensions || 'Unknown'}</strong> · Draught: <strong>{topVessel.draught_m || 'N/A'}</strong>
                  </span>
                </div>
                {topVessel.ais_gap_flag && (
                  <div style={{ display: 'flex', gap: '7px', alignItems: 'flex-start', fontSize: '0.68rem', color: 'var(--color-crimson)', lineHeight: 1.4 }}>
                    <WifiOff size={12} className="text-crimson" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>Blackout: {topVessel.ais_gap_window}</span>
                  </div>
                )}
              </div>

              <button className="btn btn-full btn-crimson btn-sm" onClick={onOpenDossier} id="btn-open-dossier">
                <FileText size={13} /> Open Forensic Dossier
              </button>
            </>
          ) : (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.73rem', textAlign: 'center', padding: '18px 0', lineHeight: 1.5 }}>
              <Ship size={20} className="text-dim" style={{ margin: '0 auto 6px' }} />
              <div>Awaiting live suspect correlation.</div>
              <div style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '3px' }}>
                Ships entering the incident bounding box will be ranked automatically in real time.
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
