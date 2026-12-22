// Mirrors the CSS custom properties defined in index.css (dataviz skill palette).
// Categorical slots are used in this fixed order — never cycled or reassigned per filter.
export const CATEGORICAL_COLORS = [
  "var(--chart-series-1)",
  "var(--chart-series-2)",
  "var(--chart-series-3)",
  "var(--chart-series-4)",
  "var(--chart-series-5)",
  "var(--chart-series-6)",
  "var(--chart-series-7)",
  "var(--chart-series-8)",
];

export const SEQUENTIAL_COLOR = "var(--chart-sequential-450)";
// Draws the eye to one thing per chart: the leading bar, or the forecast.
export const ACCENT_COLOR = "var(--accent)";

export const CHART_INK_MUTED = "var(--chart-ink-muted)";
export const CHART_INK_SECONDARY = "var(--chart-ink-secondary)";
export const CHART_GRIDLINE = "var(--chart-gridline)";
export const CHART_BASELINE = "var(--chart-baseline)";
export const CHART_SURFACE = "var(--chart-surface)";
