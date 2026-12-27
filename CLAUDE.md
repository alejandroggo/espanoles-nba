# CLAUDE.md — Españoles NBA

Contexto persistente del proyecto para no reconstruirlo en cada sesión. Léelo primero.
Convención: **[verificado]** = comprobado en el repo · **[decisión]** = acordado con Alejandro · **[pendiente/propuesto]** = sin confirmar o sin implementar.

---

## 1. Descripción del proyecto
- **Qué es:** web estática sobre todos los jugadores españoles de la historia de la NBA (de Fernando Martín al presente). Base de datos + herramientas de consulta y visualización. [verificado: README, data.json]
- **Público:** aficionados al baloncesto en español; la mantiene **Alejandro Gaitán** (periodista NBA). 
- **Web:** https://espanoles-nba.alejandroggo.com · **Repo:** https://github.com/alejandroggo/espanoles-nba
- **Objetivo:** consultar y comparar carreras, estadísticas, dinero, récords e historia de los españoles NBA, y generar/compartir contenido (imágenes, gráficos).

## 2. Arquitectura técnica
Sitio **100% estático, vanilla JS** (sin framework ni build). Toda la lógica vive en un único `app.js`; cada `.html` es una página con su propia función `init…Page()`.

**Archivos clave** [verificado]:
- `app.js` (~8.600 líneas): toda la lógica. Al final define por secciones comentadas cada feature.
- `style.css` (~2.300 líneas): estilos + modo claro/oscuro con variables (`--accent #b91c1c`, `--dorado #f5c518`, fuentes Bebas Neue / DM Serif Display / Inter).
- `data.json` (raíz): **base de datos principal**. La escribe un bot de **Google Apps Script** (fuera del repo) que commitea a `main`; Vercel despliega solo.
- `data/`: `duelos.json` (duelos cara a cara) y `parejas.json` (parejas) — **sembrados a mano pero el bot los AUTO-actualiza**: `actualizarDuelosYParejas_` (en `Duelos.gs`), llamado desde `actualizarStatsDiarios`, lee/escribe ambos directamente a GitHub (`ghLeerJson_`/`ghGuardarJson_`) cuando dos activos se enfrentan ese día o la pareja activa juega junta — camino independiente de `buildJSON`/`data.json`. Solo entre los 5 activos (`JUGADORES`); los históricos son curados. `salarios.json` (reparto por equipo/franquicia) y `rookies.json`: **curados a mano, el bot NO los toca**.
- `*.html` páginas de sección + 29 `jugador-*.html` (fichas) + `jugador.html` (ficha dinámica por `?id=`).
- `sw.js` (service worker: red primero para código/datos; imágenes con stale-while-revalidate, `img/alertas` sin cachear; al cambiar la estrategia, subir `CACHE`), `tools/` (`gen-fichas.mjs`, `gen-seo.mjs`, `optimizar-alertas.py`, `test-graficos.mjs`), `README.md`.
- **SEO**: `node tools/gen-seo.mjs` regenera `sitemap.xml` y el JSON-LD (ProfilePage + Person) de cada `jugador-*.html`. **Lanzarlo al añadir una página o un jugador.** [decisión]
- `img/alertas/`: infografías (alertas, efemérides, máximos) que se publican solo para que Buffer las recoja por URL. **Subir en JPG, no PNG**: `python3 tools/optimizar-alertas.py <png>` (≈220 KB en vez de ≈850 KB; los PNG anteriores al 15-dic se quedan). [decisión]
- Páginas que leen `data/`: `parejas.html`, `cara-a-cara.html` y `salarios.html` (sección "por equipo").

