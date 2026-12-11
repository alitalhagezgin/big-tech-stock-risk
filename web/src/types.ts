export interface TickerMetrics {
  ticker: string;
  isBenchmark: boolean;
  lastPrice: number;
  totalReturn: number;
  annReturn: number;
  annVol: number;
  sharpe: number;
  sortino: number;
  maxDrawdown: number;
  maxDrawdownPeak: string;
  maxDrawdownTrough: string;
  beta: number;
  var95: number;
  lastCross: Cross | null;
}

export interface Cross {
  date: string;
  type: "golden" | "death";
}

export interface Summary {
  startDate: string;
  endDate: string;
  tradingDays: number;
  lastUpdated: string | null;
  source: string;
  assumptions: {
    riskFreeRate: number;
    periodsPerYear: number;
    varConfidence: number;
    market: string;
  };
  stocks: string[];
  benchmarks: string[];
  metrics: TickerMetrics[];
}

export interface Correlation {
  tickers: string[];
  matrix: number[][];
}

export interface Cumulative {
  dates: string[];
  series: Record<string, (number | null)[]>;
}

export interface TickerSeries {
  ticker: string;
  dates: string[];
  close: (number | null)[];
  ma20: (number | null)[];
  ma50: (number | null)[];
  ma200: (number | null)[];
  drawdown: (number | null)[];
  vol: (number | null)[];
  corr: (number | null)[];
  crosses: Cross[];
}
