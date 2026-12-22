import pandas as pd

from app.schemas.dashboard import UnusualDaysResponse
from app.services.actionable_insights import build_actionable_insights
from app.services.unusual_days import find_unusual_days

DATES = pd.date_range("2026-01-01", periods=84)  # 12 whole weeks


def _shop(level=lambda i: 1.0, skip=(), extra=()):
    """Four sales a day of two products, with a small repeating wobble."""
    rows = []
    for i, day in enumerate(DATES):
        if i not in skip:
            for n in range(4):
                rows.append((day, "Mug" if n % 2 else "Lamp", 100.0 * level(i) * (1 + 0.05 * (i % 5 - 2))))
    rows += [(DATES[i], product, revenue) for i, product, revenue in extra]
    return pd.DataFrame(rows, columns=["sale_date", "product_name", "revenue"])


def _find(df):
    result = find_unusual_days(df)
    UnusualDaysResponse.model_validate(result)
    return [(DATES.get_loc(pd.Timestamp(d["date"])), d["cause"]["kind"]) for d in result["days"]], result


def test_ordinary_growing_and_weekly_shops_have_no_unusual_days():
    for level in (lambda i: 1.0, lambda i: 1 + i / 20, lambda i: 4.0 if i % 7 == 3 else 1.0):
        found, result = _find(_shop(level))
        assert found == [] and result["furthest"] is not None
    assert result["by_weekday"] is True


def test_quiet_day_is_found_when_that_weekday_is_always_busy():
    found, _ = _find(_shop(lambda i: 1.0 if i == 38 else 4.0 if i % 7 == 3 else 1.0))
    assert found == [(38, "smaller_sales")]


def test_causes_of_high_days():
    found, result = _find(_shop(extra=[
        (20, "Sofa", 3000.0),
        *[(40, "Mug", 250.0)] * 6,
        *[(60, name, 100.0) for name in "ABCDEFGHIJ"],
    ]))
    assert found == [(20, "one_sale"), (40, "product"), (60, "more_sales")]
    assert result["days"][0]["cause"] == {"kind": "one_sale", "product": "Sofa", "amount": 3000.0}
    assert result["days"][0]["sales"] == 5 and result["days"][0]["usual_sales"] == 4


def test_missing_day_counts_only_if_the_shop_is_normally_open():
    assert _find(_shop(skip=[31]))[0] == []  # 12 weeks isn't enough to know the shop's habits
    long = pd.concat([_shop(), _shop().assign(sale_date=lambda d: d["sale_date"] + pd.Timedelta(days=84))])
    result = find_unusual_days(long[long["sale_date"] != DATES[31]])
    assert [d["cause"]["kind"] for d in result["days"]] == ["no_sales"]
    closed_sundays = long[long["sale_date"].dt.day_of_week != 6]
    assert find_unusual_days(closed_sundays)["days"] == []


def test_too_little_data():
    assert find_unusual_days(_shop().iloc[0:0])["has_enough_data"] is False
    assert find_unusual_days(_shop()[lambda d: d["sale_date"] < DATES[10]])["has_enough_data"] is False


def test_insight_card_names_the_same_day():
    df = _shop(extra=[(20, "Sofa", 3000.0)]).assign(
        category=None, location=None, agent=None, customer_id=None, payment_method=None, quantity=1.0, unit_cost=None
    )
    card = next(c for c in build_actionable_insights(df) if c["id"] == "sales_anomaly")
    assert card["title"] == "Unusual sales day: Jan 21"
    assert [p["label"] for p in card["points"] if p["marked"]] == ["Jan 21"]
