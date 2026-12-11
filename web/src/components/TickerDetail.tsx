import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Summary, TickerSeries } from "../types";
import { loadJson } from "../data";
import { C, axisProps } from "../theme";
import { longDate, num, pct, toTime, yearLabel, yearTicks } from "../format";
import { Tip } from "./Tooltip";

const SYNC = "ticker";
const cache = new Map<string, TickerSeries>();

const LINES = [
  { key: "close", label: "Close", color: C.ink, width: 1.5 },
  { key: "ma20", label: "20-day MA", color: C.slot(0), width: 1.5 },
  { key: "ma50", label: "50-day MA", color: C.slot(1), width: 2 },
  { key: "ma200", label: "200-day MA", color: C.slot(2), width: 2 },
] as const;

type Row = { t: number } & Record<"close" | "ma20" | "ma50" | "ma200" | "drawdown" | "vol" | "corr", number | null>;

function useTicker(ticker: string) {
  const [data, setData] = useState<TickerSeries | null>(cache.get(ticker) ?? null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const hit = cache.get(ticker);
    if (hit) {
      setData(hit);
      return;
    }
    let live = true;
    setLoading(true);
    loadJson<TickerSeries>(`tickers/${ticker}.json`)
      .then((d) => {
        cache.set(ticker, d);
        if (live) {
          setData(d);
          setError(null);
        }
      })
      .catch((e: Error) => live && setError(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [ticker]);
  return { data, error, loading };
}

const timeAxis = (ticks: number[], domain: [number, number]) => ({
  type: "number" as const,
  dataKey: "t",
  domain,
  ticks,
  scale: "time" as const,
  tickFormatter: yearLabel,
  ...axisProps,
});

export function TickerDetail({ summary }: { summary: Summary }) {
  const tickers = [...summary.stocks, ...summary.benchmarks];
  const [ticker, setTicker] = useState(summary.stocks[0]);
  const { data, error, loading } = useTicker(ticker);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const m = summary.metrics.find((x) => x.ticker === ticker)!;

  const rows: Row[] = useMemo(
    () =>
      data
        ? data.dates.map((d, i) => ({
            t: toTime(d),
            close: data.close[i],
            ma20: data.ma20[i],
            ma50: data.ma50[i],
            ma200: data.ma200[i],
            drawdown: data.drawdown[i] == null ? null : data.drawdown[i]! * 100,
            vol: data.vol[i] == null ? null : data.vol[i]! * 100,
            corr: data.corr[i],
          }))
        : [],
    [data],
  );

  const domain: [number, number] = rows.length ? [rows[0].t, rows[rows.length - 1].t] : [0, 1];
  const ticks = yearTicks(domain[0], domain[1]);
  const isMarket = ticker === summary.assumptions.market;

  const toggle = (key: string) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <section className="card" aria-labelledby="detail-title">
      <h2 id="detail-title">Price, trend and drawdown</h2>
      <p className="sub">
        Adjusted close with 20, 50 and 200-day moving averages. Markers show golden crosses (50-day MA moves above the
        200-day) and death crosses (moves below). The lower chart shows how far the price sat below its previous peak.
      </p>

      <div className="chips" role="group" aria-label="Choose a ticker">
        {tickers.map((t) => (
          <button key={t} type="button" className="chip" aria-pressed={t === ticker} onClick={() => setTicker(t)}>
            {t}
          </button>
        ))}
      </div>

      <div className="stats">
        <span>
          Last close<strong>${num(m.lastPrice)}</strong>
        </span>
        <span>
          Total return<strong>{pct(m.totalReturn, 0)}</strong>
        </span>
        <span>
          Max drawdown<strong>{pct(m.maxDrawdown)}</strong>
        </span>
        <span>
          Peak → trough<strong>{`${longDate(m.maxDrawdownPeak)} → ${longDate(m.maxDrawdownTrough)}`}</strong>
        </span>
      </div>

      {error && <p className="error">Could not load {ticker}: {error}</p>}

      <div className={loading ? "loading" : undefined}>
        <ul className="legend" aria-label="Price chart series">
          {LINES.map((l) => (
            <li key={l.key}>
              <button type="button" aria-pressed={!hidden.has(l.key)} onClick={() => toggle(l.key)}>
                <i className="swatch" style={{ background: l.color }} />
                {l.label}
              </button>
            </li>
          ))}
          <li>
            <span className="cross-good">▲</span> Golden cross
          </li>
          <li>
            <span className="cross-bad">▼</span> Death cross
          </li>
        </ul>
        <div style={{ width: "100%", height: 340 }}>
          <ResponsiveContainer>
            <LineChart data={rows} syncId={SYNC} margin={{ top: 16, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis {...timeAxis(ticks, domain)} />
              <YAxis
                width={64}
                domain={["auto", "auto"]}
                tickFormatter={(v: number) => `$${v}`}
                {...axisProps}
              />
              {data?.crosses.map((c) => (
                <ReferenceLine
                  key={c.date}
                  x={toTime(c.date)}
                  stroke={c.type === "golden" ? C.good : C.critical}
                  strokeOpacity={0.6}
                  label={{
                    value: c.type === "golden" ? "▲" : "▼",
                    position: "top",
                    fill: c.type === "golden" ? C.good : C.critical,
                    fontSize: 12,
                  }}
                />
              ))}
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload as Row;
                  return (
                    <Tip
                      title={longDate(Number(label))}
                      rows={LINES.filter((l) => !hidden.has(l.key)).map((l) => ({
                        label: l.label,
                        value: r[l.key] == null ? "–" : `$${num(r[l.key])}`,
                        color: l.color,
                      }))}
                    />
                  );
                }}
              />
              {LINES.map((l) => (
                <Line
                  key={l.key}
                  dataKey={l.key}
                  name={l.label}
                  stroke={l.color}
                  strokeWidth={l.width}
                  dot={false}
                  hide={hidden.has(l.key)}
                  isAnimationActive={false}
                  connectNulls={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        {data && (
          <p className="crosses">
            {data.crosses.length === 0
              ? "No 50/200-day crosses in this period."
              : data.crosses.map((c, i) => (
                  <span key={c.date}>
                    {i > 0 && " · "}
                    <span className={c.type === "golden" ? "cross-good" : "cross-bad"}>
                      {c.type === "golden" ? "▲ Golden" : "▼ Death"}
                    </span>{" "}
                    {longDate(c.date)}
                  </span>
                ))}
          </p>
        )}

        <h3>Drawdown from previous peak</h3>
        <div style={{ width: "100%", height: 180 }}>
          <ResponsiveContainer>
            <AreaChart data={rows} syncId={SYNC} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis {...timeAxis(ticks, domain)} />
              <YAxis width={64} domain={["auto", 0]} tickFormatter={(v: number) => `${v}%`} {...axisProps} />
              <Tooltip
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <Tip
                      title={longDate(Number(label))}
                      rows={[{ label: "Drawdown", value: `${num((payload[0].payload as Row).drawdown, 1)}%` }]}
                    />
                  ) : null
                }
              />
              <Area
                dataKey="drawdown"
                stroke={C.critical}
                strokeWidth={1.5}
                fill={C.critical}
                fillOpacity={0.15}
                baseValue={0}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="grid-2">
          <div>
            <h3>30-day rolling volatility (annualized)</h3>
            <div style={{ width: "100%", height: 180 }}>
              <ResponsiveContainer>
                <LineChart data={rows} syncId={SYNC} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis {...timeAxis(ticks, domain)} />
                  <YAxis width={48} tickFormatter={(v: number) => `${v}%`} {...axisProps} />
                  <Tooltip
                    content={({ active, payload, label }) =>
                      active && payload?.length ? (
                        <Tip
                          title={longDate(Number(label))}
                          rows={[{ label: "Volatility", value: `${num((payload[0].payload as Row).vol, 1)}%` }]}
                        />
                      ) : null
                    }
                  />
                  <Line dataKey="vol" stroke={C.slot(0)} strokeWidth={1.5} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <h3>60-day rolling correlation with SPY</h3>
            {isMarket ? (
              <p className="sub">SPY is the market benchmark, so its correlation with itself is always 1.</p>
            ) : (
              <div style={{ width: "100%", height: 180 }}>
                <ResponsiveContainer>
                  <LineChart data={rows} syncId={SYNC} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis {...timeAxis(ticks, domain)} />
                    <YAxis width={48} domain={[-0.2, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} {...axisProps} />
                    <ReferenceLine y={0} stroke={C.axis} />
                    <Tooltip
                      content={({ active, payload, label }) =>
                        active && payload?.length ? (
                          <Tip
                            title={longDate(Number(label))}
                            rows={[{ label: "Correlation", value: num((payload[0].payload as Row).corr) }]}
                          />
                        ) : null
                      }
                    />
                    <Line dataKey="corr" stroke={C.slot(0)} strokeWidth={1.5} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
