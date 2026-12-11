"""Water History CRUD and Daily/Weekly/Monthly CSV & PDF Report routes."""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from ..auth import get_current_user, require_roles
from ..database import db_session, mirror_to_supabase, rows_to_list, utc_now_iso
from ..models import DailyRecordCreate, DailyRecordUpdate
from ..services.report_service import (
    PeriodType,
    build_report_summary,
    export_report_csv,
    export_report_pdf,
)


router = APIRouter(prefix="/api", tags=["Water History & Reports"])


@router.get("/history")
def list_daily_history(
    start_date: Optional[str] = Query(default=None),
    end_date: Optional[str] = Query(default=None),
    limit: int = Query(default=90, ge=1, le=365),
    _user=Depends(get_current_user),
):
    query = "SELECT * FROM daily_water_records WHERE 1=1"
    params = []
    if start_date:
        query += " AND record_date >= ?"
        params.append(start_date)
    if end_date:
        query += " AND record_date <= ?"
        params.append(end_date)
    query += " ORDER BY record_date DESC LIMIT ?"
    params.append(limit)

    with db_session() as conn:
        rows = rows_to_list(conn.execute(query, params).fetchall())
    return {"records": rows}


@router.post("/history", status_code=status.HTTP_201_CREATED)
def create_daily_record(
    payload: DailyRecordCreate,
    _user=Depends(require_roles("administrator", "faculty")),
):
    water_saved = round(min(payload.harvested_liters, payload.consumed_liters), 1)
    now_iso = utc_now_iso()
    with db_session() as conn:
        existing = conn.execute(
            "SELECT id FROM daily_water_records WHERE record_date = ?", (payload.record_date,)
        ).fetchone()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"A daily record for {payload.record_date} already exists.",
            )
        cur = conn.execute(
            """
            INSERT INTO daily_water_records (
                record_date, rainfall_mm, harvested_liters, consumed_liters,
                overflow_liters, avg_tank_level_liters, water_saved_liters,
                data_source, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?)
            """,
            (
                payload.record_date,
                payload.rainfall_mm,
                payload.harvested_liters,
                payload.consumed_liters,
                payload.overflow_liters,
                payload.avg_tank_level_liters,
                water_saved,
                payload.notes.strip(),
                now_iso,
            ),
        )
        row = dict(
            conn.execute("SELECT * FROM daily_water_records WHERE id = ?", (cur.lastrowid,)).fetchone()
        )

    mirror_to_supabase(
        "daily_water_records",
        {
            "record_date": row["record_date"],
            "rainfall_mm": row["rainfall_mm"],
            "harvested_liters": row["harvested_liters"],
            "consumed_liters": row["consumed_liters"],
            "overflow_liters": row["overflow_liters"],
            "avg_tank_level_liters": row["avg_tank_level_liters"],
            "water_saved_liters": row["water_saved_liters"],
            "data_source": "manual",
            "notes": row["notes"],
            "created_at": now_iso,
        },
    )
    return row


@router.put("/history/{record_id}")
def update_daily_record(
    record_id: int,
    payload: DailyRecordUpdate,
    _user=Depends(require_roles("administrator", "faculty")),
):
    with db_session() as conn:
        existing = conn.execute("SELECT * FROM daily_water_records WHERE id = ?", (record_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Daily record not found.")
        current = dict(existing)

        updates = {}
        for field in (
            "rainfall_mm",
            "harvested_liters",
            "consumed_liters",
            "overflow_liters",
            "avg_tank_level_liters",
            "notes",
        ):
            val = getattr(payload, field)
            if val is not None:
                updates[field] = val.strip() if isinstance(val, str) else val

        if updates:
            harv = float(updates.get("harvested_liters", current["harvested_liters"]))
            cons = float(updates.get("consumed_liters", current["consumed_liters"]))
            updates["water_saved_liters"] = round(min(harv, cons), 1)
            set_clause = ", ".join(f"{k} = ?" for k in updates)
            conn.execute(
                f"UPDATE daily_water_records SET {set_clause} WHERE id = ?",
                list(updates.values()) + [record_id],
            )
        updated = dict(conn.execute("SELECT * FROM daily_water_records WHERE id = ?", (record_id,)).fetchone())
    return updated


@router.delete("/history/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_daily_record(
    record_id: int,
    _user=Depends(require_roles("administrator")),
):
    with db_session() as conn:
        existing = conn.execute("SELECT id FROM daily_water_records WHERE id = ?", (record_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Daily record not found.")
        conn.execute("DELETE FROM daily_water_records WHERE id = ?", (record_id,))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/reports/summary")
def get_report_summary(
    period: PeriodType = Query(default="daily"),
    _user=Depends(get_current_user),
):
    return build_report_summary(period=period)


@router.get("/reports/export/csv")
def download_csv_report(
    period: PeriodType = Query(default="daily"),
    _user=Depends(get_current_user),
):
    csv_bytes = export_report_csv(period=period)
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="raindrop_{period}_report.csv"'},
    )


@router.get("/reports/export/pdf")
def download_pdf_report(
    period: PeriodType = Query(default="daily"),
    _user=Depends(get_current_user),
):
    pdf_bytes = export_report_pdf(period=period)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="raindrop_{period}_report.pdf"'},
    )
