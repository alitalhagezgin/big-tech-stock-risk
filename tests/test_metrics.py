"""Tests for src.metrics using tiny series whose answers can be checked by hand."""

import math

import numpy as np
import pandas as pd
import pytest

from src import metrics as m

DATES = pd.date_range("2024-01-01", periods=6, freq="B")


def s(values, index=None):
    return pd.Series(values, index=index if index is not None else range(len(values)), dtype=float)


# --- Returns ------------------------------------------------------------------
def test_daily_returns_simple():
    r = m.daily_returns(s([100, 110, 99]))
    assert r.tolist() == pytest.approx([0.10, -0.10])


def test_daily_returns_works_on_frames():
    df = pd.DataFrame({"A": [100, 110], "B": [50, 25]}, dtype=float)
    assert m.daily_returns(df).iloc[0].tolist() == pytest.approx([0.10, -0.50])


def test_cumulative_returns_compound():
    # +10% then -10% leaves you 1% down, not flat.
    assert m.cumulative_returns(s([0.10, -0.10])).tolist() == pytest.approx([0.10, -0.01])


def test_annualized_return_of_constant_daily_return():
    r = s([0.001] * 252)
    assert m.annualized_return(r) == pytest.approx(1.001**252 - 1)


def test_annualized_return_scales_partial_years():
    # 126 days (half a year) of +10% total growth -> 21% annualized.
    r = s([1.10 ** (1 / 126) - 1] * 126)
    assert m.annualized_return(r) == pytest.approx(0.21)


# --- Volatility ---------------------------------------------------------------
def test_volatility_of_constant_returns_is_zero():
    assert m.annualized_volatility(s([0.01] * 10)) == pytest.approx(0.0)


def test_volatility_known_value():
    # mean 0, squared deviations 4 * 1e-4, sample variance 4e-4 / 3.
    r = s([0.01, -0.01, 0.01, -0.01])
    expected = math.sqrt(4e-4 / 3) * math.sqrt(252)
    assert m.annualized_volatility(r) == pytest.approx(expected)


# --- Sharpe / Sortino ---------------------------------------------------------
def test_sharpe_known_value_with_zero_rf():
    # mean 0.01, sample std sqrt(4e-4 / 3) -> daily Sharpe sqrt(3) / 2.
    r = s([0.02, 0.0, 0.02, 0.0])
    assert m.sharpe_ratio(r, rf=0.0) == pytest.approx(math.sqrt(3) / 2 * math.sqrt(252))


def test_sharpe_risk_free_rate_lowers_ratio():
    r = s([0.02, 0.0, 0.02, 0.0])
    assert m.sharpe_ratio(r, rf=0.04) < m.sharpe_ratio(r, rf=0.0)


def test_sortino_known_value_with_zero_rf():
    # mean 0.005; downside deviation sqrt(mean([0, 1e-4, 0, 1e-4])) = sqrt(5e-5).
    r = s([0.02, -0.01, 0.02, -0.01])
    expected = 0.005 / math.sqrt(5e-5) * math.sqrt(252)
    assert m.sortino_ratio(r, rf=0.0) == pytest.approx(expected)


def test_sortino_ignores_upside_volatility():
    calm = s([0.01, -0.01, 0.01, -0.01])
    spiky_up = s([0.05, -0.01, 0.05, -0.01])  # same downside, bigger upside
    assert m.sortino_ratio(spiky_up, rf=0.0) > m.sortino_ratio(calm, rf=0.0)


# --- Drawdown -----------------------------------------------------------------
PRICES = s([100, 120, 90, 110, 60, 80], index=DATES)


def test_drawdown_series():
    expected = [0.0, 0.0, -0.25, 110 / 120 - 1, -0.5, 80 / 120 - 1]
    assert m.drawdown_series(PRICES).tolist() == pytest.approx(expected)


def test_max_drawdown_value_and_dates():
    mdd = m.max_drawdown(PRICES)
    assert mdd["value"] == pytest.approx(-0.5)  # 120 -> 60
    assert mdd["peak_date"] == DATES[1]
    assert mdd["trough_date"] == DATES[4]


