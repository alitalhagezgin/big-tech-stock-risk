"""Download adjusted close prices and save them to ``data/raw/prices.csv``.

Usage::

    python -m src.fetch

If the download fails, the committed CSV is left untouched and the command
exits with status 1, so the rest of the pipeline can keep using the snapshot.
"""

from __future__ import annotations

import json
import logging
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from src.config import ALL_TICKERS, PRICES_CSV, PRICES_META, YEARS_OF_HISTORY

log = logging.getLogger(__name__)

# Yahoo recomputes dividend-adjusted history on every request, which moves old
# prices by tiny float amounts (~1e-5 relative). Differences below this are
# treated as noise; a real re-adjustment (a new dividend) is far larger.
SAME_DATA_RTOL = 1e-4


def download_prices(tickers: list[str], years: int = YEARS_OF_HISTORY) -> pd.DataFrame:
    """Daily adjusted close prices (``auto_adjust=True``), one column per ticker."""
    import yfinance as yf  # imported lazily so tests / export don't need network deps

    # yfinance keeps a SQLite cache in the user profile; a private temp folder
    # avoids permission and "database is locked" errors on CI and Windows.
    yf.set_tz_cache_location(str(Path(tempfile.gettempdir()) / "big-tech-stock-risk-yf"))
    start = pd.Timestamp.today().normalize() - pd.DateOffset(years=years)
    raw = yf.download(
        tickers,
        start=start.strftime("%Y-%m-%d"),
        end=None,  # up to the latest available close
        auto_adjust=True,
        progress=False,
        threads=False,
    )
    if raw is None or raw.empty:
        raise RuntimeError("yfinance returned no data")
    prices = raw["Close"].reindex(columns=tickers)
    missing = [t for t in tickers if prices[t].isna().all()]
    if missing:
        raise RuntimeError(f"no data for: {', '.join(missing)}")
    prices.index = pd.to_datetime(prices.index).tz_localize(None).normalize()
    prices.index.name = "Date"
    return prices


def align(prices: pd.DataFrame) -> pd.DataFrame:
    """Keep only dates where every ticker has a price, logging what is dropped."""
    incomplete = prices.isna().any(axis=1)
    for day, row in prices[incomplete].iterrows():
        gaps = ", ".join(row.index[row.isna()])
        log.info("dropping %s (missing: %s)", day.date(), gaps)
    log.info("dropped %d of %d rows with missing prices", incomplete.sum(), len(prices))
    return prices[~incomplete]


def is_same_data(old: pd.DataFrame, new: pd.DataFrame, rtol: float = SAME_DATA_RTOL) -> bool:
    """True if ``new`` has the same dates and tickers as ``old`` and every price
    matches to within ``rtol`` (relative), i.e. there is nothing worth saving."""
    if not (old.index.equals(new.index) and list(old.columns) == list(new.columns)):
        return False
    return bool(np.allclose(new.to_numpy(float), old.to_numpy(float), rtol=rtol, atol=0.0))


def save(prices: pd.DataFrame) -> None:
    PRICES_CSV.parent.mkdir(parents=True, exist_ok=True)
    prices.round(4).to_csv(PRICES_CSV, date_format="%Y-%m-%d")
    PRICES_META.write_text(
        json.dumps(
            {
                "fetched_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "source": "Yahoo Finance via yfinance (auto_adjust=True)",
            },
            indent=2,
        )
        + "\n"
    )


def load_prices() -> pd.DataFrame:
    """Read the committed price snapshot."""
    return pd.read_csv(PRICES_CSV, index_col="Date", parse_dates=True)


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    try:
        prices = align(download_prices(ALL_TICKERS))
    except Exception as exc:  # network / API failures
        log.error("download failed (%s); keeping existing %s", exc, PRICES_CSV.name)
        return 1
    if PRICES_CSV.exists() and is_same_data(load_prices(), prices.round(4)):
        log.info("no new data (prices match %s within rounding); files left unchanged", PRICES_CSV.name)
        return 0
    save(prices)
    log.info(
        "saved %d rows x %d tickers (%s to %s) to %s",
        len(prices),
        prices.shape[1],
        prices.index[0].date(),
        prices.index[-1].date(),
        PRICES_CSV.relative_to(PRICES_CSV.parents[2]),
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
