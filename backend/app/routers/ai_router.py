"""AI Rainfall Forecasting, Anomaly Detection & Smart Recommendations routes."""

from fastapi import APIRouter, Depends, Query

from ..auth import get_current_user
from ..services.ai_engine import (
    detect_anomalies,
    generate_ai_forecast,
    generate_smart_recommendations,
)


router = APIRouter(prefix="/api/ai", tags=["AI Prediction & Analytics"])


@router.get("/predict")
def get_ai_predictions(
    horizon_days: int = Query(default=14, ge=7, le=30),
    _user=Depends(get_current_user),
):
    return generate_ai_forecast(horizon_days=horizon_days)


@router.get("/anomalies")
def get_ai_anomalies(_user=Depends(get_current_user)):
    return detect_anomalies()


@router.get("/recommendations")
def get_ai_recommendations(_user=Depends(get_current_user)):
    return {"recommendations": generate_smart_recommendations()}