**Esquema de `data.json`** [verificado]:
- Top-level: `actualizado`, `jugadores[]`, y arrays globales `superaciones` (hitos recientes, se muestran en la portada), `summer_league`, `dorsales`, `transacciones`, `efemerides`.
- Cada jugador: `id` (slug), `nombre`, totales (`pts_total`, `rbd_total`, `ast_total`, `min_total`, `tres_total`, `td_total`…) y por partido (`pts_g`, `rbd_g`, `ast_g`…), `partidos`, `temporadas` (nº), `%` (`fg_pct`, `tres_pct`, `ft_pct`), `game_highs`, `ganancias`/`ganancias_ganado`/`ganancias_futuro`, `equipos_nba` (string), `premios[]`, `records`, `playoffs_temporadas`/`playoffs_totales`, `draft*`, `primer_partido`, `posicion`, `bref_id`, `nacimiento`/`nacimiento_fecha`, `post_nba`, `summer_league`, y **`temporadas_data[]`**.
- `temporadas_data[]`: una fila por paso por equipo y temporada (`year`, `team`, `g`, `*_g`, `*_pct`). **En temporadas con traspaso hay una fila `TOT` + una por equipo.** Para una fila por año usar **`cmpYearRows()`** (prefiere `TOT`, nunca suma parciales). Los totales de carrera oficiales viven en los campos `*_total`; las vistas por temporada salen de `temporadas_data`.
- Campos manuales (`posicion`, `bref_id`, `nacimiento`, `foto_url`, etc.) los **preserva el Apps Script** (mecanismo `CAMPOS_MANUALES`, fuera del repo) al regenerar: editarlos en `data.json` persiste. [decisión, confirmado por Alejandro]

**Bot de stats (Apps Script, fuera del repo, 2 archivos)** [verificado al leer el código]:
- *Exportador* (`buildJSON`/`exportarEspanoles`, `codigo.gs`): lee las pestañas del Sheet "BD Españoles" → construye `data.json` → PUT a GitHub; preserva `CAMPOS_MANUALES`. La **lista maestra de jugadores** sale de la pestaña **DRAFT-DEBUT** (incluye a los que no debutaron; `draft:false` = columnas de draft en blanco). **El export corre AUTOMÁTICO** al final de `actualizarStatsDiarios` (función sin UI `exportarEspanolesAuto_`), además del botón manual del menú → Sheet y web en sync a diario. (En días que el stats se salta —pretemporada o fecha ya procesada— no exporta; para editar el Sheet a mano esos días está el botón manual.)
- *Actualizador diario* (`actualizarStatsDiarios`, `EspanolesNBA.gs`): RapidAPI "nba-ncaab-api". Identifica a los 5 activos (`JUGADORES`) **por NOMBRE** (`norm_` + `ALIAS_BUSQUEDA`, lista de grafías) — **NO** por la pestaña `BDL_IDS`, que es **vestigial/no se usa**. Suma a TOTALES / TOTAL x SEASON / GAME HIGHS / G-TEAM y manda email diario (box score + "ha superado a un español" + "a poco de algo").
- **Novatos en el correo**: `esNovatoEnFormacion_` (en `JUGADORES` y <25 PJ) — no se comparan entre ellos en `actualizarTotales_`/`calcularCercanias_` (misma regla que la web). [hecho]
- **GS/titulares**: la API no los da → se ponen **a mano** (recordatorio semanal programado, miércoles 8:30 ET).
- **TD = triples-dobles** (`esTripleDoble_`, ≥3 categorías ≥10). (Antes contaba dobles-dobles por error.)
- El Sheet se puede editar por connector de **Google Sheets** si está activo en la sesión (se usó para añadir a Eli / depurar Aldama).

**Carga de datos** [verificado]: `loadData()` hace un único `fetch('data.json', {cache:'no-cache'})` deduplicado (`AG_DATA_PROMISE`); normaliza `BRK→BKN`. Las páginas que usan `data/` hacen su propio `fetch('data/<x>.json')`.

