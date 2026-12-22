"""Find days whose revenue was far from what was normal around that time."""

import pandas as pd

MIN_SELLING_DAYS = 14
# "Normal" is the median of the selling days up to four weeks either side, so steady
# growth or a busy season isn't reported as a run of unusual days.
WINDOW_DAYS = 57
# A day must stand out from the usual day-to-day scatter and be at least 60% off:
# in a very steady shop a small wobble would otherwise count.
SCATTER_MULTIPLE = 3.5
MIN_DEVIATION = 0.6
# Weekdays are compared with each other only if that clearly fits the data better.
# With few sales a day, weekday averages differ by chance.
MIN_WEEKDAY_IMPROVEMENT = 0.2
MIN_WEEKS_FOR_WEEKDAYS = 6
# A day without sales is only odd if the shop almost always sells on that weekday.
MIN_OPEN_SHARE = 0.95
# One sale or product explains a high day if it makes up at least half the extra.
MAIN_CAUSE_SHARE = 0.5

_MAD_TO_STD = 1.4826


def _usual_revenue(daily: pd.Series) -> tuple[pd.Series, bool]:
    """Normal revenue per calendar day, and whether it differs by weekday.

    `daily` has every date, with NaN where nothing sold.
    """
    usual = daily.rolling(WINDOW_DAYS, center=True, min_periods=1).median().ffill().bfill()
    ratio = daily / usual
    weekday = daily.index.day_of_week
    if len(daily) >= MIN_WEEKS_FOR_WEEKDAYS * 7:
        factors = ratio.groupby(weekday).median()
        by_weekday = usual * pd.Series(weekday, index=daily.index).map(factors).fillna(1.0)
        # Medians in the scale, but a mean here: the regular busy day is a minority of days.
        before = (daily / usual - 1).abs().mean()
        after = ((daily - by_weekday) / usual).abs().mean()
        if (by_weekday > 0).all() and before > 0 and 1 - after / before >= MIN_WEEKDAY_IMPROVEMENT:
            return by_weekday, True
    return usual, False


def _cause(day_rows: pd.DataFrame, revenue: float, usual: float, usual_sales: float, product_usual: pd.Series) -> dict:
    """The main reason for the difference, as facts the page can put into words."""
    if day_rows.empty:
        return {"kind": "no_sales", "product": None, "amount": None}
    extra = revenue - usual
    if extra > 0:
        biggest = day_rows.loc[day_rows["revenue"].idxmax()]
        if float(biggest["revenue"]) - usual / max(usual_sales, 1) >= extra * MAIN_CAUSE_SHARE:
            name = biggest["product_name"]
            return {"kind": "one_sale", "product": None if pd.isna(name) else str(name), "amount": round(float(biggest["revenue"]), 2)}
        by_product = day_rows.groupby("product_name")["revenue"].sum()
        above = by_product - product_usual.reindex(by_product.index).fillna(0.0)
        if not above.empty and above.max() >= extra * MAIN_CAUSE_SHARE:
            return {"kind": "product", "product": str(above.idxmax()), "amount": round(float(by_product[above.idxmax()]), 2)}
    count_ratio = len(day_rows) / max(usual_sales, 1)
    size_ratio = (revenue / usual) / count_ratio
    if extra > 0:
        kind = "more_sales" if count_ratio >= size_ratio else "bigger_sales"
    else:
        kind = "fewer_sales" if count_ratio <= size_ratio else "smaller_sales"
    return {"kind": kind, "product": None, "amount": None}


def find_unusual_days(df: pd.DataFrame) -> dict:
    """Unusual days, furthest from normal first, with every day's revenue for the chart."""
    result = {"has_enough_data": False, "by_weekday": False, "daily": [], "days": [], "furthest": None}
    if df.empty:
        return result
    rows = df.assign(day=df["sale_date"].dt.normalize(), revenue=df["revenue"].astype(float))
    sold = rows.groupby("day")["revenue"].agg(["sum", "size"])
    if len(sold) < MIN_SELLING_DAYS or sold["sum"].median() <= 0:
        return result

    calendar = pd.date_range(sold.index.min(), sold.index.max())
    daily = sold["sum"].reindex(calendar)
    usual, result["by_weekday"] = _usual_revenue(daily)
    if (usual <= 0).any():
        return result
    result["has_enough_data"] = True
    result["daily"] = [
        {"date": day.date().isoformat(), "revenue": round(float(daily.fillna(0.0)[day]), 2), "usual": round(float(usual[day]), 2)}
        for day in calendar
    ]

    deviation = daily / usual - 1
    limit = max(SCATTER_MULTIPLE * _MAD_TO_STD * float((deviation - deviation.median()).abs().median()), MIN_DEVIATION)
    flagged = deviation[deviation.abs() > limit]
    open_share = daily.notna().groupby(daily.index.day_of_week).agg(["mean", "size"])
    closed = [
        day for day in daily.index[daily.isna()]
        if open_share.loc[day.day_of_week, "mean"] >= MIN_OPEN_SHARE and open_share.loc[day.day_of_week, "size"] >= MIN_SELLING_DAYS
    ]

    usual_sales = float(sold["size"].median())
    product_usual = rows.groupby("product_name")["revenue"].sum() / len(sold)

    def describe(day: pd.Timestamp) -> dict:
        day_rows = rows[rows["day"] == day]
        revenue = float(day_rows["revenue"].sum())
        expected = float(usual[day])
        return {
            "date": day.date().isoformat(),
            "revenue": round(revenue, 2),
            "usual": round(expected, 2),
            "change": round(revenue - expected, 2),
            "sales": len(day_rows),
            "usual_sales": usual_sales,
            "cause": _cause(day_rows, revenue, expected, usual_sales, product_usual),
        }

    result["days"] = sorted(map(describe, [*flagged.index, *closed]), key=lambda item: (-abs(item["change"]), item["date"]))
    if not result["days"]:
        # Nothing stood out; the page still names the day that came closest.
        result["furthest"] = describe((daily - usual).abs().idxmax())
    return result
