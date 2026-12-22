import { useEffect, useMemo, useState } from "react";
import { Info } from "lucide-react";
import { getPeriodComparison, type ComparisonBaseline, type MoverDimension, type PeriodComparison as Comparison, type RevenueMover } from "@/api/dashboard";
import Change from "@/components/Change";
import ChartOnView from "@/components/ChartOnView";
import RunningTotalChart from "@/components/charts/RunningTotalChart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { count, money, percent, signed } from "@/lib/format";
import { addDays, daysBetween, formatDay, formatPeriod, monthOptions } from "@/lib/periods";

const METRICS: { key: keyof Comparison["metrics"]; label: string; format: (value: number) => string }[] = [
  { key: "revenue", label: "Revenue", format: money },
  { key: "sales", label: "Transactions", format: count },
  { key: "avg_sale_value", label: "Average sale", format: money },
  { key: "units", label: "Units sold", format: count },
  { key: "gross_profit", label: "Gross profit", format: money },
];

const DIMENSIONS: { key: MoverDimension; label: string }[] = [
  { key: "product", label: "Products" },
  { key: "category", label: "Categories" },
  { key: "location", label: "Locations" },
  { key: "agent", label: "Agents" },
  { key: "payment_method", label: "Payment" },
];

const RECENT_DAYS = [7, 30, 90];

function headline({ metrics: { revenue }, movers }: Comparison) {
  if (revenue.change === 0) return "Revenue was the same in both periods.";
  const isUp = revenue.change > 0;
  const mover = (isUp ? movers.product?.up : movers.product?.down)?.[0];
  const size = revenue.change_pct != null ? `${percent(Math.abs(revenue.change_pct))} (${signed(revenue.change, money)})` : signed(revenue.change, money);
  return `Revenue is ${isUp ? "up" : "down"} ${size}.${mover ? ` ${mover.label} ${isUp ? "grew" : "fell"} the most, by ${money(Math.abs(mover.change))}.` : ""}`;
}

function coverageNote({ current_period: current, previous_period: previous, data_start, data_end }: Comparison) {
  const range = data_start && data_end ? `Your data runs from ${formatDay(data_start)} to ${formatDay(data_end)}` : "There's no sales data yet";
  if (!current.days_covered) return `${range}, so there are no sales to show for these dates.`;
  if (!previous.days_covered) return `${range}, so there's nothing earlier to compare with. Try a later period or a different comparison.`;
  const partial = current.days_covered < current.days ? current : previous;
  return `${range}, so it covers only ${partial.days_covered} of the ${partial.days} days in ${formatPeriod(partial.start, partial.end)}. A percentage change would be misleading.`;
}

function MoverList({ title, movers, empty }: { title: string; movers: RevenueMover[]; empty: string }) {
  return <div>
    <h4>{title}</h4>
    {movers.length === 0 ? <p className="comparison-empty">{empty}</p> : <ul>
      {movers.map((mover) => <li key={mover.label}>
        <span><strong title={mover.label}>{mover.label}</strong><small>{money(mover.previous)} → {money(mover.current)}</small></span>
        <b className={mover.change > 0 ? "change--up" : "change--down"}>{signed(mover.change, money)}</b>
      </li>)}
    </ul>}
  </div>;
}

interface Props {
  datasetId: string;
  dataStart: string;
  dataEnd: string;
}

