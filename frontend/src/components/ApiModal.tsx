import React from 'react';
import { Network, X, Satellite, Radio, Waves, Wind } from 'lucide-react';

interface ApiModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ApiModal: React.FC<ApiModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div class="modal-overlay active">
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-title">
            <Network size={20} class="text-cyan" />
            <h2>LIVE API & DATA STREAM INTEGRATION MATRIX</h2>
            <span class="badge badge-cyan">CONNECTED</span>
          </div>
          <button class="btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div class="modal-body">
          <div class="dossier-grid">
            <div class="dossier-col">
              <h3><Satellite size={16} class="text-cyan" /> 1. Copernicus Sentinel-1 API</h3>
              <table class="dossier-table">
                <tbody>
                  <tr><td>Protocol:</td><td class="font-mono text-cyan">OData / OpenSearch Process API</td></tr>
                  <tr><td>Endpoint:</td><td class="font-mono">https://sh.dataspace.copernicus.eu/api/v1/process</td></tr>
                  <tr><td>Stream:</td><td class="font-mono">Sentinel-1 GRD (IW Dual-Pol VV+VH)</td></tr>
                  <tr><td>Status:</td><td><span class="badge badge-emerald">ACTIVE (Latency 45ms)</span></td></tr>
                </tbody>
              </table>
            </div>

            <div class="dossier-col">
              <h3><Radio size={16} class="text-emerald" /> 2. AIS Transponder Stream API</h3>
              <table class="dossier-table">
                <tbody>
                  <tr><td>Protocol:</td><td class="font-mono text-emerald">WebSocket Stream (NMEA 0183 / JSON)</td></tr>
                  <tr><td>Endpoint:</td><td class="font-mono">wss://stream.aisstream.io/v0/stream</td></tr>
                  <tr><td>Telemetry:</td><td class="font-mono">MMSI, Lat/Lon, SOG, COG, Draught</td></tr>
                  <tr><td>Status:</td><td><span class="badge badge-emerald">ACTIVE (142 Vessels Live)</span></td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="dossier-grid" style={{ marginTop: '10px' }}>
            <div class="dossier-col">
              <h3><Waves size={16} class="text-amber" /> 3. Copernicus Marine CMEMS API</h3>
              <table class="dossier-table">
                <tbody>
                  <tr><td>Protocol:</td><td class="font-mono text-amber">PyMarine / NetCDF OPeNDAP</td></tr>
                  <tr><td>Endpoint:</td><td class="font-mono">nmt.copernicus.eu/thredds/dodsC/...</td></tr>
                  <tr><td>Vectors:</td><td class="font-mono">Surface Current Velocity u_current, v_current</td></tr>
                  <tr><td>Status:</td><td><span class="badge badge-emerald">ACTIVE (1h Mesh Grid)</span></td></tr>
                </tbody>
              </table>
            </div>

            <div class="dossier-col">
              <h3><Wind size={16} class="text-crimson" /> 4. ECMWF CDS ERA5 Wind API</h3>
              <table class="dossier-table">
                <tbody>
                  <tr><td>Protocol:</td><td class="font-mono text-crimson">CDS API Client (`cdsapi` Python)</td></tr>
                  <tr><td>Endpoint:</td><td class="font-mono">https://cds.climate.copernicus.eu/api/v2</td></tr>
                  <tr><td>Vectors:</td><td class="font-mono">10m Wind Velocity u10, v10</td></tr>
                  <tr><td>Status:</td><td><span class="badge badge-emerald">ACTIVE (0.25° Resolution)</span></td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button class="btn btn-outline" onClick={onClose}>Close Modal</button>
        </div>
      </div>
    </div>
  );
};
