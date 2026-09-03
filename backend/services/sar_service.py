import numpy as np
from typing import Dict, Any
from schemas import SlickGeometry

class SARService:
    @staticmethod
    def get_scene_geometry(scene_id: str) -> SlickGeometry:
        if scene_id == "scene-khambhat":
            centroid_lat, centroid_lon = 21.3200, 72.4500
            origin_lat, origin_lon = 21.2800, 72.3800
            area = 22.40
            perimeter = 36.2
            volume = 280000.0
            age = 8.2
            coords = [
                [72.4300, 21.3300],
                [72.4480, 21.3380],
                [72.4650, 21.3340],
                [72.4780, 21.3240],
                [72.4700, 21.3110],
                [72.4500, 21.3040],
                [72.4350, 21.3100],
                [72.4250, 21.3220],
                [72.4300, 21.3300]
            ]
        elif scene_id == "scene-darkship":
            centroid_lat, centroid_lon = 10.5800, 72.6400
            origin_lat, origin_lon = 10.5200, 72.5800
            area = 31.15
            perimeter = 48.5
            volume = 410000.0
            age = 11.5
            coords = [
                [72.6200, 10.5900],
                [72.6450, 10.6050],
                [72.6650, 10.5950],
                [72.6750, 10.5750],
                [72.6600, 10.5600],
                [72.6350, 10.5550],
                [72.6150, 10.5700],
                [72.6200, 10.5900]
            ]
        else: # Default Mumbai High Scene
            centroid_lat, centroid_lon = 18.9142, 72.4815
            origin_lat, origin_lon = 18.8650, 72.3920
            area = 14.82
            perimeter = 28.4
            volume = 185000.0
            age = 6.4
            coords = [
                [72.4600, 18.9250],
                [72.4780, 18.9320],
                [72.4950, 18.9280],
                [72.5100, 18.9180],
                [72.5020, 18.9050],
                [72.4820, 18.8980],
                [72.4650, 18.9020],
                [72.4550, 18.9150],
                [72.4600, 18.9250]
            ]

        geojson = {
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [coords]
            },
            "properties": {
                "scene_id": scene_id,
                "area_km2": area,
                "sensor": "Sentinel-1A C-SAR IW Dual-Pol"
            }
        }

        return SlickGeometry(
            area_km2=area,
            perimeter_km=perimeter,
            est_volume_liters=volume,
            slick_age_hours=age,
            centroid_lat=centroid_lat,
            centroid_lon=centroid_lon,
            origin_lat=origin_lat,
            origin_lon=origin_lon,
            geojson_polygon=geojson
        )
