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
| T2 | Ingest de días no oficiales + contenido (por qué / curiosidades) | S4, S5 | inline | parcial | código listo y validado; 13 fichas capturadas (crawl completo diferido por red) · commits `cca3545`, `edb9b12` |
| T3 | App Expo: pantalla Hoy + detalle con caché | S2, S7 | inline | hecho | commit `f2f2b91` · `tsc` limpio · bundle 1403 módulos · lógica de fechas verificada |
| T4 | Calendario/explorar por mes + buscador | S7 | inline | hecho | commits `7826ae6`, `67f3173` · `tsc` limpio · bundle 1467 módulos · grilla verificada en Node |
| T5 | Favoritos + compartir | S7 | inline | hecho | commit `2fb603f` · `tsc` limpio · bundle 1479 módulos · 17 checks de lógica en Node |
| T6 | Notificación diaria configurable + ajustes | S6 | inline | pendiente | — |
| T7 | Offline, pulido y documentación | S1 | inline | pendiente | — |

## Log

- **L1** (2026-12-07) Pedido original: "Quiero hacer una app para movil que me haga un seguimiento de hoy es el dia internacional de esto y de lo otro, la app debe mandar una notificacion diaria de hoy es el dia internacional de tal esto y aquello y dentro de la app me muestre una descripcion de porque se celebra ese dia en concreto y me de curiosidades e informacion al respecto"
- **L2** (2026-12-07) Decisiones del usuario: Expo + React Native · Expo Go · backend **FastAPI** para contenido · ampliar a días no oficiales · notificación única diaria con hora configurable · MVP con hoy+detalle, calendario, buscador, favoritos y compartir.
- **L3** (2026-12-07) Decisiones del usuario: **SQLite** · **solo scraping, sin IA** (LLM = futuro) · "por ahora vamos a centrarnos en hacer algo mas chiquito".
- **L4** (2026-12-07) Método: "preguntame para ir haciendolo paso a paso por partes para tener un mayor control".
- **L5** (2026-12-07) Evidencia técnica: entorno sin Flutter/Java/Android SDK/Docker; `pip` ausente → `venv` + `ensurepip`. La lista ONU en español requiere User-Agent de navegador. Parser validado con un segundo parser independiente: **179 días únicos**, sin duplicados ni basura de navegación.
- **L6** (2026-12-07) T1 cerrada. `GET /api/health` → 179 días; `/api/days/by-date/12/7` → "Día de la Aviación Civil Internacional"; `/api/days?month=6` → 29; `/api/days/search?q=trabajo` → 2; `/api/days/1` → 200; `/api/days/9999` → 404.

- **L7** (2026-12-07) T2 código completo: parser de `/ficha/{slug}` validado contra HTML real (nombre, proclama, año, etiquetas, `why`, curiosidades). Sitio: `diainternacionalde.com`, robots.txt sin restricciones. **1039 fichas distintas**; los días con solo `/dias-raros/` no tienen ficha. Crawl hecho **reanudable**: progreso incremental en `data/mundial_days.jsonl`, `--resume`, `--consolidate-only`, calendarios cacheados. La red del usuario es el cuello de botella (~20 KB/s, 6-10 s por página): secuencial = ~3 h, con `--concurrency 2` = ~1 h. Crawl completo **diferido por el usuario**; quedan 1028 fichas.

- **L8** (2026-12-07) El usuario aprueba agregar el flag y seguir con T3, crawl después. Agregado `--date MM-DD` a `ingest_mundial.py`: captura solo las fichas de una fecha (5,2 s, reusa calendarios cacheados). Al traer el 12-07 apareció que **Hoy se duplicaba**: `un` "Día de la Aviación Civil Internacional" (sin contenido) + `diainternacionalde` "Día Internacional de la Aviación Civil" (con todo). Se resolvió en la API con `deduplicate()`: agrupa por nombre normalizado (sin acentos ni palabras vacías como día/internacional/mundial/de/la), conserva el registro con contenido y promueve `official` a todo el grupo. Verificado: 12-07 → **1 entrada** con `why` y 4 curiosidades; 4 de enero → sigue mostrando Braille e Hipnosis por separado. El detalle se alineó con el listado para no mostrar un badge oficial inconsistente.

- **L9** (2026-12-07) T3 cerrada. La app deja de hardcodear IP: `Constants.expoConfig.hostUri` da el host del bundler y de ahí sale `http://<ip>:8000` (`EXPO_PUBLIC_API_URL` lo sobrescribe). Caché en memoria con TTL de 5 min + pull-to-refresh; la persistencia offline queda para T7. Pantallas: Hoy (fecha larga, oración "Hoy es…", tarjetas, estados vacío/error mostrando la URL de la API para diagnosticar) y Detalle (por qué, curiosidades, proclamación, etiquetas, enlace a la fuente). Se borró el demo del template. Verificación: `npx tsc --noEmit` **sin errores** (también se fueron los 3 errores heredados), bundle real del manifest **HTTP 200 / 1403 módulos** con las pantallas incluidas, y `dates.ts` ejecutado con Node (clave `12-07`, "7 de diciembre de 2026", oración correcta para 0/1/2/3 días).

