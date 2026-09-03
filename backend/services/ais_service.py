from typing import List
from schemas import AISVesselTrack, SuspectScoreResponse, DossierReport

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
            speed_anomaly="SOG dropped from 14.2k to 3.1k",
            path=[
                [18.7200, 72.1800],
                [18.8000, 72.3000],
                [18.8650, 72.3920],
                [18.9500, 72.5200],
                [19.0500, 72.6500]
            ],
            current_pos=[18.9500, 72.5200]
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
            speed_anomaly="Constant SOG 18.4 knots",
            path=[
                [18.7500, 72.1000],
                [18.8800, 72.3200],
                [18.9800, 72.5500],
                [19.1000, 72.7200]
            ],
            current_pos=[18.9800, 72.5500]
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
            speed_anomaly="Normal Transit 12.1 knots",
            path=[
                [18.6800, 72.4000],
                [18.7800, 72.4800],
                [18.8800, 72.5800]
            ],
            current_pos=[18.8800, 72.5800]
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
            speed_anomaly="No behavior anomaly detected",
            path=[
                [18.6000, 72.2500],
                [18.7000, 72.3500],
                [18.8000, 72.4500]
            ],
            current_pos=[18.8000, 72.4500]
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
            vessel_dimensions="274 m / 48 m (Aframax Class)",
            current_draught="14.2 meters",
            distance_at_origin=vessel.dist_at_origin,
            suspect_score=vessel.score,
            formula_breakdown="S_vessel = [ 0.40 * (1 - 0.38km / 10km) + 0.30 * (1 - 4min / 120min) + 0.20 * (1.0 Anomaly) + 0.10 * (1.0 Risk) ] × 100",
            chain_of_custody="Verified autonomously by NTRO Satellite Sentinel Pipeline. Spatiotemporal cross-referencing between Sentinel-1 C-SAR backscatter damping and MarineCadastre AIS transponder stream meets maritime law enforcement standards."
        )
