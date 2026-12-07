"""Application settings resolved from environment variables with sane defaults."""

from __future__ import annotations

import os
from pathlib import Path

API_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = API_ROOT / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.getenv("DAYS_DATABASE_URL", f"sqlite:///{DATA_DIR / 'days.db'}")

# The United Nations site rejects default HTTP clients, so ingestion always
# identifies itself as a regular browser.
HTTP_USER_AGENT = os.getenv(
    "DAYS_HTTP_USER_AGENT",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0 Safari/537.36",
)

UN_LIST_URL = "https://www.un.org/es/observances/list-days-weeks"
