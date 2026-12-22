from datetime import date

import pandas as pd
import pytest

from app.schemas.dashboard import PeriodComparison
from app.services.comparison import baseline_range, compare_periods


@pytest.mark.parametrize(
    ("start", "end", "against", "expected"),
    [
        ("2026-06-10", "2026-06-16", "previous", ("2026-06-03", "2026-06-09")),
        ("2026-06-01", "2026-06-01", "previous", ("2026-05-31", "2026-05-31")),
        # whole months map to whole months, whatever their length
        ("2026-06-01", "2026-06-30", "month", ("2026-05-01", "2026-05-31")),
        ("2026-03-01", "2026-03-31", "month", ("2026-02-01", "2026-02-28")),
        ("2026-01-01", "2026-01-31", "month", ("2025-12-01", "2025-12-31")),
        ("2026-04-01", "2026-06-30", "month", ("2026-01-01", "2026-03-31")),
        # month to date keeps the same dates
        ("2026-11-01", "2026-11-15", "month", ("2026-10-01", "2026-10-15")),
        ("2026-03-29", "2026-03-30", "month", ("2026-02-28", "2026-02-28")),
        ("2026-06-01", "2026-06-30", "year", ("2025-06-01", "2025-06-30")),
        ("2024-02-01", "2024-02-29", "year", ("2023-02-01", "2023-02-28")),
        ("2025-01-01", "2026-06-15", "year", ("2023-01-01", "2024-06-15")),
    ],
)
def test_baseline_range(start, end, against, expected):
    first, last = date.fromisoformat(start), date.fromisoformat(end)
    result = baseline_range(first, last, against)
    assert tuple(d.isoformat() for d in result) == expected
    assert result[1] < first


def _df(rows: list[tuple]) -> pd.DataFrame:
    df = pd.DataFrame(rows, columns=["sale_date", "product_name", "quantity", "revenue", "unit_cost", "gross_profit"])
    df["sale_date"] = pd.to_datetime(df["sale_date"])
    return df.assign(category=None, location="Main", agent=None, payment_method=None)


ROWS = [
    ("2026-05-01", "Mug", 1, 100.0, 60.0, 40.0),
    ("2026-05-31", "Tote", 2, 300.0, 100.0, 100.0),
    ("2026-06-01", "Mug", 3, 450.0, 60.0, 270.0),
    ("2026-06-30", "Lamp", 1, 50.0, 20.0, 30.0),
]


def test_compares_totals_and_finds_movers():
    result = compare_periods(_df(ROWS), date(2026, 6, 1), date(2026, 6, 30), "month")
    PeriodComparison.model_validate(result)
    assert result["is_comparable"]
    assert result["metrics"]["revenue"] == {"current": 500.0, "previous": 400.0, "change": 100.0, "change_pct": 25.0}
    assert result["metrics"]["sales"]["change_pct"] == 0.0
    assert result["metrics"]["gross_profit"]["change"] == 160.0
    # 500/30 vs 400/31
    assert result["revenue_per_day_change_pct"] == 29.2
    assert set(result["movers"]) == {"product", "location"}
    assert [(m["label"], m["change"]) for m in result["movers"]["product"]["up"]] == [("Mug", 350.0), ("Lamp", 50.0)]
    assert [(m["label"], m["change"]) for m in result["movers"]["product"]["down"]] == [("Tote", -300.0)]


def test_running_total_ends_on_the_totals_when_lengths_differ():
    points = compare_periods(_df(ROWS), date(2026, 6, 1), date(2026, 6, 30), "month")["running_total"]
    assert len(points) == 31
    assert points[0] == {"day": 1, "current": 450.0, "previous": 100.0}
    assert points[29]["current"] == 500.0
    assert points[30] == {"day": 31, "current": None, "previous": 400.0}


def test_baseline_before_the_data_starts_is_not_comparable():
    result = compare_periods(_df(ROWS), date(2026, 5, 1), date(2026, 5, 31), "month")
    PeriodComparison.model_validate(result)
    assert not result["is_comparable"]
    assert result["previous_period"]["days_covered"] == 0
    assert result["metrics"]["revenue"]["change_pct"] is None
    assert result["movers"] == {}


def test_mostly_uncovered_baseline_is_not_comparable_but_a_closed_day_is_fine():
    mostly_missing = _df([("2026-05-25", "Mug", 1, 10.0, None, None), *ROWS[2:]])
    assert not compare_periods(mostly_missing, date(2026, 6, 1), date(2026, 6, 30), "month")["is_comparable"]
    closed_first_day = _df([("2026-05-02", "Mug", 1, 10.0, None, None), *ROWS[2:]])
    assert compare_periods(closed_first_day, date(2026, 6, 1), date(2026, 6, 30), "month")["is_comparable"]


def test_profit_is_left_out_when_cost_data_changed():
    rows = [("2026-05-01", "Mug", 1, 100.0, None, None), *ROWS[1:]]
    result = compare_periods(_df(rows), date(2026, 6, 1), date(2026, 6, 30), "month")
    assert result["metrics"]["gross_profit"] is None


def test_quiet_gap_and_empty_dataset():
    result = compare_periods(_df(ROWS), date(2026, 6, 10), date(2026, 6, 12), "previous")
    PeriodComparison.model_validate(result)
    assert result["metrics"]["revenue"]["change_pct"] is None
    empty = compare_periods(_df([]), date(2026, 6, 1), date(2026, 6, 30))
    PeriodComparison.model_validate(empty)
    assert empty["data_start"] is None and not empty["is_comparable"] and empty["running_total"] == []
