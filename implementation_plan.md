# 🌊 Implementation Plan: SIH 2026 PS 26143 (NTRO)
## Oil Spill Detection via Satellite Imagery & AIS Vessel Correlation Engine

This plan outlines the complete end-to-end strategy, technical architecture, machine learning models, hydrodynamic drift algorithms, and interactive GIS visualization dashboard for **Problem Statement 26143 (NTRO)**.

---

## 🎯 Project Overview & Core Objectives

**Problem Statement:** Leveraging satellite imagery to determine Oil spills at sea along with AIS data correlations to identify vessel responsible for the spill.  
**Organization:** National Technical Research Organisation (NTRO)  
**Category:** Software | **Theme:** Disaster Management  

### Key System Requirements
1. **Satellite Detection & Characterization (SAR & EO):**
   - Detect oil slicks in Sentinel-1 SAR (Dual-pol VV/VH) and Sentinel-2 optical imagery using U-Net / SegFormer models.
   - Extract geometric properties: Slick Area ($\text{km}^2$), Perimeter, Convexity, Center of Mass, Aspect Ratio, and Age Estimation (weathering state).
2. **Spatiotemporal Drift Modeling (Hindcasting & Forecasting):**
   - Reverse-drift (Hindcast) using ocean surface current vectors (Copernicus CMEMS) and wind vectors (ECMWF ERA5) to compute exact origin $(x_0, y_0, t_0)$.
   - Forward-drift (Forecast) to predict slick movement for coastal disaster response.
3. **AIS Correlation & Suspect Scoring Engine:**
   - Filter transponder traffic (MMSI, IMO, Position, Speed Over Ground (SOG), Course Over Ground (COG), Vessel Type).
   - Multi-factor suspect scoring algorithm based on:
     - Spatial-temporal proximity to origin window ($P_{spatial}, P_{temporal}$)
     - Velocity & behavior anomalies (e.g., speed drop during illegal wash out)
     - Vessel risk rating (Oil Tanker vs Cargo vs Passenger)
4. **Interactive GIS Command & Control Dashboard:**
   - Mapbox / Leaflet JS visual interface showing high-res SAR overlay, slick segmentation, drift paths, vessel trajectory playback, suspect ranking table, and automated PDF forensic report export.

---

## 🏗️ Proposed Architecture & System Design

```
+-----------------------------------------------------------------------------------+
|                                 DATA INGESTION                                    |
|  - Sentinel-1 SAR (Zenodo Oil Spill Dataset / Copernicus Open Access Hub)         |
|  - MarineCadastre / AIS Historic Vessel Telemetry Records                        |
|  - ECMWF ERA5 Wind (u, v) & CMEMS Ocean Currents (u, v) Datasets                  |
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
|                             AI & NUMERICAL CORE PIPELINE                          |
|                                                                                   |
|  +-----------------------------------+   +-------------------------------------+  |
|  | 1. SAR Segmentation Engine        |   | 2. Hydrodynamic Drift Model         |  |
|  | - Preprocessing (Lee Filter/Db)   |   | - RK4 Particle Tracking Algorithm   |  |
|  | - U-Net / SegFormer Deep Learning |   | - Hindcast to (x0, y0, t0)          |  |
|  | - Property & Age Extraction       |   | - Forecast 24h/48h Drift            |  |
|  +-----------------------------------+   +-------------------------------------+  |
|                                        \       /                                  |
|                                         v     v                                   |
|  +-----------------------------------------------------------------------------+  |
|  | 3. AIS Spatio-Temporal Correlation & Vessel Scoring Engine                  |  |
|  | - Trajectory Intersect Window Filter                                        |  |
|  | - Suspect Score: S_vessel = w1*Dist + w2*Time + w3*Speed + w4*Type            |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
|                        MARITIME FORENSIC COMMAND DASHBOARD                        |
|  - Leaflet / Mapbox Interactive Map UI with Dark Hydrodynamic Theme               |
|  - Layer Toggles: SAR Raw Image | AI Mask | Hindcast Trajectory | AIS Vessel Tracks |
|  - Vessel Suspect Leaderboard & Deep Forensic Inspection Drawer                   |
|  - One-Click Legal Forensic PDF Report Generator                                  |
+-----------------------------------------------------------------------------------+
```

---

## 📋 User Review Required

> [!IMPORTANT]
> **Dataset & Simulation Strategy:**
> - **Satellite Data:** We will utilize Sentinel-1 SAR oil spill datasets (e.g. Zenodo SAR Oil Spill Dataset) pre-processed into normalized GeoTIFF / PNG tiles.
> - **AIS Data:** We will integrate real sample AIS data from MarineCadastre and synthetic maritime transponder trajectories specifically calibrated around oil slick origin windows to benchmark vessel identification accuracy.
> - **Drift Simulation Engine:** Run an embedded Runge-Kutta 4th Order (RK4) particle tracking algorithm with ocean wind (3% wind drift factor) + surface current advection vectors.

---

## 🚀 Proposed Work Plan

### Phase 1: High-Yield Technical Proposal & Presentation Documentation
- Create `SIH2026_PS26143_NTRO_OilSpill_Proposal.md` containing:
  - Executive Summary for NTRO Evaluators
  - Deep-dive Mathematical Formulas (Lee filtering, RK4 Drift Equation, Suspect Scoring Equation)
  - Detailed System Architecture & Dataset References
  - PPT Pitch Deck Slide-by-Slide Outline tailored for Jury Round

### Phase 2: Full Web GIS Interactive Dashboard Prototype (`oil-spill-sentinel/`)
Build a complete, standalone, production-grade Web Application featuring:
1. **Interactive Geospatial Map View:**
   - Dark-mode Maritime Map UI using Leaflet.js with bathymetry & satellite basemaps.
   - Dual Satellite Layer View (Raw SAR Sentinel-1 imagery & AI Segmented Slick Overlay).
2. **Spatiotemporal Drift Simulation Controller:**
   - Animated Particle Drift Engine showing backward (Hindcast red trajectory) to spill origin $(x_0,y_0,t_0)$ and forward (Forecast yellow trajectory) cleanup forecast.
3. **AIS Transponder & Vessel Tracking Stream:**
   - Interactive vessel markers with directional heading vectors, MMSI tags, speed gauges, and historical path poly-lines.
4. **Culprit Vessel Ranking & Forensic Analytics:**
   - Dynamic leaderboard sorting vessels by Suspect Score (0–100%).
   - Detailed Inspector Modal displaying distance-at-spill, velocity drop anomaly graph, ship registry specs (Tanker/Cargo/Flag), and legal evidence probability breakdown.
5. **Report & Data Export Center:**
   - Interactive modal to generate & export official NTRO Forensic Incident Reports.

---

## 🔍 Verification Plan

### Automated & Functionality Tests
- Test map initialization, layer switching, dynamic particle drift animation performance (60 FPS), AIS filtering, and suspect scoring algorithm consistency.
- Verify responsiveness across laptop, tablet, and desktop screens.

### Manual Verification & Demo Flow
- Load sample ocean spill scenario in Arabian Sea / Bay of Bengal.
- Toggle between SAR raw radar feed and U-Net slick segmentation mask.
- Trigger Hindcasting simulation to pinpoint origin $(x_0, y_0, t_0)$ at timestamp $T-6\text{h}$.
- Correlate with historical AIS tracks to reveal top suspect vessel with > 90% confidence score.
