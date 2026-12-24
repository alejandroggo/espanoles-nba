# Tarjetas de Españoles NBA en la nube

Genera las tarjetas 1920×1080 en JPG sin el PC de Alejandro ni el Stats Explorer. Son réplicas de las plantillas de `infografias.py` (repo privado `espanoles-nba-historico`), que siguen siendo las originales.

    git pull                                   # data.json tiene que ser el de esta mañana
    node tools/tarjetas/tarjetas.cjs spec.json salida/

`spec.json` es una lista de tarjetas; `ejemplo.json` tiene una de cada tipo:

| tipo | datos | de dónde salen |
|---|---|---|
| `resumen` | 2-5 jugadores, `stats` = [PTS, REB, AST, ROB, TAP, 3P], `fg`, `min`, `max` | correo «Novedades españoles NBA» |
| `adelantamiento` | `jugador`, `superado`, `stat` | totales de `data.json` |
| `maximo` | `jugador`, `stat`, `sub` | `game_highs` de `data.json` |
| `partido` | `jugador`, `stats`, `titulo`, `rotulo` | correo |

`stat`: pts, rbd, ast, stl, blk, tres (y min, partidos, tov, pf en adelantamientos).

## Reglas
- Pon siempre `valor` con la cifra del correo: si no coincide con `data.json`, la tarjeta falla y **no se publica**.
- El correo no dice quién jugó en casa: compruébalo en la web («@» fuera, «ante» en casa).
- Foto grande **siempre de acción**. Hay unas pocas en `fotos/`; el resto, en Google Drive (`fotos_biblioteca/action`, archivos `<id>_<equipo>_NN.jpg`), pasando la ruta en `"fotos": {"<id>": "/ruta.jpg"}`. Mira la foto antes: algunas son posadas. La cara solo con `"permitir_cara": ["<id>"]` y si Alejandro lo ha dicho.
- Mira cada tarjeta antes de publicarla.
- No cubre hitos (cifras redondas), duelos ni efemérides.
- Fuente Barlow Condensed, licencia OFL (`fuentes/LICENSE`).
