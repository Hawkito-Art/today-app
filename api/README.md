# Today App — API

FastAPI service that serves the commemorative days consumed by the mobile app.

## Requirements

- Python 3.12+
- No database server: the data lives in SQLite at `data/days.db`

## Setup

```bash
cd api
python3 -m venv .venv
./.venv/bin/pip install -r requirements.txt
```

## Ingest the official UN observances

```bash
./.venv/bin/python -m scripts.ingest_un            # fetch from un.org, save JSON, fill the DB
./.venv/bin/python -m scripts.ingest_un --offline  # rebuild the DB from data/un_official_days.json
```

The scraped snapshot is committed as `data/un_official_days.json`, so the database can be
rebuilt without network access.

## Run

```bash
./.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive docs: <http://localhost:8000/docs>

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status and total number of days |
| `GET` | `/api/days?month=12` | Days, optionally filtered by month and official status |
| `GET` | `/api/days/by-date/{month}/{day}` | Days observed on a calendar date |
| `GET` | `/api/days/search?q=salud` | Name/content search |
| `GET` | `/api/days/{id}` | Full record with explanatory content |

## Layout

```
api/
  app/            FastAPI application (models, schemas, routers)
  scripts/        One-off ingestion scripts
  data/           SQLite database (gitignored) and committed JSON snapshots
```
