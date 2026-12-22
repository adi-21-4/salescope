import { useEffect, useMemo, useState } from "react";
import { Info } from "lucide-react";
import { getWhatIfBaseline, type ProductBaseline } from "@/api/dashboard";
import Change from "@/components/Change";
import PriceCurveChart from "@/components/charts/PriceCurveChart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { count, money, percent, signed } from "@/lib/format";
import { addDays, daysBetween, formatPeriod } from "@/lib/periods";
import { breakEvenUnitChange, simulate, totals, weakestProducts, type Scenario } from "@/lib/whatIf";

const NO_CHANGE: Scenario = { priceChange: 0, target: null, response: 1, dropCount: 0, switchShare: 0 };
const PRICE_LIMIT = 30;
const MAX_DROPPED = 10;
const PRICE_STEPS = Array.from({ length: PRICE_LIMIT + 1 }, (_, i) => i * 2 - PRICE_LIMIT);

const RESPONSES = [
  { value: 0, label: "Buy the same amount" },
  { value: 0.5, label: "React a little" },
  { value: 1, label: "React evenly" },
  { value: 2, label: "React strongly" },
];

const pctChange = (after: number, before: number) => before > 0 ? Math.round(((after - before) / before) * 1000) / 10 : null;
const upOrDown = (value: number) => value > 0 ? "up" : "down";

function describeResponse(response: number) {
  return response === 0 ? "Sales don't change, whatever the price." : `A price 10% higher sells ${response * 10}% fewer units; 10% lower sells ${response * 10}% more.`;
}

function breakEvenText(change: number | null, priceChange: number, measure: string, target: string | null) {
  const subject = target ?? "these products";
  if (change === null) return `At this price, ${subject} would sell at or below cost, so no amount of extra sales makes up for it.`;
  return priceChange > 0
    ? `Break-even: this price rise pays off as long as ${subject} ${target ? "loses" : "lose"} less than ${percent(Math.abs(change))} of units sold. Beyond that, ${measure} falls.`
    : `Break-even: ${subject} would need to sell at least ${percent(change)} more units for this price cut to pay off in ${measure}.`;
}

interface Props {
  datasetId: string;
  dataStart: string;
  dataEnd: string;
}

