// Colors are CSS custom properties (see index.css) so light and dark mode swap
// in one place. Categorical slots follow a fixed, colorblind-validated order and
// each ticker keeps its slot everywhere on the page.
const SLOTS = [1, 2, 3, 4, 5, 6, 7].map((i) => `var(--series-${i})`);

const STOCK_ORDER = ["AAPL", "MSFT", "GOOGL", "AMZN", "META", "NVDA", "TSLA"];

export function tickerColor(ticker: string): string {
  const i = STOCK_ORDER.indexOf(ticker);
  if (i >= 0) return SLOTS[i];
  return ticker === "SPY" ? "var(--benchmark)" : "var(--benchmark-2)";
}

export const C = {
  ink: "var(--text-primary)",
  ink2: "var(--text-secondary)",
  grid: "var(--grid)",
  axis: "var(--axis)",
  surface: "var(--surface-1)",
  good: "var(--status-good)",
  critical: "var(--status-critical)",
  stock: "var(--series-1)",
  benchmark: "var(--benchmark)",
  slot: (i: number) => SLOTS[i],
};

/** Shared axis styling for Recharts. */
export const axisProps = {
  stroke: C.axis,
  tick: { fill: C.ink2, fontSize: 12 },
  tickLine: false,
} as const;
