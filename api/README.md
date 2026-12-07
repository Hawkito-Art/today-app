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

## Ingest the Spanish world-days catalog

`diainternacionalde.com` supplies the broader, non-official catalog together with the
explanatory content (`why`, `curiosities`, `proclaimed_by`, `since`, `tags`).

```bash
./.venv/bin/python -m scripts.ingest_mundial --limit 5   # smoke test, does not overwrite the JSON
./.venv/bin/python -m scripts.ingest_mundial             # full crawl (~1000 fichas, ~15 min)
./.venv/bin/python -m scripts.ingest_mundial --offline    # rebuild the DB from data/mundial_days.json
```

The crawler is sequential with a 0.5–1 s delay between requests and retries transient
failures. It reads the monthly calendars for the dates and fetches each distinct
`/ficha/<slug>` page exactly once. `robots.txt` does not restrict these paths.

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
