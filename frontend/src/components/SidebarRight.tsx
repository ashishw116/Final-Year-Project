import React from 'react';
import { ShieldAlert, Activity, Ship, CheckCircle2, FileText, WifiOff } from 'lucide-react';
import { AISVesselTrack } from '../types/asoss';

interface SidebarRightProps {
  vessels: AISVesselTrack[];
  selectedVesselId: string;
  onSelectVessel: (vesselId: string) => void;
  onOpenDossier: () => void;
}

function getScoreColor(score: number): string {
  if (score >= 80) return 'var(--color-crimson)';
  if (score >= 50) return 'var(--color-amber)';
  return 'var(--color-emerald)';
}

function getRiskBadgeClass(risk?: string): string {
  if (!risk || risk === 'CRITICAL') return 'badge-crimson';
  if (risk === 'HIGH') return 'badge-amber';
  if (risk === 'MEDIUM') return 'badge-amber';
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
            cx="40" cy="40" r={r}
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
          <span style={{ fontSize: '1.05rem', fontWeight: 800, color, fontFamily: 'var(--font-mono)', lineHeight: 1 }}>{score.toFixed(1)}</span>
          <span style={{ fontSize: '0.5rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '2px' }}>score %</span>
        </div>
      </div>
    </div>
  );
};

export const SidebarRight: React.FC<SidebarRightProps> = ({
  vessels,
  selectedVesselId,
  onSelectVessel,
  onOpenDossier
}) => {
  const topVessel = vessels.find(v => v.id === selectedVesselId) || vessels[0];
  const scoreColor = topVessel ? getScoreColor(topVessel.score) : 'var(--color-crimson)';

  return (
    <aside className="sidebar right-sidebar">

      {/* ── Suspect Leaderboard ── */}
      <div className="card highlight-crimson">
        <div className="card-header">
          <h3><ShieldAlert size={13} className="text-crimson" /> Suspect Ranking ({vessels.length})</h3>
          <span className="badge badge-crimson">AIS Match</span>
        </div>
        <div className="card-body" style={{ maxHeight: '220px', overflowY: 'auto', paddingRight: '6px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {vessels.map(v => (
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
                  <div style={{ fontSize: '0.63rem', color: 'var(--text-muted)', marginBottom: '2px' }}>{v.type} · {v.flag}</div>
                  <div className="font-mono" style={{ fontSize: '0.6rem', color: 'var(--text-dim)' }}>⊙ {v.dist_at_origin}</div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '6px' }}>
                  <div className="font-mono" style={{ color: getScoreColor(v.score), fontWeight: 800, fontSize: '0.92rem', lineHeight: 1 }}>{v.score}%</div>
                  <div style={{ fontSize: '0.58rem', color: 'var(--text-muted)', margin: '2px 0' }}>Rank #{v.rank}</div>
                  <span className={`badge ${getRiskBadgeClass(v.risk_level)}`}>{v.risk_level || 'LOW'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Top Culprit Telemetry ── */}
      <div className="card">
        <div className="card-header">
          <h3><Activity size={13} className="text-cyan" /> Top Culprit Telemetry</h3>
        </div>
        <div className="card-body">
          {topVessel ? (
            <>
              {/* Vessel info row */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <Ship size={16} className="text-crimson" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{topVessel.name}</div>
                  <div className="font-mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>IMO {topVessel.imo} · {topVessel.type}</div>
                </div>
                {topVessel.ais_gap_flag && <span className="ais-gap-badge"><WifiOff size={9} /> GAP</span>}
              </div>

              {/* Score ring */}
              <ScoreRing score={topVessel.score} color={scoreColor} />

              {/* SOG chart */}
              <div style={{ background: 'rgba(0,0,0,0.28)', padding: '9px 10px', borderRadius: 'var(--radius-sm)', marginBottom: '8px' }}>
                <div style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '7px' }}>
                  SOG Anomaly Window
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', height: '44px', gap: '5px', borderBottom: '1px solid var(--border-color)', paddingBottom: '3px' }}>
                  {[
                    { h: '88%', v: '14.2k', ok: true  },
                    { h: '82%', v: '13.8k', ok: true  },
                    { h: '24%', v: '3.1k',  ok: false },
                    { h: '78%', v: '12.9k', ok: true  },
                    { h: '84%', v: '14.0k', ok: true  },
                  ].map((bar, i) => (
                    <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                      <div className="speed-bar" style={{
                        width: '100%',
                        height: bar.h,
                        background: bar.ok ? 'var(--color-cyan)' : 'var(--color-crimson)',
                        opacity: bar.ok ? 0.65 : 1,
                        borderRadius: '2px 2px 0 0',
                      }} />
                      <span style={{ fontSize: '0.5rem', marginTop: '2px', color: bar.ok ? 'var(--text-dim)' : 'var(--color-crimson)', fontWeight: bar.ok ? 500 : 800 }}>
                        {bar.v}
                      </span>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-around', fontSize: '0.52rem', color: 'var(--text-dim)', marginTop: '4px' }}>
                  {['T−2h', 'T−1h', 'T−0⚡', 'T+1h', 'T+2h'].map(t => <span key={t}>{t}</span>)}
                </div>
              </div>

              {/* Evidence bullets */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '10px' }}>
                <div style={{ display: 'flex', gap: '7px', alignItems: 'flex-start', fontSize: '0.69rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  <CheckCircle2 size={12} className="text-crimson" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>Passed <strong>{topVessel.dist_at_origin}</strong> from origin.</span>
                </div>
                <div style={{ display: 'flex', gap: '7px', alignItems: 'flex-start', fontSize: '0.69rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  <CheckCircle2 size={12} className="text-crimson" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{topVessel.speed_anomaly}</span>
                </div>
                {topVessel.ais_gap_flag && (
                  <div style={{ display: 'flex', gap: '7px', alignItems: 'flex-start', fontSize: '0.69rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    <WifiOff size={12} className="text-crimson" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>AIS Gap: <strong className="text-amber">{topVessel.ais_gap_window}</strong></span>
                  </div>
                )}
              </div>

              <button className="btn btn-full btn-crimson btn-sm" onClick={onOpenDossier} id="btn-open-dossier">
                <FileText size={13} /> Open Forensic Dossier
              </button>
            </>
          ) : (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.73rem', textAlign: 'center', padding: '18px 0' }}>
              No vessel data. Run AIS correlation.
            </div>
          )}
        </div>
      </div>

    </aside>
  );
};