def test_max_drawdown_of_rising_series_is_zero():
    assert m.max_drawdown(s([1, 2, 3, 4]))["value"] == 0.0


# --- Beta ---------------------------------------------------------------------
MARKET = s([0.01, -0.02, 0.015, 0.03, -0.01, 0.005])


def test_beta_of_series_vs_itself_is_one():
    assert m.beta(MARKET, MARKET) == pytest.approx(1.0)


def test_beta_scales_linearly():
    assert m.beta(2 * MARKET, MARKET) == pytest.approx(2.0)
    assert m.beta(-0.5 * MARKET + 0.001, MARKET) == pytest.approx(-0.5)


def test_beta_aligns_on_common_dates():
    stock = MARKET.iloc[1:] * 3  # missing the first date
    assert m.beta(stock, MARKET) == pytest.approx(3.0)


# --- VaR ----------------------------------------------------------------------
def test_historical_var_is_lower_tail_quantile():
    r = s(np.arange(-50, 50) / 1000)  # -5.0% ... +4.9%, 100 values
    # 5th percentile, linear interpolation: position 0.05 * 99 = 4.95.
    assert m.historical_var(r, 0.95) == pytest.approx(-0.046 + 0.95 * 0.001)


def test_historical_var_higher_confidence_is_worse():
    r = s(np.arange(-50, 50) / 1000)
    assert m.historical_var(r, 0.99) < m.historical_var(r, 0.95)


# --- Moving averages and crosses ---------------------------------------------
def test_moving_averages():
    ma = m.moving_averages(s(range(1, 11)), windows=(3, 5))
    assert list(ma.columns) == ["ma3", "ma5"]
    assert ma["ma3"].iloc[:2].isna().all()
    assert ma["ma3"].iloc[2] == pytest.approx(2.0)  # mean(1, 2, 3)
    assert ma["ma5"].iloc[-1] == pytest.approx(8.0)  # mean(6..10)


def test_find_crosses_golden_then_death():
    short = s([1, 2, 3, 4, 3, 2, 1])
    long = s([2] * 7)
    # diff: -1, 0, +1, +2, +1, 0, -1 -> crosses up at 2, down at 6.
    crosses = m.find_crosses(short, long)
    assert crosses == [{"date": 2, "type": "golden"}, {"date": 6, "type": "death"}]


def test_find_crosses_ignores_touch_without_cross():
    short = s([1, 2, 1])
    long = s([2, 2, 2])
    assert m.find_crosses(short, long) == []


def test_golden_death_crosses_on_prices():
    # Falling then rising prices: short MA starts below long and crosses above.
    prices = s([10, 9, 8, 7, 6, 7, 8, 9, 10, 11])
    crosses = m.golden_death_crosses(prices, short=2, long=4)
    assert [c["type"] for c in crosses] == ["golden"]


# --- Rolling and correlation --------------------------------------------------
def test_rolling_volatility_constant_is_zero():
    rv = m.rolling_volatility(s([0.01] * 10), window=3)
    assert rv.iloc[:2].isna().all()
    assert rv.iloc[2:].tolist() == pytest.approx([0.0] * 8)


def test_rolling_volatility_known_value():
    rv = m.rolling_volatility(s([0.01, -0.01, 0.01, -0.01]), window=4)
    assert rv.iloc[-1] == pytest.approx(math.sqrt(4e-4 / 3) * math.sqrt(252))


def test_correlation_matrix():
    df = pd.DataFrame({"A": MARKET, "B": 2 * MARKET, "C": -MARKET})
    corr = m.correlation_matrix(df)
    assert corr.loc["A", "A"] == pytest.approx(1.0)
    assert corr.loc["A", "B"] == pytest.approx(1.0)
    assert corr.loc["A", "C"] == pytest.approx(-1.0)


def test_rolling_correlation_vs_itself_is_one():
    rc = m.rolling_correlation(MARKET, MARKET, window=3)
    assert rc.iloc[:2].isna().all()
    assert rc.iloc[2:].tolist() == pytest.approx([1.0] * 4)
