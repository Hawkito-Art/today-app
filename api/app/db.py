"""Database engine and session management."""

from __future__ import annotations

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import DATABASE_URL


class Base(DeclarativeBase):
    """Declarative base shared by every model."""


engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {},
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def create_schema() -> None:
    """Create every table that does not exist yet."""
    from app import models  # noqa: F401  (registers the models on Base.metadata)

    Base.metadata.create_all(bind=engine)
    _ensure_columns()


# Columns added after the first release. SQLite cannot ALTER a column in place,
# but adding a nullable one is cheap and keeps older databases usable.
_ADDED_COLUMNS = {
    "proclaimed_by": "VARCHAR(160)",
    "since": "INTEGER",
    "tags": "JSON",
}


def _ensure_columns() -> None:
    with engine.begin() as connection:
        existing = {
            row[1] for row in connection.exec_driver_sql("PRAGMA table_info(days)").fetchall()
        }
        for column, ddl in _ADDED_COLUMNS.items():
            if column not in existing:
                connection.exec_driver_sql(f"ALTER TABLE days ADD COLUMN {column} {ddl}")


def get_session() -> Iterator[Session]:
    """FastAPI dependency that yields a short-lived session."""
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
