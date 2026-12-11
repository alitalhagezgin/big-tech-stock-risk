"""Tests for the pure helpers in src.fetch (no network)."""

import numpy as np
import pandas as pd

from src.fetch import align, is_same_data

DATES = pd.to_datetime(["2024-01-02", "2024-01-03", "2024-01-04"])


def frame(values, index=DATES, columns=("A", "B")):
    return pd.DataFrame(values, index=index, columns=list(columns), dtype=float)


BASE = frame([[100.0, 50.0], [101.0, 51.0], [102.0, 52.0]])


def test_align_drops_rows_with_any_missing_price():
    prices = frame([[100.0, 50.0], [np.nan, 51.0], [102.0, 52.0]])
    out = align(prices)
    assert list(out.index) == [DATES[0], DATES[2]]
    assert not out.isna().any().any()


def test_same_data_ignores_rounding_noise():
    noisy = BASE + 0.0002  # like Yahoo's re-adjusted history (~2e-6 relative)
    assert is_same_data(BASE, noisy)


def test_new_trading_day_is_a_change():
    extra = pd.concat([BASE, frame([[103.0, 53.0]], index=pd.to_datetime(["2024-01-05"]))])
    assert not is_same_data(BASE, extra)


def test_real_price_change_is_a_change():
    adjusted = BASE * 0.995  # e.g. a new dividend re-adjusts all history by 0.5%
    assert not is_same_data(BASE, adjusted)


def test_different_tickers_is_a_change():
    assert not is_same_data(BASE, BASE.rename(columns={"B": "C"}))
