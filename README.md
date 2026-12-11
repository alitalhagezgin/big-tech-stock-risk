# Big Tech Stock Risk

How much risk did you take for the return? This project compares five years of daily prices for seven big tech
stocks (AAPL, MSFT, GOOGL, AMZN, META, NVDA, TSLA) with two benchmark ETFs, SPY and QQQ. It looks at risk-adjusted
return, drawdowns, market sensitivity, tail risk and correlation.

**Live demo:** https://alitalhagezgin.github.io/big-tech-stock-risk/

![Risk vs return scatter](docs/screenshots/risk-return.png)
![Price, moving averages and drawdown](docs/screenshots/ticker-detail.png)
![Cumulative return of each stock vs SPY](docs/screenshots/cumulative-return.png)

## What it does

- **Python (`src/`)** downloads adjusted daily prices with `yfinance`, computes the metrics below with small, tested
  pure functions, and exports compact JSON.
- **Static site (`web/`)** in React, TypeScript and Recharts reads that JSON. It shows a risk vs return scatter, a
  sortable metrics table, per-ticker price, moving-average, drawdown and rolling-risk charts, a correlation heatmap,
  and cumulative returns. There is no backend.
- **GitHub Actions** run the tests, deploy the site to GitHub Pages, and refresh the data every week.

## Metrics

`r` is the daily simple return, `P` the adjusted close price, and `N` the number of daily returns. Annualization
uses 252 trading days per year. `rf_d = (1 + 4%)^(1/252) - 1` is the daily risk-free rate.

| Metric | Meaning | Formula |
|---|---|---|
| Daily return | Day-over-day price change | `r_t = P_t / P_{t-1} - 1` |
| Cumulative return | Total growth since the start | `prod(1 + r_t) - 1` |
| Annualized return | Compound annual growth rate (CAGR) | `prod(1 + r_t)^(252 / N) - 1` |
| Annualized volatility | Typical size of daily swings, scaled to a year | `std(r) * sqrt(252)` |
| Sharpe ratio | Excess return per unit of total risk | `mean(r - rf_d) / std(r - rf_d) * sqrt(252)` |
| Sortino ratio | Excess return per unit of downside risk only | `mean(r - rf_d) / sqrt(mean(min(r - rf_d, 0)^2)) * sqrt(252)` |
| Drawdown | Percentage below the running peak | `P_t / max(P_0..P_t) - 1` |
| Max drawdown | Worst peak-to-trough fall, with peak and trough dates | `min(drawdown)` |
| Beta | Sensitivity to the market (SPY) | `cov(r, r_SPY) / var(r_SPY)` |
| VaR 95% (1-day) | Daily loss exceeded on only 5% of days (historical) | `5th percentile of r` |
| Moving averages | Trend over 20, 50 and 200 days | `mean(P_{t-n+1}..P_t)` |
| Golden / death cross | 50-day MA crosses above / below the 200-day MA | sign change of `MA50 - MA200` |
| Rolling volatility | Recent risk level | `std(last 30 r) * sqrt(252)` |
| Correlation | How closely two tickers' daily returns move together | Pearson correlation; also 60-day rolling vs SPY |

## Key findings

Computed from data for **December 13, 2021 to December 10, 2026** (1,254 trading days). The weekly refresh updates
the live site but not this text.

- **NVDA had the best risk-adjusted return by a wide margin.** It had the highest Sharpe ratio (0.75), Sortino ratio
  (1.16) and annualized return (35.2%, +349% in total), but also the highest beta (2.20) and a 63.7% drawdown.
- **Only four of the seven stocks beat the index on a risk-adjusted basis.** NVDA (0.75), AAPL (0.49), META (0.44)
  and GOOGL (0.43) beat SPY's Sharpe of 0.41. AMZN (0.29), TSLA (0.26) and MSFT (0.22, the lowest) did not. QQQ
  (0.38) also trailed SPY.
- **TSLA took the most risk for the least return.** It had the highest volatility (59.8%), the worst 1-day VaR
  (-5.78%) and the lowest annualized return (1.6%).
