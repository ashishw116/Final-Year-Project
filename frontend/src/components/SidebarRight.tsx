import React from 'react';
import { ShieldAlert, Activity, Ship, CheckCircle2, FileText } from 'lucide-react';
import { AISVesselTrack } from '../types/asoss';

interface SidebarRightProps {
  vessels: AISVesselTrack[];
  selectedVesselId: string;
  onSelectVessel: (vesselId: string) => void;
  onOpenDossier: () => void;
}

export const SidebarRight: React.FC<SidebarRightProps> = ({
  vessels,
  selectedVesselId,
  onSelectVessel,
  onOpenDossier
}) => {
  const topVessel = vessels.find(v => v.id === selectedVesselId) || vessels[0];

  return (
    <aside className="sidebar right-sidebar">
      {/* Suspect Leaderboard */}
      <div className="card panel-card highlight-crimson">
        <div className="card-header">
          <h3><ShieldAlert size={16} className="text-crimson" /> Suspect Vessel Ranking Matrix</h3>
          <span className="badge badge-crimson">AIS Spatiotemporal Match</span>
        </div>
        <div className="card-body">
          <div className="suspect-list" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {vessels.map(v => (
              <div
                key={v.id}
                onClick={() => onSelectVessel(v.id)}
                style={{
                  padding: '8px 10px',
                  borderRadius: '6px',
                  background: v.id === selectedVesselId ? 'rgba(244, 63, 94, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                  border: `1px solid ${v.id === selectedVesselId ? '#f43f5e' : 'var(--border-color)'}`,
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <div style={{ color: v.color, fontWeight: 700, fontSize: '0.8rem' }}>{v.name}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{v.type} | {v.flag}</div>
                  <div className="font-mono" style={{ fontSize: '0.65rem', color: '#94a3b8' }}>Prox: {v.dist_at_origin}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="font-mono" style={{ color: v.color, fontWeight: 800, fontSize: '0.9rem' }}>{v.score}%</div>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Rank #{v.rank}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Culprit Telemetry & Chart */}
      <div className="card panel-card">
        <div className="card-header">
          <h3><Activity size={16} className="text-cyan" /> Top Culprit Telemetry</h3>
        </div>
        <div className="card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <Ship size={20} className="text-crimson" />
              <div>
                <h4 style={{ fontSize: '0.85rem' }}>{topVessel?.name || 'MV Pacific Trader'}</h4>
                <span className="font-mono text-muted" style={{ fontSize: '0.7rem' }}>IMO: {topVessel?.imo || '9845210'} | {topVessel?.type}</span>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span className="font-mono text-crimson" style={{ fontSize: '1.1rem', fontWeight: 800 }}>{topVessel?.score || 94.2}%</span>
            </div>
          </div>

          <div style={{ background: 'rgba(0, 0, 0, 0.3)', padding: '10px', borderRadius: '6px', marginBottom: '12px', fontSize: '0.72rem' }}>
            <div style={{ fontWeight: 700, marginBottom: '6px', color: 'var(--text-secondary)' }}>Speed Over Ground (SOG) Drop Anomaly</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', height: '60px', gap: '8px', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px' }}>
              <div style={{ flex: 1, background: '#06b6d4', height: '85%', borderRadius: '2px', textAlign: 'center', fontSize: '0.6rem' }}>14.2k</div>
              <div style={{ flex: 1, background: '#06b6d4', height: '80%', borderRadius: '2px', textAlign: 'center', fontSize: '0.6rem' }}>13.8k</div>
              <div style={{ flex: 1, background: '#f43f5e', height: '25%', borderRadius: '2px', textAlign: 'center', fontSize: '0.6rem', fontWeight: 800 }}>3.1k</div>
              <div style={{ flex: 1, background: '#06b6d4', height: '75%', borderRadius: '2px', textAlign: 'center', fontSize: '0.6rem' }}>12.9k</div>
              <div style={{ flex: 1, background: '#06b6d4', height: '82%', borderRadius: '2px', textAlign: 'center', fontSize: '0.6rem' }}>14.0k</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.72rem', marginBottom: '12px' }}>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <CheckCircle2 size={14} className="text-crimson" />
              <span>Passed <strong>{topVessel?.dist_at_origin || '0.38 km'}</strong> from calculated origin point.</span>
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <CheckCircle2 size={14} className="text-crimson" />
              <span>{topVessel?.speed_anomaly || 'SOG dropped during origin window'}</span>
            </div>
          </div>

          <button className="btn btn-full btn-crimson" onClick={onOpenDossier}>
            <FileText size={16} /> Open Full Forensic Dossier
          </button>
        </div>
      </div>
    </aside>
  );
};
