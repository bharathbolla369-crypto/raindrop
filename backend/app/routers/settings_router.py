"""System configuration & IoT key management routes."""

import secrets
from fastapi import APIRouter, Depends

from ..auth import get_current_user, require_roles
from ..database import db_session, utc_now_iso
from ..models import SystemSettingsOut, SystemSettingsUpdate
from ..services.sensor_service import get_system_settings_row


router = APIRouter(prefix="/api/settings", tags=["System Settings"])


@router.get("", response_model=SystemSettingsOut)
def get_settings_endpoint(current_user=Depends(get_current_user)):
    row = get_system_settings_row()
    # Mask full IoT write key for non-admin/non-faculty viewers
    if current_user["role"] == "student":
        key = row["iot_api_key"]
        row["iot_api_key"] = f"{key[:8]}••••{key[-4:]}" if len(key) > 12 else "••••••••"
    return row


@router.put("", response_model=SystemSettingsOut)
def update_settings_endpoint(
    payload: SystemSettingsUpdate,
    _user=Depends(require_roles("administrator", "faculty")),
):
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        return get_system_settings_row()

    updates["updated_at"] = utc_now_iso()
    set_clause = ", ".join(f"{k} = ?" for k in updates)
    with db_session() as conn:
        conn.execute(
            f"UPDATE system_settings SET {set_clause} WHERE id = 1",
            list(updates.values()),
        )
    return get_system_settings_row()


@router.post("/rotate-iot-key", response_model=SystemSettingsOut)
def rotate_iot_key(_admin=Depends(require_roles("administrator"))):
    new_key = f"raindrop-{secrets.token_hex(12)}"
    with db_session() as conn:
        conn.execute(
            "UPDATE system_settings SET iot_api_key = ?, updated_at = ? WHERE id = 1",
            (new_key, utc_now_iso()),
        )
    return get_system_settings_row()
