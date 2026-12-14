import datetime
from typing import List

from schemas import AlertFeedResponse, LiveAlert
from services.ais_service import AISService
from services.drift_service import DriftService
from services.sar_service import SARService


class AlertService:
    @classmethod
    def get_alert_feed(cls) -> AlertFeedResponse:
        now = datetime.datetime.now(datetime.timezone.utc)
        t_now = now.strftime("%Y-%m-%d %H:%M:%S UTC")

        alerts: List[LiveAlert] = []
        inc = SARService.get_active_incident()

        # 1. Active SAR Detection Alert (only trigger CRITICAL spill alert if actually detected!)
        if inc and inc.spill_detected:
            alerts.append(
                LiveAlert(
                    id=f"alert-sar-{inc.scene_id[:8]}",
                    severity="CRITICAL" if inc.confidence_score >= 80 else "HIGH",
                    type="OIL_SPILL_DETECTED",
                    message=(
                        f"Oil slick detected in {inc.scene_name or inc.scene_id} at "
                        f"{inc.centroid_lat:.4f}°N, {inc.centroid_lon:.4f}°E. "
                        f"Area: {inc.area_km2:.2f} km² ({int(inc.est_volume_liters):,} L), "
                        f"Damping: {inc.damping_db:.1f} dB, Confidence: {inc.confidence_score:.1f}%."
                    ),
                    timestamp=inc.acquisition_time,
                    vessel_name=None,
                )
            )
            alerts.append(
                LiveAlert(
                    id=f"alert-rk4-{inc.scene_id[:8]}",
                    severity="HIGH",
                    type="HINDCAST_ORIGIN_COMPUTED",
                    message=(
                        f"RK4 backward integration ({inc.slick_age_hours:.1f}h) traced origin to "
                        f"{inc.origin_lat:.4f}°N, {inc.origin_lon:.4f}°E (T₀: {inc.origin_timestamp_utc})."
                    ),
                    timestamp=t_now,
                    vessel_name=None,
                )
            )
            mo = DriftService.get_live_metocean(inc.centroid_lat, inc.centroid_lon)
            alerts.append(
                LiveAlert(
                    id="alert-metocean-live",
                    severity="MEDIUM" if mo.wind_speed_knots < 18 else "HIGH",
                    type="METOCEAN_TELEMETRY",
                    message=(
                        f"{mo.source}: Current {mo.ocean_current_velocity_knots:.1f} kn @ {mo.ocean_current_direction_deg}°, "
                        f"10m Wind {mo.wind_speed_knots:.1f} kn @ {mo.wind_direction_deg}°, Wave {mo.wave_height_m:.1f}m."
                    ),
                    timestamp=mo.timestamp_utc,
                    vessel_name=None,
                )
            )
        elif inc and not inc.spill_detected:
            alerts.append(
                LiveAlert(
                    id=f"alert-clean-{inc.scene_id[:8]}",
                    severity="LOW",
                    type="CLEAN_OCEAN_SCAN",
                    message=inc.analysis_summary or f"Scene {inc.scene_name} scanned: no oil spill anomaly detected.",
                    timestamp=inc.acquisition_time,
                    vessel_name=None,
                )
            )
        else:
            alerts.append(
                LiveAlert(
                    id="alert-sar-awaiting",
                    severity="LOW",
                    type="SAR_SCANNER_READY",
                    message="Sentinel-1 SAR pipeline ready. Select a sector, upload a SAR raster, or run a detection drill.",
                    timestamp=t_now,
                    vessel_name=None,
                )
            )

        # 2. Live AIS Suspect & Dark-Ship Alerts
        stream_status = AISService.get_stream_status()
        o_lat = inc.origin_lat if inc else 18.8650
        o_lon = inc.origin_lon if inc else 72.3920
        suspects_res = AISService.correlate_suspects(origin_lat=o_lat, origin_lon=o_lon)

        for suspect in suspects_res.suspects[:3]:
            if suspect.ais_gap_flag:
                alerts.append(
                    LiveAlert(
                        id=f"alert-dark-{suspect.mmsi}",
                        severity="CRITICAL",
                        type="DARK_SHIP_AIS_GAP",
                        message=(
                            f"Culprit Dark-Ship Alert — {suspect.name} (MMSI {suspect.mmsi}): "
                            f"{suspect.ais_gap_window}. CPA to origin: {suspect.dist_at_origin}."
                        ),
                        timestamp=suspect.last_seen_utc or t_now,
                        vessel_name=suspect.name,
                    )
                )
            elif suspect.score >= 50.0:
                alerts.append(
                    LiveAlert(
                        id=f"alert-suspect-{suspect.mmsi}",
                        severity="CRITICAL" if suspect.score >= 80 else "HIGH",
                        type="SUSPECT_VESSEL_FLAGGED",
                        message=(
                            f"Suspect #{suspect.rank}: {suspect.name} (MMSI {suspect.mmsi}) · "
                            f"Score {suspect.score}% · Origin CPA {suspect.dist_at_origin} · {suspect.speed_anomaly}."
                        ),
                        timestamp=suspect.last_seen_utc or t_now,
                        vessel_name=suspect.name,
                    )
                )

        if not suspects_res.suspects:
            if stream_status.connected:
                alerts.append(
                    LiveAlert(
                        id="alert-ais-live",
                        severity="LOW",
                        type="AIS_STREAM_SYNCED",
                        message=(
                            f"AIS stream active ({stream_status.mode}). "
                            f"{stream_status.messages_received} pings ingested inside bounding box."
                        ),
                        timestamp=t_now,
                        vessel_name=None,
                    )
                )
            else:
                alerts.append(
                    LiveAlert(
                        id="alert-ais-standby",
                        severity="LOW",
                        type="AIS_SCANNER_STANDBY",
                        message="AIS transponder scanner in standby. Connect AISStream.io key or start Incident Replay to find culprit.",
                        timestamp=t_now,
                        vessel_name=None,
                    )
                )

        return AlertFeedResponse(total_alerts=len(alerts), alerts=alerts)
