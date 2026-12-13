"""Routes exposing commemorative days."""

from __future__ import annotations

import re
import unicodedata
from typing import Annotated, Iterable

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import Day
from app.schemas import DateNames, DayDetail, DayList, DaySummary

router = APIRouter(prefix="/days", tags=["days"])

SessionDep = Annotated[Session, Depends(get_session)]

# Words that carry no identity of their own: every second entry starts with "Día".
_DATE_KEY = re.compile(r"\d{2}-\d{2}")

_FILLER_WORDS = {
    "dia",
    "de",
    "del",
    "la",
    "el",
    "los",
    "las",
    "y",
    "internacional",
    "mundial",
}


def normalize_text(value: str) -> str:
    """Fold case and accents so "aviacion" matches "Aviación"."""
    decomposed = unicodedata.normalize("NFKD", value)
    return decomposed.encode("ascii", "ignore").decode("ascii").lower()


def name_key(name: str) -> str:
    """Normalise a day name so the same observance from two sources collapses.

    ``Día de la Aviación Civil Internacional`` and ``Día Internacional de la
    Aviación Civil`` both become ``aviacion civil``.
    """
    words = [word for word in re.findall(r"[a-z0-9]+", normalize_text(name)) if word not in _FILLER_WORDS]
    return " ".join(words)


def _richness(day: Day) -> tuple[int, int, int]:
    return (
        1 if day.why else 0,
        1 if day.curiosities else 0,
        len(day.summary or ""),
    )


def deduplicate(rows: Iterable[Day]) -> list[DaySummary]:
    """Keep one entry per observance, preferring the record with real content.

    Sources overlap on purpose (the UN gives authority, the Spanish catalog gives
    the explanation), so the same day can arrive twice.
    """
    groups: dict[str, list[Day]] = {}
    for row in rows:
        groups.setdefault(name_key(row.name), []).append(row)

    merged: list[DaySummary] = []
    for group in groups.values():
        if len(group) == 1:
            merged.append(DaySummary.model_validate(group[0]))
            continue

        best = max(group, key=_richness)
        summary = DaySummary.model_validate(best)
        if any(row.official for row in group) and not summary.official:
            summary = summary.model_copy(update={"official": True})
        merged.append(summary)

    merged.sort(key=lambda item: (item.month, item.day, item.name))
    return merged


def _ordered(statement):
    return statement.order_by(Day.month, Day.day, Day.name)


@router.get("", response_model=DayList)
def list_days(
    session: SessionDep,
    month: Annotated[int | None, Query(ge=1, le=12)] = None,
    official: Annotated[bool | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
) -> DayList:
    """List registered days, optionally filtered by month or official status."""
    statement = select(Day)
    if month is not None:
        statement = statement.where(Day.month == month)
    if official is not None:
        statement = statement.where(Day.official.is_(official))

    rows = session.scalars(_ordered(statement)).all()
    items = deduplicate(rows)[:limit]
    return DayList(count=len(items), items=items)


@router.get("/by-date/{month}/{day}", response_model=DayList)
def days_by_date(
    session: SessionDep,
    month: Annotated[int, Path(ge=1, le=12)],
    day: Annotated[int, Path(ge=1, le=31)],
) -> DayList:
    """Return every commemorative day observed on a given calendar date."""
    date_key = f"{month:02d}-{day:02d}"
    rows = session.scalars(_ordered(select(Day).where(Day.date_key == date_key))).all()
    items = deduplicate(rows)
    return DayList(count=len(items), items=items)


@router.get("/search", response_model=DayList)
def search_days(
    session: SessionDep,
    q: Annotated[str, Query(min_length=2, max_length=80)],
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
) -> DayList:
    """Accent- and case-insensitive search over name, explanation and summary.

    SQLite's ``LIKE`` compares accents literally, so ``aviacion`` would miss
    ``Aviación``. The catalogue holds a few thousand rows at most, so folding
    both sides in Python is cheaper than maintaining a duplicated search column
    that ingest would also have to keep in sync.
    """
    needle = normalize_text(q.strip())
    rows = session.scalars(select(Day)).all()

    matches = [
        row
        for row in rows
        if needle in normalize_text(f"{row.name} {row.why or ''} {row.summary or ''}")
    ]

    items = deduplicate(matches)
    # Name hits first: searching "coral" should not bury the day whose name says it.
    items.sort(
        key=lambda item: (
            0 if needle in normalize_text(item.name) else 1,
            item.month,
            item.day,
            item.name,
        )
    )
    items = items[:limit]
    return DayList(count=len(items), items=items)


@router.get("/names", response_model=DateNames)
def names_by_date(
    session: SessionDep,
    dates: Annotated[str, Query(min_length=5, max_length=500)],
) -> DateNames:
    """Names for a specific list of dates, so a client can plan a notification horizon.

    Deliberately takes explicit dates instead of a window: the client owns the
    calendar maths (it has to build real fire times anyway), so server and client
    cannot drift around DST or a year rollover.
    """
    keys = [key.strip() for key in dates.split(",") if _DATE_KEY.fullmatch(key.strip())][:60]
    if not keys:
        return DateNames(count=0, items={})

    rows = session.scalars(select(Day).where(Day.date_key.in_(keys))).all()

    grouped: dict[str, list[str]] = {}
    for item in deduplicate(rows):
        grouped.setdefault(item.date_key, []).append(item.name)

    return DateNames(count=len(grouped), items=grouped)


@router.get("/{day_id}", response_model=DayDetail)
def get_day(session: SessionDep, day_id: Annotated[int, Path(ge=1)]) -> DayDetail:
    """Fetch the full record, including the explanatory content."""
    day = session.get(Day, day_id)
    if day is None:
        raise HTTPException(status_code=404, detail="Day not found")

    detail = DayDetail.model_validate(day)

    # Keep the "official" badge consistent with the list endpoint, which merges
    # overlapping sources and promotes the official flag for the whole group.
    if not detail.official:
        siblings = session.scalars(
            select(Day).where(Day.date_key == day.date_key, Day.official.is_(True))
        ).all()
        key = name_key(day.name)
        if any(name_key(sibling.name) == key for sibling in siblings):
            detail = detail.model_copy(update={"official": True})

    return detail
