"""Compare one date range of a dataset with an earlier one."""

from calendar import monthrange
from datetime import date, timedelta
from typing import Literal

import pandas as pd

from app.services.aggregates import summary_stats

Baseline = Literal["previous", "month", "year"]

MOVERS_PER_SIDE = 4
# A shop closed on the first day or two of a month shouldn't block the comparison,
# but a baseline that is mostly before the data starts would show made-up growth.
MIN_COVERAGE = 0.9
# Profit only counts rows with a cost, so it can't be compared if that share moved.
MAX_COST_COVERAGE_GAP_PCT = 5.0

_DIMENSIONS = {
    "product": "product_name",
    "category": "category",
    "location": "location",
    "agent": "agent",
    "payment_method": "payment_method",
}


def _shift_months(day: date, months: int, *, to_month_end: bool = False) -> date:
    index = day.year * 12 + day.month - 1 - months
    year, month = index // 12, index % 12 + 1
    last_day = monthrange(year, month)[1]
    return date(year, month, last_day if to_month_end else min(day.day, last_day))


def baseline_range(start: date, end: date, against: Baseline) -> tuple[date, date]:
    """The earlier range to compare with; it never overlaps the chosen one.

    "previous" is the same number of days immediately before. "month" and "year"
    keep the calendar dates (1-15 June -> 1-15 May), stepping back further when
    the range is longer than that, and whole months map to whole months.
    """
    if against == "previous":
        length = end - start
        previous_end = start - timedelta(days=1)
        return previous_end - length, previous_end

    step = 1 if against == "month" else 12
    is_month_end = end.day == monthrange(end.year, end.month)[1]
    months = step
    while (previous_end := _shift_months(end, months, to_month_end=is_month_end)) >= start:
        months += step
    return _shift_months(start, months), previous_end


def _pct_change(current: float, previous: float) -> float | None:
    return round((current - previous) / previous * 100, 1) if previous > 0 else None


def _metric(current: float, previous: float) -> dict:
    return {
        "current": current,
        "previous": previous,
        "change": round(current - previous, 2),
        "change_pct": _pct_change(current, previous),
    }


def _movers(current: pd.DataFrame, previous: pd.DataFrame, column: str) -> dict | None:
    """Values whose revenue rose and fell the most, or None if the column is unused."""
    if current[column].isna().all() and previous[column].isna().all():
        return None
    totals = pd.DataFrame(
        {
            "current": current.groupby(column)["revenue"].sum(),
            "previous": previous.groupby(column)["revenue"].sum(),
        }
    ).astype(float).fillna(0.0)
    totals["change"] = (totals["current"] - totals["previous"]).round(2)

    def rows(frame: pd.DataFrame) -> list[dict]:
        return [
            {
                "label": str(label),
                "current": round(row["current"], 2),
                "previous": round(row["previous"], 2),
                "change": row["change"],
            }
            for label, row in frame.head(MOVERS_PER_SIDE).iterrows()
        ]

    return {
        "up": rows(totals[totals["change"] > 0].sort_values("change", ascending=False)),
        "down": rows(totals[totals["change"] < 0].sort_values("change")),
    }


def _running_total(df: pd.DataFrame, start: date, days: int) -> list[float]:
    index = pd.date_range(start, periods=days, freq="D")
    daily = df.groupby("sale_date")["revenue"].sum().astype(float).reindex(index, fill_value=0.0)
    return [round(float(value), 2) for value in daily.cumsum()]


def compare_periods(df: pd.DataFrame, start: date, end: date, against: Baseline = "previous") -> dict:
    previous_start, previous_end = baseline_range(start, end, against)
    data_start = df["sale_date"].min().date() if not df.empty else None
    data_end = df["sale_date"].max().date() if not df.empty else None

    def select(first: date, last: date) -> pd.DataFrame:
        if df.empty:
            return df
        return df[df["sale_date"].between(pd.Timestamp(first), pd.Timestamp(last))]

    def describe(first: date, last: date) -> dict:
        covered = 0
        if data_start is not None:
            covered = max(0, (min(last, data_end) - max(first, data_start)).days + 1)
        return {
            "start": first.isoformat(),
            "end": last.isoformat(),
            "days": (last - first).days + 1,
            "days_covered": covered,
        }

    current_period, previous_period = describe(start, end), describe(previous_start, previous_end)
    is_comparable = all(p["days_covered"] >= p["days"] * MIN_COVERAGE for p in (current_period, previous_period))

    current, previous = select(start, end), select(previous_start, previous_end)
    now, before = summary_stats(current), summary_stats(previous)
    metrics = {
        "revenue": _metric(now["total_revenue"], before["total_revenue"]),
        "sales": _metric(now["total_sales"], before["total_sales"]),
        "avg_sale_value": _metric(now["avg_sale_value"], before["avg_sale_value"]),
        "units": _metric(now["total_units"], before["total_units"]),
        "gross_profit": None,
    }
    if (
        now["gross_profit"] is not None
        and before["gross_profit"] is not None
        and abs(now["cost_coverage_pct"] - before["cost_coverage_pct"]) <= MAX_COST_COVERAGE_GAP_PCT
    ):
        metrics["gross_profit"] = _metric(now["gross_profit"], before["gross_profit"])

    movers = {}
    if is_comparable:
        for name, column in _DIMENSIONS.items():
            result = _movers(current, previous, column) if column in df.columns else None
            if result is not None:
                movers[name] = result

    running_total = []
    if not df.empty:
        now_total = _running_total(current, start, current_period["days"])
        before_total = _running_total(previous, previous_start, previous_period["days"])
        running_total = [
            {
                "day": i + 1,
                "current": now_total[i] if i < len(now_total) else None,
                "previous": before_total[i] if i < len(before_total) else None,
            }
            for i in range(max(len(now_total), len(before_total)))
        ]

    return {
        "current_period": current_period,
        "previous_period": previous_period,
        "data_start": data_start.isoformat() if data_start else None,
        "data_end": data_end.isoformat() if data_end else None,
        "is_comparable": is_comparable,
        "metrics": metrics,
        # Months differ in length, so totals alone can mislead (February vs January).
        "revenue_per_day_change_pct": _pct_change(
            now["total_revenue"] / current_period["days"], before["total_revenue"] / previous_period["days"]
        ),
        "movers": movers,
        "running_total": running_total,
    }
