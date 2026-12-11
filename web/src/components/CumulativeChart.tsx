import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Cumulative, Summary } from "../types";
import { C, axisProps, tickerColor } from "../theme";
import { longDate, pct, toTime, yearLabel, yearTicks } from "../format";
import { Tip } from "./Tooltip";

export function CumulativeChart({ summary, cumulative }: { summary: Summary; cumulative: Cumulative }) {
  const market = summary.assumptions.market;
  const series = useMemo(() => [...summary.stocks, market], [summary.stocks, market]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState<string | null>(null);
  const [log, setLog] = useState(false);

  const rows = useMemo(
    () =>
      cumulative.dates.map((d, i) => {
        const row: Record<string, number | null> = { t: toTime(d) };
        for (const s of series) row[s] = cumulative.series[s][i] == null ? null : 1 + cumulative.series[s][i]!;
        return row;
      }),
    [cumulative, series],
  );
  const domain: [number, number] = [rows[0].t as number, rows[rows.length - 1].t as number];

  // Ticks are growth multiples (1 = flat); labels show them as % return.
  const values = rows.flatMap((r) => series.map((s) => (r[s] as number | null) ?? 1));
  const [minG, maxG] = [Math.min(...values), Math.max(...values)];
  const ALL_TICKS = [0.125, 0.25, 0.5, 1, 2, 4, 8, 16, 32];
  const lo = [...ALL_TICKS].reverse().find((v) => v <= minG) ?? ALL_TICKS[0];
  const hi = ALL_TICKS.find((v) => v >= maxG) ?? ALL_TICKS[ALL_TICKS.length - 1];
  const logTicks = ALL_TICKS.filter((v) => v >= lo && v <= hi);

  // Linear axis: round return steps (25%, 50%, 100%, 200%...) that always include 0%.
  // Values are growth multiples, so a return R sits at 1 + R; -100% is the floor.
  const [minR, maxR] = [minG - 1, maxG - 1];
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10].find((s) => (maxR - minR) / s <= 6) ?? 10;
  const linLo = Math.max(-1, Math.floor(minR / step) * step);
  const linHi = Math.ceil(maxR / step) * step;
  const linTicks: number[] = [];
  for (let r = Math.ceil(linLo / step) * step; r <= linHi + 1e-9; r += step) linTicks.push(1 + r);
  if (linTicks[0] - 1 > linLo + 1e-9) linTicks.unshift(1 + linLo); // label the -100% floor
  const asReturn = (g: number) => {
    const pctValue = Math.round((g - 1) * 100);
    return `${pctValue > 0 ? "+" : ""}${pctValue}%`;
  };

  const toggle = (s: string) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });

  return (
    <section className="card" aria-labelledby="cum-title">
      <h2 id="cum-title">Cumulative return</h2>
      <p className="sub">
        Growth since {longDate(summary.startDate)}, with dividends reinvested (adjusted prices). Click a name to hide
        or show it; hover to bring it forward. A log scale shows equal percentage moves as equal heights. Weekly
        points.
      </p>
      <div className="chips" role="group" aria-label="Y-axis scale">
        <button type="button" className="chip" aria-pressed={!log} onClick={() => setLog(false)}>
          Linear
        </button>
        <button type="button" className="chip" aria-pressed={log} onClick={() => setLog(true)}>
          Log scale
        </button>
      </div>
      <ul className="legend" aria-label="Series">
        {series.map((s) => (
          <li key={s}>
            <button
              type="button"
              aria-pressed={!hidden.has(s)}
              onClick={() => toggle(s)}
              onMouseEnter={() => setFocus(s)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(s)}
              onBlur={() => setFocus(null)}
            >
              <i className={`swatch${s === market ? " dashed" : ""}`} style={{ background: tickerColor(s) }} />
              {s}
              {s === market && " (benchmark)"}
            </button>
          </li>
        ))}
      </ul>
      <div style={{ width: "100%", height: 400 }}>
        <ResponsiveContainer>
          <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis
              type="number"
              dataKey="t"
              scale="time"
              domain={domain}
              ticks={yearTicks(domain[0], domain[1])}
              tickFormatter={yearLabel}
              {...axisProps}
            />
            <YAxis
              key={log ? "log" : "linear"}
              width={64}
              scale={log ? "log" : "linear"}
              domain={log ? [lo, hi] : [1 + linLo, 1 + linHi]}
              ticks={log ? logTicks : linTicks}
              allowDataOverflow={false}
              tickFormatter={asReturn}
              {...axisProps}
            />
            <ReferenceLine y={1} stroke={C.axis} />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const sorted = [...payload].sort((a, b) => Number(b.value) - Number(a.value));
                return (
                  <Tip
                    title={longDate(Number(label))}
                    rows={sorted.map((p) => ({
                      label: String(p.dataKey),
                      value: pct(Number(p.value) - 1, 0),
                      color: tickerColor(String(p.dataKey)),
                    }))}
                  />
                );
              }}
            />
            {series.map((s) => (
              <Line
                key={s}
                dataKey={s}
                stroke={tickerColor(s)}
                strokeWidth={focus === s ? 3 : 1.75}
                strokeOpacity={focus && focus !== s ? 0.2 : 1}
                strokeDasharray={s === market ? "6 4" : undefined}
                dot={false}
                hide={hidden.has(s)}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
