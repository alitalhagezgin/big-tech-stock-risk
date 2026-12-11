import { useState } from "react";
import type { Correlation } from "../types";
import { num } from "../format";

/** Mix the neutral color toward blue (positive) or red (negative) by |r|. */
function cellColor(r: number): string {
  const pole = r >= 0 ? "var(--heat-pos)" : "var(--heat-neg)";
  const strength = Math.round(Math.min(1, Math.abs(r)) * 100);
  return `color-mix(in oklab, ${pole} ${strength}%, var(--heat-0))`;
}

export function CorrelationHeatmap({ corr }: { corr: Correlation }) {
  const [hover, setHover] = useState<[number, number] | null>(null);
  const n = corr.tickers.length;

  return (
    <section className="card" aria-labelledby="corr-title">
      <h2 id="corr-title">Correlation of daily returns</h2>
      <p className="sub">
        Pearson correlation over the full period. 1 means two tickers always moved together; 0 means no linear
        relationship. Hover a cell to highlight its row and column.
      </p>
      <div className="table-wrap">
        <div
          className="heatmap"
          role="table"
          aria-label="Correlation matrix"
          style={{ gridTemplateColumns: `56px repeat(${n}, minmax(44px, 1fr))` }}
          onMouseLeave={() => setHover(null)}
        >
          <div role="row" style={{ display: "contents" }}>
            <div role="columnheader" />
            {corr.tickers.map((t) => (
              <div key={t} role="columnheader" className="h-label">
                {t}
              </div>
            ))}
          </div>
          {corr.matrix.map((row, i) => (
            <div key={corr.tickers[i]} role="row" style={{ display: "contents" }}>
              <div role="rowheader" className="h-label row">
                {corr.tickers[i]}
              </div>
              {row.map((r, j) => {
                const dim = hover !== null && hover[0] !== i && hover[1] !== j;
                return (
                  <div
                    key={j}
                    role="cell"
                    className={`cell${Math.abs(r) >= 0.6 ? " strong" : ""}${dim ? " dim" : ""}`}
                    style={{ background: cellColor(r) }}
                    title={`${corr.tickers[i]} vs ${corr.tickers[j]}: ${num(r)}`}
                    onMouseEnter={() => setHover([i, j])}
                  >
                    {num(r)}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="scale" aria-hidden="true">
        <span>0</span>
        <span className="bar" />
        <span>1</span>
      </div>
    </section>
  );
}
