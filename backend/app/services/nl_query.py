import re

import pandas as pd

from app.services.llm.schemas import QuerySpec

MAX_EXAMPLE_VALUES = 20


def _distinct_values(df: pd.DataFrame, column: str) -> list[str]:
    if column not in df.columns or not df[column].notna().any():
        return []
    return sorted(df[column].dropna().unique().tolist())[:MAX_EXAMPLE_VALUES]


def build_schema_description(df: pd.DataFrame) -> dict:
    """What the LLM is told about a shop's data shape -- canonical columns and
    example values for the low-cardinality ones. Never the raw rows."""
    if df.empty:
        return {
            "canonical_columns": ["date", "product", "category", "location", "agent", "payment_method"],
            "available_categories": [],
            "available_locations": [],
            "available_agents": [],
            "available_payment_methods": [],
            "date_range": None,
        }
    return {
        "canonical_columns": ["date", "product", "category", "location", "agent", "payment_method"],
        "available_categories": _distinct_values(df, "category"),
        "available_locations": _distinct_values(df, "location"),
        "available_agents": _distinct_values(df, "agent"),
        "available_payment_methods": _distinct_values(df, "payment_method"),
        "date_range": {
            "start": df["sale_date"].min().date().isoformat(),
            "end": df["sale_date"].max().date().isoformat(),
        },
    }


def normalize_question(question: str) -> str:
    return re.sub(r"\s+", " ", question.strip().lower())


_METRIC_LABEL = {"revenue": "revenue", "quantity": "units sold", "avg_price": "unit price"}
_AGG_LABEL = {"sum": "total", "avg": "average", "max": "highest", "min": "lowest"}


def _is_count(spec: QuerySpec) -> bool:
    return spec.metric == "count" or spec.agg == "count"


def value_format(spec: QuerySpec) -> str:
    """Whether result values are money or plain numbers (sales counts, units)."""
    return "number" if _is_count(spec) or spec.metric == "quantity" else "currency"


def _format_value(spec: QuerySpec, value: float) -> str:
    if value_format(spec) == "currency":
        return f"₹{value:,.2f}"
    return f"{value:,.2f}".rstrip("0").rstrip(".")


def format_answer(spec: QuerySpec, result: dict) -> str:
    """Deterministic templated summary of the query result -- not a second LLM
    call, to keep NL query latency/cost bounded to one model call per question."""
    data = result["data"]
    if not data:
        return "No matching data found."

    label = "number of sales" if _is_count(spec) else f"{_AGG_LABEL[spec.agg]} {_METRIC_LABEL[spec.metric]}"
    first = _format_value(spec, data[0]["value"])

    if spec.operation == "single_value":
        return f"{label.capitalize()}: {first}"

    if spec.operation == "top_n":
        rest = f" (showing {len(data)} results)" if len(data) > 1 else ""
        return f"Top result by {label}: {data[0]['label']} at {first}{rest}"

    if spec.operation == "trend":
        answer = f"{label.capitalize()} across {len(data)} periods"
        # Adding up averages or maximums would produce a meaningless figure.
        if _is_count(spec) or spec.agg == "sum":
            answer += f", totaling {_format_value(spec, sum(p['value'] for p in data))}"
        return answer

    # groupby_aggregate
    return f"{label.capitalize()} by {spec.group_by} ({len(data)} groups) -- first: {data[0]['label']} at {first}"
