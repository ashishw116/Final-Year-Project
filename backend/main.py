from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.api import router
from services.ais_service import AISService


@asynccontextmanager
async def lifespan(app: FastAPI):
    await AISService.auto_start_if_configured()
    yield
    await AISService.stop_replay(clear_replay_vessels=False)
    await AISService.stop_digitraffic(clear_vessels=False)
    if AISService._worker_task and not AISService._worker_task.done():
        AISService._worker_task.cancel()


app = FastAPI(
    title="NTRO ASOSS - Autonomous Satellite Oil Spill Sentinel Backend",
    description="Real-time FastAPI engine for Copernicus SAR ingestion, time-varying RK4 hydrodynamic drift modeling, and live AIS suspect attribution.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/")
def root():
    return {
        "system": "NTRO ASOSS Command Engine",
        "status": "ONLINE",
        "version": "2.0.0",
        "docs_url": "/docs",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
