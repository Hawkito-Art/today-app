"""Routes exposing commemorative days."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import Day
from app.schemas import DayDetail, DayList, DaySummary

router = APIRouter(prefix="/days", tags=["days"])

SessionDep = Annotated[Session, Depends(get_session)]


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

    items = session.scalars(_ordered(statement).limit(limit)).all()
    return DayList(count=len(items), items=[DaySummary.model_validate(item) for item in items])


@router.get("/by-date/{month}/{day}", response_model=DayList)
def days_by_date(
    session: SessionDep,
    month: Annotated[int, Path(ge=1, le=12)],
    day: Annotated[int, Path(ge=1, le=31)],
) -> DayList:
    """Return every commemorative day observed on a given calendar date."""
    date_key = f"{month:02d}-{day:02d}"
    items = session.scalars(_ordered(select(Day).where(Day.date_key == date_key))).all()
    return DayList(count=len(items), items=[DaySummary.model_validate(item) for item in items])


@router.get("/search", response_model=DayList)
def search_days(
    session: SessionDep,
    q: Annotated[str, Query(min_length=2, max_length=80)],
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
) -> DayList:
    """Case-insensitive name search."""
    pattern = f"%{q.strip()}%"
    statement = select(Day).where(
        or_(Day.name.ilike(pattern), Day.why.ilike(pattern), Day.summary.ilike(pattern))
    )
    items = session.scalars(_ordered(statement).limit(limit)).all()
    return DayList(count=len(items), items=[DaySummary.model_validate(item) for item in items])


@router.get("/{day_id}", response_model=DayDetail)
def get_day(session: SessionDep, day_id: Annotated[int, Path(ge=1)]) -> DayDetail:
    """Fetch the full record, including the explanatory content."""
    day = session.get(Day, day_id)
    if day is None:
        raise HTTPException(status_code=404, detail="Day not found")
    return DayDetail.model_validate(day)
