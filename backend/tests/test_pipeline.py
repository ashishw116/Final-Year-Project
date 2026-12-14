import datetime
import sys
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from schemas import DriftSimulationRequest, SARSceneRequest
from services.ais_service import AISService
from services.alert_service import AlertService
from services.drift_service import DriftService, compute_polygon_metrics, haversine_km
from services.sar_detector import detect_oil_slick_from_image, generate_realistic_sar_test_swath
from services.sar_service import SARService


class ASOSSPipelineTests(unittest.TestCase):
    def setUp(self) -> None:
        AISService._live_vessels.clear()
        AISService._messages_count = 0
        AISService._connected = False
        AISService._mode = "STANDBY"
        SARService._active_incident = None

    def test_geodesic_polygon_metrics(self) -> None:
        coords = [
            [72.00, 18.00],
            [72.01, 18.00],
            [72.01, 18.01],
            [72.00, 18.01],
            [72.00, 18.00],
        ]
        area, perim = compute_polygon_metrics(coords)
        self.assertGreater(area, 1.0)
        self.assertLess(area, 1.5)
        self.assertGreater(perim, 4.0)
        self.assertLess(perim, 4.6)

    def test_rk4_hindcast_and_forecast_symmetry(self) -> None:
        hind = DriftService.run_rk4_simulation(
            DriftSimulationRequest(
                start_lat=18.9142,
                start_lon=72.4815,
                hours=-6.0,
                wind_speed_knots=14.0,
                wind_deg=220.0,
                current_speed_knots=1.2,
                current_deg=45.0,
                use_live_metocean=False,
            )
        )
        self.assertEqual(hind.mode, "Hindcast")
        self.assertEqual(len(hind.trajectory), 25)
        self.assertGreater(hind.total_distance_km, 0.5)
        self.assertGreater(hind.trajectory[-1].uncertainty_radius_km, hind.trajectory[0].uncertainty_radius_km)

        fore = DriftService.run_rk4_simulation(
            DriftSimulationRequest(
                start_lat=hind.origin_point[0],
                start_lon=hind.origin_point[1],
                hours=6.0,
                wind_speed_knots=14.0,
                wind_deg=220.0,
                current_speed_knots=1.2,
                current_deg=45.0,
                use_live_metocean=False,
            )
        )
        err_km = haversine_km(18.9142, 72.4815, fore.trajectory[-1].lat, fore.trajectory[-1].lon)
        self.assertLess(err_km, 0.2)

    def test_sar_detector_distinguishes_clean_ocean_vs_oil_slick(self) -> None:
        bbox = (72.10, 18.60, 72.80, 19.20)

        # 1. Clean ocean SAR swath -> zero false positives
        clean_png = generate_realistic_sar_test_swath(include_spill=False, seed=7)
        clean_det = detect_oil_slick_from_image(clean_png, bbox_lon_lat=bbox, wind_speed_knots=10.0)
        self.assertFalse(clean_det.spill_detected)
        self.assertEqual(clean_det.area_km2, 0.0)
        self.assertIsNone(clean_det.geojson_polygon)

        # 2. SAR swath with Bragg-damped oil slick -> detects polygon, dB contrast, preview
        spill_png = generate_realistic_sar_test_swath(include_spill=True, seed=42)
        spill_det = detect_oil_slick_from_image(spill_png, bbox_lon_lat=bbox, wind_speed_knots=11.0)
        self.assertTrue(spill_det.spill_detected)
        self.assertGreater(spill_det.area_km2, 5.0)
        self.assertGreater(spill_det.damping_db, 2.0)
        self.assertGreater(spill_det.pixel_count, 500)
        self.assertIsNotNone(spill_det.geojson_polygon)
        self.assertTrue(spill_det.overlay_preview_b64.startswith("data:image/png;base64,"))

    def test_clean_scene_no_fake_spill_alert(self) -> None:
        clean_png = generate_realistic_sar_test_swath(include_spill=False, seed=11)
        geom = SARService.analyze_uploaded_sar(clean_png, "clean_ocean.png", center_lat=18.9142, center_lon=72.4815)
        self.assertFalse(geom.spill_detected)
        self.assertEqual(geom.area_km2, 0.0)
        alerts = AlertService.get_alert_feed()
        self.assertTrue(any(a.type == "CLEAN_OCEAN_SCAN" for a in alerts.alerts))
        self.assertFalse(any(a.type == "OIL_SPILL_DETECTED" for a in alerts.alerts))

    def test_ais_static_position_gap_and_culprit_scoring(self) -> None:
        geom = SARService.run_spill_detection_drill(center_lat=18.9142, center_lon=72.4815, seed=42)
        self.assertTrue(geom.spill_detected)
        self.assertGreater(geom.area_km2, 1.0)
        self.assertEqual(len(geom.evidence_hash), 64)
        o_lat, o_lon = geom.origin_lat, geom.origin_lon

        AISService._process_ais_message(
            {
                "MessageType": "ShipStaticData",
                "MetaData": {"MMSI": 419001122, "ShipName": "MT VIKRAM", "latitude": o_lat, "longitude": o_lon},
                "Message": {
                    "ShipStaticData": {
                        "ImoNumber": 9123456,
                        "Name": "MT VIKRAM",
                        "Type": 80,
                        "Dimension": {"A": 150, "B": 30, "C": 15, "D": 15},
                        "MaximumStaticDraught": 12.5,
                        "Destination": "MUMBAI",
                    }
                },
            }
        )

        t0 = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=100)
        AISService._process_ais_message(
            {
                "MessageType": "PositionReport",
                "MetaData": {"MMSI": 419001122, "ShipName": "MT VIKRAM", "latitude": o_lat - 0.01, "longitude": o_lon - 0.01},
                "Message": {"PositionReport": {"Sog": 14.0, "Cog": 45.0, "TrueHeading": 45}},
            },
            ping_dt=t0,
        )
        AISService._process_ais_message(
            {
                "MessageType": "PositionReport",
                "MetaData": {"MMSI": 419001122, "ShipName": "MT VIKRAM", "latitude": o_lat + 0.002, "longitude": o_lon + 0.002},
                "Message": {"PositionReport": {"Sog": 3.5, "Cog": 44.0, "TrueHeading": 44}},
            },
            ping_dt=t0 + datetime.timedelta(minutes=90),
        )

        res = AISService.correlate_suspects(origin_lat=o_lat, origin_lon=o_lon)
        self.assertEqual(res.total_tracked, 1)
        self.assertEqual(res.ais_gap_vessels, 1)
        suspect = res.suspects[0]
        self.assertEqual(suspect.imo, "9123456")
        self.assertEqual(suspect.flag, "India 🇮🇳")
        self.assertEqual(suspect.type, "Oil / Chemical Tanker")
        self.assertTrue(suspect.ais_gap_flag)
        self.assertGreaterEqual(suspect.score, 75.0)

        dossier = AISService.get_dossier_report(suspect.id)
        self.assertEqual(len(dossier.evidence_hash), 64)
        self.assertTrue(dossier.ais_gap_flag)

        alerts = AlertService.get_alert_feed()
        self.assertTrue(any(a.type == "OIL_SPILL_DETECTED" for a in alerts.alerts))
        self.assertTrue(any(a.type == "DARK_SHIP_AIS_GAP" for a in alerts.alerts))

    def test_router_pipeline_snapshot_stats_and_dossier(self) -> None:
        from routers.api import (
            _build_telemetry_snapshot,
            correlate_ais_tracks,
            get_ais_stream_status,
            get_dashboard_stats,
            get_forensic_dossier,
            simulate_drift,
        )

        spill_png = generate_realistic_sar_test_swath(include_spill=True, seed=99)
        geom = SARService.analyze_uploaded_sar(spill_png, "sentinel1_spill.png", center_lat=18.9142, center_lon=72.4815)
        self.assertTrue(geom.spill_detected)
        self.assertGreater(geom.area_km2, 1.0)

        drift = simulate_drift(
            DriftSimulationRequest(
                start_lat=geom.centroid_lat,
                start_lon=geom.centroid_lon,
                hours=12.0,
                use_live_metocean=False,
            )
        )
        self.assertEqual(drift.mode, "Forecast")
        self.assertEqual(len(drift.trajectory), 49)

        AISService._process_ais_message(
            {
                "MessageType": "PositionReport",
                "MetaData": {
                    "MMSI": 563009911,
                    "ShipName": "MV SINGAPORE STAR",
                    "latitude": geom.origin_lat + 0.01,
                    "longitude": geom.origin_lon + 0.01,
                },
                "Message": {"PositionReport": {"Sog": 4.2, "Cog": 90.0, "TrueHeading": 90}},
            },
            telemetry_source="LIVE_AIS",
        )
        AISService._connected = True
        AISService._mode = "LIVE"
        AISService._messages_count = 1

        status = get_ais_stream_status()
        self.assertTrue(status.connected)

        corr = correlate_ais_tracks(origin_lat=None, origin_lon=None)
        self.assertEqual(corr.total_tracked, 1)
        self.assertEqual(corr.suspects[0].flag, "Singapore 🇸🇬")

        stats = get_dashboard_stats()
        self.assertEqual(stats.total_vessels_tracked, 1)
        self.assertEqual(stats.slick_area_km2, geom.area_km2)

        snap = _build_telemetry_snapshot()
        self.assertEqual(snap["event"], "telemetry_snapshot")
        self.assertEqual(snap["stats"]["slick_area_km2"], geom.area_km2)

        dossier = get_forensic_dossier("ais-563009911")
        self.assertEqual(dossier.vessel_name, "MV SINGAPORE STAR")
        self.assertEqual(len(dossier.evidence_hash), 64)

    def test_stac_url_normalization_and_live_feed_scan(self) -> None:
        from services.sar_service import _normalize_asset_url

        self.assertEqual(
            _normalize_asset_url("s3://sentinel-s1-l1c/GRD/2026/preview.png"),
            "https://sentinel-s1-l1c.s3.amazonaws.com/GRD/2026/preview.png",
        )
        res = SARService.scan_live_feed(region="mumbai_offshore", limit=1)
        self.assertIsNotNone(res)
        self.assertEqual(len(res.evidence_hash), 64)

    def test_digitraffic_keyless_ais_ingestion_and_ranking(self) -> None:
        locations_geo = {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "geometry": {"type": "Point", "coordinates": [24.91, 59.94]},
                    "properties": {"mmsi": 230998811, "sog": 4.0, "cog": 110.0, "heading": 108},
                }
            ],
        }
        vessels_meta = [
            {
                "mmsi": 230998811,
                "name": "MT FINNISH SPIRIT",
                "imo": 9551234,
                "shipType": 80,
                "referencePointA": 120,
                "referencePointB": 30,
                "referencePointC": 14,
                "referencePointD": 14,
                "draught": 95,
                "destination": "HELSINKI",
            }
        ]
        count = AISService.ingest_digitraffic_snapshot(
            locations_geo, vessels_meta, center_lat=59.95, center_lon=24.90
        )
        self.assertEqual(count, 1)
        corr = AISService.correlate_suspects(origin_lat=59.95, origin_lon=24.90)
        self.assertEqual(corr.total_tracked, 1)
        v = corr.suspects[0]
        self.assertEqual(v.name, "MT FINNISH SPIRIT")
        self.assertEqual(v.imo, "9551234")
        self.assertEqual(v.flag, "Finland 🇫🇮")
        self.assertEqual(v.type, "Oil / Chemical Tanker")
        self.assertEqual(v.telemetry_source, "LIVE_DIGITRAFFIC_AIS")

    def test_ocean_mask_rejects_land_dark_spots(self) -> None:
        bbox = (24.0, 58.5, 26.0, 59.5)
        spill_png = generate_realistic_sar_test_swath(include_spill=True, seed=42)
        # Simulate ocean_checker reporting candidate is on land (False)
        rejected = detect_oil_slick_from_image(
            spill_png,
            bbox_lon_lat=bbox,
            wind_speed_knots=11.0,
            ocean_checker=lambda pts: [False for _ in pts],
        )
        self.assertFalse(rejected.spill_detected)
        self.assertEqual(rejected.area_km2, 0.0)
        self.assertIsNone(rejected.geojson_polygon)

        # When ocean_checker confirms open sea (True), detection succeeds
        accepted = detect_oil_slick_from_image(
            spill_png,
            bbox_lon_lat=bbox,
            wind_speed_knots=11.0,
            ocean_checker=lambda pts: [True for _ in pts],
        )
        self.assertTrue(accepted.spill_detected)
        self.assertGreater(accepted.area_km2, 1.0)


if __name__ == "__main__":
    unittest.main()
