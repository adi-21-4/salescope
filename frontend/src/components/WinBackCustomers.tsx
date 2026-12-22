import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { getWinBackCustomers, type WinBack, type WinBackCustomer } from "@/api/dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { downloadCsv } from "@/lib/csv";
import { count, money } from "@/lib/format";
import { formatDay } from "@/lib/periods";

const FIRST_ROWS = 8;
const inDays = (days: number) => `${count(days)} day${days === 1 ? "" : "s"}`;

function saveList(customers: WinBackCustomer[]) {
  downloadCsv("customers-to-win-back.csv", [
    ["Customer", "Last bought", "Days since", "Usually buys every (days)", "Visits", "Total spent", "Average per visit", "Favourite product"],
    ...customers.map((item) => [item.customer, item.last_purchase, item.days_away, item.usual_gap_days, item.visits, item.total_spent, item.avg_per_visit, item.favourite_product]),
  ]);
}

/** Give it a `key` per dataset, like PeriodComparison. */
export default function WinBackCustomers({ datasetId }: { datasetId: string }) {
  const [data, setData] = useState<WinBack | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    setHasFailed(false);
    getWinBackCustomers(datasetId)
      .then((result) => { if (active) setData(result); })
      .catch(() => { if (active) setHasFailed(true); });
    return () => { active = false; };
  }, [datasetId, attempt]);

  const customers = data?.customers ?? [];

  return (
    <Card id="win-back" className="dashboard-card win-back-card">
      <CardHeader className="dashboard-card-header win-back-header">
        <CardTitle>Customers to win back</CardTitle>
        {customers.length > 0 && <Button type="button" variant="outline" className="quiet-action" onClick={() => saveList(customers)}><Download size={14} aria-hidden="true" /> Download list</Button>}
      </CardHeader>
      <CardContent className="dashboard-card-content">
        {hasFailed ? <div className="comparison-message" role="alert">Couldn't load your customers. <Button variant="outline" onClick={() => setAttempt((current) => current + 1)}>Try again</Button></div>
          : !data ? <div className="win-back-placeholder skeleton" role="status"><span className="sr-only">Loading customers…</span></div>
          : !data.has_customers ? <p className="comparison-message">This file doesn't say who bought what. Import one with a customer name or ID column to see regulars who have stopped buying.</p>
          : data.regular_count === 0 ? <p className="comparison-message">No regulars yet. Customers appear here once they've bought on at least 3 different days and then gone quiet.</p>
          : customers.length === 0 ? <p className="comparison-message">All {count(data.regular_count)} of your regulars are buying about as often as usual.</p>
          : <>
            <p className="comparison-headline">{count(customers.length)} of your {count(data.regular_count)} regulars {customers.length === 1 ? "has" : "have"} gone quiet. {customers.length === 1 ? "They've" : "Together they've"} spent {money(customers.reduce((total, item) => total + item.total_spent, 0))} with you.</p>
            <p className="win-back-note">Regulars have bought on 3 or more days. They're listed when they've been away over twice as long as usual, and at least 2 weeks, by {data.as_of && formatDay(data.as_of)}, the last sale in this file.</p>
            <table className="win-back-table">
              <thead><tr><th scope="col">Customer</th><th scope="col">Last bought</th><th scope="col">Usually buys</th><th scope="col">Visits</th><th scope="col">Total spent</th></tr></thead>
              <tbody>
                {(isExpanded ? customers : customers.slice(0, FIRST_ROWS)).map((item) => <tr key={item.customer}>
                  <th scope="row">{item.customer}{item.favourite_product && <small>Mostly {item.favourite_product}</small>}</th>
                  <td data-label="Last bought"><span><strong>{inDays(item.days_away)} ago</strong><small>{formatDay(item.last_purchase)}</small></span></td>
                  <td data-label="Usually buys">every {inDays(item.usual_gap_days)}</td>
                  <td data-label="Visits">{count(item.visits)}</td>
                  <td data-label="Total spent"><span><strong>{money(item.total_spent)}</strong><small>{money(item.avg_per_visit)} a visit</small></span></td>
                </tr>)}
              </tbody>
            </table>
            {customers.length > FIRST_ROWS && <Button type="button" variant="outline" className="quiet-action win-back-more" aria-expanded={isExpanded} onClick={() => setIsExpanded((current) => !current)}>{isExpanded ? "Show fewer" : `Show all ${count(customers.length)}`}</Button>}
          </>}
      </CardContent>
    </Card>
  );
}
