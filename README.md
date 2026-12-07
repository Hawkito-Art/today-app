# Today App

App móvil que te cuenta **qué se celebra hoy**: días internacionales y mundiales, por qué
existen y datos de contexto. Incluye notificación diaria y exploración por calendario.

## Estructura

```
Today App/
  api/      Backend FastAPI + SQLite (fuente y contenido de los días)
  mobile/   App Expo / React Native (Expo Go)
```

## Estado

| Parte | Entrega | Estado |
| --- | --- | --- |
| 1 | Backend base, SQLite y días oficiales de la ONU | en curso |
| 2 | Días no oficiales y contenido explicativo | pendiente |
| 3 | App: pantalla Hoy + detalle | pendiente |
| 4 | Calendario y buscador | pendiente |
| 5 | Favoritos y compartir | pendiente |
| 6 | Notificación diaria configurable | pendiente |
| 7 | Pulido, offline y documentación | pendiente |

## Arranque rápido

Backend:

```bash
cd api
python3 -m venv .venv
./.venv/bin/pip install -r requirements.txt
./.venv/bin/python -m scripts.ingest_un
./.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

App:

```bash
cd mobile
npm install
npx expo start
```

Detalle de cada parte en `api/README.md` y `mobile/README.md`.
