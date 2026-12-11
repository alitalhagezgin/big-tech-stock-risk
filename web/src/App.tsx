import { useEffect, useState } from "react";
import type { Correlation, Cumulative, Summary } from "./types";
import { loadJson } from "./data";
import { longDate, pct } from "./format";
import { RiskReturnScatter } from "./components/RiskReturnScatter";
import { MetricsTable } from "./components/MetricsTable";
import { TickerDetail } from "./components/TickerDetail";
import { CorrelationHeatmap } from "./components/CorrelationHeatmap";
import { CumulativeChart } from "./components/CumulativeChart";

// Set by the deploy workflow from the repository; the fallback is for local runs.
const REPO_URL = import.meta.env.VITE_REPO_URL || "https://github.com/";

interface Data {
  summary: Summary;
  corr: Correlation;
  cumulative: Cumulative;
}

export default function App() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      loadJson<Summary>("summary.json"),
      loadJson<Correlation>("correlation.json"),
      loadJson<Cumulative>("cumulative.json"),
    ])
      .then(([summary, corr, cumulative]) => setData({ summary, corr, cumulative }))
      .catch((e: Error) => setError(e.message));
  }, []);

  const s = data?.summary;

  return (
    <>
      <header className="site container">
        <h1>Big Tech Stock Risk</h1>
        <p className="lede">
          How much risk did you take for the return? Five years of daily prices for seven big tech stocks, compared
          with the S&amp;P 500 (SPY) and Nasdaq-100 (QQQ).
        </p>
        {s && (
          <div className="meta">
            <span>
              Data <strong>{`${longDate(s.startDate)} – ${longDate(s.endDate)}`}</strong> ({s.tradingDays.toLocaleString("en-US")} trading days)
            </span>
            {s.lastUpdated && (
              <span>
                Last updated <strong>{longDate(s.lastUpdated)}</strong>
              </span>
            )}
            <span>
              Risk-free rate <strong>{pct(s.assumptions.riskFreeRate, 0)}</strong>
            </span>
          </div>
        )}
      </header>

      <main className="container">
        {error && (
          <section className="card">
            <p className="error">Could not load the data: {error}. Try reloading the page.</p>
          </section>
        )}
        {!data && !error && <p className="sub">Loading data…</p>}
        {data && (
          <>
            <RiskReturnScatter summary={data.summary} />
            <MetricsTable summary={data.summary} />
            <TickerDetail summary={data.summary} />
            <CorrelationHeatmap corr={data.corr} />
            <CumulativeChart summary={data.summary} cumulative={data.cumulative} />
          </>
        )}
      </main>

      <footer className="site container">
        <p>
          <strong>Not investment advice.</strong> Past performance does not predict future returns. For education only.
        </p>
        <p>
          Data: {s?.source ?? "Yahoo Finance via yfinance"}, adjusted for splits and dividends. Annualized with{" "}
          {s?.assumptions.periodsPerYear ?? 252} trading days per year.
        </p>
        <p>
          Source code: <a href={REPO_URL}>GitHub</a>
        </p>
      </footer>
    </>
  );
}
