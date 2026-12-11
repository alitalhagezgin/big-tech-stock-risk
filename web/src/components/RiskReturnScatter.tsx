import {
  CartesianGrid,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Summary, TickerMetrics } from "../types";
import { C, axisProps } from "../theme";
import { num, pct } from "../format";
import { Tip } from "./Tooltip";
import { useNarrow } from "../useNarrow";

interface Point extends TickerMetrics {
  x: number;
  y: number;
}

interface ShapeProps {
  cx?: number;
  cy?: number;
}

const StockDot = ({ cx = 0, cy = 0 }: ShapeProps) => (
  <circle cx={cx} cy={cy} r={7} fill={C.stock} stroke={C.surface} strokeWidth={2} />
);

const BenchmarkDiamond = ({ cx = 0, cy = 0 }: ShapeProps) => (
  <rect
    x={cx - 6}
    y={cy - 6}
    width={12}
    height={12}
    transform={`rotate(45 ${cx} ${cy})`}
    fill={C.surface}
    stroke={C.benchmark}
    strokeWidth={2.5}
  />
);

export function RiskReturnScatter({ summary }: { summary: Summary }) {
  const narrow = useNarrow();
  const labelSize = narrow ? 11 : 13;
  const points: Point[] = summary.metrics.map((m) => ({ ...m, x: m.annVol * 100, y: m.annReturn * 100 }));
  const stocks = points.filter((p) => !p.isBenchmark);
  const benchmarks = points.filter((p) => p.isBenchmark);
  const rf = summary.assumptions.riskFreeRate * 100;
  const spy = points.find((p) => p.ticker === summary.assumptions.market);

  const xMax = Math.ceil((Math.max(...points.map((p) => p.x)) + 4) / 10) * 10; // room for labels
  const yMax = Math.ceil(Math.max(...points.map((p) => p.y)) / 10) * 10;
  const yMin = Math.min(0, Math.floor(Math.min(...points.map((p) => p.y)) / 10) * 10);

  // Line from the risk-free rate through SPY: points above it earned more
  // return per unit of volatility than the market did.
  const slope = spy ? (spy.y - rf) / spy.x : 0;

  return (
    <section className="card" aria-labelledby="scatter-title">
      <h2 id="scatter-title">Risk vs return</h2>
      <p className="sub">
        Annualized return (CAGR) against annualized volatility of daily returns. Up and to the left is better. The gray
        line runs from the {pct(summary.assumptions.riskFreeRate, 0)} risk-free rate through SPY: stocks above it were
        paid more per unit of risk than the market.
      </p>
      <ul className="legend" aria-label="Legend">
        <li>
          <i className="swatch dot" style={{ background: C.stock }} /> Stock
        </li>
        <li>
          <i className="swatch diamond" /> Benchmark ETF
        </li>
        <li>
          <i className="swatch dashed" /> Risk-free → SPY line
        </li>
      </ul>
      <div style={{ width: "100%", height: narrow ? 360 : 440 }}>
        <ResponsiveContainer>
          <ScatterChart margin={{ top: 16, right: narrow ? 8 : 24, bottom: 28, left: narrow ? 0 : 8 }}>
            <CartesianGrid stroke={C.grid} />
            <XAxis
              type="number"
              dataKey="x"
              domain={[0, xMax]}
              tickFormatter={(v: number) => `${v}%`}
              label={{ value: "Annualized volatility", position: "insideBottom", offset: -16, fill: C.ink2, fontSize: 12 }}
              {...axisProps}
            />
            <YAxis
              type="number"
              dataKey="y"
              domain={[yMin, yMax]}
              tickFormatter={(v: number) => `${v}%`}
              label={
                narrow
                  ? undefined
                  : { value: "Annualized return", angle: -90, position: "insideLeft", offset: 12, fill: C.ink2, fontSize: 12 }
              }
              width={narrow ? 44 : 64}
              {...axisProps}
            />
            {yMin < 0 && <ReferenceLine y={0} stroke={C.axis} />}
            {spy && (
              <ReferenceLine
                segment={[
                  { x: 0, y: rf },
                  { x: xMax, y: rf + slope * xMax },
                ]}
                stroke={C.benchmark}
                strokeDasharray="5 4"
                ifOverflow="hidden"
              />
            )}
            <Tooltip
              cursor={false}
              content={({ active, payload }) => {
                const p = active && payload?.[0]?.payload ? (payload[0].payload as Point) : null;
                if (!p) return null;
                return (
                  <Tip
                    title={`${p.ticker}${p.isBenchmark ? " (benchmark)" : ""}`}
                    rows={[
                      { label: "Return / yr", value: pct(p.annReturn) },
                      { label: "Volatility", value: pct(p.annVol) },
                      { label: "Sharpe", value: num(p.sharpe) },
                      { label: "Max drawdown", value: pct(p.maxDrawdown) },
                    ]}
                  />
                );
              }}
            />
            <Scatter name="Stocks" data={stocks} shape={StockDot} isAnimationActive={false}>
              <LabelList dataKey="ticker" position="right" offset={narrow ? 6 : 10} fill={C.ink} fontSize={labelSize} fontWeight={600} />
            </Scatter>
            <Scatter name="Benchmarks" data={benchmarks} shape={BenchmarkDiamond} isAnimationActive={false}>
              <LabelList dataKey="ticker" position="right" offset={narrow ? 6 : 10} fill={C.ink2} fontSize={labelSize} fontWeight={600} />
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
