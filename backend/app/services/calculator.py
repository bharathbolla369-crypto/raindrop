"""Rainwater harvesting yield, tank capacity, overflow, and savings calculator."""

from typing import Dict, Any, List
from ..models import CalculatorRequest, CalculatorResponse


ROOF_MATERIAL_PRESETS: List[Dict[str, Any]] = [
    {
        "id": "metal_sheet",
        "name": "Corrugated Metal Sheet",
        "coefficient": 0.90,
        "efficiency_label": "High Efficiency (90%)",
        "description": "Smooth impermeable GI/galvalume roofing ideal for maximum catchment yield.",
    },
    {
        "id": "concrete_tiles",
        "name": "Concrete Slab / Clay Tiles",
        "coefficient": 0.80,
        "efficiency_label": "Medium Efficiency (80%)",
        "description": "Standard institutional RCC rooftop with slight absorption & depression loss.",
    },
    {
        "id": "asphalt_shingles",
        "name": "Asphalt / Brick Terrace",
        "coefficient": 0.70,
        "efficiency_label": "Moderate Efficiency (70%)",
        "description": "Textured residential or campus annex roof with higher wetting loss.",
    },
    {
        "id": "green_roof",
        "name": "Vegetated Green Roof",
        "coefficient": 0.50,
        "efficiency_label": "Eco Retention (50%)",
        "description": "Soil and plant layer absorbs ~50% of rain while cooling the building.",
    },
]


def compute_rainwater_harvest(req: CalculatorRequest) -> CalculatorResponse:
    """
    Core RWH engineering calculation:
    Harvestable Water (Litres) = Roof Area (m^2) * Rainfall (mm) * Runoff Coefficient
    (Since 1 mm of rain over 1 m^2 equals exactly 1 Litre of water.)
    """
    harvestable = round(req.roof_area_sqm * req.rainfall_mm * req.runoff_coefficient, 2)
    available_space = max(0.0, req.tank_capacity_liters - req.current_tank_liters)
    captured_in_tank = round(min(harvestable, available_space), 2)
    projected_tank = round(min(req.tank_capacity_liters, req.current_tank_liters + captured_in_tank), 2)
    overflow = round(max(0.0, harvestable - available_space), 2)
    fill_pct = round(min(100.0, (projected_tank / req.tank_capacity_liters) * 100.0), 1)

    cost_savings = round((captured_in_tank / 1000.0) * req.water_tariff_per_1000l, 2)
    toilet_flushes = int(captured_in_tank // 6)
    plants_watered = int(captured_in_tank // 2)
    drinking_days = int(captured_in_tank // 2)

    formula_text = (
        f"{req.roof_area_sqm:g} m² × {req.rainfall_mm:g} mm × {req.runoff_coefficient:.2f} "
        f"= {harvestable:,.1f} Litres harvestable"
    )

    return CalculatorResponse(
        harvestable_water_liters=harvestable,
        captured_in_tank_liters=captured_in_tank,
        projected_tank_liters=projected_tank,
        tank_fill_percentage=fill_pct,
        potential_overflow_liters=overflow,
        is_overflowing=overflow > 0.0,
        estimated_cost_savings=cost_savings,
        toilet_flushes_equivalent=toilet_flushes,
        plants_watered_equivalent=plants_watered,
        drinking_person_days_equivalent=drinking_days,
        formula_text=formula_text,
    )
