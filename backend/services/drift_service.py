import math
from typing import List
from schemas import DriftSimulationRequest, DriftSimulationResponse, TrajectoryPoint

class DriftService:
    @staticmethod
    def run_rk4_simulation(req: DriftSimulationRequest) -> DriftSimulationResponse:
        is_hindcast = req.hours < 0
        total_steps = int(abs(req.hours) * 4) # 15 min time step resolution
        if total_steps == 0:
            total_steps = 1
        
        dt = req.hours / total_steps # step size in hours (negative for hindcast)

        # Convert speed & direction angles to u, v components in deg/hour
        # 1 knot = 1.852 km/h; 1 deg lat ~ 111 km
        knot_to_deg = 1.852 / 111.0

        # Current vector
        curr_rad = math.radians(90 - req.current_deg)
        u_curr = req.current_speed_knots * math.cos(curr_rad) * knot_to_deg
        v_curr = req.current_speed_knots * math.sin(curr_rad) * knot_to_deg

        # Wind vector with 3% windage coefficient & 12 deg Coriolis deflection
        wind_rad = math.radians(90 - (req.wind_deg + 12.0))
        alpha = 0.03
        u_wind = alpha * req.wind_speed_knots * math.cos(wind_rad) * knot_to_deg
        v_wind = alpha * req.wind_speed_knots * math.sin(wind_rad) * knot_to_deg

        # Total combined velocity field
        dx_dt = u_curr + u_wind
        dy_dt = v_curr + v_wind

        # Derivative function for RK4
        def f(t, x, y):
            return dx_dt, dy_dt

        trajectory: List[TrajectoryPoint] = []
        curr_x = req.start_lon
        curr_y = req.start_lat
        curr_t = 0.0

        trajectory.append(TrajectoryPoint(lat=round(curr_y, 4), lon=round(curr_x, 4), timestamp_offset_hours=round(curr_t, 2)))

        for step in range(1, total_steps + 1):
            # RK4 Integration
            k1_x, k1_y = f(curr_t, curr_x, curr_y)
            k2_x, k2_y = f(curr_t + dt / 2.0, curr_x + (dt / 2.0) * k1_x, curr_y + (dt / 2.0) * k1_y)
            k3_x, k3_y = f(curr_t + dt / 2.0, curr_x + (dt / 2.0) * k2_x, curr_y + (dt / 2.0) * k2_y)
            k4_x, k4_y = f(curr_t + dt, curr_x + dt * k3_x, curr_y + dt * k3_y)

            curr_x += (dt / 6.0) * (k1_x + 2.0 * k2_x + 2.0 * k3_x + k4_x)
            curr_y += (dt / 6.0) * (k1_y + 2.0 * k2_y + 2.0 * k3_y + k4_y)
            curr_t += dt

            trajectory.append(TrajectoryPoint(lat=round(curr_y, 4), lon=round(curr_x, 4), timestamp_offset_hours=round(curr_t, 2)))

        origin = [round(curr_y, 4), round(curr_x, 4)] if is_hindcast else [round(req.start_lat, 4), round(req.start_lon, 4)]

        return DriftSimulationResponse(
            mode="Hindcast" if is_hindcast else "Forecast",
            hours=req.hours,
            trajectory=trajectory,
            origin_point=origin
        )
