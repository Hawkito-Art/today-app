"""Database models."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Day(Base):
    """A commemorative day attached to a calendar date (month + day).

    ``date_key`` stores the recurring ``MM-DD`` key so the same row matches every
    year. Content fields stay nullable until the enrichment step fills them.
    """

    __tablename__ = "days"
    __table_args__ = (
        UniqueConstraint("source", "date_key", "slug", name="uq_days_source_date_slug"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)

    source: Mapped[str] = mapped_column(String(32), index=True)
    slug: Mapped[str] = mapped_column(String(160))
    name: Mapped[str] = mapped_column(String(255), index=True)

    date_key: Mapped[str] = mapped_column(String(5), index=True)
    month: Mapped[int] = mapped_column(Integer, index=True)
    day: Mapped[int] = mapped_column(Integer, index=True)

    official: Mapped[bool] = mapped_column(Boolean, default=True)
    url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    why: Mapped[str | None] = mapped_column(Text, nullable=True)
    curiosities: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    proclaimed_by: Mapped[str | None] = mapped_column(String(160), nullable=True)
    since: Mapped[int | None] = mapped_column(Integer, nullable=True)
    tags: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )
