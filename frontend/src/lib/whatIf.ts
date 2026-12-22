import type { ProductBaseline } from "@/api/dashboard";

export interface Scenario {
  /** Percent, e.g. 5 for 5% dearer. */
  priceChange: number;
  /** The one product whose price changes, or null for all of them. */
  target: string | null;
  /** Percent of units lost for each 1% added to the price (and gained for each 1% cut). */
  response: number;
  /** How many of the lowest-revenue products to stop selling. */
  dropCount: number;
  /** Percent of the dropped products' sales that shoppers spend on the rest instead. */
  switchShare: number;
}

export interface Totals {
  revenue: number;
  units: number;
  /** Null unless every product's cost is known. */
  profit: number | null;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** The weakest named products, never the one whose price is being changed. */
export function weakestProducts(products: ProductBaseline[], scenario: Pick<Scenario, "dropCount" | "target">) {
  return products
    .filter(({ product }) => product !== null && product !== scenario.target)
    .sort((a, b) => a.revenue - b.revenue)
    .slice(0, scenario.dropCount);
}

export function totals(products: ProductBaseline[]): Totals {
  const revenue = sum(products.map((item) => item.revenue));
  const hasCosts = products.length > 0 && products.every((item) => item.cost !== null);
  return { revenue, units: sum(products.map((item) => item.units)), profit: hasCosts ? revenue - sum(products.map((item) => item.cost ?? 0)) : null };
}

/** The same period again, had the scenario applied. Assumes unit costs stay as they were. */
export function simulate(products: ProductBaseline[], scenario: Scenario): Totals {
  const dropped = new Set(weakestProducts(products, scenario));
  const kept = products.filter((item) => !dropped.has(item));
  const keptRevenue = sum(kept.map((item) => item.revenue));
  const movedRevenue = Math.max(0, sum([...dropped].map((item) => item.revenue))) * (scenario.switchShare / 100);
  const switchBoost = keptRevenue > 0 ? 1 + movedRevenue / keptRevenue : 1;
  const price = 1 + scenario.priceChange / 100;
  const demand = Math.max(0, 1 - (scenario.response * scenario.priceChange) / 100);

  return totals(kept.map((item) => {
    const isRepriced = scenario.target === null || item.product === scenario.target;
    const units = switchBoost * (isRepriced ? demand : 1);
    return {
      product: item.product,
      units: item.units * units,
      revenue: item.revenue * units * (isRepriced ? price : 1),
      cost: item.cost === null ? null : item.cost * units,
    };
  }));
}

/**
 * How far unit sales of the repriced products can move before the new price is
 * worse than the old one, in percent: negative is the fall a rise can absorb,
 * positive is the growth a cut needs. Needs no guess about shoppers. Judged on
 * profit when costs are known, otherwise revenue. Null when no volume breaks even.
 */
export function breakEvenUnitChange(products: ProductBaseline[], scenario: Scenario): number | null {
  const dropped = new Set(weakestProducts(products, scenario));
  const before = totals(products.filter((item) => !dropped.has(item) && (scenario.target === null || item.product === scenario.target)));
  const gainBefore = before.profit ?? before.revenue;
  const gainAfter = gainBefore + (before.revenue * scenario.priceChange) / 100;
  if (gainBefore <= 0 || gainAfter <= 0) return null;
  return (gainBefore / gainAfter - 1) * 100;
}
