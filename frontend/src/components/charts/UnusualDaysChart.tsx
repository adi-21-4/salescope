import { CartesianGrid, Legend, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { UnusualDays } from "@/api/dashboard";
import { ACCENT_COLOR, CHART_BASELINE, CHART_GRIDLINE, CHART_INK_MUTED, CHART_INK_SECONDARY, SEQUENTIAL_COLOR } from "@/lib/chartColors";
import { money } from "@/lib/format";
import { formatDay } from "@/lib/periods";
import { tooltipContentStyle, tooltipLabelStyle } from "./tooltipStyle";

const shortDay = (iso: string) => formatDay(iso).replace(/ \d{4}$/, "");

export default function UnusualDaysChart({ daily, days }: Pick<UnusualDays, "daily" | "days">) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={daily} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={CHART_GRIDLINE} vertical={false} />
        <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fill: CHART_INK_MUTED, fontSize: 12 }} axisLine={{ stroke: CHART_BASELINE }} tickLine={false} minTickGap={44} />
        <YAxis tick={{ fill: CHART_INK_MUTED, fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={money} width={78} />
        <Tooltip contentStyle={tooltipContentStyle} labelStyle={tooltipLabelStyle} labelFormatter={(day) => formatDay(String(day))} formatter={(value, name) => [money(Number(value)), name]} />
        <Legend wrapperStyle={{ fontSize: 12, color: CHART_INK_SECONDARY }} />
        <Line type="linear" dataKey="revenue" name="Daily revenue" stroke={SEQUENTIAL_COLOR} strokeWidth={1.6} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        <Line type="monotone" dataKey="usual" name="Usual" stroke={CHART_INK_MUTED} strokeWidth={1.6} strokeDasharray="5 5" dot={false} activeDot={false} isAnimationActive={false} />
        {days.map((day) => <ReferenceDot key={day.date} x={day.date} y={day.revenue} r={5.5} fill={ACCENT_COLOR} stroke="#FBF7F4" strokeWidth={2} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}