- **META had the deepest drawdown.** It fell 74.3% from December 28, 2021 to November 3, 2022. TSLA was close
  behind at -73.0%. All seven stocks had a deeper maximum drawdown than SPY (-24.5%).
- **AAPL was the steadiest stock.** It had the lowest volatility (28.0%), the shallowest max drawdown (-33.4%) and the
  mildest VaR (-2.72%) of the seven.
- **Every stock was more volatile than the market.** Betas range from 1.11 (MSFT) to 2.20 (NVDA).
- **Big tech is not one trade.** The average pairwise correlation between the seven stocks is 0.49. The least
  correlated pair is META/TSLA (0.35), and TSLA appears in all three of the lowest pairs. The most correlated pair is
  GOOGL/AMZN (0.62). For comparison, SPY/QQQ is 0.95.
- **Diversification helped.** The notebook shows that an equal-weight basket of all seven stocks, rebalanced daily
  with no costs, had 30.6% volatility, against an average of 40.9% for the individual stocks. Its Sharpe ratio (0.57)
  was higher than every single stock except NVDA.

## Tech stack

- **Analysis:** Python 3.14, pandas, NumPy, yfinance, pytest, Jupyter (matplotlib)
- **Website:** Vite, React 19, TypeScript, Recharts
- **Automation:** GitHub Actions and GitHub Pages

## Project structure

```
big-tech-stock-risk/
├── src/
│   ├── config.py          # tickers, risk-free rate, windows, paths
│   ├── fetch.py           # download, align and save prices (python -m src.fetch)
│   ├── metrics.py         # pure metric functions
│   └── export.py          # compute everything, write JSON for the site (python -m src.export)
├── tests/                 # pytest: metrics on hand-computable series, fetch helpers
├── notebooks/analysis.ipynb
├── data/raw/
│   ├── prices.csv         # committed snapshot, so everything works offline
│   └── prices_meta.json   # fetch timestamp and source
├── web/                   # Vite + React site
│   ├── public/data/       # generated JSON (summary, correlation, cumulative, tickers/*.json)
│   └── src/components/    # one component per section
├── .github/workflows/     # ci.yml, deploy.yml, refresh-data.yml
├── Makefile
└── requirements.txt
```

## Run locally

Requirements: Python 3.12 or newer (CI uses 3.14) and Node.js 20.19+ or 22.12+ (CI uses 24).

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate

make install  # pip install -r requirements.txt && cd web && npm ci
make test     # python -m pytest -q
make data     # python -m src.fetch && python -m src.export
make dev      # cd web && npm run dev  ->  http://localhost:5173/big-tech-stock-risk/
make web      # cd web && npm ci && npm run build  (output in web/dist)
```

There is no `make` on Windows by default, so run the commands in the comments directly. `src.fetch` needs network
access. If it fails, the committed `data/raw/prices.csv` is left untouched and `python -m src.export` still works.
If Yahoo returns no new trading days (only rounding noise in adjusted prices), the files are also left untouched,
so the weekly refresh commits and redeploys only when there is new data.

## Assumptions

- **Adjusted prices.** `yfinance` is called with `auto_adjust=True`, so splits and dividends are included and returns
  are total returns.
- **252 trading days per year** are used to annualize returns and volatility.
- **The risk-free rate is a flat 4% a year** (`RISK_FREE_RATE` in `src/config.py`), roughly short-term US Treasury
  yields over the period. Sharpe and Sortino use it, converted to a compounded daily rate.
- **SPY stands in for the market** in beta and rolling correlation.
- **Dates are aligned across tickers.** Only days on which every ticker has a price are kept. Dropped rows are logged
  by `src.fetch`.
- **Return measures differ by metric.** The "Return / yr" column is a geometric CAGR, while Sharpe and Sortino use the
  arithmetic mean of daily excess returns, as is standard. The two are not directly interchangeable.
- **Charts are downsampled.** Per-ticker charts show every 2nd trading day and the cumulative chart every 5th, to keep
  the JSON small. All metrics are computed on full daily data.

## Disclaimer

This project is for education and portfolio purposes only. **It is not investment advice.** Past performance does
not predict future returns, and the data may contain errors.

## License

[MIT](LICENSE)
