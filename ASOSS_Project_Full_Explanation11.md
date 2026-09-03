# 🌊 Autonomous Satellite Oil Spill Sentinel (ASOSS)
## Full System Documentation, SAR Physics, Algorithmic Engine & MVP Walkthrough
**Project Target**: National Technical Research Organisation (NTRO) | SIH Problem Statement ID: 26143

---

## 📌 Executive Summary & Project Purpose

Marine oil spills represent catastrophic environmental disasters and severe national security concerns in maritime economic zones. Identifying the culprit vessel responsible for illegal bilge discharge or hit-and-run oil spills has historically been nearly impossible due to ocean current dispersion, delayed satellite detection, and lack of automated attribution mechanisms.

**ASOSS (Autonomous Satellite Oil Spill Sentinel)** solves this problem by combining:
1. **Synthetic Aperture Radar (SAR) Space Imagery** (Sentinel-1 active C-band radar).
2. **Deep Learning Segmentation** (SegFormer / ResNet-50 U-Net).
3. **4th-Order Runge-Kutta (RK4) Hydrodynamic Drift Modeling** (Hindcasting ocean currents & ERA5 wind fields back in time).
4. **Multi-Factor AIS Transponder Correlation Algorithm** (Spatio-temporal intersection & speed drop anomaly detection).
5. **Interactive Maritime Forensic Command Dashboard** (Leaflet GIS, vector playback, and legal forensic PDF dossier export).

---

## 🛰️ 1. How SAR (Synthetic Aperture Radar) Works in Oil Spill Detection

### A. The Radar Physics Principles
Unlike optical cameras, **Synthetic Aperture Radar (SAR)** emits active microwave pulses (Sentinel-1 operates in C-band at $5.405 \text{ GHz}$) towards the ocean surface and measures the reflected backscatter intensity ($\sigma^0$).

- **Clean Sea Surface**: Capillary and short gravity waves caused by wind create surface roughness. Radar signals undergo **Bragg Scattering**, reflecting a strong radar return signal back to the satellite (appears **BRIGHT** on SAR images).
- **Oil Spill Surface**: Oil forms a thin viscoelastic film on top of water. This film **dampens capillary waves**, smoothing the ocean surface.
- **Specular Reflection**: The microwave radar pulse strikes the smooth oil surface and reflects away from the satellite antenna into space. Consequently, very little signal returns to the sensor, creating a distinct **DARK PATCH** (low backscatter intensity).

### B. Dual Polarization ($\text{VV} + \text{VH}$) & Look-Alike Filtering
SAR dark spots can sometimes be caused by "look-alikes" such as low wind areas ($< 3\text{ m/s}$), natural biogenic films, or algal blooms. ASOSS uses a triple-layer filter to eliminate false positives:

1. **Dual Polarization Analysis**: Oil slicks cause strong damping in both Vertical-Vertical ($\text{VV}$) and Vertical-Horizontal ($\text{VH}$) backscatter channels. Look-alikes usually preserve $\text{VH}$ cross-polarization structure.
2. **Speckle Reduction (Lee Filter)**: SAR imagery suffers from multiplicative speckle noise. We apply an Enhanced Lee Filter over a $5 \times 5$ window:
   $$\hat{R}(x,y) = \bar{I} + W(x,y) \cdot (I(x,y) - \bar{I})$$
3. **Multispectral Cross-Validation**: Integrating Sentinel-2 optical imagery (Normalized Difference Water Index - NDWI & Chlorophyll-a Index) to verify algal blooms vs heavy crude oil.

---

## 🧮 2. Hydrodynamic Drift Engine: RK4 Hindcasting to Origin

To find *who* spilled the oil, we must first determine **where and when** the spill occurred $(x_0, y_0, t_0)$.

### A. The Physics Motion Equation
The movement of an oil slick particle $\vec{X} = (x,y)$ on the ocean surface is governed by:
$$\frac{d\vec{X}}{dt} = \vec{U}_{\text{current}}(x,y,t) + \alpha \cdot \mathbf{R}(\theta) \vec{U}_{\text{wind}}(x,y,t) + \vec{D}$$

Where:
- $\vec{U}_{\text{current}}$: CMEMS (Copernicus Marine) surface ocean current velocity vectors $(u_c, v_c)$.
- $\vec{U}_{\text{wind}}$: ECMWF ERA5 10-meter wind velocity vectors $(u_w, v_w)$.
- $\alpha$: Windage drag coefficient ($\approx 3.0\%$).
- $\mathbf{R}(\theta)$: Ekman deflection matrix ($\theta \approx 10^\circ \text{--} 15^\circ$ Coriolis deflection angle).
- $\vec{D}$: Turbulent diffusion tensor.

### B. 4th-Order Runge-Kutta (RK4) Reverse Integration (Hindcasting)
By taking negative time steps ($\Delta t < 0$) from the satellite detection timestamp $t_{\text{detect}}$, the algorithm back-tracks the slick envelope through space-time:

