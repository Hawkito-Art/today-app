"""Ingest the official United Nations observances list.

Usage
-----
    ./.venv/bin/python -m scripts.ingest_un            # fetch, save JSON, upsert DB
    ./.venv/bin/python -m scripts.ingest_un --offline   # rebuild DB from the saved JSON
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import httpx
from bs4 import BeautifulSoup
from sqlalchemy import select

from app.config import DATA_DIR, HTTP_USER_AGENT, UN_LIST_URL
from app.db import SessionLocal, create_schema
from app.models import Day

OUTPUT_FILE = DATA_DIR / "un_official_days.json"
SOURCE = "un"

DATE_CONTENT_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})")
WHITESPACE_RE = re.compile(r"\s+")


def _clean(text: str) -> str:
    return WHITESPACE_RE.sub(" ", text).strip()


def fetch_html(url: str) -> str:
    headers = {
        "User-Agent": HTTP_USER_AGENT,
        "Accept-Language": "es-ES,es;q=0.9",
        "Accept": "text/html,application/xhtml+xml",
    }
    response = httpx.get(url, headers=headers, timeout=60.0, follow_redirects=True)
    response.raise_for_status()
    return response.text


def parse_rows(html: str) -> list[dict]:
    """Extract one record per observance row from the UN listing page."""
    soup = BeautifulSoup(html, "lxml")
    records: dict[tuple[str, str], dict] = {}

    for row in soup.select("div.views-row"):
        title_link = row.select_one("span.views-field-title a")
        date_span = row.select_one('span[property="dc:date"]')
        if title_link is None or date_span is None:
            continue

        href = (title_link.get("href") or "").strip()
        slug_match = re.search(r"/observances/([^/?#]+)/?$", href)
        name = _clean(title_link.get_text())
        raw_date = date_span.get("content") or ""
        date_match = DATE_CONTENT_RE.match(raw_date)
        if not (slug_match and name and date_match):
            continue

        _, month, day = date_match.groups()
        month_i, day_i = int(month), int(day)
        if not (1 <= month_i <= 12 and 1 <= day_i <= 31):
            continue

        slug = slug_match.group(1)
        date_key = f"{month_i:02d}-{day_i:02d}"
        records[(slug, date_key)] = {
            "slug": slug,
            "name": name,
            "date_key": date_key,
            "month": month_i,
            "day": day_i,
            "url": href if href.startswith("http") else f"https://www.un.org{href}",
        }

    return sorted(records.values(), key=lambda item: (item["date_key"], item["name"]))


def save_json(records: list[dict]) -> None:
    payload = {
        "source": SOURCE,
        "official": True,
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "count": len(records),
        "days": records,
    }
    OUTPUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load_json() -> list[dict]:
    payload = json.loads(OUTPUT_FILE.read_text(encoding="utf-8"))
    return payload["days"]


def upsert(records: list[dict]) -> tuple[int, int]:
    create_schema()
    created = updated = 0

    with SessionLocal() as session:
        for record in records:
            existing = session.scalars(
                select(Day).where(
                    Day.source == SOURCE,
                    Day.date_key == record["date_key"],
                    Day.slug == record["slug"],
                )
            ).first()

            if existing is None:
                session.add(
                    Day(
                        source=SOURCE,
                        slug=record["slug"],
                        name=record["name"],
                        date_key=record["date_key"],
                        month=record["month"],
                        day=record["day"],
                        official=True,
                        url=record["url"],
                    )
                )
                created += 1
            else:
                existing.name = record["name"]
                existing.month = record["month"]
                existing.day = record["day"]
                existing.url = record["url"]
                updated += 1

        session.commit()

    return created, updated


def main() -> int:
    parser = argparse.ArgumentParser(description="Ingest UN official observances")
    parser.add_argument(
        "--offline",
        action="store_true",
        help="Rebuild the database from the saved JSON instead of hitting the network",
    )
    args = parser.parse_args()

    if args.offline:
        if not OUTPUT_FILE.exists():
            print(f"Missing {OUTPUT_FILE}; run without --offline first", file=sys.stderr)
            return 1
        records = load_json()
    else:
        html = fetch_html(UN_LIST_URL)
        records = parse_rows(html)
        if not records:
            print("Parsing returned no records; the page layout probably changed", file=sys.stderr)
            return 1
        save_json(records)

    created, updated = upsert(records)
    print(f"records={len(records)} created={created} updated={updated} -> {OUTPUT_FILE}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
