from typing import List
from schemas import LiveAlert, AlertFeedResponse
from datetime import datetime, timezone

class AlertService:
    ALERTS: List[LiveAlert] = [
        LiveAlert(
            id="alert-001",
            severity="CRITICAL",
            type="OIL_SPILL_DETECTED",
            message="High-confidence oil slick detected in Mumbai High offshore block. Area: 14.82 km². AI confidence: 94.7%",
            timestamp="2026-08-30 09:30:14 UTC",
            vessel_name="MV Pacific Trader (Suspect)"
        ),
        LiveAlert(
            id="alert-002",
            severity="CRITICAL",
            type="AIS_GAP_ANOMALY",
            message="Dark ship detected — AIS transponder blackout for 100 minutes. Vessel trajectory intersects spill origin window.",
            timestamp="2026-08-30 04:35:00 UTC",
            vessel_name="UNKNOWN DARK SHIP"
        ),
        LiveAlert(
            id="alert-003",
            severity="HIGH",
            type="SUSPECT_VESSEL_FLAGGED",
            message="MV Pacific Trader flagged as primary suspect. Attribution score: 94.2%. SOG anomaly confirmed at origin timestamp.",
            timestamp="2026-08-30 09:42:01 UTC",
            vessel_name="MV Pacific Trader"
        ),
        LiveAlert(
            id="alert-004",
            severity="HIGH",
            type="HINDCAST_ORIGIN_COMPUTED",
            message="RK4 hindcast complete. Calculated spill origin: 18.8650°N, 72.3920°E at T-6.4h (03:10 UTC). Error margin < 1.8 km.",
            timestamp="2026-08-30 09:45:00 UTC",
            vessel_name=None
        ),
        LiveAlert(
            id="alert-005",
            severity="MEDIUM",
            type="SHORE_IMPACT_FORECAST",
            message="Forecast model predicts slick may reach Alibag coastal zone within 18 hours if drift continues at current bearing.",
            timestamp="2026-08-30 10:15:00 UTC",
            vessel_name=None
        ),
        LiveAlert(
            id="alert-006",
            severity="LOW",
            type="SECONDARY_VESSEL_CLEARED",
            message="INS Vikram Express cleared from suspect list. Distance at origin: 9.80 km. No speed anomaly detected.",
            timestamp="2026-08-30 09:50:00 UTC",
            vessel_name="INS Vikram Express"
        ),
    ]

    @classmethod
    def get_alert_feed(cls) -> AlertFeedResponse:
        critical_count = sum(1 for a in cls.ALERTS if a.severity in ("CRITICAL", "HIGH"))
        return AlertFeedResponse(
            total_alerts=len(cls.ALERTS),
            alerts=cls.ALERTS
        )
