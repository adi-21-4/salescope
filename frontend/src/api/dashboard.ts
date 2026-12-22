import { apiClient } from "./client";

export interface RevenuePoint {
  period: string;
  revenue: number;
}

export interface ProductRevenue {
  product: string;
  revenue: number;
}

export interface TopBottomProducts {
  top: ProductRevenue[];
  bottom: ProductRevenue[];
}

export interface DayOfWeekPoint {
  day: string;
  avg_revenue: number;
}

export interface SeasonalPoint {
  month: string;
  avg_revenue: number;
}

export interface CategoryShare {
  category: string;
  revenue: number;
  pct: number;
}

export interface LocationShare {
  location: string;
  revenue: number;
  pct: number;
}

export interface PaymentMethodShare {
  payment_method: string;
  revenue: number;
  pct: number;
}

export type ForecastMethod = "insufficient_data" | "recent_average" | "trend" | "last_year";

export interface ForecastPoint extends RevenuePoint {
  low: number;
  high: number;
}

export interface ForecastResponse {
  method: ForecastMethod;
  points: ForecastPoint[];
  /** Average miss on this file's own past weeks, or null if it is too short to test. */
  typical_error_pct: number | null;
  caveat: string;
}

export interface SummaryStats {
  total_revenue: number;
  total_sales: number;
  avg_sale_value: number;
  total_units: number;
  gross_profit: number | null;
  gross_margin_pct: number | null;
  cost_coverage_pct: number;
  date_range_start: string | null;
  date_range_end: string | null;
}

export interface PerformanceHighlight {
  kind: "product" | "category" | "location" | "weekday";
  label: string;
  value: string;
  detail: string;
}

export interface AgentPerformance {
  agent: string;
  revenue: number;
  transactions: number;
  average_sale: number;
  share_pct: number;
  cumulative_pct: number;
  tier: "A" | "B" | "C";
}

export interface AgentDetail {
  agent: string;
  revenue: number;
  transactions: number;
  average_sale: number;
  share_pct: number;
  weekly_revenue: RevenuePoint[];
  top_products: ProductRevenue[];
  categories: CategoryShare[];
}

export interface ActionableInsightPoint {
  label: string;
  value: number;
  compare_value: number | null;
  marked: boolean;
  note: string | null;
}

export interface InsightDriver {
  label: string;
  dimension: string;
  current: number;
  previous: number;
  change: number;
}

export interface ActionableInsight {
  id: "revenue_change" | "sales_anomaly" | "product_concentration" | "payment_shift" | "location_shift";
  category: string;
  title: string;
  summary: string;
  explanation: string;
  period: string;
  metric_label: string;
  metric_value: number;
  value_format: "currency" | "percent" | "percentage_points";
  point_format: "currency" | "percent";
  chart_ref: string | null;
  points: ActionableInsightPoint[];
  drivers: InsightDriver[];
  suggested_question: string | null;
}

export async function getSummaryStats(datasetId: string) {
  const { data } = await apiClient.get<SummaryStats>(`/dashboard/${datasetId}/summary`);
  return data;
}

export async function getPerformanceHighlights(datasetId: string) {
  const { data } = await apiClient.get<PerformanceHighlight[]>(`/dashboard/${datasetId}/highlights`);
  return data;
}

export async function getAgentPerformance(datasetId: string, limit = 20) {
  const { data } = await apiClient.get<AgentPerformance[]>(`/dashboard/${datasetId}/agent-performance`, {
    params: { limit },
  });
  return data;
}

export async function getAgentDetail(datasetId: string, agent: string) {
  const { data } = await apiClient.get<AgentDetail>(`/dashboard/${datasetId}/agent-detail`, { params: { agent } });
  return data;
}

export async function getActionableInsights(datasetId: string) {
  const { data } = await apiClient.get<ActionableInsight[]>(`/dashboard/${datasetId}/actionable-insights`);
  return data;
}

export type RevenueGranularity = "day" | "week" | "month";

export async function getRevenueOverTime(datasetId: string, granularity: RevenueGranularity = "week") {
  const { data } = await apiClient.get<RevenuePoint[]>(`/dashboard/${datasetId}/revenue`, {
    params: { granularity },
  });
  return data;
}

export async function getTopBottomProducts(datasetId: string, n = 10) {
  const { data } = await apiClient.get<TopBottomProducts>(`/dashboard/${datasetId}/top-products`, {
    params: { n },
  });
  return data;
}

