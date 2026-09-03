import React from 'react';
import { Network, X, Satellite, Radio, Waves, Wind } from 'lucide-react';

interface ApiModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ApiModal: React.FC<ApiModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay active">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title">
            <Network size={20} className="text-cyan" />
            <h2>LIVE API & DATA STREAM INTEGRATION MATRIX</h2>
            <span className="badge badge-cyan">CONNECTED</span>
          </div>
          <button className="btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="dossier-grid">
            <div className="dossier-col">
              <h3><Satellite size={16} className="text-cyan" /> 1. Copernicus Sentinel-1 API</h3>
              <table className="dossier-table">
                <tbody>
                  <tr><td>Protocol:</td><td className="font-mono text-cyan">OData / OpenSearch Process API</td></tr>
                  <tr><td>Endpoint:</td><td className="font-mono">https://sh.dataspace.copernicus.eu/api/v1/process</td></tr>
                  <tr><td>Stream:</td><td className="font-mono">Sentinel-1 GRD (IW Dual-Pol VV+VH)</td></tr>
                  <tr><td>Status:</td><td><span className="badge badge-emerald">ACTIVE (Latency 45ms)</span></td></tr>
                </tbody>
              </table>
            </div>

            <div className="dossier-col">
              <h3><Radio size={16} className="text-emerald" /> 2. AIS Transponder Stream API</h3>
              <table className="dossier-table">
                <tbody>
                  <tr><td>Protocol:</td><td className="font-mono text-emerald">WebSocket Stream (NMEA 0183 / JSON)</td></tr>
                  <tr><td>Endpoint:</td><td className="font-mono">wss://stream.aisstream.io/v0/stream</td></tr>
                  <tr><td>Telemetry:</td><td className="font-mono">MMSI, Lat/Lon, SOG, COG, Draught</td></tr>
                  <tr><td>Status:</td><td><span className="badge badge-emerald">ACTIVE (142 Vessels Live)</span></td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="dossier-grid" style={{ marginTop: '10px' }}>
            <div className="dossier-col">
              <h3><Waves size={16} className="text-amber" /> 3. Copernicus Marine CMEMS API</h3>
              <table className="dossier-table">
                <tbody>
                  <tr><td>Protocol:</td><td className="font-mono text-amber">PyMarine / NetCDF OPeNDAP</td></tr>
                  <tr><td>Endpoint:</td><td className="font-mono">nmt.copernicus.eu/thredds/dodsC/...</td></tr>
                  <tr><td>Vectors:</td><td className="font-mono">Surface Current Velocity u_current, v_current</td></tr>
                  <tr><td>Status:</td><td><span className="badge badge-emerald">ACTIVE (1h Mesh Grid)</span></td></tr>
                </tbody>
              </table>
            </div>

            <div className="dossier-col">
              <h3><Wind size={16} className="text-crimson" /> 4. ECMWF CDS ERA5 Wind API</h3>
              <table className="dossier-table">
                <tbody>
                  <tr><td>Protocol:</td><td className="font-mono text-crimson">CDS API Client (`cdsapi` Python)</td></tr>
                  <tr><td>Endpoint:</td><td className="font-mono">https://cds.climate.copernicus.eu/api/v2</td></tr>
                  <tr><td>Vectors:</td><td className="font-mono">10m Wind Velocity u10, v10</td></tr>
                  <tr><td>Status:</td><td><span className="badge badge-emerald">ACTIVE (0.25° Resolution)</span></td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Close Modal</button>
        </div>
      </div>
    </div>
  );
};