**Patrón de página** [verificado]: `<head>` con GA4 (Consent Mode v2, cookies denegadas por defecto + banner) + fuentes + `style.css?v=N`; header + hero + contenido + footer; al final `<script src="app.js?v=N"></script>` y `<script>initTheme(); init<Nombre>Page();</script>`. `initTheme()` llama a `buildNav()`, `buildHeaderSearch()`, `buildShareButton()`, banner de cookies (`buildCookieBanner`) y enlace «Cookies» del pie para cambiar la elección (`buildCookieLink`), etc.

**Funciones compartidas que hay que reutilizar** [verificado]:
- Datos/estado: `loadData`, `drNorm` (normaliza nombres), `drSeason`, `teamInfo`, `buildPlayerIds`, `jugadorHref`, `agNamePlayerMap` (mapa nombre→jugador para fotos).
- Fotos: `agFotoSrc`/`agFotoSrc2`/`agFotoFb` (local `img/players/<id>.jpg` con respaldo a bref), `avatarHtml` (iniciales).
- Dinero/formatos: `fmtDinero`.
- Comparador/temporadas: `cmpYearRows`, `cmpSeasons`, `cmpAgg`.
- **Export a imagen (canvas, sin librerías):** `qntBlob()` (canvas→PNG) + builders `cmpBuildImage`, `grBuildImage`, `qntBuildImage`, `retoBuildImage`, `pjBuildImage`. Plantilla PNG oscura con franjas de bandera. Reutilizar este motor para cualquier imagen nueva.
- Analítica: `track(evento, params)` (falla en silencio si no hay gtag).

**Caché:** cache-busting `?v=N` en `app.js` y `style.css` en TODAS las páginas. **Al cambiar `app.js`/`style.css` hay que subir N** (hoy **v=242**) con `sed -i 's/?v=242/?v=243/g' *.html`. [verificado]

**Despliegue** [verificado/decisión]: sin `vercel.json` ni workflows → sitio estático. **Push a `main` → Vercel despliega automáticamente** en el dominio. El bot de Apps Script también commitea a `main`. No publicar sin autorización (ver §4).

## 3. Funcionalidades existentes (NO reconstruir)
Todas verificadas por sus `init…Page()` en `app.js` y su `.html`:
- **Comparador** (`comparador.html`, `initComparadorPage`): compara 2-3 jugadores por bloques, con imagen "cara a cara" para X.
- **Fichas de jugador** (`jugador.html`/`jugador-*.html`, `initJugadorPage`): perfil completo con stats, temporadas, premios, dinero, playoffs; imagen compartible.
- **Listados/estadística histórica:** `jugadores.html`, `ranking.html` (Carrera), `temporadas.html`, `career-highs.html` (máximos), `por-equipo.html` (partidos por equipo, matriz), `linea-temporal.html`, `draft.html`, `dorsales.html`, `premios.html`, `summer-league.html`, `debut.html`.
- **Salarios** (`salarios.html`, `initSalariosPage`): ranking de ganancias + sección "por equipo" (dropdown de reparto por franquicia al pulsar cada jugador + tabla de franquicias con %). Lee `data/salarios.json`.
- **Marcas al alcance** (`marcas.html`): récords/superaciones próximas.
- **Transacciones / Efemérides** (`transacciones.html`, `efemerides.html`): leen arrays globales de `data.json`.
- **Test / Quinteto ideal** (`test.html`, `quinteto.html`): cuestionario ("reto del día") y "arma tu quinteto", ambos con imagen compartible.
- **Creador de gráficos** (`graficos.html`): ver §5 (implementado).
- **Buscador PEPU** (`preguntas.html`, `initPreguntasPage`): Q&A **determinista** (no IA) sobre `data.json` + `data/parejas.json` + `data/duelos.json`. **Encendido** (dic-2026): enlace «PEPU» en el menú, tarjeta 22 en portada y widget flotante `buildChatWidget` en todas las páginas salvo `preguntas.html`.
- **Parejas** (`parejas.html`) y **Cara a cara / matriz de duelos** (`cara-a-cara.html`): **públicas** (en menú + portada). Leen `data/parejas.json` y `data/duelos.json`. Parejas tiene botón "Compartir pareja" (PNG). La tarjeta premium y el detalle de celda de Cara a cara muestran: nombre del perdedor en el encabezado, etiqueta `PTS / REB / AST` y el ganador de cada serie de playoffs (`d.playoffs[].gana`). La matriz: columna final **% V** (% de victorias por fila, coloreada con `ccTint`) y sin scroll vertical interno (`.cc-scroll` sin `max-height`; solo scroll horizontal por ancho).
- Portada (`index.html`) con "recién superadas", buscador de jugador en cabecera, menú global (`buildNav`), tema claro/oscuro, banner de cookies.

