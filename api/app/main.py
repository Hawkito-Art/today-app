"""FastAPI application entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select

from app.config import DATABASE_URL
from app.db import SessionLocal, create_schema
from app.models import Day
from app.routers import days
from app.schemas import HealthStatus


@asynccontextmanager
async def lifespan(_: FastAPI):
    create_schema()
    yield


app = FastAPI(
    title="Today App API",
    description="Serves the international and commemorative days shown by the mobile app.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(days.router, prefix="/api")


@app.get("/", include_in_schema=False)
def index() -> dict[str, str]:
    """Landing page so a browser hit does not look like a failure.

    Opening the bare host in a browser is the first thing anyone does to check
    whether the service is up; answering 404 there reads as "it is broken".
    """
    return {
        "service": "Today App API",
        "status": "ok",
        "health": "/api/health",
        "documentation": "/docs",
    }


@app.get("/api/health", response_model=HealthStatus, tags=["meta"])
def health() -> HealthStatus:
    """Report service and database status."""
    with SessionLocal() as session:
        total = session.scalar(select(func.count()).select_from(Day)) or 0
    return HealthStatus(status="ok", database=DATABASE_URL, days=total)
