from fastapi import APIRouter, HTTPException
from schemas import (
    SARSceneRequest, SlickGeometry,
    DriftSimulationRequest, DriftSimulationResponse,
    SuspectScoreResponse, DossierReport
)
from services.sar_service import SARService
from services.drift_service import DriftService
from services.ais_service import AISService

router = APIRouter(prefix="/api/v1", tags=["ASOSS Pipeline APIs"])

@router.post("/sar/ingest", response_model=SlickGeometry)
def ingest_sar_scene(req: SARSceneRequest):
    return SARService.get_scene_geometry(req.scene_id)

@router.post("/drift/simulate", response_model=DriftSimulationResponse)
def simulate_drift(req: DriftSimulationRequest):
    return DriftService.run_rk4_simulation(req)

@router.get("/ais/correlate", response_model=SuspectScoreResponse)
def correlate_ais_tracks():
    return AISService.correlate_suspects()

@router.get("/dossier/{vessel_id}", response_model=DossierReport)
def get_forensic_dossier(vessel_id: str):
    return AISService.get_dossier_report(vessel_id)