## 4. Decisiones y preferencias de desarrollo
**Confirmadas** (Alejandro las pide expresamente):
- **Reutilizar** código y datos existentes antes de crear nada nuevo.
- **No duplicar la base de datos** ni mantener fuentes paralelas (`data.json` es la fuente; `data/*.json` son datasets curados específicos).
- **Cambios localizados**, no refactors generales cuando solo hace falta una modificación puntual.
- **Partidos jugados se abrevia siempre «GP», nunca «PJ»** (web e infografías; 27-dic-2026).
- **Mantener el diseño y la identidad visual** (variables CSS, fuentes, estética editorial).
- **No introducir dependencias nuevas** sin justificación concreta (todo es vanilla; export de imágenes por canvas propio).
- **Proteger lo que ya funciona**: no romper features existentes.
- **No desplegar/publicar (push a `main`, publicar artifacts) sin autorización explícita.**
- Trabajar por **tareas acotadas** y **verificar** el resultado (en este repo: render headless con Chromium + `node --check app.js`).

**Decisiones de contenido de este ciclo** [decisión]:
- El buscador se llama **PEPU**.
- Parejas y Cara a cara: **ENCENDIDAS** (enlace en menú junto a Comparador + tarjetas 20/21 en portada + sin `noindex`). [hecho]
- Salarios por equipo: **integrado dentro de `salarios.html`** (una sola tabla con dropdown), no como página aparte.
- `Ricky Rubio` perdonó **$424.672** (buyout 2023) → sus splits no cuadran con su total; Indiana pagó a Ricky e Ibaka sin que jugaran (caso especial en la tabla de franquicias).
- **Eli Ndiaye** (**$85.300**, Atlanta; undrafted 2025, cortado sin debutar): **YA es `jugador` en `data.json`** (0 PJ). Se añadió como fila en la pestaña **DRAFT-DEBUT** del Sheet (el bot lo exporta); sus campos manuales `posicion`/`nacimiento` en `data.json` (preservados por `CAMPOS_MANUALES`) + entrada en el mapa `BIO` (físico 2,03 m · 94 kg, origen Guediawaye); ficha `jugador-eli-ndiaye.html` + action card `img/og/eli-ndiaye.jpg`; está en `ROOKIES_CONTRATO` (para salir en el ranking de salarios pese a 0 PJ). Aparece en Jugadores/Draft(undrafted)/ficha/PEPU/Salarios. [hecho] — El bloque "fila sintetizada" de `initSalariosPage` que recorre `SAL_PE.jugadores` sigue ahí como red de seguridad, pero ya no aplica a Eli.
- **Marcas al alcance**: los novatos "en formación" (<25 PJ en la temporada actual) NO compiten entre ellos (ni en "a punto" ni en "recién superadas"), solo contra jugadores asentados. Helper `rwIsFormingRookie` + `RW_ROOKIE_MIN_GAMES=25`; filtra en `rwBuild` (rival) y `rsBuild` (superaciones). Se auto-desactiva al llegar a 25 PJ. [hecho] La **misma regla ya está aplicada al correo del bot** (`esNovatoEnFormacion_` en `actualizarTotales_`/`calcularCercanias_`). [hecho]

