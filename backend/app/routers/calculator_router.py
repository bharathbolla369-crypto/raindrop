"""Interactive Rainwater Harvesting Calculator routes."""

from fastapi import APIRouter

from ..models import CalculatorRequest, CalculatorResponse
from ..services.calculator import ROOF_MATERIAL_PRESETS, compute_rainwater_harvest


router = APIRouter(prefix="/api/calculator", tags=["Rainwater Calculator"])


@router.post("/compute", response_model=CalculatorResponse)
def compute_harvest(payload: CalculatorRequest):
    return compute_rainwater_harvest(payload)


@router.get("/presets")
def get_calculator_presets():
    return {
        "roof_materials": ROOF_MATERIAL_PRESETS,
        "tank_capacities": [1000, 2500, 5000, 10000, 20000, 50000],
        "climate_presets": [
            {"label": "Drought Spell", "rainfall_mm": 15},
            {"label": "Light Shower", "rainfall_mm": 50},
            {"label": "Average Monsoon", "rainfall_mm": 120},
            {"label": "Heavy Storm", "rainfall_mm": 280},
        ],
    }
