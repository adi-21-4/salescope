"""Per-product totals the what-if simulator starts from."""

from datetime import date

import pandas as pd


def product_baseline(df: pd.DataFrame, start: date, end: date) -> dict:
    """Revenue, units, and cost per product between two dates (inclusive).

    Rows without a product name are kept as one unnamed entry so the totals match
    the dashboard. A product's cost is None unless every one of its rows has one:
    a partly known cost would overstate its profit.
    """
    products = []
    if not df.empty:
        rows = df[df["sale_date"].between(pd.Timestamp(start), pd.Timestamp(end))]
        rows = rows.assign(
            revenue=rows["revenue"].astype(float),
            quantity=rows["quantity"].astype(float).fillna(0.0),
            cost=rows["quantity"].astype(float) * rows["unit_cost"].astype(float),
        )
        for name, group in rows.groupby("product_name", dropna=False):
            products.append(
                {
                    "product": None if pd.isna(name) else str(name),
                    "revenue": round(float(group["revenue"].sum()), 2),
                    "units": round(float(group["quantity"].sum()), 2),
                    "cost": None if group["cost"].isna().any() else round(float(group["cost"].sum()), 2),
                }
            )
    products.sort(key=lambda item: item["revenue"], reverse=True)
    return {"start": start.isoformat(), "end": end.isoformat(), "products": products}
