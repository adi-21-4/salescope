from datetime import date

import pandas as pd

from app.schemas.dashboard import WhatIfBaseline
from app.services.what_if import product_baseline


def _df(rows: list[tuple]) -> pd.DataFrame:
    df = pd.DataFrame(rows, columns=["sale_date", "product_name", "quantity", "revenue", "unit_cost"])
    return df.assign(sale_date=pd.to_datetime(df["sale_date"]))


def test_totals_per_product_within_the_dates():
    df = _df(
        [
            ("2026-05-31", "Mug", 9, 900.0, 60.0),
            ("2026-06-01", "Mug", 1, 100.0, 60.0),
            ("2026-06-30", "Mug", 2, 200.0, 50.0),
            ("2026-06-02", "Lamp", 1, 500.0, None),
            ("2026-06-03", "Lamp", 1, 500.0, 200.0),
            ("2026-06-04", None, 1, 40.0, 10.0),
            ("2026-07-01", "Mug", 9, 900.0, 60.0),
        ]
    )
    result = product_baseline(df, date(2026, 6, 1), date(2026, 6, 30))
    WhatIfBaseline.model_validate(result)
    assert result["products"] == [
        {"product": "Lamp", "revenue": 1000.0, "units": 2.0, "cost": None},
        {"product": "Mug", "revenue": 300.0, "units": 3.0, "cost": 160.0},
        {"product": None, "revenue": 40.0, "units": 1.0, "cost": 10.0},
    ]


def test_no_sales_in_range_or_at_all():
    df = _df([("2026-05-31", "Mug", 1, 100.0, None)])
    for frame in (df, df.iloc[0:0]):
        assert product_baseline(frame, date(2026, 6, 1), date(2026, 6, 30))["products"] == []