**Propuesto, NO aprobado** [propuesto]:
- Página/sección de **"españoles no jugadores"** (entrenadores/staff) para Jordi Fernández y futuros. Hay un **preview** de la ficha de Jordi (artifact), sin desplegar.

## 5. Proyecto: creador de gráficos (`graficos.html`)
**Estado: IMPLEMENTADO** [verificado] (módulo en `app.js`, sección "GRÁFICOS", ~líneas 7014-8585; funciones puras testeadas en `tools/test-graficos.mjs`). Resumen de lo que YA existe:
- Tipos: **líneas** (evolución de carrera), **dispersión/scatter** (dos métricas) y **barras** (ranking horizontal, una barra por jugador para una métrica de carrera/periodo). `GR_TIPOS = ['lineas','dispersion','barras']`. [verificado]
- Selección de **jugadores** (picker/chips) y **métricas** (catálogo `GR_CATS`: pts/reb/ast/rob/tap/triples/min/tov/pf por partido, totales y %; eje X `temp`/`n`/`edad`). [verificado]
- Periodos/filtros compatibles con los datos: **carrera vs temporada**, **reg vs playoffs**, rango `desde`/`hasta`, mínimo de partidos. Manejo correcto de **`TOT`** (una fila/año vía dedup), promedios por partido (nunca suma de promedios) y valores ausentes. [verificado]
- **Export a imagen PNG** (`grDownload`, horizontal 1600×900 o vertical 1080×1350) y **compartir en X** (`grShare`, `navigator.share`), reutilizando `qntBlob`/`grBuildImage`. [verificado]
- **Compartir configuración por URL**: estado serializado en query params (`grParseState` + `history.replaceState`) + "Copiar enlace" (`grCopyLink`). [verificado]
- **Tooltips** (`gr-tip`, pointermove), **leyenda** (`gr-legend`), **ejes etiquetados**, **responsive** (`ResizeObserver`→`grDraw`), caras de jugadores como marcas. [verificado]

**Barras** (`tipo='barras'`) [hecho]: barras horizontales, una por jugador, métrica única (agregado de carrera o periodo), reg/po, mínimo de partidos. Funciones propias `grBarLayout`/`grBarsSvg` + ramas en `grBuildScene`/`grLayout`/`grSvg`/`grBuildImage`/`grDraw`/`grPointer`/`grShowAt`/`grKey`/`grTableData`/`grSyncControls`. Reutiliza selección de jugadores, métrica (`gr-m` con `data-gr="lineas barras"`), periodo y caras. Export PNG (h/v), tooltip, teclado, URL. Test en `tools/test-graficos.mjs`.

## 6. Preferencias de trabajo con Alejandro
- Respuestas **directas y prácticas**; cambios concretos, no reescrituras innecesarias.
- Explicaciones **breves** salvo que pida más detalle.
- Informes centrados en **archivos modificados, pruebas realizadas y problemas pendientes**.
- **No repetir auditorías completas** si el contexto sigue vigente.
- Suele pedir **preview (artifact)** antes de desplegar a la web; itera sobre el preview.

## 7. Estado actual y próximos pasos
**Hechos verificados (repo):**
- Menú (`NAV_LINKS`) enlaza todas las secciones, PEPU incluido (encendido dic-2026, con widget flotante). `parejas.html` y `cara-a-cara.html` están en el menú y en la portada.
- `data.json`: **30 jugadores** (Eli Ndiaye incluido). Caché en **v=242**.
- Gráficos (líneas/dispersión/barras), comparador, salarios (con "por equipo"), parejas, cara a cara y PEPU: funcionando.

