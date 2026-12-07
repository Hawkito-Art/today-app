"""Ingest Spanish-language commemorative days from diainternacionalde.com.

The site publishes one ``/ficha/<slug>`` page per day and a monthly calendar at
``/calendario/<year>/<month>``. The calendar provides the date for each ficha, so
the two are crawled together.

Usage
-----
    ./.venv/bin/python -m scripts.ingest_mundial --limit 5     # smoke test
    ./.venv/bin/python -m scripts.ingest_mundial               # full crawl
    ./.venv/bin/python -m scripts.ingest_mundial --offline     # rebuild DB from JSON
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from typing import Any

import httpx
from bs4 import BeautifulSoup
from sqlalchemy import select

from app.config import DATA_DIR, HTTP_USER_AGENT
from app.db import SessionLocal, create_schema
from app.models import Day

SOURCE = "diainternacionalde"
BASE_URL = "https://www.diainternacionalde.com"
OUTPUT_FILE = DATA_DIR / "mundial_days.json"
# Append-only progress log. Survives an interrupted crawl so the next run resumes
# instead of starting over; on a slow link that is the difference between minutes
# and hours.
JSONL_FILE = DATA_DIR / "mundial_days.jsonl"

MONTHS = {
    "enero": 1,
    "febrero": 2,
    "marzo": 3,
    "abril": 4,
    "mayo": 5,
    "junio": 6,
    "julio": 7,
    "agosto": 8,
    "septiembre": 9,
    "octubre": 10,
    "noviembre": 11,
    "diciembre": 12,
}

WHITESPACE_RE = re.compile(r"\s+")
DATE_HEADING_RE = re.compile(r"^(\d{1,2}) de ([a-záéíóú]+)$", re.IGNORECASE)
SLUG_RE = re.compile(r"/ficha/([^\"'?#]+)")

TRUE_WHY_RE = re.compile(r"por qu[eé] se celebra", re.IGNORECASE)
CURIOSITY_RE = re.compile(r"(curios|datos curiosos|sab[ií]as que)", re.IGNORECASE)
SKIP_HEADINGS = re.compile(
    r"^(índice de temas|vídeo destacado|video destacado|crea una cuenta atrás)$", re.IGNORECASE
)
MAX_WHY_CHARS = 1800
MAX_CURIOSITIES = 6


def clean(text: str) -> str:
    return WHITESPACE_RE.sub(" ", text).strip()


class Fetcher:
    """HTTP client with a politeness delay and simple retries.

    ``httpx.Client`` is thread safe, so one instance serves every worker. The
    delay is per request and keeps the crawl gentle regardless of concurrency.
    """

    def __init__(self, delay: float, concurrency: int = 1) -> None:
        self.delay = delay
        self.concurrency = max(1, concurrency)
        self.client = httpx.Client(
            headers={
                "User-Agent": HTTP_USER_AGENT,
                "Accept-Language": "es-ES,es;q=0.9",
                "Accept": "text/html,application/xhtml+xml",
            },
            timeout=45.0,
            follow_redirects=True,
        )

    def get(self, path: str) -> str | None:
        url = path if path.startswith("http") else f"{BASE_URL}{path}"
        for attempt in range(3):
            try:
                response = self.client.get(url)
                if response.status_code == 200:
                    time.sleep(self.delay)
                    return response.text
                if response.status_code == 404:
                    return None
            except httpx.HTTPError:
                pass
            time.sleep(self.delay * (attempt + 2))
        return None

    def close(self) -> None:
        self.client.close()


def parse_calendar(html: str) -> dict[tuple[int, int], list[str]]:
    """Map ``(month, day)`` to the ficha slugs listed under that date heading."""
    soup = BeautifulSoup(html, "lxml")
    index: dict[tuple[int, int], list[str]] = {}
    current: tuple[int, int] | None = None

    for node in soup.find_all(["h2", "a"]):
        if node.name == "h2":
            match = DATE_HEADING_RE.match(clean(node.get_text()))
            if match:
                month = MONTHS.get(match.group(2).lower())
                current = (month, int(match.group(1))) if month else None
            continue

        if current is None:
            continue
        href = node.get("href") or ""
        slug = SLUG_RE.search(href)
        if slug:
            bucket = index.setdefault(current, [])
            if slug.group(1) not in bucket:
                bucket.append(slug.group(1))

    return index


def _sections(article: BeautifulSoup) -> list[dict[str, Any]]:
    """Split the article body into sections keyed by its real ``h2`` headings.

    The table of contents is a ``<nav>`` and is removed first so its links never
    masquerade as section headings. Content before the first heading is kept in a
    leading section whose title is ``None``.
    """
    for nav in article.find_all("nav"):
        nav.decompose()

    sections: list[dict[str, Any]] = [{"title": None, "items": []}]
    for element in article.find_all(["h2", "p", "li"]):
        text = clean(element.get_text(" "))
        if not text:
            continue
        if element.name == "h2":
            sections.append({"title": text, "items": []})
            continue
        sections[-1]["items"].append((element.name, text))
    return sections


def parse_ficha(html: str) -> dict[str, Any]:
    """Extract the day's identity, provenance and explanatory content."""
    soup = BeautifulSoup(html, "lxml")
    article = soup.select_one("article#ficha")
    if article is None:
        return {}

    heading = article.find("h1")
    name = clean(heading.get_text()) if heading else ""
    if not name:
        return {}

    # Keep newlines here: "Proclama:" and "Desde cuando se celebra:" are separate lines.
    raw_text = article.get_text("\n")
    proclaimed = re.search(r"Proclama:\s*([^\n]+)", raw_text)
    since = re.search(r"Desde cuando se celebra:\s*(\d{4})", raw_text)
    celebrated = re.search(r"Se celebra:\s*(\d{1,2}) de ([a-záéíóú]+)", raw_text, re.IGNORECASE)

    tags: list[str] = []
    for link in article.select('a[href^="/temas/"]'):
        label = clean(link.get_text())
        if label and label.lower() not in {"temas", "ver todos los temas"} and label not in tags:
            tags.append(label)

    description = soup.find("meta", attrs={"name": "description"})
    summary = clean(description.get("content", "")) if description else ""

    sections = _sections(article)

    why_parts: list[str] = []
    curiosities: list[str] = []

    for section in sections:
        title = section["title"]
        is_intro = title is None
        is_why = bool(title and TRUE_WHY_RE.search(title))
        is_curiosity = bool(title and CURIOSITY_RE.search(title))

        if is_intro or is_why:
            for tag, text in section["items"]:
                if tag != "p" or not (60 <= len(text) <= 900):
                    continue
                if sum(len(part) for part in why_parts) >= MAX_WHY_CHARS:
                    break
                why_parts.append(text)
        elif is_curiosity:
            for tag, text in section["items"]:
                if tag not in {"p", "li"} or not (35 <= len(text) <= 600):
                    continue
                if text.endswith(":"):
                    continue
                if len(curiosities) < MAX_CURIOSITIES:
                    curiosities.append(text)
        elif not is_intro:
            # Any other section ("Campañas", "Películas", ...) is not explanatory content.
            continue

    record: dict[str, Any] = {
        "slug": "",
        "name": name,
        "summary": summary[:400] or None,
        "why": " ".join(why_parts)[:MAX_WHY_CHARS] or None,
        "curiosities": curiosities or None,
        "proclaimed_by": clean(proclaimed.group(1)) if proclaimed else None,
        "since": int(since.group(1)) if since else None,
        "tags": tags or None,
    }

    if celebrated:
        month = MONTHS.get(celebrated.group(2).lower())
        if month:
            record["month"] = month
            record["day"] = int(celebrated.group(1))

    return record


