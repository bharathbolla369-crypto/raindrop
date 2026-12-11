"""Water history aggregation and CSV / PDF report generation."""

import csv
from datetime import datetime, timezone
import io
from typing import Any, Dict, List, Literal

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..database import db_session, rows_to_list
from .sensor_service import get_system_settings_row


PeriodType = Literal["daily", "weekly", "monthly"]


def build_report_summary(period: PeriodType = "daily") -> Dict[str, Any]:
    """Aggregate historical rainwater harvesting metrics by daily, weekly, or monthly buckets."""
    settings_row = get_system_settings_row()
    tariff = float(settings_row["water_tariff_per_1000l"])

    with db_session() as conn:
        records = rows_to_list(
            conn.execute("SELECT * FROM daily_water_records ORDER BY record_date ASC").fetchall()
        )

    buckets: Dict[str, Dict[str, Any]] = {}
    for r in records:
        d_str = r["record_date"]
        dt = datetime.strptime(d_str, "%Y-%m-%d").date()
        if period == "daily":
            key = d_str
        elif period == "weekly":
            iso_year, iso_week, _ = dt.isocalendar()
            key = f"{iso_year}-W{iso_week:02d}"
        else:
            key = dt.strftime("%Y-%m")

        if key not in buckets:
            buckets[key] = {
                "period": key,
                "days_count": 0,
                "rainfall_mm": 0.0,
                "harvested_liters": 0.0,
                "consumed_liters": 0.0,
                "overflow_liters": 0.0,
                "water_saved_liters": 0.0,
            }
        b = buckets[key]
        b["days_count"] += 1
        b["rainfall_mm"] += float(r["rainfall_mm"])
        b["harvested_liters"] += float(r["harvested_liters"])
        b["consumed_liters"] += float(r["consumed_liters"])
        b["overflow_liters"] += float(r["overflow_liters"])
        b["water_saved_liters"] += float(r["water_saved_liters"])

    rows = []
    for item in buckets.values():
        saved = round(item["water_saved_liters"], 1)
        rows.append(
            {
                "period": item["period"],
                "days_count": item["days_count"],
                "rainfall_mm": round(item["rainfall_mm"], 1),
                "harvested_liters": round(item["harvested_liters"], 1),
                "consumed_liters": round(item["consumed_liters"], 1),
                "overflow_liters": round(item["overflow_liters"], 1),
                "water_saved_liters": saved,
                "estimated_cost_savings": round((saved / 1000.0) * tariff, 2),
            }
        )

    totals = {
        "total_rainfall_mm": round(sum(r["rainfall_mm"] for r in rows), 1),
        "total_harvested_liters": round(sum(r["harvested_liters"] for r in rows), 1),
        "total_consumed_liters": round(sum(r["consumed_liters"] for r in rows), 1),
        "total_overflow_liters": round(sum(r["overflow_liters"] for r in rows), 1),
        "total_water_saved_liters": round(sum(r["water_saved_liters"] for r in rows), 1),
        "total_cost_savings": round(sum(r["estimated_cost_savings"] for r in rows), 2),
    }

    return {
        "campus_name": settings_row["campus_name"],
        "period_type": period,
        "generated_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "totals": totals,
        "rows": list(reversed(rows)),
    }


def export_report_csv(period: PeriodType = "daily") -> bytes:
    summary = build_report_summary(period)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Period",
            "Days",
            "Rainfall (mm)",
            "Harvested (L)",
            "Consumed (L)",
            "Overflow (L)",
            "Water Saved (L)",
            "Estimated Savings ($)",
        ]
    )
    for row in summary["rows"]:
        writer.writerow(
            [
                row["period"],
                row["days_count"],
                row["rainfall_mm"],
                row["harvested_liters"],
                row["consumed_liters"],
                row["overflow_liters"],
                row["water_saved_liters"],
                row["estimated_cost_savings"],
            ]
        )
    return output.getvalue().encode("utf-8")


def export_report_pdf(period: PeriodType = "daily") -> bytes:
    summary = build_report_summary(period)
    totals = summary["totals"]

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title="RainDrop Water Management Report")
    styles = getSampleStyleSheet()
    elements: List[Any] = []

    elements.append(Paragraph("RainDrop — Smart Rainwater Harvesting Report", styles["Title"]))
    elements.append(
        Paragraph(
            f"<b>Facility:</b> {summary['campus_name']}<br/>"
            f"<b>Aggregation:</b> {period.capitalize()} Summary<br/>"
            f"<b>Generated (UTC):</b> {summary['generated_at']}",
            styles["Normal"],
        )
    )
    elements.append(Spacer(1, 14))

    kpi_data = [
        ["Metric", "Total Value"],
        ["Total Rainfall Recorded", f"{totals['total_rainfall_mm']:,.1f} mm"],
        ["Total Water Harvested", f"{totals['total_harvested_liters']:,.1f} L"],
        ["Total Water Consumed", f"{totals['total_consumed_liters']:,.1f} L"],
        ["Total Water Saved", f"{totals['total_water_saved_liters']:,.1f} L"],
        ["Total Overflow Loss", f"{totals['total_overflow_liters']:,.1f} L"],
        ["Estimated Utility Savings", f"${totals['total_cost_savings']:,.2f}"],
    ]
    kpi_table = Table(kpi_data, colWidths=[230, 220])
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0284c7")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f0f9ff")]),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(kpi_table)
    elements.append(Spacer(1, 18))

    elements.append(Paragraph(f"{period.capitalize()} Breakdown (Latest 30 Entries)", styles["Heading2"]))
    table_rows = [
        ["Period", "Rain (mm)", "Harvested (L)", "Consumed (L)", "Saved (L)", "Overflow (L)"]
    ]
    for r in summary["rows"][:30]:
        table_rows.append(
            [
                r["period"],
                f"{r['rainfall_mm']:.1f}",
                f"{r['harvested_liters']:,.0f}",
                f"{r['consumed_liters']:,.0f}",
                f"{r['water_saved_liters']:,.0f}",
                f"{r['overflow_liters']:,.0f}",
            ]
        )

    data_table = Table(table_rows, colWidths=[85, 70, 85, 85, 80, 75])
    data_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#059669")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#ecfdf5")]),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(data_table)

    doc.build(elements)
    return buf.getvalue()