**Hecho este ciclo (desplegado):**
- Gráficos de **barras** (ver §5).
- **PEPU encendido** (15-dic): menú, tarjeta 22, widget flotante + 10 respuestas nuevas/corregidas (temporada actual, pionero/último debut, edad de debut, draft sin jugador, máximos de un jugador, partidos de playoffs, parejas por equipo, «cuánto cobra» sin salario por temporada, decimales con coma en duelos).
- PEPU, 2ª tanda: tiros libres, recuento de campeones, mejor temporada de un jugador, comparación centrada en una estadística (totales por defecto), empates en rankings/récords/traspasos/puestos, rival del debut con nombre, «único» en premios y «traspasado N veces».
- PEPU, 3ª tanda: pérdidas y faltas, récord en una sola temporada, «temporada pasada», equipo actual, altura/peso/origen (BIO), más equipos, marcas al alcance (`rwBuild`), «mejor jugador de la historia», primer drafteado y no drafteados, peor pagado, salario por franquicia (`data/salarios.json`), MVP (votos) y concursos, dorsal actual/por equipo, último movimiento, efemérides por fecha, Summer League por año, no debutados, «con quién jugó». 200 preguntas de prueba (jsdom).
- PEPU, 4ª tanda: saludo/ayuda, respuestas honestas a lo que no hay (lesiones, calendario, último partido, después de la NBA, rondas de playoffs), conferencias Este/Oeste, más alto/bajo/pesado, debuts por año natural, comparar 3+ jugadores, «¿sigue jugando?», draft sin jugador (nº 1, primera/segunda ronda, por franquicia), anillos por equipo, lo pagado por franquicia, fechas de traspasos, primer/cuántos en premios, suma «entre los dos», veterano/joven en activo. 300 preguntas de prueba.
- PEPU, 5ª tanda: «más alto/pesado/mayor» entre 2-3 jugadores, «gracias», sin dato (rebotes ofensivos, dobles-dobles, entrenador, máximos de playoffs), «¿jugó X en la NBA?», cuándo llegó X a un equipo, dinero de todos, salario de la próxima temporada, último anillo, primer español en playoffs, segundo/tercer español, cumpleaños por mes, lista de no debutados, cuánto le falta a X para superar a Y, españoles por década, «mejor» en porcentajes, «Sí/No» en «¿algún…?». 400 preguntas de prueba.
- PEPU, 6ª tanda: preguntas en inglés (traducción de palabras clave), Copa NBA (campeones desde `premios` tipo `Copa NBA`), fuera de la NBA (selección/ACB/Euroliga), qué es PEPU, dato curioso al azar, «cuántos años jugó» = temporadas, retirados vs en activo, cumpleaños de hoy/próximo, salario anual (no hay: se explica), pareja con más victorias (`data/parejas.json`), jugador con un equipo sin estadística, españoles de un equipo en una temporada, «quién tira mejor de tres» = 3P%, sin estadísticas avanzadas (PER/+-), premios agrupados por tipo. 500 preguntas de prueba.
- PEPU, 7ª tanda: «quién jugó más (playoffs)» = partidos, veces en playoffs de un jugador, pérdidas («perdió más balones»), erratas en «puntos», apodos (Chacho, la Bomba), comparar dos jugadores en playoffs, quién ganó más dinero entre dos, temporada de novato / primera / última, anillo con un equipo, nacidos en una ciudad (BIO), quinteto ideal por posición, lo cobrado con un equipo, «por quién lo traspasaron», recuento de traspasados, lista de bases/pívots, efemérides de un mes. 600 preguntas de prueba.
- PEPU, 8ª tanda: temporada en curso en presente («es», «juegan»), «quién está jugando mejor», equipo + «ahora»/«juega alguno», «quién juega con X», cuándo pasó X de una cifra y quién llegó antes, cuánto tenía a cierta edad, umbrales («cuántos tienen más de 5000 puntos», «más de 30 en un partido»), «quién metió 46», «mejor partido» y «mejor temporada», primer/último equipo, muerte de Fernando Martín, más alto/bajo en activo, «pesa menos», zurdos/G League (sin dato), jugadores solo de Summer League, derechos de draft, edad al ganar el anillo y campeón más joven, primer triple-doble (efemérides), comparar anillos entre dos, alias de ciudades (Oklahoma, Toronto…). 700 preguntas de prueba.
- PEPU, 9ª tanda: récords en el debut («¿quién debutó con más puntos?»), novatos de la temporada en curso, jugadores de un solo equipo, qué es la Summer League, total de triples-dobles de todos, «cuándo cumple años», «anotó» y «roba» como estadística, «mejor tirador» = 3P%. 800 preguntas de prueba.
- PEPU, 10ª tanda: tiros libres y de campo anotados (no el %), «peor tirador», «cuánto duró», primer campeón español, familias (Gasol, Hernangómez), lista de todos los españoles, «año de debut» = fecha, mejor español de la temporada y «qué tal va X», «mejor porcentaje» = FG%, comparar 2 jugadores en una temporada, sumas de todos los españoles, playoffs por temporada y cuántos los han jugado, partidos ganados (sin dato), equipo con más españoles. 900 preguntas de prueba.
- PEPU, 11ª tanda: rival en la final de cada anillo (`BOT_FINAL_RIVAL`), quién ganó el anillo un año, primer/último anillo de un jugador, españoles elegidos en el draft de un año, pareja con más partidos juntos (`data/parejas.json`), máximos «en playoffs» (aviso: solo de temporada regular), «hoy en la historia» = efemérides, «el mayor de los españoles en activo». 1000 preguntas de prueba.
- PEPU, 12ª tanda: líderes de la temporada, cuánto le falta a X para una cifra (a su ritmo), a quién superará X, superaciones recientes (`data.superaciones`), quién promedia más de N / doble dígito, mejor partido de una temporada y resultados de anoche (sin dato, se explica), Salón de la Fama y camisetas retiradas (sin dato), medallas y mundiales (fuera de la NBA), «20-10» (sin dato), «tiempo en pista» = minutos, «el cumple de X». 1100 preguntas de prueba.
- PEPU, 13ª tanda: «y por partido» tras un ranking hereda la estadística, preguntas cortas de seguimiento heredan el tema («¿y Calderón?» tras dinero), suma de 2+ jugadores («suman»), conferencia de un jugador, edad en su última temporada / quién se retiró más tarde / último retirado, jugadores de una sola temporada, qué equipos tienen españoles, «carrera más larga» = temporadas, «el que menos ha jugado», «el veterano», novatos de la temporada, «mejor rookie», erratas (reebotes, tripels), «best three point shooter», «este año» ya no se lee como Conferencia Este. 1200 preguntas de prueba.
- PEPU, 14ª tanda: MVP de las Finales (ningún español), premios que ningún español ha ganado (Sexto Hombre, Más Mejorado, Clutch), quién debutó antes entre varios, cumpleaños «este mes», «qué marcas están al alcance», quién cobra más «de los activos» (contratos NBA de los que juegan hoy). 1300 preguntas de prueba.
- PEPU, 15ª tanda: estadísticas de quien no debutó («no llegó a debutar»), «quién promedia más de N» ya no confunde promedios con totales, «quién jugó en 2005» / «españoles en la temporada 2008-09», salario de un año concreto (no hay: se explica), cuántos españoles tienen premios, Jugador de la Semana (sin dato), qué es la Copa NBA, «después de la NBA» sin jugador, «el más faltoso». 1400 preguntas de prueba.
- PEPU, 16ª tanda: altura en pies, capitán (sin dato), «quién entró en la NBA en 2021» = debuts del año, traspasos de un año concreto y «por quién lo cambiaron / a quién traspasaron», últimas firmas de un jugador (con lo que dice la transacción), contrato: lo que le queda por cobrar (sin fecha de fin), «cuántos han ganado algo» = premios, más partidos/temporadas con un mismo equipo. 1500 preguntas de prueba.
- PEPU, 17ª tanda: diferencia entre dos jugadores («cuántos puntos le saca»), totales sumando playoffs, cuándo y contra quién fue un máximo (efemérides CAREER-HIGH), próximo en activo en llegar a una cifra, último triple-doble, «quién tiene más» dentro de una familia, récord de una temporada («la temporada con más…»), cuántos promediaron N en una temporada, novatos de toda la historia, MVP y convocados del All-Star por año, draft por rondas (último de primera ronda, franquicia que más eligió), partidos de N puntos y noticias/resultados/favoritos a premios/«cuándo vuelve» (sin dato, se explica), «el más premiado». 1600 preguntas de prueba.
- PEPU, 18ª tanda: finales de la NBA jugadas, ganadas y perdidas (`BOT_FINAL_PERDIDA`: Pau 2008, Ibaka 2012) y «quién jugó la final de un año», primeros playoffs de un jugador, finales de conferencia (sin dato), novatos de esta temporada frente a los de la historia. 1660 preguntas de prueba.
- PEPU, 19ª tanda: cuántos españoles han ganado más de N millones, «cuándo superará X a Y» (puntos por defecto, a su ritmo). 1710 preguntas de prueba.
- PEPU, 20ª tanda: rankings «de los activos» / «de los que juegan» (carrera completa solo de los que juegan esta temporada; `botRankList` acepta un filtro). 1740 preguntas de prueba.
- PEPU, 21ª tanda: «cuántos españoles se llaman X» y apellidos repetidos. 1770 preguntas de prueba.
- PEPU, 22ª tanda: «cuándo se retiró X» (última temporada NBA, equipo, edad y último movimiento), «media/estadísticas de X» (medias de carrera, playoffs y de esta temporada), historia de un dorsal por orden y «quién llevó el 16 antes/después de X». 1770 preguntas de prueba.
- PEPU en duelos: **% de victorias** del líder + **ganador de cada serie de playoffs** (`botDueloMsg`).
- **Eli Ndiaye** completo en toda la web + action card (ver §4).
- Cara a cara / Parejas públicas; matriz con columna **% V**.
- **GA4**: creadas 6 dimensiones personalizadas (evento `bot_pregunta` → `resultado`, `pregunta`, `origen`; y `metodo`, `jugadores`, `tipo` de `compartir`/`comparar_jugadores`/`graficos`). Las de PEPU se pueblan desde que se encendió el buscador (dic-2026).
- **Bot** (ver §2): arreglado Aldama (match por nombre, no `BDL_IDS`), bug del TD (triples-dobles), regla de novatos en el correo, recordatorio semanal de titularidades.

