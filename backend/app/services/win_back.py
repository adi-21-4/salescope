"""Find regular customers who have stopped buying."""

import pandas as pd

MIN_VISITS = 3
# Quiet for this many times their own usual gap, and never less than two weeks:
# someone who comes daily isn't lost after a long weekend.
GAP_MULTIPLE = 2
MIN_DAYS_AWAY = 14

# What tills record when nobody asked for a name. Together these look like one very loyal customer.
_PLACEHOLDERS = {
    "", "0", "anonymous", "b2c", "cash", "cash customer", "cash sale", "counter sale", "customer",
    "guest", "guest customer", "n/a", "na", "nan", "nil", "none", "null", "retail customer", "unknown",
    "unregistered", "walk in", "walk in customer", "walkin", "walkin customer",
}


def win_back_customers(df: pd.DataFrame) -> dict:
    """Regulars overdue by their own rhythm, biggest spenders first.

    "Today" is the last sale in the dataset, since an upload is a snapshot. A visit
    is a day with at least one sale, so several items on one bill count once and a
    refund on its own doesn't count.
    """
    result = {"has_customers": False, "as_of": None, "regular_count": 0, "customers": []}
    if df.empty or df["customer_id"].isna().all():
        return result

    names = df["customer_id"].astype("string").str.strip()
    is_placeholder = names.str.lower().str.replace("-", " ").str.strip().isin(_PLACEHOLDERS)
    # Assign before filtering: assigning to an already empty frame would bring every row back.
    rows = df.assign(customer=names, revenue=df["revenue"].astype(float))[names.notna() & ~is_placeholder]
    as_of = df["sale_date"].max()
    result["as_of"] = as_of.date().isoformat()
    result["has_customers"] = not rows.empty

    for customer, purchases in rows.groupby("customer"):
        visits = pd.Series(sorted(purchases.loc[purchases["revenue"] > 0, "sale_date"].unique()))
        if len(visits) < MIN_VISITS:
            continue
        result["regular_count"] += 1
        usual_gap = float(visits.diff().dt.days.median())
        days_away = (as_of - visits.iloc[-1]).days
        if days_away < MIN_DAYS_AWAY or days_away <= usual_gap * GAP_MULTIPLE:
            continue
        spent = float(purchases["revenue"].sum())
        by_product = purchases.groupby("product_name")["revenue"].sum()
        result["customers"].append(
            {
                "customer": str(customer),
                "visits": len(visits),
                "total_spent": round(spent, 2),
                "avg_per_visit": round(spent / len(visits), 2),
                "usual_gap_days": round(usual_gap),
                "last_purchase": visits.iloc[-1].date().isoformat(),
                "days_away": days_away,
                "favourite_product": str(by_product.idxmax()) if not by_product.empty else None,
            }
        )

    result["customers"].sort(key=lambda item: (-item["total_spent"], item["customer"]))
    return result
