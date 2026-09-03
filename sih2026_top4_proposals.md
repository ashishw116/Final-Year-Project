# 🚀 SIH 2026: Tier-1 Winning Proposals & Technical Documentation

This document provides a comprehensive technical analysis, system architecture, and strategic roadmap for the **Top 4 Shortlisted Problem Statements** for Smart India Hackathon (SIH) 2026.

---

## 📊 1. Tier-1 Master Comparison Matrix

| Option | PS Number | Organization | Title | Recommended By | Primary Domain | Winning Probability |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Option 1** | **SIH26037** | MathWorks | Adaptive Path Planning & Collision Avoidance on Unstructured Indian Roads | **Ash** ⭐ | Autonomous Vehicles / Robotics | **95% (S-Tier)** |
| **Option 2** | **SIH26143** | NTRO | Oil Spill Detection via Satellite Imagery + AIS Vessel Correlation | **Digvijay** ⭐ | Disaster Mgmt / GIS & Space | **92% (S-Tier)** |
| **Option 3** | **SIH26166** | ISRO | Multi-modal, Sun Angle & Scale Invariant Chandrayaan-2 Image Correspondence | **Prathamesh** ⭐ | Space Tech / Computer Vision | **90% (S-Tier)** |
| **Option 4** | **SIH26117** | MRPL | Sovereign On-Premise Agentic AI Workbench using Open-Weight Multimodal LLMs | **Prathamesh** ⭐ | Smart Automation / Agentic AI | **88% (S-Tier)** |

---

## 🏎️ 2. Deep Dive: SIH26037 (MathWorks - Autonomous Indian Road Driving)

> [!IMPORTANT]
> **Ash's Pick ⭐**
> **Why it's a Strategic Winner:** Sponsored directly by **MathWorks**. Utilizing MATLAB/Simulink or ROS2/CARLA to navigate unstructured Indian road chaotic obstacles (potholes, stray cattle, unlaned traffic) creates a visually stunning live demo that evaluators love.

### System Architecture
```
  +--------------------------------------------------------------+
  |                   1. PERCEPTION LAYER                        |
  |  - YOLOv8 (Pothole, Stray Cattle, Auto-Rickshaw Detection)   |
  |  - Lane-less Road Boundary Segmentation                       |
  +--------------------------------------------------------------+
                                 |
                                 v
  +--------------------------------------------------------------+
  |                2. ADAPTIVE PATH PLANNER                      |
  |  - Hybrid A* / Dynamic Window Approach (DWA)                 |
  |  - Dynamic obstacle trajectory prediction                    |
  +--------------------------------------------------------------+
                                 |
                                 v
  +--------------------------------------------------------------+
  |              3. VEHICLE CONTROL SYSTEM (PID/MPC)             |
  |  - Steering angle, throttle & emergency braking control       |
  +--------------------------------------------------------------+
                                 |
                                 v
  +--------------------------------------------------------------+
  |              4. SIMULATION ENVIRONMENT DEMO                  |
  |  - CARLA Simulator / MATLAB Automated Driving Toolbox        |
  +--------------------------------------------------------------+
```

### Technical Stack
* **Simulation Engine:** CARLA Simulator / MATLAB Simulink (Automated Driving Toolbox).
* **Vision & Detection:** Python, OpenCV, YOLOv8 (trained on Indian Driving Dataset - IDD).
* **Motion Planning:** C++ / Python (Hybrid A*, Dynamic Window Approach).

### Winning "WOW Factor" Demo
A live 3D screen recording/simulation showing an autonomous vehicle smoothly steering around potholes, braking for stray cattle, and maneuvering around unlaned traffic with zero collisions.

---

## 🌊 3. Deep Dive: SIH26143 (NTRO - Oil Spill & AIS Vessel Tracking)

> [!IMPORTANT]
> **Digvijay's Pick ⭐**
> **Why it's a Strategic Winner:** Issued by **NTRO**. Combines satellite marine remote sensing with live marine transponder (AIS) telemetry data. Extremely high technical barrier that eliminates generic web dev teams.

### System Architecture
```
  +--------------------------------------------------------------+
  |                  1. SATELLITE IMAGE PIPELINE                 |
  |  - Sentinel-1 SAR / Sentinel-2 Multispectral Imagery          |
  |  - Deep Learning Segmentation (U-Net / SegFormer)            |
  +--------------------------------------------------------------+
                                 |
                                 v
  +--------------------------------------------------------------+
  |              2. AIS VESSEL DATA CORRELATION ENGINE           |
  |  - Ingest AIS transponder history (vessel ID, speed, heading)|
  |  - Spatio-temporal intersection matching                      |
  +--------------------------------------------------------------+
                                 |
                                 v
  +--------------------------------------------------------------+
  |            3. MARITIME FORENSIC COMMAND DASHBOARD            |
  |  - Interactive Mapbox / Leaflet.js ocean view                |
  |  - Pinpoints suspect ship name, IMO number, timestamp        |
  +--------------------------------------------------------------+
```

