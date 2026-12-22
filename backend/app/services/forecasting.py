"""Project weekly revenue, using whichever simple method has worked best on this file."""

import numpy as np
import pandas as pd
from scipy.stats import t as student_t

MIN_WEEKS = 2
AVERAGE_WEEKS = 8
# The trend is a straight line through recent weeks whose weekly step shrinks by this
# factor each week ahead, so a good month isn't projected forward as endless growth.
TREND_WEEKS = 12
TREND_DAMPING = 0.85
YEAR_WEEKS = 52
# A year back plus the eight weeks that show how sales have moved since then.
MIN_WEEKS_FOR_LAST_YEAR = YEAR_WEEKS + AVERAGE_WEEKS

# Each test hides some past weeks and predicts them from the weeks before.
MIN_WEEKS_TO_LEARN_FROM = 4
MIN_TESTS = 3
MAX_TESTS = 12
# The plain average is kept unless another method's error is at least this much lower:
# with few weeks, a small win is usually luck.
MIN_IMPROVEMENT = 0.15
RANGE_COVERAGE = 0.8


def _recent_average(weekly: np.ndarray, steps: int) -> np.ndarray:
    return np.full(steps, weekly[-AVERAGE_WEEKS:].mean())


def _trend(weekly: np.ndarray, steps: int) -> np.ndarray:
    recent = weekly[-TREND_WEEKS:]
    slope, intercept = np.polyfit(np.arange(len(recent)), recent, 1)
    level = intercept + slope * (len(recent) - 1)
    return np.maximum(0.0, level + slope * np.cumsum(TREND_DAMPING ** np.arange(1, steps + 1)))


def _last_year(weekly: np.ndarray, steps: int) -> np.ndarray:
    """The same weeks a year ago, scaled by how the latest weeks compare with a year ago."""
    a_year_ago = weekly[-MIN_WEEKS_FOR_LAST_YEAR:-YEAR_WEEKS].mean()
    if a_year_ago <= 0:
        return _recent_average(weekly, steps)
    # Averaged with the week either side, so one odd week last year isn't copied.
    smooth = pd.Series(weekly).rolling(3, center=True, min_periods=1).mean().to_numpy()
    first = len(weekly) - YEAR_WEEKS
    return np.maximum(0.0, smooth[first : first + steps] * weekly[-AVERAGE_WEEKS:].mean() / a_year_ago)


_METHODS = {
    "recent_average": (_recent_average, MIN_WEEKS_TO_LEARN_FROM),
    "trend": (_trend, MIN_WEEKS_TO_LEARN_FROM),
    "last_year": (_last_year, MIN_WEEKS_FOR_LAST_YEAR),
}


def _test_errors(weekly: np.ndarray, steps: int, method: str, min_history: int) -> np.ndarray:
    """Forecast minus actual for past weeks, one row per test, most recent tests only."""
    predict, _ = _METHODS[method]
    last = len(weekly) - steps
    cutoffs = range(max(min_history, last - MAX_TESTS + 1), last + 1)
    return np.array([predict(weekly[:cut], steps) - weekly[cut : cut + steps] for cut in cutoffs])


def _choose_method(weekly: np.ndarray, steps: int) -> str:
    best, best_ratio = "recent_average", 1 - MIN_IMPROVEMENT
    for method in ("trend", "last_year"):
        min_history = _METHODS[method][1]
        errors = _test_errors(weekly, steps, method, min_history)
        if len(errors) < MIN_TESTS:
            continue
        # Both are tested on the same weeks.
        average_error = np.abs(_test_errors(weekly, steps, "recent_average", min_history)).mean()
        if average_error > 0 and np.abs(errors).mean() / average_error <= best_ratio:
            best, best_ratio = method, np.abs(errors).mean() / average_error
    return best


