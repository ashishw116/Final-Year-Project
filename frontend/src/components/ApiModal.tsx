import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  KeyRound,
  Network,
  Play,
  Radio,
  RefreshCw,
  Satellite,
  Square,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { ASOSSAPI } from '../services/api';
import { AISStreamStatus, MetOceanData } from '../types/asoss';

interface ApiModalProps {
  isOpen: boolean;
  onClose: () => void;
  metOcean?: MetOceanData | null;
  originPoint?: [number, number];
  onStatusUpdated?: (status: AISStreamStatus) => void;
  onConnectKeylessAIS?: () => void;
}

export const ApiModal: React.FC<ApiModalProps> = ({
  isOpen,
  onClose,
  metOcean,
  originPoint,
  onStatusUpdated,
  onConnectKeylessAIS,
}) => {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isReplayLoading, setIsReplayLoading] = useState(false);
  const [streamStatus, setStreamStatus] = useState<AISStreamStatus>({
    status: 'STANDBY',
    connected: false,
    api_key_configured: false,
    messages_received: 0,
    vessels_tracked: 0,
    last_ping_utc: 'Awaiting Transponder Pings',
    bounding_box: [
      [17.4, 70.9],
      [20.4, 74.1],
    ],
    endpoint: 'wss://stream.aisstream.io/v0/stream',
    mode: 'STANDBY',
  });
  const [connectMsg, setConnectMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadStatus();
    }
  }, [isOpen]);

  const loadStatus = async () => {
    try {
      const data = await ASOSSAPI.getAISStreamStatus();
      setStreamStatus(data);
      onStatusUpdated?.(data);
    } catch (e) {
      console.warn('Could not load stream status');
    }
  };

  const handleConnectStream = async () => {
    if (!apiKeyInput.trim()) {
      setConnectMsg('Please enter a valid AISStream.io API key.');
      return;
    }
    setIsConnecting(true);
    setConnectMsg(null);
    try {
      const res = await ASOSSAPI.connectAISStream(apiKeyInput.trim());
      setStreamStatus(res);
      onStatusUpdated?.(res);
      setConnectMsg('✓ Live WebSocket initiated! Streaming ship telemetry from AISStream.io...');
    } catch (e) {
      setConnectMsg('Failed to connect to AISStream. Please verify key.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleToggleReplay = async () => {
    setIsReplayLoading(true);
    setConnectMsg(null);
    try {
      const res =
        streamStatus.mode === 'REPLAY'
          ? await ASOSSAPI.stopAISReplay()
          : await ASOSSAPI.startAISReplay(originPoint?.[0], originPoint?.[1]);
      setStreamStatus(res);
      onStatusUpdated?.(res);
      setConnectMsg(
        res.mode === 'REPLAY'
          ? '✓ Real-time incident AIS replay stream started for active origin window.'
          : 'Replay stream stopped and cleared.'
      );
    } catch (e) {
      setConnectMsg('Failed to toggle replay stream.');
    } finally {
      setIsReplayLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay active"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title">
            <Network size={20} className="text-cyan" />
            <h2>REAL-TIME DATA STREAM INTEGRATION MATRIX</h2>
            <span className="badge badge-emerald">LIVE PIPELINE</span>
          </div>
          <button className="btn-icon" onClick={onClose} id="btn-close-api-modal">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {/* Top 2 Cards: SAR and AIS */}
          <div className="dossier-grid">
            <div className="dossier-col">
              <h3>
                <Satellite size={16} className="text-cyan" /> 1. Copernicus Data Space (CDSE)
              </h3>
              <table className="dossier-table">
                <tbody>
                  <tr>
                    <td>Protocol:</td>
                    <td className="font-mono text-cyan">OData v4 REST Catalogue</td>
                  </tr>
                  <tr>
                    <td>Endpoint:</td>
                    <td className="font-mono" style={{ fontSize: '0.62rem' }}>
                      catalogue.dataspace.copernicus.eu/odata/v1
                    </td>
                  </tr>
                  <tr>
                    <td>Products:</td>
                    <td className="font-mono">Sentinel-1 GRD IW Dual-Pol VV+VH</td>
                  </tr>
                  <tr>
                    <td>Status:</td>
                    <td>
                      <span className="badge badge-emerald">LIVE ACTIVE</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div
              className="dossier-col"
              style={{
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderRadius: '8px',
                padding: '12px',
                background: 'rgba(16, 185, 129, 0.03)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px',
                  gap: '6px',
                }}
              >
                <h3 style={{ margin: 0, border: 'none', padding: 0 }}>
                  <Radio size={16} className="text-emerald" /> 2. AIS Telemetry Feed
                </h3>
                <span
                  className={`badge ${
                    streamStatus.mode === 'REPLAY'
                      ? 'badge-cyan'
                      : streamStatus.connected
                        ? 'badge-emerald'
                        : 'badge-amber'
                  }`}
                >
                  {streamStatus.status}
                </span>
              </div>
              <table className="dossier-table">
                <tbody>
                  <tr>
                    <td>Endpoint:</td>
                    <td className="font-mono text-emerald" style={{ fontSize: '0.62rem' }}>
                      {streamStatus.endpoint}
                    </td>
                  </tr>
                  <tr>
                    <td>Bounding Box:</td>
                    <td className="font-mono" style={{ fontSize: '0.62rem' }}>
                      [{streamStatus.bounding_box?.[0]?.join(', ')}] → [{streamStatus.bounding_box?.[1]?.join(', ')}]
                    </td>
                  </tr>
                  <tr>
                    <td>Messages:</td>
                    <td className="font-mono">
                      <strong className="text-emerald">{streamStatus.messages_received.toLocaleString()}</strong> pings
                    </td>
                  </tr>
                  <tr>
                    <td>Vessels:</td>
                    <td className="font-mono">
                      <strong className="text-cyan">{streamStatus.vessels_tracked}</strong> tracked in AOI
                    </td>
                  </tr>
                  <tr>
                    <td>Last Ping:</td>
                    <td className="font-mono text-muted">{streamStatus.last_ping_utc || 'Awaiting live stream'}</td>
                  </tr>
                </tbody>
              </table>

              {/* API Key Connection Box */}
              <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--border-color)' }}>
                <label
                  style={{
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.6px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    marginBottom: '5px',
                  }}
                >
                  <KeyRound size={12} className="text-amber" /> Connect AISStream.io API Key
                  <a
                    href="https://aisstream.io"
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      marginLeft: 'auto',
                      color: 'var(--color-cyan)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      textDecoration: 'none',
                    }}
                  >
                    Free Key <ExternalLink size={10} />
                  </a>
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="password"
                    placeholder="Paste AISStream API Key..."
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    style={{
                      flex: 1,
                      background: 'rgba(0,0,0,0.4)',
                      border: '1px solid var(--border-bright)',
                      borderRadius: '5px',
                      padding: '5px 8px',
                      fontSize: '0.68rem',
                      color: '#fff',
                      fontFamily: 'var(--font-mono)',
                    }}
                  />
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={handleConnectStream}
                    disabled={isConnecting}
                    style={{ fontSize: '0.65rem' }}
                  >
                    <RefreshCw size={11} className={isConnecting ? 'spinning' : ''} />
                    {isConnecting ? 'Connecting...' : 'Connect Live'}
                  </button>
                </div>

                {/* Keyless Live AIS + Offline Replay */}
                <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {onConnectKeylessAIS && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>
                        No AISStream key? Use free keyless government AIS (Baltic):
                      </span>
                      <button
                        className={`btn btn-sm ${streamStatus.mode === 'DIGITRAFFIC_LIVE' ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() => {
                          onConnectKeylessAIS();
                          setConnectMsg('✓ Switched to Digitraffic Keyless Live AIS (Gulf of Finland / Baltic Sea).');
                        }}
                        style={{ fontSize: '0.62rem' }}
                        id="btn-modal-keyless-ais"
                      >
                        <Radio size={10} /> Live Keyless AIS
                      </button>
                    </div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>
                      Offline demo? Stream timestamped incident AIS replay:
                    </span>
                    <button
                      className={`btn btn-sm ${streamStatus.mode === 'REPLAY' ? 'btn-crimson' : 'btn-outline'}`}
                      onClick={handleToggleReplay}
                      disabled={isReplayLoading}
                      style={{ fontSize: '0.62rem' }}
                      id="btn-toggle-replay"
                    >
                      {streamStatus.mode === 'REPLAY' ? (
                        <>
                          <Square size={10} /> Stop Replay
                        </>
                      ) : (
                        <>
                          <Play size={10} /> Start Replay
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {streamStatus.error_message && (
                  <div style={{ fontSize: '0.64rem', color: 'var(--color-crimson)', marginTop: '5px' }}>
                    Stream error: {streamStatus.error_message}
                  </div>
                )}
                {connectMsg && (
                  <div
                    style={{
                      fontSize: '0.65rem',
                      color: connectMsg.startsWith('✓') ? 'var(--color-emerald)' : 'var(--color-amber)',
                      marginTop: '5px',
                    }}
                  >
                    {connectMsg}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom 2 Cards: Open-Meteo Marine & Atmosphere */}
          <div className="dossier-grid" style={{ marginTop: '12px' }}>
            <div className="dossier-col">
              <h3>
                <Waves size={16} className="text-cyan" /> 3. Open-Meteo Marine API
              </h3>
              <table className="dossier-table">
                <tbody>
                  <tr>
                    <td>Protocol:</td>
                    <td className="font-mono text-cyan">REST JSON Hourly Marine Model</td>
                  </tr>
                  <tr>
                    <td>Endpoint:</td>
                    <td className="font-mono" style={{ fontSize: '0.62rem' }}>
                      marine-api.open-meteo.com/v1/marine
                    </td>
                  </tr>
                  <tr>
                    <td>Live Reading:</td>
                    <td className="font-mono text-cyan">
                      {metOcean
                        ? `${metOcean.ocean_current_velocity_knots.toFixed(2)} kn @ ${metOcean.ocean_current_direction_deg}° (Wave ${metOcean.wave_height_m ?? 1.1}m)`
                        : 'Pending'}
                    </td>
                  </tr>
                  <tr>
                    <td>Status:</td>
                    <td>
                      <span className={`badge ${metOcean?.is_live === false ? 'badge-amber' : 'badge-emerald'}`}>
                        {metOcean?.is_live === false ? 'FALLBACK' : 'LIVE ACTIVE'}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="dossier-col">
              <h3>
                <Wind size={16} className="text-amber" /> 4. Open-Meteo 10m Wind API
              </h3>
              <table className="dossier-table">
                <tbody>
                  <tr>
                    <td>Protocol:</td>
                    <td className="font-mono text-amber">ERA5 Hourly Surface Wind API</td>
                  </tr>
                  <tr>
                    <td>Endpoint:</td>
                    <td className="font-mono" style={{ fontSize: '0.62rem' }}>
                      api.open-meteo.com/v1/forecast
                    </td>
                  </tr>
                  <tr>
                    <td>Live Reading:</td>
                    <td className="font-mono text-amber">
                      {metOcean
                        ? `${metOcean.wind_speed_knots.toFixed(1)} kn @ ${metOcean.wind_direction_deg}°`
                        : 'Pending'}
                    </td>
                  </tr>
                  <tr>
                    <td>Status:</td>
                    <td>
                      <span className={`badge ${metOcean?.is_live === false ? 'badge-amber' : 'badge-emerald'}`}>
                        {metOcean?.is_live === false ? 'FALLBACK' : 'LIVE ACTIVE'}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline btn-sm" onClick={onClose}>
            Close Window
          </button>
        </div>
      </div>
    </div>
  );
};