### Technical Stack
* **Satellite Data:** Sentinel-1 (SAR Radar data), Sentinel-2 (Multispectral).
* **AI Model:** U-Net / SAM 2 (Segment Anything Model 2) for slick polygon extraction.
* **AIS Tracking & Map:** PyAIS, Python GeoPandas, Mapbox GL JS / OpenLayers.

### Winning "WOW Factor" Demo
Select an ocean region on a map UI -> AI highlights an oil slick in red -> System overlays historical ship transponder routes -> Displays alert card: *"94% Probability: Vessel MV Ocean Carrier (IMO: 9876543) caused spill at 03:14 UTC"*.

---

## 🌕 4. Deep Dive: SIH26166 (ISRO - Chandrayaan-2 Image Correspondence)

> [!IMPORTANT]
> **Prathamesh's Pick ⭐**
> **Why it's a Strategic Winner:** Direct **ISRO** problem statement. Solves a core space imaging problem (matching lunar photos captured under different sun angles, shadows, and camera scales).

### System Architecture
```
  +--------------------------------------------------------------+
  |                  1. RADIOMETRIC PRE-PROCESSING               |
  |  - CLAHE (Histogram Equalization) for shadow mitigation      |
  |  - Multi-scale pyramid normalization                        |
  +--------------------------------------------------------------+
                                 |
                                 v
  +--------------------------------------------------------------+
  |               2. DEEP FEATURE MATCHING ENGINE                |
  |  - LoFTR (Local Feature TRansformer) / SuperPoint            |
  |  - Shadow-invariant landform contour extraction              |
  +--------------------------------------------------------------+
                                 |
                                 v
  +--------------------------------------------------------------+
  |            3. GEOMETRIC HOMOGRAPHY & REGISTRATION            |
  |  - MAGSAC++ outlier rejection                                |
  |  - Sub-pixel alignment & distortion correction               |
  +--------------------------------------------------------------+
```

### Technical Stack
* **Core Framework:** Python, PyTorch, Kornia, OpenCV.
* **Deep Matchers:** LoFTR, SuperPoint, LightGlue, RoMa.
* **Data Sources:** ISRO PRADAN Portal (Chandrayaan-2 OHRC, TMC, IIRS datasets).

### Winning "WOW Factor" Demo
Upload two Chandrayaan-2 tiles of the Lunar South Pole (one with heavy shadows, one with high sun) -> System aligns them seamlessly with < 1.2 pixel RMSE error -> Interactive slider displays translucent overlay.

---

## 🏢 5. Deep Dive: SIH26117 (MRPL - Sovereign On-Premise Agentic AI Workbench)

> [!IMPORTANT]
> **Prathamesh's Pick ⭐**
> **Why it's a Strategic Winner:** "Boring Enterprise Title" filters out 90% of teams, but under the hood, it is cutting-edge **Agentic AI (LangGraph + Air-Gapped Local LLMs)**.

### System Architecture
```
  +--------------------------------------------------------------+
  |              1. AIR-GAPPED LOCAL LLM BACKBONE                |
  |  - Ollama / vLLM running open-weight models (Llama 3.2, Qwen)|
  |  - 100% offline, zero data leaves local network              |
  +--------------------------------------------------------------+
                                 |
                                 v
  +--------------------------------------------------------------+
  |                 2. LANGGRAPH MULTI-AGENT ENGINE              |
  |  - Document Parser Agent (Engineering PDFs, CAD, P&ID)       |
  |  - Compliance Inspector Agent                                |
  |  - Executive Summary Generator Agent                         |
  +--------------------------------------------------------------+
                                 |
                                 v
  +--------------------------------------------------------------+
  |                 3. ENTERPRISE WORKBENCH UI                   |
  |  - Next.js / Tailwind CSS Workbench UI                       |
  |  - Role-based Access Control & Audit Trails                  |
  +--------------------------------------------------------------+
```

### Technical Stack
* **Local LLM Engine:** Ollama / vLLM (`Llama-3.2-Vision`, `Qwen-2.5-Coder`).
* **Agentic Framework:** LangGraph, LlamaIndex, ChromaDB / Qdrant vector database.
* **Frontend UI:** Next.js, Tailwind CSS, TypeScript.

### Winning "WOW Factor" Demo
Disconnect Wi-Fi completely (100% offline mode) -> Drag & drop a 50-page complex industrial engineering manual -> Agentic AI automatically extracts P&ID safety violations and generates a downloadable PDF audit report in 10 seconds.

### 📌 Recommendation Summary
Lock in **Option 1 (SIH26037 - Autonomous Driving)** or **Option 2 (SIH26143 - Oil Spill + AIS Tracking)** as your primary submission for the SIH 2026 registration!