def _range_width(weekly: np.ndarray, errors: np.ndarray) -> float:
    """How far either side of the forecast a week should land, about 8 times in 10."""
    if len(errors) >= MIN_TESTS:
        spread, freedom = np.sqrt((errors**2).mean()), len(errors) - 1
    else:
        # Too short to test: use how much the weeks differ from each other.
        recent = weekly[-AVERAGE_WEEKS:]
        spread, freedom = recent.std(ddof=1) * np.sqrt(1 + 1 / len(recent)), len(recent) - 1
    return float(spread * student_t.ppf((1 + RANGE_COVERAGE) / 2, freedom))


def _partial_edge_weeks(dates: pd.Series) -> tuple[bool, bool]:
    """Whether the first/last calendar week (Mon-Sun) is only partly covered.

    Judged against the weekdays the shop normally trades (present in at least
    half its weeks), so a shop closed on Sundays isn't always seen as partial."""
    days = pd.Series(pd.to_datetime(dates).dt.normalize().unique())
    weeks = days.dt.to_period("W-SUN")
    weekday_counts = days.dt.day_of_week.value_counts()
    trading = weekday_counts[weekday_counts >= weeks.nunique() / 2].index
    first, last = days.min().day_of_week, days.max().day_of_week
    return any(d < first for d in trading), any(d > last for d in trading)


def _caveat(method: str, weeks: int, tests: int, error_pct: float | None) -> str:
    if method == "trend":
        text = "Follows your recent trend, which predicted your past weeks clearly better than an average did."
    elif method == "last_year":
        text = "Follows the same weeks last year, adjusted to how you are selling now."
    else:
        text = f"The average of your last {min(weeks, AVERAGE_WEEKS)} full weeks."
        text += " No trend was clear enough to use." if tests >= MIN_TESTS else " There isn't enough history yet to look for a trend."
    if error_pct is not None:
        text += f" Tested on your own past weeks, it was off by about {error_pct:.0f}%."
    return text


def _no_forecast(caveat: str) -> dict:
    return {"method": "insufficient_data", "points": [], "typical_error_pct": None, "caveat": caveat}


def forecast_revenue(df: pd.DataFrame, horizon_weeks: int = 4) -> dict:
    """Project revenue for the next `horizon_weeks` weeks, with a likely range.

    Starts from the average of recent weeks and switches to a trend or to last year's
    pattern only if that would have predicted this file's own past weeks clearly better.
    """
    if df.empty:
        return _no_forecast("No sales data yet.")

    series = df.set_index("sale_date")["revenue"].astype(float).resample("W").sum()

    # A week that is still in progress looks like a sales drop and drags the
    # forecast down, so use full weeks only. Forecasts still start after the
    # last week shown on the chart.
    partial_first, partial_last = _partial_edge_weeks(df["sale_date"])
    last_period = series.index[-1]
    weekly = series.iloc[int(partial_first) : len(series) - int(partial_last)].to_numpy()
    steps = horizon_weeks + int(partial_last)

    if len(weekly) < MIN_WEEKS:
        return _no_forecast("Need at least 2 full weeks of sales history to forecast.")

    method = _choose_method(weekly, steps)
    predict, min_history = _METHODS[method]
    errors = _test_errors(weekly, steps, method, min_history)
    width = _range_width(weekly, errors)

    error_pct = None
    if len(errors) >= MIN_TESTS:
        actual = sum(weekly[len(weekly) - steps - i : len(weekly) - i].sum() for i in range(len(errors)))
        error_pct = round(float(np.abs(errors).sum() / actual * 100), 1) if actual > 0 else None

    values = np.maximum(0.0, predict(weekly, steps))[-horizon_weeks:]
    periods = pd.date_range(start=last_period + pd.Timedelta(weeks=1), periods=horizon_weeks, freq="W")
    return {
        "method": method,
        "points": [
            {
                "period": period.date().isoformat(),
                "revenue": round(float(value), 2),
                "low": round(max(0.0, float(value) - width), 2),
                "high": round(float(value) + width, 2),
            }
            for period, value in zip(periods, values)
        ],
        "typical_error_pct": error_pct,
        "caveat": _caveat(method, len(weekly), len(errors), error_pct),
    }
