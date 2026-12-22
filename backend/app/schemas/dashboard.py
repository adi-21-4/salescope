from typing import Literal

from pydantic import BaseModel


class RevenuePoint(BaseModel):
    period: str
    revenue: float


class ForecastPoint(RevenuePoint):
    low: float
    high: float


class ForecastResponse(BaseModel):
    method: Literal["insufficient_data", "recent_average", "trend", "last_year"]
    points: list[ForecastPoint]
    # Average miss when tested on this file's own past weeks; None if too short to test.
    typical_error_pct: float | None
    caveat: str


class ProductRevenue(BaseModel):
    product: str
    revenue: float


class TopBottomProductsResponse(BaseModel):
    top: list[ProductRevenue]
    bottom: list[ProductRevenue]


class DayOfWeekPoint(BaseModel):
    day: str
    avg_revenue: float


class SeasonalPoint(BaseModel):
    month: str
    avg_revenue: float


class CategoryShare(BaseModel):
    category: str
    revenue: float
    pct: float


class LocationShare(BaseModel):
    location: str
    revenue: float
    pct: float


class PaymentMethodShare(BaseModel):
    payment_method: str
    revenue: float
    pct: float


class SummaryStats(BaseModel):
    total_revenue: float
    total_sales: int
    avg_sale_value: float
    total_units: float
    gross_profit: float | None
    gross_margin_pct: float | None
    cost_coverage_pct: float
    date_range_start: str | None
    date_range_end: str | None


class PerformanceHighlight(BaseModel):
    kind: Literal["product", "category", "location", "weekday"]
    label: str
    value: str
    detail: str


class AgentPerformance(BaseModel):
    agent: str
    revenue: float
    transactions: int
    average_sale: float
    share_pct: float
    cumulative_pct: float
    tier: Literal["A", "B", "C"]


class ActionableInsightPoint(BaseModel):
    label: str
    value: float
    compare_value: float | None = None
    marked: bool = False
    note: str | None = None


class InsightDriver(BaseModel):
    label: str
    dimension: str
    current: float
    previous: float
    change: float


class ActionableInsight(BaseModel):
    id: Literal["revenue_change", "sales_anomaly", "product_concentration", "payment_shift", "location_shift", "profit_margin", "customer_retention"]
    category: str
    title: str
    summary: str
    explanation: str
    period: str
    metric_label: str
    metric_value: float
    value_format: Literal["currency", "percent", "percentage_points"]
    point_format: Literal["currency", "percent"]
    chart_ref: str | None
    points: list[ActionableInsightPoint]
    drivers: list[InsightDriver]
    suggested_question: str | None


class AgentDetail(BaseModel):
    agent: str
    revenue: float
    transactions: int
    average_sale: float
    share_pct: float
    weekly_revenue: list[RevenuePoint]
    top_products: list[ProductRevenue]
    categories: list[CategoryShare]


class ComparedPeriod(BaseModel):
    start: str
    end: str
    days: int
    days_covered: int


class MetricChange(BaseModel):
    current: float
    previous: float
    change: float
    change_pct: float | None


class ComparisonMetrics(BaseModel):
    revenue: MetricChange
    sales: MetricChange
    avg_sale_value: MetricChange
    units: MetricChange
    gross_profit: MetricChange | None


class RevenueMover(BaseModel):
    label: str
    current: float
    previous: float
    change: float


class RevenueMovers(BaseModel):
    up: list[RevenueMover]
    down: list[RevenueMover]


class RunningTotalPoint(BaseModel):
    day: int
    current: float | None
    previous: float | None


class PeriodComparison(BaseModel):
    current_period: ComparedPeriod
    previous_period: ComparedPeriod
    data_start: str | None
    data_end: str | None
    is_comparable: bool
    metrics: ComparisonMetrics
    revenue_per_day_change_pct: float | None
    movers: dict[str, RevenueMovers]
    running_total: list[RunningTotalPoint]


class ProductBaseline(BaseModel):
    product: str | None
    revenue: float
    units: float
    cost: float | None


class WhatIfBaseline(BaseModel):
    start: str
    end: str
    products: list[ProductBaseline]


class WinBackCustomer(BaseModel):
    customer: str
    visits: int
    total_spent: float
    avg_per_visit: float
    usual_gap_days: int
    last_purchase: str
    days_away: int
    favourite_product: str | None


class WinBackResponse(BaseModel):
    has_customers: bool
    as_of: str | None
    regular_count: int
    customers: list[WinBackCustomer]


class UnusualDayCause(BaseModel):
    kind: Literal["one_sale", "product", "more_sales", "bigger_sales", "fewer_sales", "smaller_sales", "no_sales"]
    product: str | None
    amount: float | None


class UnusualDay(BaseModel):
    date: str
    revenue: float
    usual: float
    change: float
    sales: int
    usual_sales: float
    cause: UnusualDayCause


class DailyRevenue(BaseModel):
    date: str
    revenue: float
    usual: float


class UnusualDaysResponse(BaseModel):
    has_enough_data: bool
    by_weekday: bool
    daily: list[DailyRevenue]
    days: list[UnusualDay]
    furthest: UnusualDay | None
