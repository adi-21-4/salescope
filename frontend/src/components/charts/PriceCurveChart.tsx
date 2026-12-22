import { CartesianGrid, Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ACCENT_COLOR, CHART_BASELINE, CHART_GRIDLINE, CHART_INK_MUTED, SEQUENTIAL_COLOR } from "@/lib/chartColors";
import { money, percent, signed } from "@/lib/format";
import { tooltipContentStyle, tooltipLabelStyle } from "./tooltipStyle";

interface Props {
  points: { priceChange: number; value: number }[];
  selected: { priceChange: number; value: number };
  label: string;
}

const priceLabel = (value: number) => value === 0 ? "Today" : signed(value, percent);

export default function PriceCurveChart({ points, selected, label }: Props) {
  return (
    <ResponsiveContainer width="100%" height={210}>
      <LineChart data={points} margin={{ top: 12, right: 14, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={CHART_GRIDLINE} vertical={false} />
        <XAxis type="number" dataKey="priceChange" domain={["dataMin", "dataMax"]} ticks={[-30, -20, -10, 0, 10, 20, 30]} tickFormatter={priceLabel} tick={{ fill: CHART_INK_MUTED, fontSize: 12 }} axisLine={{ stroke: CHART_BASELINE }} tickLine={false} />
        <YAxis tick={{ fill: CHART_INK_MUTED, fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={money} width={78} />
        <Tooltip contentStyle={tooltipContentStyle} labelStyle={tooltipLabelStyle} labelFormatter={(value) => Number(value) === 0 ? "Today's price" : `Price ${priceLabel(Number(value))}`} formatter={(value) => [money(Number(value)), label]} />
        <ReferenceLine x={0} stroke={CHART_BASELINE} strokeDasharray="3 3" />
        <Line type="monotone" dataKey="value" stroke={SEQUENTIAL_COLOR} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        <ReferenceDot x={selected.priceChange} y={selected.value} r={6} fill={ACCENT_COLOR} stroke="#FBF7F4" strokeWidth={2} />
      </LineChart>
    </ResponsiveContainer>
  );
}