def _log(message: str) -> None:
    print(message, flush=True)


def done_slugs() -> set[str]:
    """Slugs already captured in the append-only progress file."""
    if not JSONL_FILE.exists():
        return set()
    slugs: set[str] = set()
    with JSONL_FILE.open(encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if not line:
                continue
            try:
                slugs.add(json.loads(line)["slug"])
            except (json.JSONDecodeError, KeyError):
                continue
    return slugs


def append_record(record: dict) -> None:
    with JSONL_FILE.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(record, ensure_ascii=False) + "\n")
        handle.flush()


def consolidate() -> list[dict]:
    """Fold the append-only progress file into one record per slug."""
    if not JSONL_FILE.exists():
        return []
    by_slug: dict[str, dict] = {}
    with JSONL_FILE.open(encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if not line:
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError:
                continue
            if record.get("slug"):
                by_slug[record["slug"]] = record
    return sorted(by_slug.values(), key=lambda item: (item["date_key"], item["name"]))


CALENDAR_CACHE = DATA_DIR / "cache"


def _calendar_html(fetcher: Fetcher, year: int, month_name: str, refresh: bool) -> str | None:
    """Fetch a monthly calendar, caching it: on a slow link a resume should not
    re-download pages that never change."""
    CALENDAR_CACHE.mkdir(parents=True, exist_ok=True)
    cached = CALENDAR_CACHE / f"calendar-{year}-{month_name}.html"
    if cached.exists() and not refresh:
        return cached.read_text(encoding="utf-8")
    html = fetcher.get(f"/calendario/{year}/{month_name}")
    if html is not None:
        cached.write_text(html, encoding="utf-8")
    return html


def collect(
    fetcher: Fetcher,
    year: int,
    limit: int | None,
    skip: set[str] | None = None,
    refresh_calendar: bool = False,
    only_date: tuple[int, int] | None = None,
    log=_log,
) -> list[dict]:
    """Crawl the monthly calendars, then every distinct ficha exactly once."""
    date_index: dict[tuple[int, int], list[str]] = {}

    for month_name, month_number in MONTHS.items():
        html = _calendar_html(fetcher, year, month_name, refresh_calendar)
        if html is None:
            log(f"  calendar {year}/{month_name}: unavailable")
            continue
        found = parse_calendar(html)
        for (m, d), slugs in found.items():
            if m != month_number:
                continue
            date_index.setdefault((m, d), [])
            for slug in slugs:
                if slug not in date_index[(m, d)]:
                    date_index[(m, d)].append(slug)
        log(f"  calendar {year}/{month_name}: {len(found)} date blocks")

    # A ficha can be linked from more than one date block; remember every candidate
    # date but download the page only once.
    slug_dates: dict[str, list[tuple[int, int]]] = {}
    for date, slugs in sorted(date_index.items()):
        for slug in slugs:
            slug_dates.setdefault(slug, []).append(date)

    total = len(slug_dates)
    log(f"dates={len(date_index)} distinct_fichas={total}")

    skip = skip or set()
    if skip:
        log(f"resuming: {len(skip)} fichas already captured")

    pending = [
        (slug, dates)
        for slug, dates in slug_dates.items()
        if slug not in skip
    ]
    if only_date is not None:
        pending = [
            (slug, dates)
            for slug, dates in pending
            if only_date in dates
        ]
    if limit is not None:
        pending = pending[:limit]

    log(f"pending={len(pending)} concurrency={fetcher.concurrency}")
    if not pending:
        return []

    records: list[dict] = []
    lock = threading.Lock()

    def work(item: tuple[str, list[tuple[int, int]]]) -> dict | None:
        slug, dates = item
        html = fetcher.get(f"/ficha/{slug}")
        if html is None:
            return None
        record = parse_ficha(html)
        if not record or not record["name"]:
            return None

        # Prefer the date declared on the page itself; fall back to the calendar.
        month, day = dates[0]
        if "month" in record and "day" in record:
            month, day = record.pop("month"), record.pop("day")
        else:
            record.pop("month", None)
            record.pop("day", None)

        record.update(
            {
                "slug": slug,
                "date_key": f"{month:02d}-{day:02d}",
                "month": month,
                "day": day,
                "url": f"{BASE_URL}/ficha/{slug}",
            }
        )
        return record

    with ThreadPoolExecutor(max_workers=fetcher.concurrency) as pool:
        futures = {pool.submit(work, item): item for item in pending}
        for completed, future in enumerate(as_completed(futures), start=1):
            record = future.result()
            if record is None:
                continue
            with lock:
                records.append(record)
                append_record(record)
            if completed % 25 == 0:
                log(f"  processed {completed}/{len(pending)} (captured={len(skip) + len(records)})")

    return records


def save_json(records: list[dict]) -> None:
    payload = {
        "source": SOURCE,
        "official": False,
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "count": len(records),
        "days": records,
    }
    OUTPUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load_json() -> list[dict]:
    return json.loads(OUTPUT_FILE.read_text(encoding="utf-8"))["days"]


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

            values = {
                "name": record["name"],
                "month": record["month"],
                "day": record["day"],
                "url": record["url"],
                "summary": record.get("summary"),
                "why": record.get("why"),
                "curiosities": record.get("curiosities"),
                "proclaimed_by": record.get("proclaimed_by"),
                "since": record.get("since"),
                "tags": record.get("tags"),
            }

            if existing is None:
                session.add(
                    Day(
                        source=SOURCE,
                        slug=record["slug"],
                        date_key=record["date_key"],
                        official=False,
                        **values,
                    )
                )
                created += 1
            else:
                for key, value in values.items():
                    setattr(existing, key, value)
                updated += 1

        session.commit()

    return created, updated


def main() -> int:
    parser = argparse.ArgumentParser(description="Ingest days from diainternacionalde.com")
    parser.add_argument("--year", type=int, default=datetime.now().year)
    parser.add_argument("--limit", type=int, default=None, help="Stop after N parsed fichas")
    parser.add_argument("--delay", type=float, default=1.0, help="Seconds between requests")
    parser.add_argument(
        "--concurrency",
        type=int,
        default=2,
        help="Parallel downloads; the link is bandwidth bound, 2-3 is the sweet spot",
    )
    parser.add_argument(
        "--resume",
        action="store_true",
        help="Skip fichas already captured in the progress file and continue the crawl",
    )
    parser.add_argument(
        "--offline",
        action="store_true",
        help="Rebuild the JSON and the DB from the progress file (or the saved JSON) without network",
    )
    parser.add_argument(
        "--consolidate-only",
        action="store_true",
        help="Only fold the progress file into the JSON and the DB",
    )
    parser.add_argument(
        "--date",
        metavar="MM-DD",
        default=None,
        help="Capture only the fichas observed on that calendar date (e.g. 12-07)",
    )
    parser.add_argument(
        "--refresh-calendar",
        action="store_true",
        help="Ignore the cached monthly calendars and download them again",
    )
    args = parser.parse_args()

    if args.offline or args.consolidate_only:
        records = consolidate() if JSONL_FILE.exists() else []
        if not records and OUTPUT_FILE.exists():
            records = load_json()
        if not records:
            print("Nothing to consolidate: no progress file and no saved JSON", file=sys.stderr)
            return 1
        save_json(records)
    else:
        skip = done_slugs() if args.resume else set()
        fetcher = Fetcher(delay=args.delay, concurrency=args.concurrency)
        try:
            only_date = None
            if args.date:
                month_text, day_text = args.date.split("-")
                only_date = (int(month_text), int(day_text))
            collect(
                fetcher,
                args.year,
                args.limit,
                skip=skip,
                refresh_calendar=args.refresh_calendar,
                only_date=only_date,
            )
        except KeyboardInterrupt:
            print("Interrupted; progress is saved, rerun with --resume", file=sys.stderr)
        finally:
            fetcher.close()

        # Always fold what we have: an interrupted crawl keeps its work.
        records = consolidate()
        if not records:
            print("No records parsed; the site layout probably changed", file=sys.stderr)
            return 1
        if args.limit is None:
            save_json(records)

    created, updated = upsert(records)
    print(f"records={len(records)} created={created} updated={updated}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