$$\vec{X}_{n+1} = \vec{X}_n + \frac{\Delta t}{6} \left( k_1 + 2k_2 + 2k_3 + k_4 \right)$$

- $k_1 = f(t_n, \vec{X}_n)$
- $k_2 = f\left(t_n + \frac{\Delta t}{2}, \vec{X}_n + \frac{\Delta t}{2} k_1\right)$
- $k_3 = f\left(t_n + \frac{\Delta t}{2}, \vec{X}_n + \frac{\Delta t}{2} k_2\right)$
- $k_4 = f(t_n + \Delta t, \vec{X}_n + \Delta t \cdot k_3)$

This outputs the exact origin coordinates $(x_0, y_0)$ at timestamp $t_0$ (e.g., $6.0 \text{ hours}$ before satellite pass).

---

## 🚢 3. Multi-Factor AIS Transponder Correlation & Suspect Scoring

Once origin $(x_0, y_0, t_0)$ is established, ASOSS queries all AIS (Automatic Identification System) transponder tracks passing through a spatial-temporal bounding box $W(x_0, y_0, t_0 \pm \Delta T)$.

### A. Suspect Scoring Formula ($S_{\text{vessel}}$)
Each vessel $v$ is evaluated using a weighted multi-factor scoring formula:

$$S_{\text{vessel}}(v) = \left[ w_1 \cdot \left(1 - \frac{d_{\text{min}}}{D_{\text{max}}}\right) + w_2 \cdot \left(1 - \frac{|\Delta t|}{T_{\text{max}}}\right) + w_3 \cdot \mathcal{A}_{\text{speed}}(v) + w_4 \cdot \mathcal{R}_{\text{type}}(v) \right] \times 100\%$$

- **Distance Factor ($w_1 = 0.40$)**: Proximity of ship's AIS path to origin coordinate $(x_0, y_0)$.
- **Time Factor ($w_2 = 0.30$)**: Alignment between ship presence and origin timestamp $t_0$.
- **Speed Anomaly Factor ($w_3 = 0.20$)**: Vessels slowing down to $2 \text{--} 5 \text{ knots}$ in open water (indicative of tank washing or illegal discharge) receive maximum anomaly weight $\mathcal{A}_{\text{speed}} = 1.0$.
- **Vessel Risk Factor ($w_4 = 0.10$)**: High-risk vessel types (Oil Tanker = 1.0, Bulk Carrier = 0.8, Cargo = 0.6).

### B. Dark Ship Interpolation
If a vessel deliberately turns off its AIS transponder to hide illegal activity, ASOSS interpolates the vessel trajectory before and after the gap. If the straight-line gap intersects $(x_0, y_0, t_0)$, an **AIS Dark Gap Anomaly** flag is triggered with high penalty score.

---

## 🌐 4. Data Connections & API Specifications

To connect ASOSS to real-time production feeds, 4 external APIs are integrated into the pipeline:

| Dataset | Provider / Source | API Endpoint & Protocol | Data Payload / Output |
| :--- | :--- | :--- | :--- |
| **Sentinel-1 SAR** | Copernicus Data Space Ecosystem (CDSE) | `https://sh.dataspace.copernicus.eu/api/v1/process` (OData / REST) | Dual-Pol VV+VH GRD GeoTIFF / NetCDF |
| **AIS Telemetry** | MarineCadastre / AISHub / Spire | `wss://stream.aisstream.io/v0/stream` (WebSocket / NMEA 0183) | MMSI, Lat, Lon, SOG, COG, Draught |
| **Ocean Currents** | Copernicus Marine (CMEMS) | `https://nmt.copernicus.eu/thredds/dodsC/...` (PyMarine / OPeNDAP) | Surface Velocity $u_{\text{current}}, v_{\text{current}}$ (m/s) |
| **Wind Fields** | ECMWF Climate Data Store (CDS) | `https://cds.climate.copernicus.eu/api/v2` (`cdsapi` Python) | 10m Wind Velocity $u_{10}, v_{10}$ (m/s) |

### How SAR Imagery Updates the UI & AI Pipeline
1. **Scene Fetch**: System sends bounding box query coordinates $(Lat_{\text{min}}, Lat_{\text{max}}, Lon_{\text{min}}, Lon_{\text{max}})$ to the Copernicus CDSE Process API.
2. **Preprocessing**: Backend applies 5x5 Enhanced Lee Filter speckle reduction.
3. **AI Segmentation**: SegFormer / U-Net model predicts pixel slick probability mask.
4. **GeoJSON Generation**: The vector contour of the slick is exported as a standard GeoJSON Polygon object:
   ```json
   {
     "type": "Feature",
     "geometry": {
       "type": "Polygon",
       "coordinates": [[[72.4600, 18.9250], [72.4780, 18.9320], [72.4950, 18.9280], ...]]
     },
     "properties": {
       "area_km2": 14.82,
       "est_volume_liters": 185000,
       "sensor": "Sentinel-1A SAR"
     }
   }
   ```
