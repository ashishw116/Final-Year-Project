from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.api import router

app = FastAPI(
    title="NTRO ASOSS - Autonomous Satellite Oil Spill Sentinel Backend",
    description="Python FastAPI engine for SAR segmentation, RK4 hydrodynamic drift modeling, and AIS suspect vessel attribution.",
    version="1.0.0"
)

# Configure CORS Middleware for Frontend React / Vite App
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
        "version": "1.0.0",
        "docs_url": "/docs"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
