import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PeriodComparison } from "@/api/dashboard";
import { ACCENT_COLOR, CHART_BASELINE, CHART_GRIDLINE, CHART_INK_MUTED, CHART_INK_SECONDARY, SEQUENTIAL_COLOR } from "@/lib/chartColors";
import { tooltipContentStyle, tooltipLabelStyle } from "./tooltipStyle";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

interface Props {
  points: PeriodComparison["running_total"];
  currentLabel: string;
  previousLabel: string | null;
}

export default function RunningTotalChart({ points, currentLabel, previousLabel }: Props) {
  const line = { type: "monotone", strokeWidth: 2.5, dot: points.length === 1, activeDot: { r: 4 }, isAnimationActive: "auto", animationDuration: 620, animationEasing: "ease-out" } as const;
  return (
    <ResponsiveContainer width="100%" height={230}>
      <LineChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={CHART_GRIDLINE} vertical={false} />
        <XAxis dataKey="day" tickFormatter={(day) => `Day ${day}`} tick={{ fill: CHART_INK_MUTED, fontSize: 12 }} axisLine={{ stroke: CHART_BASELINE }} tickLine={false} minTickGap={36} />
        <YAxis tick={{ fill: CHART_INK_MUTED, fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(value) => currency.format(value)} width={78} />
        <Tooltip contentStyle={tooltipContentStyle} labelStyle={tooltipLabelStyle} labelFormatter={(day) => `By day ${day}`} formatter={(value, name) => [currency.format(Number(value)), name]} />
        <Legend wrapperStyle={{ fontSize: 12, color: CHART_INK_SECONDARY }} />
        {previousLabel && <Line {...line} dataKey="previous" name={previousLabel} stroke={SEQUENTIAL_COLOR} strokeWidth={2} strokeOpacity={0.6} strokeDasharray="5 5" />}
        <Line {...line} dataKey="current" name={currentLabel} stroke={ACCENT_COLOR} />
      </LineChart>
    </ResponsiveContainer>
  );
}
