"""Pure risk / return metrics.

Every function takes pandas objects and returns pandas objects or plain floats.
No I/O and no global state, which keeps them easy to test with tiny,
hand-computable series (see ``tests/test_metrics.py``).

Conventions
-----------
* ``prices`` are adjusted close prices (splits and dividends folded in).
* ``returns`` are daily *simple* returns: ``r_t = P_t / P_{t-1} - 1``.
* Annualization uses ``periods`` trading days per year (default 252).
* Losses (drawdown, VaR) are reported as *negative* numbers.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from src.config import RISK_FREE_RATE, TRADING_DAYS

Series = pd.Series
Frame = pd.DataFrame


# --- Returns ------------------------------------------------------------------
def daily_returns(prices: Series | Frame) -> Series | Frame:
    """Daily simple returns; the first (undefined) row is dropped."""
    return prices.pct_change().iloc[1:]


def cumulative_returns(returns: Series | Frame) -> Series | Frame:
    """Compounded return since the start: ``prod(1 + r) - 1`` at each date."""
    return (1 + returns).cumprod() - 1


def annualized_return(returns: Series, periods: int = TRADING_DAYS) -> float:
    """Compound annual growth rate (CAGR) implied by a series of daily returns."""
    growth = float((1 + returns).prod())
    return growth ** (periods / len(returns)) - 1


def annualized_volatility(returns: Series, periods: int = TRADING_DAYS) -> float:
    """Sample standard deviation of daily returns scaled by ``sqrt(periods)``."""
    return float(returns.std(ddof=1) * np.sqrt(periods))


# --- Risk-adjusted return -----------------------------------------------------
def _daily_rf(rf: float, periods: int) -> float:
    """Convert an annual risk-free rate to its compounded daily equivalent."""
    return (1 + rf) ** (1 / periods) - 1


def sharpe_ratio(
    returns: Series, rf: float = RISK_FREE_RATE, periods: int = TRADING_DAYS
) -> float:
    """Annualized Sharpe ratio: ``mean(r - rf_d) / std(r - rf_d) * sqrt(periods)``."""
    excess = returns - _daily_rf(rf, periods)
    return float(excess.mean() / excess.std(ddof=1) * np.sqrt(periods))


def sortino_ratio(
    returns: Series, rf: float = RISK_FREE_RATE, periods: int = TRADING_DAYS
) -> float:
    """Annualized Sortino ratio.

    Like Sharpe, but the denominator is the *downside deviation*
    ``sqrt(mean(min(r - rf_d, 0)^2))``, so upside volatility is not penalized.
    """
    excess = returns - _daily_rf(rf, periods)
    downside = np.sqrt((excess.clip(upper=0) ** 2).mean())
    return float(excess.mean() / downside * np.sqrt(periods))


# --- Drawdowns ----------------------------------------------------------------
def drawdown_series(prices: Series) -> Series:
    """Percentage below the running peak at each date (0 at a new high)."""
    return prices / prices.cummax() - 1


def max_drawdown(prices: Series) -> dict:
    """Largest peak-to-trough decline.

    Returns ``{"value": float, "peak_date": label, "trough_date": label}``.
    """
    dd = drawdown_series(prices)
    trough = dd.idxmin()
    peak = prices.loc[:trough].idxmax()
    return {"value": float(dd.loc[trough]), "peak_date": peak, "trough_date": trough}


# --- Market sensitivity and tail risk -----------------------------------------
def beta(returns: Series, market_returns: Series) -> float:
    """``cov(r, r_m) / var(r_m)`` over the dates both series share."""
    joined = pd.concat([returns, market_returns], axis=1, join="inner").dropna()
    r, m = joined.iloc[:, 0], joined.iloc[:, 1]
    return float(r.cov(m) / m.var())


def historical_var(returns: Series, confidence: float = 0.95) -> float:
    """1-day historical Value at Risk: the ``1 - confidence`` quantile of returns.

    A result of -0.03 means that on 5% of days (at 95% confidence) the loss was
    3% or worse.
    """
    return float(returns.quantile(1 - confidence))


# --- Trend --------------------------------------------------------------------
def moving_averages(prices: Series, windows: tuple[int, ...] = (20, 50, 200)) -> Frame:
    """Simple moving averages, one column per window (``ma20``, ``ma50`` ...)."""
    return pd.DataFrame({f"ma{w}": prices.rolling(w).mean() for w in windows})


def find_crosses(short_ma: Series, long_ma: Series) -> list[dict]:
    """Dates where ``short_ma`` crosses ``long_ma``.

    ``golden`` = short crosses above long; ``death`` = short crosses below.
    Days where the averages are exactly equal keep the previous state, so a
    touch without crossing is not reported.
    """
    sign = np.sign(short_ma - long_ma).replace(0, np.nan).ffill().dropna()
    changed = sign.ne(sign.shift()) & sign.shift().notna()
    return [
        {"date": date, "type": "golden" if sign.loc[date] > 0 else "death"}
        for date in sign.index[changed]
    ]


def golden_death_crosses(prices: Series, short: int = 50, long: int = 200) -> list[dict]:
    """Golden / death crosses of the ``short``-day vs ``long``-day moving average."""
    return find_crosses(prices.rolling(short).mean(), prices.rolling(long).mean())


# --- Rolling statistics -------------------------------------------------------
def rolling_volatility(
    returns: Series, window: int = 30, periods: int = TRADING_DAYS
) -> Series:
    """Annualized volatility over a trailing ``window`` of days."""
    return returns.rolling(window).std(ddof=1) * np.sqrt(periods)


def correlation_matrix(returns: Frame) -> Frame:
    """Pearson correlation of daily returns between every pair of columns."""
    return returns.corr()


def rolling_correlation(returns: Series, market_returns: Series, window: int = 60) -> Series:
    """Correlation with the market over a trailing ``window`` of days."""
    return returns.rolling(window).corr(market_returns)
