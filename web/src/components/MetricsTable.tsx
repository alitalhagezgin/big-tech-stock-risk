import { useMemo, useState } from "react";
import type { Summary, TickerMetrics } from "../types";
import { tickerColor } from "../theme";
import { longDate, num, pct } from "../format";

type Key = "ticker" | "annReturn" | "annVol" | "sharpe" | "sortino" | "maxDrawdown" | "beta" | "var95";

interface Column {
  key: Key;
  label: string;
  title: string;
  format: (m: TickerMetrics) => string;
}

const COLUMNS: Column[] = [
  { key: "ticker", label: "Ticker", title: "Ticker symbol", format: (m) => m.ticker },
  { key: "annReturn", label: "Return / yr", title: "Annualized return (CAGR)", format: (m) => pct(m.annReturn) },
  { key: "annVol", label: "Volatility", title: "Annualized volatility of daily returns", format: (m) => pct(m.annVol) },
  { key: "sharpe", label: "Sharpe", title: "Excess return per unit of total volatility", format: (m) => num(m.sharpe) },
  { key: "sortino", label: "Sortino", title: "Excess return per unit of downside volatility", format: (m) => num(m.sortino) },
  { key: "maxDrawdown", label: "Max drawdown", title: "Largest peak-to-trough fall", format: (m) => pct(m.maxDrawdown) },
  { key: "beta", label: "Beta", title: "Sensitivity to SPY daily moves", format: (m) => num(m.beta) },
  { key: "var95", label: "VaR 95%", title: "1-day historical Value at Risk (5th percentile daily return)", format: (m) => pct(m.var95, 2) },
];

export function MetricsTable({ summary }: { summary: Summary }) {
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "sharpe", dir: -1 });

  const rows = useMemo(() => {
    const out = [...summary.metrics];
    out.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      const cmp = typeof av === "string" ? av.localeCompare(bv as string) : (av as number) - (bv as number);
      return cmp * sort.dir;
    });
    return out;
  }, [summary.metrics, sort]);

  const toggle = (key: Key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "ticker" ? 1 : -1 }));

  const { riskFreeRate, varConfidence } = summary.assumptions;

  return (
    <section className="card" aria-labelledby="table-title">
      <h2 id="table-title">Metrics</h2>
      <p className="sub">
        Click a column to sort. Sharpe and Sortino use a {pct(riskFreeRate, 0)} annual risk-free rate. Drawdown and VaR
        are losses, so values closer to zero are better. VaR is the {pct(1 - varConfidence, 0)} worst daily return.
      </p>
      <div className="table-wrap">
        <table className="metrics">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  title={c.title}
                  aria-sort={sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
                >
                  <button type="button" onClick={() => toggle(c.key)}>
                    {c.label}
                    {sort.key === c.key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.ticker} className={m.isBenchmark ? "bench" : undefined}>
                {COLUMNS.map((c) =>
                  c.key === "ticker" ? (
                    <th key={c.key} scope="row">
                      <span className="ticker-cell">
                        <i className="swatch dot" style={{ background: tickerColor(m.ticker) }} />
                        {m.ticker}
                        {m.isBenchmark && <span className="tag">Benchmark</span>}
                      </span>
                    </th>
                  ) : (
                    <td
                      key={c.key}
                      title={
                        c.key === "maxDrawdown"
                          ? `${longDate(m.maxDrawdownPeak)} → ${longDate(m.maxDrawdownTrough)}`
                          : undefined
                      }
                    >
                      {c.format(m)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