export async function getDayOfWeekTrends(datasetId: string) {
  const { data } = await apiClient.get<DayOfWeekPoint[]>(`/dashboard/${datasetId}/day-of-week`);
  return data;
}

export async function getSeasonalTrends(datasetId: string) {
  const { data } = await apiClient.get<SeasonalPoint[]>(`/dashboard/${datasetId}/seasonality`);
  return data;
}

export async function getCategoryBreakdown(datasetId: string) {
  const { data } = await apiClient.get<CategoryShare[]>(`/dashboard/${datasetId}/category-breakdown`);
  return data;
}

export async function getLocationBreakdown(datasetId: string) {
  const { data } = await apiClient.get<LocationShare[]>(`/dashboard/${datasetId}/location-breakdown`);
  return data;
}

export async function getPaymentMethodBreakdown(datasetId: string) {
  const { data } = await apiClient.get<PaymentMethodShare[]>(`/dashboard/${datasetId}/payment-method-breakdown`);
  return data;
}

export async function getForecast(datasetId: string, horizonWeeks = 4) {
  const { data } = await apiClient.get<ForecastResponse>(`/dashboard/${datasetId}/forecast`, {
    params: { horizon_weeks: horizonWeeks },
  });
  return data;
}

export type ComparisonBaseline = "previous" | "month" | "year";
export type MoverDimension = "product" | "category" | "location" | "agent" | "payment_method";

export interface ComparedPeriod {
  start: string;
  end: string;
  days: number;
  days_covered: number;
}

export interface MetricChange {
  current: number;
  previous: number;
  change: number;
  change_pct: number | null;
}

export interface RevenueMover {
  label: string;
  current: number;
  previous: number;
  change: number;
}

export interface PeriodComparison {
  current_period: ComparedPeriod;
  previous_period: ComparedPeriod;
  data_start: string | null;
  data_end: string | null;
  is_comparable: boolean;
  metrics: {
    revenue: MetricChange;
    sales: MetricChange;
    avg_sale_value: MetricChange;
    units: MetricChange;
    gross_profit: MetricChange | null;
  };
  revenue_per_day_change_pct: number | null;
  movers: Partial<Record<MoverDimension, { up: RevenueMover[]; down: RevenueMover[] }>>;
  running_total: { day: number; current: number | null; previous: number | null }[];
}

export async function getPeriodComparison(datasetId: string, start: string, end: string, against: ComparisonBaseline) {
  const { data } = await apiClient.get<PeriodComparison>(`/dashboard/${datasetId}/compare`, { params: { start, end, against } });
  return data;
}

export interface ProductBaseline {
  product: string | null;
  revenue: number;
  units: number;
  cost: number | null;
}

export async function getWhatIfBaseline(datasetId: string, start: string, end: string) {
  const { data } = await apiClient.get<{ start: string; end: string; products: ProductBaseline[] }>(`/dashboard/${datasetId}/what-if-baseline`, { params: { start, end } });
  return data.products;
}

export interface WinBackCustomer {
  customer: string;
  visits: number;
  total_spent: number;
  avg_per_visit: number;
  usual_gap_days: number;
  last_purchase: string;
  days_away: number;
  favourite_product: string | null;
}

export interface WinBack {
  has_customers: boolean;
  /** The last sale in the file, which "days away" counts back from. */
  as_of: string | null;
  regular_count: number;
  customers: WinBackCustomer[];
}

export async function getWinBackCustomers(datasetId: string) {
  const { data } = await apiClient.get<WinBack>(`/dashboard/${datasetId}/win-back`);
  return data;
}

export interface UnusualDay {
  date: string;
  revenue: number;
  usual: number;
  change: number;
  sales: number;
  usual_sales: number;
  cause: {
    kind: "one_sale" | "product" | "more_sales" | "bigger_sales" | "fewer_sales" | "smaller_sales" | "no_sales";
    product: string | null;
    amount: number | null;
  };
}

export interface UnusualDays {
  has_enough_data: boolean;
  /** True when each day was compared with the same weekday. */
  by_weekday: boolean;
  daily: { date: string; revenue: number; usual: number }[];
  days: UnusualDay[];
  /** The day furthest from normal, given only when none was unusual. */
  furthest: UnusualDay | null;
}

export async function getUnusualDays(datasetId: string) {
  const { data } = await apiClient.get<UnusualDays>(`/dashboard/${datasetId}/unusual-days`);
  return data;
}