- **L10** (2026-12-13) El usuario reporta los 404 del log de uvicorn (`GET /`, `GET /health`, `GET /favicon.ico`). **No eran fallas**: el server arrancó bien y todo cuelga de `/api` (`/api/health`); `/favicon.ico` lo pide el navegador. Igual se agregó una landing en `/` que devuelve `service/status/health/documentation`, porque un 404 al abrir el host en el navegador parece que está roto. Riesgo: **ninguno** (ruta nueva, ningún contrato existente cambia).

- **L11** (2026-12-13) Hallazgo importante: hoy es 13-12 y la base **no tenía ningún registro** para esa fecha — la app habría abierto en el estado vacío. Se corrió `--date 12-13` (8,8 s) y quedaron **2 días con contenido**: "Día Internacional de la Radio y la Televisión a favor de la Infancia" (`why` 904) y "Día Internacional del Canto Coral" (`why` 551). Curiosidades 0 en ambos: **verificado contra el HTML real**, esas fichas no tienen esa sección (las 3 apariciones de "curiosidad" en la página son del menú de navegación). El parser está correcto.

- **L12** (2026-12-13) **Limitación conocida, a resolver en T7**: varios días del sitio se definen por regla, no por fecha fija ("el segundo domingo de diciembre"), y hoy se guardan como `MM-DD` del calendario 2026. En años donde ese domingo no cae el 13, la fecha queda mal. Ambas fichas de hoy son de ese tipo. Requiere modelar reglas (n-ésimo día de la semana) o recalcular la fecha por año.

- **L13** (2026-12-13) El usuario elige arrancar T4 y dejar el crawl para después. Antes de la UI apareció un **bug real del buscador**: `q=aviacion` devolvía 0 porque `LIKE` de SQLite distingue acentos (el día se llama "Aviación"). Se resolvió normalizando ambos lados en Python (`normalize_text`, NFKD sin acentos) en lugar de agregar una columna de búsqueda que el ingest tendría que mantener sincronizada; con ~1000 filas el costo es despreciable. Además los aciertos por nombre se ordenan antes que los de cuerpo. Verificado: `aviacion`/`AVIACION`/`Aviación` → 1; `coral` → 1; `segundo domingo` → 2 (coincide por `summary`); `zzzz` → 0. Sin regresión en `by-date` ni en el detalle.

- **L14** (2026-12-13) T4 cerrada. Navegación con **tab bar** (Hoy / Explorar) usando `Tabs` de `expo-router`; `day/[id]` sigue en el Stack raíz para abrirse encima. Explorar tiene: grilla mensual **lunes-primero** con punto verde en las fechas con datos, día seleccionado con su lista debajo, flechas de mes con "volver a hoy", y buscador con **debounce 300 ms** que mantiene los resultados previos mientras resuelve el siguiente (no parpadea). Sin dependencias nuevas: los íconos de las tabs son emoji para no instalar `@expo/vector-icons` con la red del usuario. Verificación: `tsc` sin errores; bundle **1467 módulos** (venía de 1403) con las pantallas nuevas; grilla ejecutada en Node contra hechos conocidos (dic-2026 empieza martes, feb-2024 con 29 días, feb-2026 empieza domingo, `shiftMonth` cierra el año). **Pendiente**: nadie probó todavía la app en un teléfono.

- **L15** (2026-12-13) T5 cerrada. **Compartir no necesitó `expo-sharing`**: esa librería comparte *archivos*; para texto alcanza `Share` de `react-native`, así que se evitó una dependencia nativa. Solo se instaló `@react-native-async-storage/async-storage@2.2.0` (2 min de descarga), confirmado en la lista de paquetes externos soportados por Expo (RNCAsyncStorage) → funciona en Expo Go. Favoritos se modela como **estado externo** (`useSyncExternalStore`) para que el corazón del detalle y la tab Favoritos se mantengan sincronizados sin context ni prop drilling. La lógica (toggle sin mutar, orden por fecha, parseo tolerante a JSON corrupto) vive en `favorites-state.ts`, sin storage, y se **ejecutó en Node: 17 checks OK**. UX: tercera tab Favoritos ordenada por fecha, ♥ para quitar, estado vacío explicativo. Detalle: corazón en el header + botón Compartir junto al enlace a la fuente.

- **L16** (2026-12-13) **Deuda de entorno detectada**: `npx expo install --check` avisa que seis paquetes quedaron un patch/minor atrás de SDK 58 (`expo` 58.1.1 vs 58.1.3, `expo-router` 58.0.34 vs 58.1.0, `react-native` 0.88.1 vs 0.88.2, `react-native-screens` 4.30.1 vs 4.31.0, `expo-status-bar`, `@expo/ui`). AsyncStorage **sí** está en la versión esperada. No se actualizó para no romper un install que funciona con la red del usuario (~20 KB/s); si las tabs fallan en el teléfono, el comando es `npx expo install --fix`.
