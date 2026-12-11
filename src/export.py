"""Compute every metric and write compact JSON for the website.

Usage::

    python -m src.export

Reads ``data/raw/prices.csv`` and writes to ``web/public/data/``:

* ``summary.json``      - one row of headline metrics per ticker + metadata
* ``correlation.json``  - correlation matrix of daily returns
* ``cumulative.json``   - cumulative returns of every ticker (weekly points)
* ``tickers/<T>.json``  - per-ticker series: price, MAs, drawdown, rolling stats

Output is deterministic for a given CSV, so re-running without new data
produces no git diff.
"""

from __future__ import annotations

import json
import logging
import math
from pathlib import Path

import pandas as pd

from src import config as cfg
from src import metrics as m
from src.fetch import load_prices

log = logging.getLogger(__name__)

TICKER_STEP = 2  # keep every 2nd trading day in per-ticker series (~630 points)
CUMULATIVE_STEP = 5  # keep every 5th trading day (~weekly) in the comparison chart


# --- helpers ------------------------------------------------------------------
def _clean(value, digits: int):
    """Round floats and turn NaN into ``None`` (valid JSON ``null``)."""
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return None
    return round(float(value), digits)


def _col(series: pd.Series, digits: int) -> list:
    return [_clean(v, digits) for v in series]


def _day(ts) -> str:
    return pd.Timestamp(ts).strftime("%Y-%m-%d")


def downsample(frame: pd.DataFrame | pd.Series, step: int):
    """Every ``step``-th row, always keeping the last one so charts end on today."""
    positions = sorted(set(range(0, len(frame), step)) | {len(frame) - 1})
    return frame.iloc[positions]


def _write(path: Path, payload: dict) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, separators=(",", ":"), allow_nan=False)
    path.write_text(text + "\n", encoding="utf-8", newline="\n")
    return len(text)


# --- builders -----------------------------------------------------------------
def build_summary(prices: pd.DataFrame, returns: pd.DataFrame, meta: dict) -> dict:
    market = returns[cfg.MARKET]
    rows = []
    for t in prices.columns:
        p, r = prices[t], returns[t]
        mdd = m.max_drawdown(p)
        crosses = m.golden_death_crosses(p, cfg.CROSS_SHORT, cfg.CROSS_LONG)
        rows.append(
            {
                "ticker": t,
                "isBenchmark": t in cfg.BENCHMARKS,
                "lastPrice": _clean(p.iloc[-1], 2),
                "totalReturn": _clean(p.iloc[-1] / p.iloc[0] - 1, 4),
                "annReturn": _clean(m.annualized_return(r), 4),
                "annVol": _clean(m.annualized_volatility(r), 4),
                "sharpe": _clean(m.sharpe_ratio(r), 3),
                "sortino": _clean(m.sortino_ratio(r), 3),
                "maxDrawdown": _clean(mdd["value"], 4),
                "maxDrawdownPeak": _day(mdd["peak_date"]),
                "maxDrawdownTrough": _day(mdd["trough_date"]),
                "beta": _clean(m.beta(r, market), 3),
                "var95": _clean(m.historical_var(r, cfg.VAR_CONFIDENCE), 4),
                "lastCross": (
                    {"date": _day(crosses[-1]["date"]), "type": crosses[-1]["type"]}
                    if crosses
                    else None
                ),
            }
        )
    return {
        "startDate": _day(prices.index[0]),
        "endDate": _day(prices.index[-1]),
        "tradingDays": len(prices),
        "lastUpdated": meta.get("fetched_at"),
        "source": meta.get("source", "Yahoo Finance via yfinance"),
        "assumptions": {
            "riskFreeRate": cfg.RISK_FREE_RATE,
            "periodsPerYear": cfg.TRADING_DAYS,
            "varConfidence": cfg.VAR_CONFIDENCE,
            "market": cfg.MARKET,
        },
        "stocks": cfg.STOCKS,
        "benchmarks": cfg.BENCHMARKS,
        "metrics": rows,
    }


def build_ticker(t: str, prices: pd.DataFrame, returns: pd.DataFrame) -> dict:
    p, r = prices[t], returns[t]
    frame = pd.concat(
        [
            p.rename("close"),
            m.moving_averages(p, cfg.MA_WINDOWS),
            m.drawdown_series(p).rename("drawdown"),
            m.rolling_volatility(r, cfg.ROLLING_VOL_WINDOW).rename("vol"),
            m.rolling_correlation(r, returns[cfg.MARKET], cfg.ROLLING_CORR_WINDOW).rename("corr"),
        ],
        axis=1,
    )
    frame = downsample(frame, TICKER_STEP)
    digits = {"drawdown": 4, "vol": 4, "corr": 3}
    payload = {"ticker": t, "dates": [_day(d) for d in frame.index]}
    for col in frame.columns:
        payload[col] = _col(frame[col], digits.get(col, 2))
    payload["crosses"] = [
        {"date": _day(c["date"]), "type": c["type"]}
        for c in m.golden_death_crosses(p, cfg.CROSS_SHORT, cfg.CROSS_LONG)
    ]
    return payload


def build_correlation(returns: pd.DataFrame) -> dict:
    corr = m.correlation_matrix(returns)
    return {
        "tickers": list(corr.columns),
        "matrix": [_col(corr[c], 3) for c in corr.columns],
    }


def build_cumulative(prices: pd.DataFrame, returns: pd.DataFrame) -> dict:
    # Prepend a zero row so every line starts at 0% on the first price date.
    start = pd.DataFrame(0.0, index=prices.index[:1], columns=returns.columns)
    cum = pd.concat([start, m.cumulative_returns(returns)])
    cum = downsample(cum, CUMULATIVE_STEP)
    return {
        "dates": [_day(d) for d in cum.index],
        "series": {t: _col(cum[t], 4) for t in cum.columns},
    }


# --- entry point --------------------------------------------------------------
def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    prices = load_prices()
    returns = m.daily_returns(prices)
    meta = json.loads(cfg.PRICES_META.read_text()) if cfg.PRICES_META.exists() else {}

    out = cfg.WEB_DATA_DIR
    sizes = {
        "summary.json": _write(out / "summary.json", build_summary(prices, returns, meta)),
        "correlation.json": _write(out / "correlation.json", build_correlation(returns)),
        "cumulative.json": _write(out / "cumulative.json", build_cumulative(prices, returns)),
    }
    for t in prices.columns:
        sizes[f"tickers/{t}.json"] = _write(out / "tickers" / f"{t}.json", build_ticker(t, prices, returns))
    for name, size in sizes.items():
        log.info("wrote %-20s %6.1f KB", name, size / 1024)


if __name__ == "__main__":
    main()