/** Give it a `key` per dataset: its choices only make sense for one file's dates. */
export default function PeriodComparison({ datasetId, dataStart, dataEnd }: Props) {
  const totalDays = daysBetween(dataStart, dataEnd);
  const months = useMemo(() => monthOptions(dataStart, dataEnd), [dataStart, dataEnd]);
  const recent = (days: number) => ({ start: addDays(dataEnd, 1 - days), end: dataEnd });
  // Start with a period that has as many days again before it.
  const initialDays = totalDays >= 60 ? 30 : 7;

  const [choice, setChoice] = useState(`last-${initialDays}`);
  const [range, setRange] = useState(() => recent(initialDays));
  const [against, setAgainst] = useState<ComparisonBaseline>("previous");
  const [dimension, setDimension] = useState<MoverDimension>("product");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Comparison | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasFailed, setHasFailed] = useState(false);

  const isValid = !!range.start && !!range.end && range.start <= range.end;

  useEffect(() => {
    if (!isValid) return;
    let active = true;
    setIsLoading(true);
    setHasFailed(false);
    getPeriodComparison(datasetId, range.start, range.end, against)
      .then((comparison) => { if (active) setResult(comparison); })
      .catch(() => { if (active) setHasFailed(true); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [datasetId, range.start, range.end, against, isValid, attempt]);

  function choosePeriod(value: string) {
    setChoice(value);
    const month = months.find((option) => option.start === value);
    if (month) {
      setRange({ start: month.start, end: month.end });
      if (against === "previous") setAgainst("month");
    } else if (value.startsWith("last-")) {
      setRange(recent(Number(value.slice(5))));
      if (against === "month") setAgainst("previous");
    }
  }

  const dimensions = DIMENSIONS.filter(({ key }) => result?.movers[key]);
  const shownDimension = dimensions.find(({ key }) => key === dimension) ?? dimensions[0];
  const movers = shownDimension && result?.movers[shownDimension.key];
  const hasBaseline = !!result?.previous_period.days_covered;
  const currentLabel = result ? formatPeriod(result.current_period.start, result.current_period.end) : "";
  const previousLabel = result ? formatPeriod(result.previous_period.start, result.previous_period.end) : "";
  const hasUnequalDays = result?.is_comparable && result.current_period.days !== result.previous_period.days && result.revenue_per_day_change_pct != null;

  return (
    <Card id="period-comparison" className="dashboard-card comparison-card">
      <CardHeader className="dashboard-card-header comparison-header">
        <CardTitle>Compare periods</CardTitle>
        <div className="comparison-controls">
          <label>Period
            <select value={choice} onChange={(event) => choosePeriod(event.target.value)}>
              <optgroup label="Up to your latest sale">
                {RECENT_DAYS.map((days) => <option key={days} value={`last-${days}`}>Last {days} days</option>)}
              </optgroup>
              <optgroup label="Month">
                {months.map((month) => <option key={month.start} value={month.start}>{month.label}</option>)}
              </optgroup>
              <option value="custom">Choose dates…</option>
            </select>
          </label>
          {choice === "custom" && <>
            <label>From<input type="date" value={range.start} min={dataStart} max={dataEnd} onChange={(event) => setRange((current) => ({ ...current, start: event.target.value }))} /></label>
            <label>To<input type="date" value={range.end} min={dataStart} max={dataEnd} onChange={(event) => setRange((current) => ({ ...current, end: event.target.value }))} /></label>
          </>}
          <label>Compare with
            <select value={against} onChange={(event) => setAgainst(event.target.value as ComparisonBaseline)}>
              <option value="previous">Days just before</option>
              <option value="month">Same dates, a month earlier</option>
              <option value="year">Same dates, a year earlier</option>
            </select>
          </label>
        </div>
      </CardHeader>
      <CardContent className="dashboard-card-content">
        {!isValid ? <p className="comparison-message" role="alert">Choose a start date that is on or before the end date.</p>
          : hasFailed ? <div className="comparison-message" role="alert">Couldn't compare these periods. <Button variant="outline" onClick={() => setAttempt((current) => current + 1)}>Try again</Button></div>
          : !result ? <div className="comparison-placeholder skeleton" role="status"><span className="sr-only">Comparing periods…</span></div>
          : <div className={`comparison-body${isLoading ? " is-loading" : ""}`} aria-busy={isLoading}>
            <div aria-live="polite">
              <p className="comparison-dates"><strong>{currentLabel}</strong>{hasBaseline && <> compared with <strong>{previousLabel}</strong></>}</p>
              {result.is_comparable
                ? <p className="comparison-headline">{headline(result)}{hasUnequalDays && <small> The periods have {result.current_period.days} and {result.previous_period.days} days; per day, revenue changed by {signed(result.revenue_per_day_change_pct!, percent)}.</small>}</p>
                : <p className="comparison-warning"><Info size={16} aria-hidden="true" />{coverageNote(result)}</p>}
            </div>

            <dl className="comparison-metrics">
              {METRICS.map(({ key, label, format }) => {
                const metric = result.metrics[key];
                return metric && <div key={key}>
                  <dt>{label}</dt>
                  <dd><strong>{format(metric.current)}</strong>{result.is_comparable && <Change change={metric.change} changePct={metric.change_pct} format={format} />}</dd>
                  {hasBaseline && <dd className="comparison-before">was {format(metric.previous)}</dd>}
                </div>;
              })}
            </dl>

            <div className={`comparison-detail${movers ? "" : " comparison-detail--chart-only"}`}>
              <div>
                <h4>Running total of revenue</h4>
                <ChartOnView minHeight={230}><RunningTotalChart points={result.running_total} currentLabel={currentLabel} previousLabel={hasBaseline ? previousLabel : null} /></ChartOnView>
              </div>
              {movers && <div className="comparison-movers">
                {dimensions.length > 1 && <div className="granularity-switch" role="group" aria-label="What changed, by">
                  {dimensions.map(({ key, label }) => <Button key={key} type="button" variant={shownDimension.key === key ? "primary" : "ghost"} className={`granularity-button${shownDimension.key === key ? " is-selected" : ""}`} aria-pressed={shownDimension.key === key} onClick={() => setDimension(key)}>{label}</Button>)}
                </div>}
                <div className="comparison-mover-lists">
                  <MoverList title="Grew the most" movers={movers.up} empty="Nothing grew." />
                  <MoverList title="Fell the most" movers={movers.down} empty="Nothing fell." />
                </div>
              </div>}
            </div>
          </div>}
      </CardContent>
    </Card>
  );
}
