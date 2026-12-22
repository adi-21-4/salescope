import pandas as pd

from app.schemas.dashboard import WinBackResponse
from app.services.win_back import win_back_customers


def _df(rows: list[tuple]) -> pd.DataFrame:
    df = pd.DataFrame(rows, columns=["sale_date", "customer_id", "product_name", "revenue"])
    return df.assign(sale_date=pd.to_datetime(df["sale_date"]))


def _visits(customer, days, product="Mug", revenue=100.0):
    return [(f"2026-06-{day:02d}", customer, product, revenue) for day in days]


LAST_DAY = [("2026-06-30", None, "Mug", 10.0)]


def _names(rows):
    result = win_back_customers(_df(rows))
    WinBackResponse.model_validate(result)
    return [c["customer"] for c in result["customers"]], result


def test_finds_overdue_regular_with_details():
    rows = [
        *_visits("Asha", [1, 5, 9]),
        ("2026-06-09", "Asha", "Lamp", 500.0),  # same day: one visit, not two
        *LAST_DAY,
    ]
    names, result = _names(rows)
    assert result["as_of"] == "2026-06-30" and result["regular_count"] == 1
    assert result["customers"] == [
        {
            "customer": "Asha", "visits": 3, "total_spent": 800.0, "avg_per_visit": 266.67, "usual_gap_days": 4,
            "last_purchase": "2026-06-09", "days_away": 21, "favourite_product": "Lamp",
        }
    ]


def test_uses_each_customers_own_rhythm():
    names, result = _names([
        *_visits("Weekly", [1, 5, 9]),       # every 4 days, away 21: overdue
        *_visits("Slow", [1, 10, 16]),       # median 7.5 days, away 14: not past twice the gap
        *_visits("Daily", [18, 19, 20]),     # away 10: under two weeks
        *_visits("Occasional", [1, 2]),      # too few visits to be a regular
        ("2026-06-03", "Occasional", "Mug", -100.0),  # a refund is not a visit
        *LAST_DAY,
    ])
    assert names == ["Weekly"]
    assert result["regular_count"] == 3


def test_sorts_by_spend_and_ignores_walk_in_placeholders():
    names, result = _names([
        *_visits("Small", [1, 3, 5], revenue=10.0),
        *_visits("Big", [1, 3, 5], revenue=900.0),
        *_visits("Walk-in Customer", [1, 3, 5]),
        *_visits(" CASH ", [1, 3, 5]),
        *_visits("  ", [1, 3, 5]),
        *LAST_DAY,
    ])
    assert names == ["Big", "Small"]
    assert result["regular_count"] == 2


def test_missing_customers_products_and_data():
    for rows in ([], _visits(None, [1, 2, 3]), _visits("walk-in", [1, 2, 3])):
        assert _names(rows)[1]["has_customers"] is False
    result = _names([*_visits("Asha", [1, 3, 5], product=None), *LAST_DAY])[1]
    assert result["customers"][0]["favourite_product"] is None