/** Give it a `key` per dataset, like PeriodComparison. */
export default function WhatIfSimulator({ datasetId, dataStart, dataEnd }: Props) {
  const totalDays = daysBetween(dataStart, dataEnd);
  const recentOptions = [30, 90].filter((days) => days < totalDays);
  const [days, setDays] = useState(recentOptions[0] ?? totalDays);
  const [products, setProducts] = useState<ProductBaseline[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [scenario, setScenario] = useState<Scenario>(NO_CHANGE);
  const start = addDays(dataEnd, 1 - days);

  useEffect(() => {
    let active = true;
    setHasFailed(false);
    getWhatIfBaseline(datasetId, start, dataEnd)
      .then((baseline) => {
        if (!active) return;
        setProducts(baseline);
        // A product or count chosen for another period may not exist in this one.
        setScenario((current) => ({
          ...current,
          target: baseline.some((item) => item.product === current.target) ? current.target : null,
          dropCount: Math.min(current.dropCount, maxDropped(baseline)),
        }));
      })
      .catch(() => { if (active) setHasFailed(true); });
    return () => { active = false; };
  }, [datasetId, start, dataEnd, attempt]);

  const result = useMemo(() => {
    if (!products) return null;
    const before = totals(products);
    const after = simulate(products, scenario);
    const measure = before.profit !== null ? "profit" as const : "revenue" as const;
    const curve = PRICE_STEPS.map((priceChange) => ({ priceChange, value: simulate(products, { ...scenario, priceChange })[measure] ?? 0 }));
    return { before, after, measure, curve, dropped: weakestProducts(products, scenario), breakEven: breakEvenUnitChange(products, scenario) };
  }, [products, scenario]);

  const update = (change: Partial<Scenario>) => setScenario((current) => ({ ...current, ...change }));
  const isChanged = scenario.priceChange !== 0 || scenario.dropCount > 0;

  return (
    <Card id="what-if" className="dashboard-card what-if-card">
      <CardHeader className="dashboard-card-header comparison-header">
        <CardTitle>What if…</CardTitle>
        <div className="comparison-controls">
          <label>Based on
            <select value={days} onChange={(event) => setDays(Number(event.target.value))}>
              {recentOptions.map((option) => <option key={option} value={option}>Last {option} days</option>)}
              <option value={totalDays}>All your sales</option>
            </select>
          </label>
        </div>
      </CardHeader>
      <CardContent className="dashboard-card-content">
        {hasFailed ? <div className="comparison-message" role="alert">Couldn't load your products. <Button variant="outline" onClick={() => setAttempt((current) => current + 1)}>Try again</Button></div>
          : !products || !result ? <div className="comparison-placeholder skeleton" role="status"><span className="sr-only">Loading products…</span></div>
          : result.before.revenue <= 0 ? <p className="comparison-message">There aren't enough sales in this period to simulate.</p>
          : <div className="what-if-body">
            <div className="what-if-controls">
              <div className="what-if-control">
                <div className="what-if-label"><label htmlFor="what-if-price">Change prices by</label><output htmlFor="what-if-price">{scenario.priceChange === 0 ? "0%" : signed(scenario.priceChange, percent)}</output></div>
                <input id="what-if-price" type="range" min={-PRICE_LIMIT} max={PRICE_LIMIT} step={1} value={scenario.priceChange} aria-valuetext={`${scenario.priceChange}%`} onChange={(event) => update({ priceChange: Number(event.target.value) })} />
              </div>
              <div className="what-if-control comparison-controls">
                <label>For
                  <select value={scenario.target ?? ""} onChange={(event) => update({ target: event.target.value || null })}>
                    <option value="">All products</option>
                    {products.map(({ product }) => product && <option key={product} value={product}>{product}</option>)}
                  </select>
                </label>
                <label>Shoppers would
                  <select value={scenario.response} aria-describedby="what-if-response" onChange={(event) => update({ response: Number(event.target.value) })}>
                    {RESPONSES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <small id="what-if-response">{describeResponse(scenario.response)}</small>
              </div>
              {maxDropped(products) > 0 && <div className="what-if-control">
                <div className="what-if-label"><label htmlFor="what-if-drop">Stop selling the weakest</label><output htmlFor="what-if-drop">{scenario.dropCount === 0 ? "None" : `${scenario.dropCount} product${scenario.dropCount === 1 ? "" : "s"}`}</output></div>
                <input id="what-if-drop" type="range" min={0} max={maxDropped(products)} step={1} value={scenario.dropCount} onChange={(event) => update({ dropCount: Number(event.target.value) })} />
                {result.dropped.length > 0 && <small>{result.dropped.map(({ product }) => product).join(", ")}</small>}
              </div>}
              {scenario.dropCount > 0 && <div className="what-if-control">
                <div className="what-if-label"><label htmlFor="what-if-switch">Shoppers who buy something else instead</label><output htmlFor="what-if-switch">{scenario.switchShare}%</output></div>
                <input id="what-if-switch" type="range" min={0} max={100} step={10} value={scenario.switchShare} aria-valuetext={`${scenario.switchShare}%`} onChange={(event) => update({ switchShare: Number(event.target.value) })} />
              </div>}
              <Button type="button" variant="outline" className="quiet-action what-if-reset" disabled={!isChanged} onClick={() => setScenario(NO_CHANGE)}>Reset</Button>
            </div>

            <div className="what-if-result">
              <p className="comparison-dates">Estimate for <strong>{formatPeriod(start, dataEnd)}</strong>, had these changes applied</p>
              <p className="comparison-headline" aria-live="polite">{headline(result.before, result.after, isChanged)}</p>
              <dl className="comparison-metrics">
                {([["Revenue", "revenue", money], ["Units sold", "units", count], ["Gross profit", "profit", money]] as const).map(([label, key, format]) => {
                  const before = result.before[key];
                  const after = result.after[key];
                  if (before === null || after === null) return null;
                  const change = Math.abs(after - before) < 0.005 ? 0 : after - before;
                  return <div key={key}>
                    <dt>{label}</dt>
                    <dd><strong>{format(after)}</strong>{isChanged && <Change change={change} changePct={pctChange(after, before)} format={format} />}</dd>
                    <dd className="comparison-before">now {format(before)}</dd>
                  </div>;
                })}
              </dl>
              {scenario.priceChange !== 0 && <p className="what-if-break-even">{breakEvenText(result.breakEven, scenario.priceChange, result.measure, scenario.target)}</p>}
              <div>
                <h4>Estimated {result.measure === "profit" ? "gross profit" : "revenue"} at each price</h4>
                <PriceCurveChart points={result.curve} selected={{ priceChange: scenario.priceChange, value: result.after[result.measure] ?? 0 }} label={result.measure === "profit" ? "Gross profit" : "Revenue"} />
              </div>
              <p className="what-if-note"><Info size={14} aria-hidden="true" /><span>This is an estimate, not a forecast. How shoppers react is your assumption, and it leaves out competitors and seasons.{result.measure === "profit" ? " Costs per unit stay the same." : " Profit isn't shown because some of these sales have no cost."}</span></p>
            </div>
          </div>}
      </CardContent>
    </Card>
  );
}

function maxDropped(products: ProductBaseline[]) {
  return Math.min(MAX_DROPPED, Math.floor(products.filter(({ product }) => product !== null).length / 2));
}

function headline(before: ReturnType<typeof totals>, after: ReturnType<typeof totals>, isChanged: boolean) {
  if (!isChanged) return "Move a slider to see what could change.";
  const describe = (name: string, now: number, then: number) => {
    const change = then - now;
    if (Math.abs(change) < 0.5) return `${name} would stay the same`;
    const pct = pctChange(then, now);
    return `${name} would be ${upOrDown(change)} ${pct !== null ? `${percent(Math.abs(pct))} (${signed(change, money)})` : money(Math.abs(change))}`;
  };
  const revenue = describe("Revenue", before.revenue, after.revenue);
  if (before.profit === null || after.profit === null) return `${revenue}.`;
  return `${revenue}, and ${describe("gross profit", before.profit, after.profit)}.`;
}
