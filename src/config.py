"""Project-wide configuration constants.

Everything that is an *assumption* of the analysis lives here, so it is easy to
find and change in one place.
"""

from pathlib import Path

# --- Universe -----------------------------------------------------------------
STOCKS: list[str] = ["AAPL", "MSFT", "GOOGL", "AMZN", "META", "NVDA", "TSLA"]
BENCHMARKS: list[str] = ["SPY", "QQQ"]
ALL_TICKERS: list[str] = STOCKS + BENCHMARKS
MARKET: str = "SPY"  # benchmark used for beta and rolling correlation

# --- Assumptions --------------------------------------------------------------
YEARS_OF_HISTORY: int = 5
TRADING_DAYS: int = 252  # used to annualize daily statistics
# Annual risk-free rate used in Sharpe and Sortino. A flat 4% roughly matches
# short-term US Treasury yields over the recent period; change it here.
RISK_FREE_RATE: float = 0.04
VAR_CONFIDENCE: float = 0.95

# --- Windows ------------------------------------------------------------------
MA_WINDOWS: tuple[int, ...] = (20, 50, 200)
CROSS_SHORT, CROSS_LONG = 50, 200  # golden / death cross
ROLLING_VOL_WINDOW: int = 30
ROLLING_CORR_WINDOW: int = 60

# --- Paths --------------------------------------------------------------------
ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
PRICES_CSV = RAW_DIR / "prices.csv"
PRICES_META = RAW_DIR / "prices_meta.json"
WEB_DATA_DIR = ROOT / "web" / "public" / "data"
