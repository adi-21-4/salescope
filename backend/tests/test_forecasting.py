import numpy as np
import pandas as pd
import pytest

from app.services.forecasting import forecast_revenue


def _weekly_df(n_weeks: int, weekly_revenue) -> pd.DataFrame:
    """Build a sales dataframe with one row per week landing on distinct weeks,
    with revenue equal to weekly_revenue(i) for week i."""
    dates = pd.date_range("2026-01-04", periods=n_weeks, freq="W")  # Sundays
    revenue = [weekly_revenue(i) for i in range(n_weeks)]
    return pd.DataFrame({"sale_date": dates, "revenue": revenue})


def test_empty_dataframe_returns_insufficient_data():
    empty = pd.DataFrame(columns=["sale_date", "revenue"])
    result = forecast_revenue(empty)
    assert result["method"] == "insufficient_data"
    assert result["points"] == []


def test_single_week_returns_insufficient_data():
    df = _weekly_df(1, lambda i: 100.0)
    result = forecast_revenue(df, horizon_weeks=4)
    assert result["method"] == "insufficient_data"


def test_short_history_uses_the_average_without_claiming_accuracy():
    result = forecast_revenue(_weekly_df(5, lambda i: 100.0 * (i + 1)), horizon_weeks=3)
    assert result["method"] == "recent_average"
    assert [p["revenue"] for p in result["points"]] == [300.0, 300.0, 300.0]
    assert result["typical_error_pct"] is None


def test_average_uses_only_the_last_eight_weeks():
    # A big change long ago, then alternating weeks with no trend.
    result = forecast_revenue(_weekly_df(30, lambda i: 900.0 if i < 5 else 100.0 + 20 * (i % 2)))
    assert result["method"] == "recent_average"
    assert result["points"][0]["revenue"] == pytest.approx(110.0)


def test_steady_growth_uses_a_trend_that_levels_off():
    result = forecast_revenue(_weekly_df(20, lambda i: 1000.0 + 50 * i), horizon_weeks=4)
    assert result["method"] == "trend"
    values = [1950.0, *(p["revenue"] for p in result["points"])]
    steps = np.diff(values)
    assert steps[0] == pytest.approx(50 * 0.85, abs=0.1)
    assert all(0 < later < earlier for earlier, later in zip(steps, steps[1:]))


def test_random_weeks_do_not_invent_a_trend():
    chosen = []
    for seed in range(20):
        noise = np.random.default_rng(seed).lognormal(0, 0.4, 16)
        chosen.append(forecast_revenue(_weekly_df(16, lambda i: 1000.0 * noise[i]))["method"])
    assert chosen.count("recent_average") >= 16


def test_yearly_pattern_is_followed_and_scaled_to_current_sales():
    # Sales double for eight weeks each year, and this year runs 50% higher.
    def revenue(i: int) -> float:
        return (200.0 if i % 52 in range(20, 28) else 100.0) * (1.5 if i >= 52 else 1.0)

    # Cut-offs inside the busy spell let the tests see the pattern.
    result = forecast_revenue(_weekly_df(52 + 26, revenue), horizon_weeks=4)
    assert result["method"] == "last_year"
    assert result["points"][-1]["revenue"] < result["points"][0]["revenue"]


def test_range_surrounds_the_forecast_and_grows_with_noise():
    def width(spread: float) -> float:
        noise = np.random.default_rng(3).normal(0, spread, 20)
        point = forecast_revenue(_weekly_df(20, lambda i: 1000.0 + noise[i]))["points"][0]
        assert 0 <= point["low"] < point["revenue"] < point["high"]
        return point["high"] - point["low"]

    assert width(200) > 3 * width(20)


def test_reported_error_matches_a_hand_calculation():
    # Weeks alternate 80 and 120, so from an even number of weeks the average is 100: 20% off.
    result = forecast_revenue(_weekly_df(24, lambda i: 80.0 if i % 2 else 120.0), horizon_weeks=4)
    assert result["method"] == "recent_average"
    assert result["typical_error_pct"] == pytest.approx(20.0, abs=0.5)
    assert "about 20%" in result["caveat"]


def test_weeks_without_sales_do_not_break_the_forecast():
    dates = pd.to_datetime(["2025-01-05", "2026-06-07"])  # 75 weeks, all but two empty
    result = forecast_revenue(pd.DataFrame({"sale_date": dates, "revenue": [100.0, 100.0]}))
    assert len(result["points"]) == 4
    assert all(np.isfinite([p["low"], p["revenue"], p["high"]]).all() for p in result["points"])


def test_forecast_never_negative():
    # sharply declining trend that would go negative if extrapolated naively
    df = _weekly_df(6, lambda i: max(0.0, 500.0 - 150.0 * i))
    result = forecast_revenue(df, horizon_weeks=5)
    assert all(p["revenue"] >= 0 for p in result["points"])


def test_forecast_periods_are_sequential_weeks_after_history():
    df = _weekly_df(5, lambda i: 100.0)
    result = forecast_revenue(df, horizon_weeks=3)
    periods = [p["period"] for p in result["points"]]
    assert periods == sorted(periods)
    assert len(set(periods)) == 3


def _daily_df(start: str, end: str, amount: float = 100.0) -> pd.DataFrame:
    dates = pd.date_range(start, end, freq="D")
    return pd.DataFrame({"sale_date": dates, "revenue": [amount] * len(dates)})


@pytest.mark.parametrize("end", ["2026-02-03", "2026-03-31"])  # 5 and 13 weeks, both ending on a Tuesday
def test_week_in_progress_does_not_drag_forecast_down(end):
    result = forecast_revenue(_daily_df("2026-01-05", end), horizon_weeks=4)
    assert len(result["points"]) == 4
    assert pd.Timestamp(result["points"][0]["period"]) > pd.Timestamp(end) + pd.Timedelta(days=6)
    assert all(p["revenue"] == pytest.approx(700.0, abs=5.0) for p in result["points"])


def test_shop_closed_on_sundays_keeps_its_last_week():
    df = _daily_df("2026-01-05", "2026-02-07")  # Monday to Saturday
    df = df[df["sale_date"].dt.day_of_week != 6]
    result = forecast_revenue(df, horizon_weeks=1)
    assert result["points"][0]["period"] == "2026-02-15"
    assert result["points"][0]["revenue"] == pytest.approx(600.0, abs=1.0)
