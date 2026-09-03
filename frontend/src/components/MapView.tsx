import React, { useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import { Play, Pause, SkipBack } from 'lucide-react';
import { SlickGeometry, AISVesselTrack } from '../types/asoss';
import { ASOSSAPI } from '../services/api';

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
          fillOpacity: 0.45,
          dashArray: mode === 'sar' ? '4, 4' : undefined
        }
      }).addTo(slickLayerGroupRef.current);
    }

    // 2. Origin Pin with animated pulsing rings
    originLayerGroupRef.current.clearLayers();
    if (layers.originPin) {
      // Pulsing circle rings
      const pulseRing1 = L.circleMarker(originPoint, {
        radius: 18,
        color: '#f43f5e',
        weight: 2,
        fill: false,
        opacity: 0.5,
        className: 'pulse-ring'
      }).addTo(originLayerGroupRef.current);

      const pulseRing2 = L.circleMarker(originPoint, {
        radius: 30,
        color: '#f43f5e',
        weight: 1,
        fill: false,
        opacity: 0.25,
      }).addTo(originLayerGroupRef.current);

      // Center pin
      const originIcon = L.divIcon({
        className: 'custom-origin-icon',
        html: `<div style="
          background: #f43f5e;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          border: 3px solid #fff;
          box-shadow: 0 0 20px #f43f5e, 0 0 40px rgba(244, 63, 94, 0.5);
        "></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      });
      L.marker(originPoint, { icon: originIcon })
        .bindTooltip(`<strong>Spill Origin (x₀, y₀)</strong><br/>${originPoint[0].toFixed(4)}°N, ${originPoint[1].toFixed(4)}°E`, {
          permanent: false,
          className: 'leaflet-tooltip-dark'
        })
        .addTo(originLayerGroupRef.current);
    }

    // 3. AIS Vessel Tracks
    aisLayerGroupRef.current.clearLayers();
    if (layers.aisTracks) {
      vessels.forEach(vessel => {
        const isSelected = vessel.id === selectedVesselId;
        L.polyline(vessel.path, {
          color: vessel.color,
          weight: isSelected ? 4 : 2,
          opacity: isSelected ? 1.0 : 0.55,
          dashArray: vessel.ais_gap_flag ? '6, 4' : undefined
        }).addTo(aisLayerGroupRef.current);

        const vesselIcon = L.divIcon({
          className: 'vessel-marker-icon',
          html: `<div style="
            background: ${vessel.color};
            color: #fff;
            font-size: 9px;
            font-weight: 800;
            padding: 3px 7px;
            border-radius: 4px;
            white-space: nowrap;
            border: 1px solid rgba(255,255,255,0.3);
            box-shadow: 0 2px 8px rgba(0,0,0,0.5);
          ">🚢 ${vessel.name} <strong>${vessel.score}%</strong></div>`,
          iconAnchor: [30, 10]
        });

        const marker = L.marker(vessel.current_pos, { icon: vesselIcon }).addTo(aisLayerGroupRef.current);
        marker.on('click', () => onSelectVessel(vessel.id));
        marker.bindTooltip(`${vessel.name}<br/>IMO: ${vessel.imo} | ${vessel.type}<br/>Flag: ${vessel.flag}<br/>Score: <strong>${vessel.score}%</strong>`, {
          permanent: false
        });
      });
    }

    // 4. Drift polyline - will be rendered by the drift effect below
    // (handled separately to react to driftHours)

  }, [layers, geometry, mode, originPoint, vessels, selectedVesselId]);

  // Render Drift Trajectory based on driftHours (calls API or uses local approximation)
  useEffect(() => {
    if (!mapRef.current || !layers.driftVectors) {
      driftLayerGroupRef.current.clearLayers();
      return;
    }

    const renderDriftTrajectory = async () => {
      driftLayerGroupRef.current.clearLayers();

      try {
        const result = await ASOSSAPI.simulateDrift(driftHours, center[0], center[1]);
        const coords: [number, number][] = result.trajectory.map(p => [p.lat, p.lon]);
        const color = driftHours < 0 ? '#f59e0b' : '#06b6d4';

        if (coords.length >= 2) {
          L.polyline(coords, {
            color,
            weight: 3,
            dashArray: '8, 5',
            opacity: 0.9
          }).addTo(driftLayerGroupRef.current);

          // Arrow markers at each waypoint
          coords.forEach((coord, idx) => {
            if (idx === 0 || idx === coords.length - 1) return;
            const dot = L.circleMarker(coord, {
              radius: 3,
              fillColor: color,
              color: '#fff',
              weight: 1,
              fillOpacity: 0.9
            }).addTo(driftLayerGroupRef.current);
          });

          // Destination marker
          const destCoord = coords[coords.length - 1];
          const destIcon = L.divIcon({
            className: '',
            html: `<div style="
              background: ${color};
              color: #000;
              font-size: 8px;
              font-weight: 800;
              padding: 2px 6px;
              border-radius: 4px;
              white-space: nowrap;
              border: 1px solid rgba(255,255,255,0.5);
            ">${driftHours < 0 ? '⚡ ORIGIN' : '→ FORECAST'} T${driftHours > 0 ? '+' : ''}${driftHours.toFixed(1)}h</div>`,
            iconAnchor: [20, 10]
          });
          L.marker(destCoord, { icon: destIcon }).addTo(driftLayerGroupRef.current);
        }
      } catch (e) {
        // Fallback: simple line
        L.polyline([center, originPoint], {
          color: '#f59e0b',
          weight: 3,
          dashArray: '6, 6'
        }).addTo(driftLayerGroupRef.current);
      }
    };

    renderDriftTrajectory();
  }, [driftHours, layers.driftVectors, center, originPoint]);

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
      }, 500);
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
          <div className="legend-item"><span className="legend-color color-slick"></span><span>SAR AI Slick Mask</span></div>
          <div className="legend-item"><span className="legend-color color-hindcast"></span><span>RK4 Hindcast Path</span></div>
          <div className="legend-item"><span className="legend-color color-forecast"></span><span>RK4 Forecast Path</span></div>
          <div className="legend-item"><span className="legend-color color-culprit"></span><span>Suspect Trajectory</span></div>
        </div>
      </div>

      {/* Playback Control Toolbar */}
      <div className="map-playback-bar">
        <button className="btn-icon" onClick={() => setDriftHours(-12)} title="Reset to T-12h">
          <SkipBack size={14} />
        </button>
        <button
          className="btn-icon"
          onClick={() => setIsPlaying(!isPlaying)}
          title={isPlaying ? 'Pause Simulation' : 'Play Drift Simulation'}
          style={isPlaying ? { borderColor: 'var(--color-cyan)', color: 'var(--color-cyan)' } : {}}
        >
          {isPlaying ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <div className="playback-status">
          <span className="status-dot pulsing"></span>
          <span style={{ fontSize: '0.75rem' }}>
            {driftHours < 0
              ? <><strong className="text-amber">Hindcasting</strong> → T{driftHours.toFixed(1)}h</>
              : <><strong className="text-cyan">Forecasting</strong> → T+{driftHours.toFixed(1)}h</>
            }
          </span>
        </div>
      </div>
    </section>
  );
};
