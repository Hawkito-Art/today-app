# Today App — días internacionales

Objetivo: app móvil que muestra qué se celebra hoy, por qué, con curiosidades y notificación diaria.
Branch: `master` · Estrategia de entrega: `ask-on-risk` (sin push ni PR) · Runner: `curl` + Expo Go

## Specs

- **S1** (pedido original, literal): "Quiero hacer una app para movil que me haga un seguimiento de hoy es el dia internacional de esto y de lo otro, la app debe mandar una notificacion diaria de hoy es el dia internacional de tal esto y aquello y dentro de la app me muestre una descripcion de porque se celebra ese dia en concreto y me de curiosidades e informacion al respecto"
- **S2** Stack móvil: **Expo + React Native**, corrido en **Expo Go** en el celular del usuario. UI y contenido en español.
- **S3** Backend: **FastAPI + SQLite**. El backend es la fuente de "descripción, curiosidades y datos".
- **S4** Contenido: **"Solo scraping, sin IA"**. LLM para enriquecer queda como actualización futura.
- **S5** Cobertura: ONU oficial (179 días) **+ ampliar a "días mundiales" no oficiales**.
- **S6** Notificación: **una por día, hora configurable**; si hay varios días, un solo aviso que los liste.
- **S7** MVP incluye: **pantalla Hoy + detalle, calendario/explorar por mes, buscador, favoritos, compartir**.
- **S8** Método de trabajo: "preguntame para ir haciendolo paso a paso por partes para tener un mayor control" — cada parte se entrega y se verifica antes de la siguiente.

## Tasks

| ID | Entrega | Specs | Ruta | Estado | Evidencia |
| --- | --- | --- | --- | --- | --- |
| T1 | Backend base + SQLite + ingest ONU oficial | S3, S5 | inline | hecho | commit `cf6ede0` · 179 registros · endpoints verificados con `curl` |
| T2 | Ingest de días no oficiales + contenido (por qué / curiosidades) | S4, S5 | inline | en curso | código listo y validado; datos 10/1039 fichas (crawl diferido por red) |
| T3 | App Expo: pantalla Hoy + detalle con caché | S2, S7 | inline | pendiente | — |
| T4 | Calendario/explorar por mes + buscador | S7 | inline | pendiente | — |
| T5 | Favoritos + compartir | S7 | inline | pendiente | — |
| T6 | Notificación diaria configurable + ajustes | S6 | inline | pendiente | — |
| T7 | Offline, pulido y documentación | S1 | inline | pendiente | — |

## Log

- **L1** (2026-12-07) Pedido original: "Quiero hacer una app para movil que me haga un seguimiento de hoy es el dia internacional de esto y de lo otro, la app debe mandar una notificacion diaria de hoy es el dia internacional de tal esto y aquello y dentro de la app me muestre una descripcion de porque se celebra ese dia en concreto y me de curiosidades e informacion al respecto"
- **L2** (2026-12-07) Decisiones del usuario: Expo + React Native · Expo Go · backend **FastAPI** para contenido · ampliar a días no oficiales · notificación única diaria con hora configurable · MVP con hoy+detalle, calendario, buscador, favoritos y compartir.
- **L3** (2026-12-07) Decisiones del usuario: **SQLite** · **solo scraping, sin IA** (LLM = futuro) · "por ahora vamos a centrarnos en hacer algo mas chiquito".
- **L4** (2026-12-07) Método: "preguntame para ir haciendolo paso a paso por partes para tener un mayor control".
- **L5** (2026-12-07) Evidencia técnica: entorno sin Flutter/Java/Android SDK/Docker; `pip` ausente → `venv` + `ensurepip`. La lista ONU en español requiere User-Agent de navegador. Parser validado con un segundo parser independiente: **179 días únicos**, sin duplicados ni basura de navegación.
- **L6** (2026-12-07) T1 cerrada. `GET /api/health` → 179 días; `/api/days/by-date/12/7` → "Día de la Aviación Civil Internacional"; `/api/days?month=6` → 29; `/api/days/search?q=trabajo` → 2; `/api/days/1` → 200; `/api/days/9999` → 404.

- **L7** (2026-12-07) T2 código completo: parser de `/ficha/{slug}` validado contra HTML real (nombre, proclama, año, etiquetas, `why`, curiosidades). Sitio: `diainternacionalde.com`, robots.txt sin restricciones. **1039 fichas distintas**; los días con solo `/dias-raros/` no tienen ficha. Crawl hecho **reanudable**: progreso incremental en `data/mundial_days.jsonl`, `--resume`, `--consolidate-only`, calendarios cacheados. La red del usuario es el cuello de botella (~20 KB/s, 6-10 s por página): secuencial = ~3 h, con `--concurrency 2` = ~1 h. Crawl completo **diferido por el usuario**; quedan 1029 fichas.
