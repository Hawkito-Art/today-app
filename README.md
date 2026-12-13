# Today App

App móvil que te dice **qué se celebra hoy**: días internacionales y mundiales, por qué
existen, curiosidades, calendario, buscador, favoritos y un recordatorio diario.

Backend en FastAPI + SQLite que scrapea dos fuentes: la lista oficial de la ONU y el
catálogo en español de `diainternacionalde.com`. Sin IA: el contenido es el de las fuentes.

```
Today App/
  api/      Backend FastAPI + SQLite
  mobile/   App Expo / React Native (Expo Go)
  odd/      Documento de la feature: specs, tareas y bitácora
```

## Arranque rápido

Necesitás **dos terminales** y el teléfono en la misma WiFi que la compu.

```bash
# 1) Backend
cd api
./.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000

# 2) App
cd mobile
npx expo start
```

Escaneá el QR con **Expo Go**. Resultado esperado: la pestaña *Hoy* muestra los días de la
fecha actual y `http://localhost:8000/` responde un JSON con `"status":"ok"`.

Si es la primera vez, antes hay que crear el entorno y cargar los datos:

```bash
cd api
python3 -m venv .venv && ./.venv/bin/pip install -r requirements.txt
./.venv/bin/python -m scripts.ingest_un        # 179 días oficiales
cd ../mobile && npm install
```

## Cómo se conecta la app con el backend

No hay IP hardcodeada. La app toma el host del bundler (`Constants.expoConfig.hostUri`) y le
pega al puerto 8000 de esa misma máquina. `EXPO_PUBLIC_API_URL` lo sobrescribe.

Por eso `uvicorn` tiene que escuchar en `0.0.0.0`: con `127.0.0.1` el teléfono no llega.

## Endpoints

| Endpoint | Para qué |
| --- | --- |
| `GET /` | Landing: confirma que el servicio está vivo |
| `GET /api/health` | Estado y cantidad de días cargados |
| `GET /api/days?month=12` | Días de un mes |
| `GET /api/days/by-date/{mes}/{día}` | Días de una fecha, ya deduplicados |
| `GET /api/days/search?q=coral` | Búsqueda sin acentos ni mayúsculas |
| `GET /api/days/names?dates=12-13,12-14` | Solo nombres, para armar notificaciones |
| `GET /api/days/{id}` | Ficha completa: por qué, curiosidades, fuente |

Explorá todo en `http://localhost:8000/docs`.

## Cargar o ampliar los datos

```bash
cd api
# Catálogo no oficial (1039 fichas). Es reanudable: cortá y volvé cuando quieras.
./.venv/bin/python -m scripts.ingest_mundial --resume --concurrency 2 --delay 0.2

# Solo una fecha (rápido, ~10 s)
./.venv/bin/python -m scripts.ingest_mundial --date 12-13

# Reconstruir JSON y base desde el progreso, sin red
./.venv/bin/python -m scripts.ingest_mundial --consolidate-only
./.venv/bin/python -m scripts.ingest_un --offline
```

El progreso se guarda en `api/data/mundial_days.jsonl` y los calendarios en `api/data/cache/`,
así que retomar no vuelve a descargar lo ya hecho.

## Cómo está armada la app

| Módulo | Responsabilidad |
| --- | --- |
| `src/api/` | Cliente HTTP, tipos, caché en disco y señal de "sin conexión" |
| `src/lib/reminders.ts` | Planificación pura del recordatorio (horizonte, títulos, ajustes) |
| `src/lib/favorites-state.ts` | Operaciones puras de favoritos (agregar, ordenar, parsear) |
| `src/lib/calendar.ts` | Grilla mensual lunes-primero |
| `src/lib/notifications.ts` | Pegamento con `expo-notifications` |
| `src/app/(tabs)/` | Hoy, Explorar, Favoritos, Ajustes |

Las pantallas no hablan HTTP directo: pasan por `use-api.ts`, que cachea en memoria y expone
carga, error y refresh.

## Decisiones que conviene conocer

**Deduplicación de fuentes.** El mismo día llega dos veces (la ONU da autoridad, el catálogo
español da el texto). La API agrupa por nombre normalizado y se queda con la ficha que tiene
contenido, promoviendo el badge de oficial a todo el grupo.

**Búsqueda sin acentos.** `aviacion` encuentra `Aviación`. Se normalizan los dos lados en
Python; SQLite compara acentos literalmente.

**El recordatorio no usa un trigger diario.** Un trigger `DAILY` repite el mismo texto para
siempre, así que no puede decir "hoy es X". La app pre-agenda una notificación por fecha para
los próximos **30 días** y rehace el horizonte cada vez que la abrís.

**Offline.** Cada respuesta se guarda; si la red falla, se muestra lo último guardado con un
aviso en pantalla. Solo funciona para lo que ya visitaste.

## Limitaciones actuales

| Límite | Detalle |
| --- | --- |
| Cobertura | 13 fichas capturadas de 1039: muchas fechas abren vacías hasta completar el crawl |
| Fechas por regla | Días tipo "segundo domingo de diciembre" se guardan con la fecha del calendario 2026 y quedan mal en otros años |
| Horizonte de avisos | Si no abrís la app en 30 días, los recordatorios se cortan |
| Expo Go | La notificación aparece con la identidad de Expo Go; un development build requiere Java/Android SDK |
| Entorno | Node 25 (el proyecto espera una versión LTS), paquetes un patch atrás de SDK 58; `npx expo install --fix` |

Estado detallado, specs y bitácora: `odd/tasks/international-days-app.md`.