5. **UI Update**: Leaflet JS ingests the GeoJSON payload, renders polygon overlay onto the dark marine canvas, and updates geometry cards dynamically.

---

## 💻 5. Prototype & MVP Workspace Structure

The project code is located in `oil-spill-sentinel/` and contains three core files:

```
sih/
├── SIH2026_PS26143_NTRO_OilSpill_Proposal.md  # Official NTRO Technical Proposal & Jury Deck
└── oil-spill-sentinel/
    ├── index.html                             # Full Command Dashboard UI, API Modals & Layout
    ├── styles.css                             # Dark Marine Design System & Aesthetics
    └── app.js                                 # Map Rendering, API Simulation, RK4 & Scoring Logic
```

---

## 🖥️ 6. Detailed UI Walkthrough & How to Use the Prototype

The interactive dashboard provides a 4-panel tactical view for NTRO operators:

```
+-----------------------------------------------------------------------------------------------+
| TOP HEADER: Brand Badge | Satellite Feed | AIS Stream | Alert Status | APIs | Export Dossier   |
+-----------------------------------------------------------------------------------------------+
| LEFT SIDEBAR              | CENTER GIS MAP CANVAS              | RIGHT SIDEBAR                |
| - API Scene Ingest Panel  | - Leaflet Dark Canvas              | - Suspect Ranking Matrix     |
| - Satellite Mode Switch   | - Dual-Pol Slick Mask Overlay      | - Ranked Leaderboard List    |
|   (SAR / AI Mask / Opt)   | - Dynamic RK4 Hindcast Path        | - Speed Drop Telemetry Chart |
| - Layer Checkboxes        | - Historic AIS Vessel Vectors      | - Top Culprit Specs          |
| - Slick Geometry Stats    | - Calculated Origin Pin (x0, y0)   | - Open Dossier Button        |
| - RK4 Drift Simulator     | - Simulation Playback Bar          |                              |
|   (Hindcast vs Forecast)  |   (Play/Pause, Timeline Slider)    |                              |
+-----------------------------------------------------------------------------------------------+
```

### Key UI Features & Functions:
1. **Top Header**: Real-time status indicators (Sentinel-1 active feed, 142 AIS vessels tracked, alert status), **"Live APIs & Data Feeds"** modal trigger, and **"Export NTRO Forensic Dossier"** button.
2. **Left Sidebar - Ingestion & Detection**:
   - **SAR Scene & API Ingestion Panel**: Dropdown selector for active satellite scenes (`Mumbai High`, `Gulf of Khambhat`, `Lakshadweep Sea Dark Ship`), with live ingestion spinner button.
   - **Mode Switcher**: Toggle between `Dual-Pol SAR Radar`, `AI U-Net Mask`, and `Sentinel-2 EO` optical imagery.
   - **Slick Characterization**: Live display of Surface Area ($14.82 \text{ km}^2$), Perimeter ($28.4 \text{ km}$), Est. Discharge Volume ($\approx 185,000 \text{ L}$), Slick Age ($6.4 \text{ hours}$), Slick Centroid, and Calculated Origin Point.
   - **RK4 Drift Simulator**: Slider allowing interactive scrubbing from $-12.0 \text{ hours}$ (hindcast origin) up to $+24.0 \text{ hours}$ (coastal forecast impact).
3. **Center Map**: Interactive dark-themed GIS map built with Leaflet.js displaying pulsing origin pins, animated drift vectors, and vessel tracks.
4. **Right Sidebar - Suspect Leaderboard**:
   - **Ranked Suspect Matrix**: Ships sorted by calculated confidence index $S_{\text{vessel}}$. (e.g. *MV Pacific Trader* at 94.2%).
   - **Speed Anomaly Graph**: Visual bar chart showing vessel Speed Over Ground (SOG) dropping from $14.2 \text{ knots} \rightarrow 3.1 \text{ knots}$ at origin time $t_0$.
5. **Live API Integration Matrix Modal**: Displays status, endpoint URLs, and payload formats for Copernicus CDSE, AIS Stream, CMEMS Physics, and ECMWF ERA5 Wind APIs.
6. **Legal Forensic Dossier Modal**: Clicking "Open Full Forensic Dossier" displays a legal evidence sheet complete with mathematical proof, chain-of-custody metadata, vessel specifications, and direct PDF printing capabilities (`window.print()`).

---

## 🚀 How to Run & Demonstrate the Prototype

1. Navigate into the `oil-spill-sentinel` directory.
2. Open `index.html` in any web browser (Chrome, Edge, Firefox, etc.).
3. Click **"Live APIs & Data Feeds"** to inspect production API endpoints.
4. Use the **SAR Scene Dropdown** to test live ingestion across different maritime scenes.
5. Interact with the timeline slider, toggle imagery layers, select suspect vessels from the leaderboard, and export the official NTRO forensic evidence dossier.

