import { useEffect, useState } from "react";
import { getUnusualDays, type UnusualDay, type UnusualDays as UnusualDaysData } from "@/api/dashboard";
import Change from "@/components/Change";
import UnusualDaysChart from "@/components/charts/UnusualDaysChart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { count, money } from "@/lib/format";
import { formatDay } from "@/lib/periods";

const FIRST_DAYS = 5;
const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" });
const weekdayOf = (iso: string) => weekday.format(new Date(`${iso}T00:00:00Z`));
const sales = (value: number) => `${count(value)} sale${value === 1 ? "" : "s"}`;

function causeText({ cause, sales: made, usual_sales: usual, revenue }: UnusualDay) {
  const average = made > 0 ? money(revenue / made) : null;
  switch (cause.kind) {
    case "one_sale": return `Mostly one large sale${cause.product ? ` of ${cause.product}` : ""}, worth ${money(cause.amount ?? 0)}.`;
    case "product": return `Mostly ${cause.product}, which brought in ${money(cause.amount ?? 0)}.`;
    case "more_sales": return `More sales than usual: ${count(made)}, where ${count(usual)} is typical.`;
    case "bigger_sales": return `Bigger sales than usual, averaging ${average}.`;
    case "fewer_sales": return `Fewer sales than usual: ${count(made)}, where ${count(usual)} is typical.`;
    case "smaller_sales": return `Smaller sales than usual, averaging ${average}.`;
    case "no_sales": return "No sales recorded, though you usually sell on this weekday. Were you closed, or is data missing?";
  }
}

const changePct = (day: UnusualDay) => day.usual > 0 ? Math.round((day.change / day.usual) * 100) : null;

/** Give it a `key` per dataset, like PeriodComparison. */
export default function UnusualDays({ datasetId }: { datasetId: string }) {
  const [data, setData] = useState<UnusualDaysData | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    setHasFailed(false);
    getUnusualDays(datasetId)
      .then((result) => { if (active) setData(result); })
      .catch(() => { if (active) setHasFailed(true); });
    return () => { active = false; };
  }, [datasetId, attempt]);

  const days = data?.days ?? [];
  const furthest = data?.furthest;

  return (
    <Card id="unusual-days" className="dashboard-card unusual-card">
      <CardHeader className="dashboard-card-header"><CardTitle>Unusual days</CardTitle></CardHeader>
      <CardContent className="dashboard-card-content">
        {hasFailed ? <div className="comparison-message" role="alert">Couldn't check your daily sales. <Button variant="outline" onClick={() => setAttempt((current) => current + 1)}>Try again</Button></div>
          : !data ? <div className="comparison-placeholder skeleton" role="status"><span className="sr-only">Checking daily sales…</span></div>
          : !data.has_enough_data ? <p className="comparison-message">There isn't enough to go on yet. This needs sales on at least 14 different days.</p>
          : <>
            <p className="comparison-headline">{days.length > 0 ? `${count(days.length)} day${days.length === 1 ? "" : "s"} stood out from normal.` : "No day stood out from normal."}</p>
            <p className="win-back-note">
              {days.length === 0 && furthest && <>Your sales vary a lot from day to day, and even the furthest from usual, {formatDay(furthest.date)} at {money(furthest.revenue)} from {sales(furthest.sales)}, is within that range. </>}
              Each day is compared with {data.by_weekday ? "the same weekday" : "a typical selling day"} in the weeks around it.
            </p>
            <div className={days.length > 0 ? "unusual-body" : undefined}>
              <UnusualDaysChart daily={data.daily} days={days} />
              {days.length > 0 && <div>
                <ul className="unusual-list">
                  {(isExpanded ? days : days.slice(0, FIRST_DAYS)).map((day) => <li key={day.date}>
                    <div><strong>{weekdayOf(day.date)}, {formatDay(day.date)}</strong><Change change={day.change} changePct={changePct(day)} format={money} /></div>
                    <p>{money(day.revenue)}, usually about {money(day.usual)}. {causeText(day)}</p>
                  </li>)}
                </ul>
                {days.length > FIRST_DAYS && <Button type="button" variant="outline" className="quiet-action win-back-more" aria-expanded={isExpanded} onClick={() => setIsExpanded((current) => !current)}>{isExpanded ? "Show fewer" : `Show all ${count(days.length)}`}</Button>}
              </div>}
            </div>
          </>}
      </CardContent>
    </Card>
  );
}
