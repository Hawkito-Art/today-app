"""Pydantic schemas describing the public API contract."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class DaySummary(BaseModel):
    """Lightweight representation used by list endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    date_key: str = Field(description="Recurring calendar key in MM-DD form")
    month: int
    day: int
    source: str
    official: bool
    url: str | None = None
    summary: str | None = None


class DayDetail(DaySummary):
    """Full representation with the explanatory content."""

    slug: str
    why: str | None = None
    curiosities: list[str] | None = None
    proclaimed_by: str | None = None
    since: int | None = None
    tags: list[str] | None = None


class DayList(BaseModel):
    count: int
    items: list[DaySummary]


class DateNames(BaseModel):
    """Just the names per date: enough to compose a notification."""

    count: int
    items: dict[str, list[str]]


class HealthStatus(BaseModel):
    status: str
    database: str
    days: int
