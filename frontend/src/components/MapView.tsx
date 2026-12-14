import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Pause, Play, SkipBack } from 'lucide-react';
import { AISVesselTrack, MetOceanData, SlickGeometry } from '../types/asoss';
import { ASOSSAPI } from '../services/api';

interface MapViewProps {
  center: [number, number];
  originPoint: [number, number];
  geometry: SlickGeometry | null;
  metOcean?: MetOceanData | null;
  vessels: AISVesselTrack[];
  selectedVesselId: string;
  onSelectVessel: (vesselId: string) => void;
  layers: {
    slickPoly: boolean;
    driftVectors: boolean;
    aisTracks: boolean;
    originPin: boolean;
    satelliteFootprint?: boolean;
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
  metOcean,
  vessels,
  selectedVesselId,
  onSelectVessel,
  layers,
  mode,
  driftHours,
  setDriftHours,
  isPlaying,
  setIsPlaying,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  const [basemap, setBasemap] = useState<'dark' | 'satellite'>('dark');
  const [driftMeta, setDriftMeta] = useState<{ distKm: number; src: string } | null>(null);
  const baseLayersRef = useRef<{ dark: L.LayerGroup; satellite: L.LayerGroup } | null>(null);

  const slickLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());
  const driftLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());
  const aisLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());
  const originLayerGroupRef = useRef<L.LayerGroup>(L.layerGroup());

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, { zoomControl: false }).setView(center, 11);

    const darkBase = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: '&copy; Esri, DeLorme, NAVTEQ, OpenStreetMap contributors',
        maxZoom: 16,
      }
    );

    const darkRef = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: '&copy; Esri',
        maxZoom: 16,
      }
    );

    const darkCanvas = L.layerGroup([darkBase, darkRef]);

    const satBase = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: '&copy; Esri, Maxar, Earthstar Geographics',
        maxZoom: 18,
      }
    );

    const satHybrid = L.layerGroup([satBase, darkRef]);

    baseLayersRef.current = { dark: darkCanvas, satellite: satHybrid };
    darkCanvas.addTo(map);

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

  // Switch basemaps dynamically
  useEffect(() => {
    if (!mapRef.current || !baseLayersRef.current) return;
    const { dark, satellite } = baseLayersRef.current;
    if (basemap === 'dark') {
      mapRef.current.removeLayer(satellite);
      mapRef.current.addLayer(dark);
    } else {
      mapRef.current.removeLayer(dark);
      mapRef.current.addLayer(satellite);
    }
  }, [basemap]);

  // Update map view on center change
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.flyTo(center, 11, { duration: 1.2 });
    }
  }, [center]);

  // Render Slick, Origin, and AIS Layers
  useEffect(() => {
    if (!mapRef.current) return;

    // 1. Marine AOI Sector & Satellite Swath Footprint & Slick Polygon
    slickLayerGroupRef.current.clearLayers();
    if (layers.satelliteFootprint !== false && geometry?.aoi_footprint) {
      L.geoJSON(geometry.aoi_footprint, {
        interactive: false,
        style: {
          color: '#10b981',
          weight: 2,
          dashArray: '5, 5',
          fillColor: '#10b981',
          fillOpacity: 0.05,
        },
      }).addTo(slickLayerGroupRef.current);
    }
    if (layers.satelliteFootprint !== false && geometry?.satellite_footprint) {
      L.geoJSON(geometry.satellite_footprint, {
        interactive: false,
        style: {
          color: '#06b6d4',
          weight: 1.2,
          dashArray: '6, 6',
          fillColor: '#06b6d4',
          fillOpacity: 0.02,
        },
      }).addTo(slickLayerGroupRef.current);
    }

    if (layers.slickPoly && geometry?.spill_detected && geometry?.geojson_polygon) {
      const fillColor = mode === 'mask' ? '#06b6d4' : mode === 'opt' ? '#f59e0b' : '#f43f5e';
      L.geoJSON(geometry.geojson_polygon, {
        style: {
          color: fillColor,
          weight: 2,
          fillColor,
          fillOpacity: 0.45,
          dashArray: mode === 'sar' ? '4, 4' : undefined,
        },
      })
        .bindTooltip(
          `<strong>SAR Oil Slick Mask</strong><br/>Area: ${geometry.area_km2.toFixed(2)} km² · Vol: ${Math.round(geometry.est_volume_liters).toLocaleString()} L`,
          { permanent: false }
        )
        .addTo(slickLayerGroupRef.current);
    }

    // 2. Origin Pin with pulsing rings (only when spill detected)
    originLayerGroupRef.current.clearLayers();
    if (layers.originPin && geometry?.spill_detected) {
      L.circleMarker(originPoint, {
        radius: 18,
        color: '#f43f5e',
        weight: 2,
        fill: false,
        opacity: 0.5,
        className: 'pulse-ring',
      }).addTo(originLayerGroupRef.current);

      L.circleMarker(originPoint, {
        radius: 30,
        color: '#f43f5e',
        weight: 1,
        fill: false,
        opacity: 0.25,
      }).addTo(originLayerGroupRef.current);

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
        iconAnchor: [7, 7],
      });
      L.marker(originPoint, { icon: originIcon })
        .bindTooltip(
          `<strong>Spill Origin (x₀, y₀)</strong><br/>${originPoint[0].toFixed(4)}°N, ${originPoint[1].toFixed(4)}°E`,
          { permanent: false, className: 'leaflet-tooltip-dark' }
        )
        .addTo(originLayerGroupRef.current);
    }

    // 3. AIS Vessel Tracks
    aisLayerGroupRef.current.clearLayers();
    if (layers.aisTracks) {
      vessels.forEach((vessel) => {
        const isSelected = vessel.id === selectedVesselId;
        L.polyline(vessel.path, {
          color: vessel.color,
          weight: isSelected ? 4 : 2,
          opacity: isSelected ? 1.0 : 0.6,
          dashArray: vessel.ais_gap_flag ? '6, 4' : undefined,
        }).addTo(aisLayerGroupRef.current);

        const sogTxt = vessel.sog_knots !== undefined ? `${vessel.sog_knots.toFixed(1)}kn` : '';
        const darkTag = vessel.ais_gap_flag ? ' ⚠DARK' : '';
        const showFullLabel = isSelected || vessel.rank <= 3 || vessel.score >= 50 || vessel.ais_gap_flag;
        const vesselIcon = showFullLabel
          ? L.divIcon({
              className: 'vessel-marker-icon',
              html: `<div style="
                background: ${vessel.color};
                color: #fff;
                font-size: 9px;
                font-weight: 800;
                padding: 3px 7px;
                border-radius: 4px;
                white-space: nowrap;
                border: ${isSelected ? '2px solid #fff' : '1px solid rgba(255,255,255,0.35)'};
                box-shadow: 0 2px 8px rgba(0,0,0,0.55);
              ">🚢 ${vessel.name} <strong>${vessel.score}%</strong>${darkTag}</div>`,
              iconAnchor: [35, 10],
            })
          : L.divIcon({
              className: 'vessel-dot-icon',
              html: `<div style="
                width: 10px;
                height: 10px;
                border-radius: 50%;
                background: ${vessel.color};
                border: 1.5px solid rgba(255,255,255,0.85);
                box-shadow: 0 0 6px rgba(0,0,0,0.65);
              "></div>`,
              iconSize: [10, 10],
              iconAnchor: [5, 5],
            });

        const marker = L.marker(vessel.current_pos, { icon: vesselIcon }).addTo(aisLayerGroupRef.current);
        marker.on('click', () => onSelectVessel(vessel.id));
        marker.bindTooltip(
          `<strong>${vessel.name}</strong> (${vessel.telemetry_source || 'LIVE_AIS'})<br/>` +
            `IMO: ${vessel.imo} · MMSI: ${vessel.mmsi}<br/>` +
            `${vessel.type} · ${vessel.flag}<br/>` +
            `SOG: ${sogTxt} · COG: ${vessel.cog_deg ?? 0}° · Score: <strong>${vessel.score}%</strong>`,
          { permanent: false }
        );
      });
    }
  }, [layers, geometry, mode, originPoint, vessels, selectedVesselId, onSelectVessel]);

  // Render Drift Trajectory & Diffusion Uncertainty Envelope using live MetOcean vectors
  useEffect(() => {
    if (!mapRef.current || !layers.driftVectors || !geometry?.spill_detected) {
      driftLayerGroupRef.current.clearLayers();
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await ASOSSAPI.simulateDrift(
          driftHours,
          center[0],
          center[1],
          metOcean?.wind_speed_knots,
          metOcean?.wind_direction_deg,
          metOcean?.ocean_current_velocity_knots,
          metOcean?.ocean_current_direction_deg
        );
        if (cancelled) return;

        driftLayerGroupRef.current.clearLayers();
        const coords: [number, number][] = result.trajectory.map((p) => [p.lat, p.lon]);
        const color = driftHours < 0 ? '#f59e0b' : '#06b6d4';

        setDriftMeta({
          distKm: result.total_distance_km ?? 0,
          src: result.metocean_source ?? 'Open-Meteo',
        });

        if (coords.length >= 2) {
          // Diffusion uncertainty envelope circles
          result.trajectory.forEach((pt, idx) => {
            if (idx % 4 === 0 && pt.uncertainty_radius_km) {
              L.circle([pt.lat, pt.lon], {
                radius: pt.uncertainty_radius_km * 1000,
                color,
                weight: 0.7,
                opacity: 0.25,
                fillColor: color,
                fillOpacity: 0.06,
              }).addTo(driftLayerGroupRef.current);
            }
          });

          L.polyline(coords, {
            color,
            weight: 3,
            dashArray: '8, 5',
            opacity: 0.92,
          }).addTo(driftLayerGroupRef.current);

          coords.forEach((coord, idx) => {
            if (idx === 0 || idx === coords.length - 1 || idx % 2 !== 0) return;
            L.circleMarker(coord, {
              radius: 3,
              fillColor: color,
              color: '#fff',
              weight: 1,
              fillOpacity: 0.9,
            }).addTo(driftLayerGroupRef.current);
          });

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
            ">${driftHours < 0 ? '⚡ ORIGIN' : '→ FORECAST'} T${driftHours > 0 ? '+' : ''}${driftHours.toFixed(1)}h (${(result.total_distance_km ?? 0).toFixed(1)} km)</div>`,
            iconAnchor: [24, 10],
          });
          L.marker(destCoord, { icon: destIcon }).addTo(driftLayerGroupRef.current);
        }
      } catch (e) {
        if (cancelled) return;
        driftLayerGroupRef.current.clearLayers();
        L.polyline([center, originPoint], {
          color: '#f59e0b',
          weight: 3,
          dashArray: '6, 6',
        }).addTo(driftLayerGroupRef.current);
      }
    }, 90);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [driftHours, layers.driftVectors, center, originPoint, metOcean]);

  // Simulation interval playback loop
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setDriftHours((prev) => {
          let next = prev + 0.5;
          if (next > 24) next = -12;
          return next;
        });
      }, 500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, setDriftHours]);

  return (
    <section className="map-view-container">
      <div id="map" ref={mapContainerRef}></div>

      {/* Floating Legend Overlay */}
      <div className="map-floating-overlay">
        <div className="map-legend">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
            <span className="legend-title" style={{ margin: 0 }}>
              BASEMAP
            </span>
            <div className="btn-segmented" style={{ transform: 'scale(0.88)', transformOrigin: 'right center' }}>
              <button
                className={`segment-btn ${basemap === 'dark' ? 'active' : ''}`}
                onClick={() => setBasemap('dark')}
                style={{ fontSize: '0.62rem', padding: '2px 8px' }}
              >
                Dark
              </button>
              <button
                className={`segment-btn ${basemap === 'satellite' ? 'active' : ''}`}
                onClick={() => setBasemap('satellite')}
                style={{ fontSize: '0.62rem', padding: '2px 8px' }}
              >
                Satellite
              </button>
            </div>
          </div>
          <div className="legend-title" style={{ borderTop: '1px solid var(--border-color)', paddingTop: '6px' }}>
            GIS Layers Legend
          </div>
          <div className="legend-item">
            <span className="legend-color color-slick"></span>
            <span>SAR AI Slick Mask</span>
          </div>
          <div className="legend-item">
            <span className="legend-color color-hindcast"></span>
            <span>RK4 Hindcast Path</span>
          </div>
          <div className="legend-item">
            <span className="legend-color color-forecast"></span>
            <span>RK4 Forecast Path</span>
          </div>
          <div className="legend-item">
            <span className="legend-color color-culprit"></span>
            <span>Suspect Trajectory</span>
          </div>
          {driftMeta && (
            <div
              className="font-mono"
              style={{
                marginTop: '6px',
                paddingTop: '6px',
                borderTop: '1px solid var(--border-color)',
                fontSize: '0.6rem',
                color: 'var(--text-muted)',
              }}
            >
              Drift Excursion: <strong className="text-cyan">{driftMeta.distKm.toFixed(2)} km</strong>
            </div>
          )}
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
            {driftHours < 0 ? (
              <>
                <strong className="text-amber">Hindcasting</strong> → T{driftHours.toFixed(1)}h
              </>
            ) : (
              <>
                <strong className="text-cyan">Forecasting</strong> → T+{driftHours.toFixed(1)}h
              </>
            )}
          </span>
        </div>
      </div>
    </section>
  );
};
