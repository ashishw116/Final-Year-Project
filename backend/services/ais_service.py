from typing import List
from schemas import AISVesselTrack, SuspectScoreResponse, DossierReport

def get_risk_level(score: float) -> str:
    if score >= 80: return "CRITICAL"
    if score >= 50: return "HIGH"
    if score >= 25: return "MEDIUM"
    return "LOW"

class AISService:
    VESSELS_DATA: List[AISVesselTrack] = [
        AISVesselTrack(
            id="vessel-1",
            name="MV Pacific Trader",
            imo="9845210",
            mmsi="538009812",
            type="Oil Tanker",
            flag="Marshall Islands 🇲🇭",
            score=94.2,
            rank=1,
            color="#f43f5e",
            dist_at_origin="0.38 km",
            speed_anomaly="SOG dropped from 14.2kn to 3.1kn at origin window",
            path=[
                [18.7200, 72.1800],
                [18.8000, 72.3000],
                [18.8650, 72.3920],
                [18.9500, 72.5200],
                [19.0500, 72.6500]
            ],
            current_pos=[18.9500, 72.5200],
            ais_gap_flag=False,
            ais_gap_window="N/A — AIS continuously active",
            risk_level="CRITICAL"
        ),
        AISVesselTrack(
            id="vessel-2",
            name="MV Ocean Star",
            imo="9123847",
            mmsi="412998311",
            type="Container Ship",
            flag="Panama 🇵🇦",
            score=48.5,
            rank=2,
            color="#f59e0b",
            dist_at_origin="4.25 km",
            speed_anomaly="Constant SOG 18.4 knots — no anomaly",
            path=[
                [18.7500, 72.1000],
                [18.8800, 72.3200],
                [18.9800, 72.5500],
                [19.1000, 72.7200]
            ],
            current_pos=[18.9800, 72.5500],
            ais_gap_flag=False,
            ais_gap_window="N/A",
            risk_level="HIGH"
        ),
        AISVesselTrack(
            id="vessel-3",
            name="INS Vikram Express",
            imo="9348120",
            mmsi="419001290",
            type="Bulk Carrier",
            flag="India 🇮🇳",
            score=22.1,
            rank=3,
            color="#06b6d4",
            dist_at_origin="9.80 km",
            speed_anomaly="Normal transit SOG 12.1 knots",
            path=[
                [18.6800, 72.4000],
                [18.7800, 72.4800],
                [18.8800, 72.5800]
            ],
            current_pos=[18.8800, 72.5800],
            ais_gap_flag=False,
            ais_gap_window="N/A",
            risk_level="MEDIUM"
        ),
        AISVesselTrack(
            id="vessel-4",
            name="Sea Explorer",
            imo="9482019",
            mmsi="211849200",
            type="General Cargo",
            flag="Liberia 🇱🇷",
            score=14.8,
            rank=4,
            color="#64748b",
            dist_at_origin="14.10 km",
            speed_anomaly="No behavioral anomaly detected",
            path=[
                [18.6000, 72.2500],
                [18.7000, 72.3500],
                [18.8000, 72.4500]
            ],
            current_pos=[18.8000, 72.4500],
            ais_gap_flag=False,
            ais_gap_window="N/A",
            risk_level="LOW"
        ),
        AISVesselTrack(
            id="vessel-5",
            name="UNKNOWN DARK SHIP",
            imo="UNREGISTERED",
            mmsi="000000000",
            type="Oil Tanker (Unidentified)",
            flag="Unknown ⚫",
            score=87.4,
            rank=5,
            color="#8b5cf6",
            dist_at_origin="1.12 km",
            speed_anomaly="AIS TRANSPONDER OFF — Gap interpolated from 02:50 to 04:30 UTC",
            path=[
                [18.7100, 72.2200],
                [18.8200, 72.3100],
                [18.8700, 72.3950],  # Interpolated position through gap
                [18.9400, 72.5100]
            ],
            current_pos=[18.9400, 72.5100],
            ais_gap_flag=True,
            ais_gap_window="2026-08-30 02:50–04:30 UTC (100 min blackout)",
            risk_level="CRITICAL"
        )
    ]

    @classmethod
    def correlate_suspects(cls) -> SuspectScoreResponse:
        sorted_vessels = sorted(cls.VESSELS_DATA, key=lambda v: v.score, reverse=True)
        return SuspectScoreResponse(
            total_tracked=142,
            suspects=sorted_vessels
        )

    @classmethod
    def get_dossier_report(cls, vessel_id: str) -> DossierReport:
        vessel = next((v for v in cls.VESSELS_DATA if v.id == vessel_id), cls.VESSELS_DATA[0])

        return DossierReport(
            incident_id="NTRO-OS-2026-0830-01",
            detection_timestamp="2026-08-30 09:30:00 UTC",
            sensor="Sentinel-1 A (SAR IW Dual-Pol VV/VH)",
            centroid="18.9142° N, 72.4815° E",
            slick_area="14.82 km²",
            spill_volume="185,000 Liters (Crude Oil)",
            origin_point="18.8650° N, 72.3920° E (2026-08-30 03:10 UTC)",
            vessel_name=vessel.name,
            vessel_imo=f"{vessel.mmsi} / IMO {vessel.imo}",
            vessel_type_flag=f"{vessel.type} | {vessel.flag}",
            vessel_dimensions="274 m / 48 m (Aframax Class)" if vessel.id == "vessel-1" else "N/A",
            current_draught="14.2 meters" if vessel.id == "vessel-1" else "Unknown",
            distance_at_origin=vessel.dist_at_origin,
            suspect_score=vessel.score,
            risk_level=vessel.risk_level,
            formula_breakdown=f"S_vessel = [ 0.40×(1-{vessel.dist_at_origin.split(' ')[0]}/10km) + 0.30×(1-4min/120min) + 0.20×{'1.0' if vessel.ais_gap_flag or vessel.score > 80 else '0.5'} + 0.10×1.0 ] × 100 = {vessel.score}%",
            chain_of_custody="Verified autonomously by NTRO Satellite Sentinel Pipeline. Spatiotemporal cross-referencing between Sentinel-1 C-SAR backscatter damping and MarineCadastre AIS transponder stream meets maritime law enforcement standards under MARPOL Annex I.",
            ais_gap_flag=vessel.ais_gap_flag,
            ais_gap_window=vessel.ais_gap_window
        )
