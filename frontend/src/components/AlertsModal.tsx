import React from 'react';
import { AlertTriangle, Bell, Clock, ShieldAlert, X } from 'lucide-react';
import { LiveAlert } from '../types/asoss';

interface AlertsModalProps {
  isOpen: boolean;
  onClose: () => void;
  alerts: LiveAlert[];
}

function getSeverityBadge(severity: string): string {
  if (severity === 'CRITICAL') return 'badge-crimson';
  if (severity === 'HIGH') return 'badge-amber';
  if (severity === 'MEDIUM') return 'badge-cyan';
  return 'badge-emerald';
}

export const AlertsModal: React.FC<AlertsModalProps> = ({ isOpen, onClose, alerts }) => {
  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card" style={{ width: '720px' }}>
        <div className="modal-header">
          <div className="modal-title">
            <Bell size={18} className="text-crimson" />
            <h2>LIVE MARITIME INTELLIGENCE ALERT FEED</h2>
            <span className="badge badge-crimson">{alerts.length} EVENTS</span>
          </div>
          <button className="btn-icon" onClick={onClose} id="btn-close-alerts-modal">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ gap: '10px' }}>
          {alerts.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0', fontSize: '0.78rem' }}>
              No active maritime intelligence alerts at this moment.
            </div>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                style={{
                  background: 'rgba(0,0,0,0.32)',
                  border: '1px solid var(--border-bright)',
                  borderLeft: `3px solid ${
                    alert.severity === 'CRITICAL'
                      ? 'var(--color-crimson)'
                      : alert.severity === 'HIGH'
                        ? 'var(--color-amber)'
                        : alert.severity === 'MEDIUM'
                          ? 'var(--color-cyan)'
                          : 'var(--color-emerald)'
                  }`,
                  borderRadius: '8px',
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    {alert.severity === 'CRITICAL' ? (
                      <ShieldAlert size={14} className="text-crimson" />
                    ) : (
                      <AlertTriangle size={14} className="text-amber" />
                    )}
                    <span className="font-mono" style={{ fontSize: '0.7rem', fontWeight: 800 }}>
                      {alert.type}
                    </span>
                    <span className={`badge ${getSeverityBadge(alert.severity)}`}>{alert.severity}</span>
                  </div>
                  <span
                    className="font-mono text-muted"
                    style={{ fontSize: '0.62rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Clock size={11} /> {alert.timestamp}
                  </span>
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {alert.message}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline btn-sm" onClick={onClose}>
            Close Feed
          </button>
        </div>
      </div>
    </div>
  );
};
