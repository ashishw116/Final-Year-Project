import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Play, Pause } from 'lucide-react';
import { SlickGeometry, AISVesselTrack } from '../types/asoss';

interface MapViewProps {
  center: [number, number];
  originPoint: [number, number];
  geometry: SlickGeometry | null;
  vessels: AISVesselTrack[];
  selectedVesselId: string;
  onSelectVessel: (vesselId: string) => void;
  layers: {
    slickPoly: boolean;
    driftVectors: boolean;
    aisTracks: boolean;
    originPin: boolean;
  };
  mode: string;
  driftHours: number;
  setDriftHours: React.Dispatch<React.SetStateAction<number>>;
  isPlaying: boolean;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
}

export const MapView: React.FC<MapViewProps> = ({
  center,
  originPoint,
  geometry,
  vessels,
  selectedVesselId,
  onSelectVessel,
  layers,
  mode,
  driftHours,
  setDriftHours,
  isPlaying,
  setIsPlaying
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  const slickLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());
  const driftLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());
  const aisLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());
  const originLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, { zoomControl: false }).setView(center, 11);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 19
    }).addTo(map);

    L.control.zoom({ position: 'topleft' }).addTo(map);

    slickLayerGroupRef.current.addTo(map);
    driftLayerGroupRef.current.addTo(map);
    aisLayerGroupRef.current.addTo(map);
    originLayerGroupRef.current.addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update map view on center change
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.flyTo(center, 11, { duration: 1.2 });
    }
  }, [center]);

  // Render Layers
  useEffect(() => {
    if (!mapRef.current) return;

    // 1. Slick Polygon
    slickLayerGroupRef.current.clearLayers();
    if (layers.slickPoly && geometry?.geojson_polygon) {
      const fillColor = mode === 'mask' ? '#06b6d4' : mode === 'opt' ? '#f59e0b' : '#f43f5e';
      L.geoJSON(geometry.geojson_polygon, {
        style: {
          color: fillColor,
          weight: 2,
          fillColor,
          fillOpacity: 0.5,
          dashArray: mode === 'sar' ? '4, 4' : undefined
        }
      }).addTo(slickLayerGroupRef.current);
    }

    // 2. Origin Pin
    originLayerGroupRef.current.clearLayers();
    if (layers.originPin) {
      const originIcon = L.divIcon({
        className: 'custom-origin-icon',
        html: `<div style="
          background: #f43f5e;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          border: 3px solid #fff;
          box-shadow: 0 0 15px #f43f5e;
        "></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      });
      L.marker(originPoint, { icon: originIcon }).addTo(originLayerGroupRef.current);
    }

    // 3. AIS Vessel Tracks
    aisLayerGroupRef.current.clearLayers();
    if (layers.aisTracks) {
      vessels.forEach(vessel => {
        const isSelected = vessel.id === selectedVesselId;
        L.polyline(vessel.path, {
          color: vessel.color,
          weight: isSelected ? 4 : 2,
          opacity: isSelected ? 1.0 : 0.6
        }).addTo(aisLayerGroupRef.current);

        const vesselIcon = L.divIcon({
          className: 'vessel-marker-icon',
          html: `<div style="
            background: ${vessel.color};
            color: #fff;
            font-size: 10px;
            font-weight: bold;
            padding: 3px 6px;
            border-radius: 4px;
            white-space: nowrap;
            border: 1px solid #fff;
          ">🚢 ${vessel.name} (${vessel.score}%)</div>`,
          iconAnchor: [30, 10]
        });

        const marker = L.marker(vessel.current_pos, { icon: vesselIcon }).addTo(aisLayerGroupRef.current);
        marker.on('click', () => onSelectVessel(vessel.id));
      });
    }

    // 4. Drift Particles
    driftLayerGroupRef.current.clearLayers();
    if (layers.driftVectors) {
      L.polyline([center, [(center[0] + originPoint[0]) / 2, (center[1] + originPoint[1]) / 2], originPoint], {
        color: '#f59e0b',
        weight: 3,
        dashArray: '6, 6'
      }).addTo(driftLayerGroupRef.current);
    }

  }, [layers, geometry, mode, originPoint, vessels, selectedVesselId]);

  // Simulation interval playback loop
  useEffect(() => {
    let interval: any = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setDriftHours(prev => {
          let next = prev + 0.5;
          if (next > 24) next = -12;
          return next;
        });
      }, 600);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isPlaying, setDriftHours]);

  return (
    <section className="map-view-container">
      <div id="map" ref={mapContainerRef}></div>

      {/* Floating Legend Overlay */}
      <div className="map-floating-overlay">
        <div className="map-legend">
          <div className="legend-title">GIS Layers Legend</div>
          <div className="legend-item"><span className="legend-color color-slick"></span><span>SAR Slick Mask</span></div>
          <div className="legend-item"><span className="legend-color color-hindcast"></span><span>RK4 Hindcast Path</span></div>
          <div className="legend-item"><span className="legend-color color-culprit"></span><span>Suspect Trajectory</span></div>
        </div>
      </div>

      {/* Playback Control Toolbar */}
      <div className="map-playback-bar">
        <button className="btn-icon" onClick={() => setIsPlaying(true)} title="Play Drift Simulation">
          <Play size={16} />
        </button>
        <button className="btn-icon" onClick={() => setIsPlaying(false)} title="Pause Simulation">
          <Pause size={16} />
        </button>
        <div className="playback-status" style={{ fontSize: '0.78rem' }}>
          <span className="status-dot pulsing"></span>
          <span>SIMULATION: <strong>{driftHours < 0 ? `Hindcasting back to T${driftHours.toFixed(1)}h` : `Forecasting to T+${driftHours.toFixed(1)}h`}</strong></span>
        </div>
      </div>
    </section>
  );
};