**Pendiente / requiere confirmación:**
- **Página "españoles no jugadores"** (Jordi Fernández): preview listo, sin construir ni desplegar.
- Backlog de ideas: ver el artifact "Pendientes · Web NBA" (lista viva mantenida por Claude).
- **Siguiente paso recomendado:** confirmar con Alejandro si se construye la sección de no-jugadores; mientras, no desplegar sin su visto bueno.

## 8. Protocolo para ahorrar tokens
En cada sesión futura:
1. **Lee primero este `CLAUDE.md`.**
2. Inspecciona **solo los archivos relevantes** a la tarea; no releas `app.js`/`data.json` enteros si basta con buscar.
3. **Busca funciones/datos existentes antes de crear** (grep en `app.js`, revisa §2/§3). Reutiliza `loadData`, `qntBlob`, `agFotoSrc`, `cmpYearRows`, etc.
4. Evita releer archivos grandes completos: usa `grep`/`sed`/`Read` con offset para partes concretas.
5. **No repitas explicaciones ni auditorías ya documentadas** aquí.
6. Verifica tus cambios (render headless + `node --check app.js`) e informa breve: archivos tocados, pruebas, pendientes.
7. **Al cambiar `app.js`/`style.css`, sube la versión `?v=N`** en todas las páginas.
8. **No despliegues a `main` sin autorización.**
9. Actualiza este archivo **solo** cuando cambien de forma significativa decisiones, arquitectura o estado.
