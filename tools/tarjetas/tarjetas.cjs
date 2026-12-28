#!/usr/bin/env node
/* Tarjetas de Españoles NBA (1920×1080, JPG) sin el PC ni el Stats Explorer.
   Uso: node tools/tarjetas/tarjetas.cjs <spec.json> [carpeta de salida]   (ver README.md) */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const AQUI = __dirname, RAIZ = path.resolve(AQUI, '../..');
const DATA = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data.json'), 'utf8'));
const J = Object.fromEntries(DATA.jugadores.map(j => [j.id, j]));
const STAT = {
  pts: ['pts_total', 'puntos', 'PTS'], rbd: ['rbd_total', 'rebotes', 'REB'], ast: ['ast_total', 'asistencias', 'AST'],
  stl: ['stl_total', 'robos', 'ROB'], blk: ['blk_total', 'tapones', 'TAP'], tres: ['tres_total', 'triples', '3P'],
  min: ['min_total', 'minutos', 'MIN'], partidos: ['partidos', 'partidos', 'PJ'], tov: ['tov_total', 'pérdidas', 'PER'], pf: ['pf_total', 'faltas', 'FP'],
};
const HIGH = { pts: 'pts', rbd: 'rbd', ast: 'ast', stl: 'stl', blk: 'blk', tres: 'tres_m' };
const err = m => { throw new Error(m); };
const jug = id => J[id] || err(`No existe el jugador «${id}» en data.json`);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
// data.json trae algún nombre sin tilde: aquí se corrige solo para la tarjeta.
const TILDES = { 'alex-abrines': 'Álex Abrines', 'raul-lopez': 'Raül López' };
// Cómo se llama a cada uno en los titulares («ADAY ADELANTA A HUGO»; Alejandro, 28-dic-2026). El resto, por el apellido.
const CORTO = {
  'hugo-gonzalez': 'Hugo', 'aday-mara': 'Aday', 'baba-miller': 'Baba', 'pau-gasol': 'Pau', 'marc-gasol': 'Marc',
  'willy-hernangomez': 'Willy', 'juancho-hernangomez': 'Juancho', 'ricky-rubio': 'Ricky', 'rudy-fernandez': 'Rudy',
  'raul-lopez': 'Raül', 'sergio-rodriguez': 'Sergio R.', 'fernando-martin': 'Fernando Martín', 'sergio-de-larrea': 'De Larrea',
};
const nombre = id => esc(TILDES[id] || jug(id).nombre), corto = id => CORTO[id] || nombre(id).split(' ').slice(1).join(' ') || nombre(id);
const b64 = f => `data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}`;
const cara = id => b64(path.join(RAIZ, 'img/players', id + '.jpg'));
// Foto grande: SIEMPRE de acción. Si no hay, se para y lo dice; nunca usa la cara por su cuenta.
function accion(id, spec) {
  const f = (spec.fotos || {})[id] || path.join(AQUI, 'fotos', id + '.jpg');
  if (fs.existsSync(f)) return b64(f);
  if ((spec.permitir_cara || []).includes(id)) return cara(id);
  err(`Falta la foto de acción de ${id}. Bájala de Drive (fotos_biblioteca/action, archivos «${id}_<equipo>_NN.jpg») y pásala en "fotos".`);
}
// Puestos con empates (1, 2, 2, 4) entre los españoles que han jugado.
function ranking(val) {
  const L = DATA.jugadores.filter(j => (j.partidos || 0) > 0 && (val(j) || 0) > 0).map(j => ({ id: j.id, v: val(j) })).sort((a, b) => b.v - a.v);
  L.forEach(x => { x.p = 1 + L.filter(y => y.v > x.v).length; });
  return L;
}
const FUENTES = [600, 700, 900].map(w => `@font-face{font-family:BC;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(AQUI, 'fuentes', `barlow-condensed-latin-${w}-normal.woff2`)).toString('base64')})}`).join('');
const CSS = `${FUENTES}*{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;position:relative;overflow:hidden;font-family:Inter,sans-serif;color:#f5f8ff;background:linear-gradient(200deg,#0e1f3b,#081226 45%,#04070f)}
body *{position:absolute;white-space:nowrap}span,b{position:static!important}
.ph{left:0;width:554px;object-fit:cover}.sh{left:0;width:554px}.pn{left:58px;font:900 50px/54px BC;letter-spacing:1px}.ps{left:58px;font-size:25px;color:#a9b6cc;letter-spacing:1px}.tri{left:22px;font-size:24px}
.bar{width:11px;height:37px;background:#ffc20e}.r{left:610px;width:1241px;height:75px}.me{background:#10233f;border-radius:0 8px 8px 0;border-left:7px solid #e63a2e}
.k{width:62px;text-align:center;font:700 44px/75px BC;color:#94a3bd}.r img{width:55px;height:55px;top:10px;border-radius:50%;object-fit:cover;object-position:50% 8%;border:2px solid #45597c;background:#fff}
.nm{font:600 46px/75px BC;letter-spacing:.5px}.va{right:20px;font:900 54px/75px BC}.ln{left:60px;right:0;bottom:0;height:2px;background:#1a2944}.g{font-size:23px;color:#64748f;letter-spacing:3px}
.row{left:110px;width:1701px;height:104px;border-radius:12px;background:#081325}.top{background:#10233f;border-left:9px solid #e63a2e;border-radius:0 12px 12px 0}
.c{left:148px;width:90px;height:90px;border-radius:50%;object-fit:cover;object-position:50% 8%;border:3px solid #17305a;background:#fff}
.n{left:270px;font:900 55px/52px BC;letter-spacing:1px}.s{left:270px;font-size:25px;line-height:30px;color:#94a3bd}.s b{font-weight:700}
.v{width:120px;text-align:center;font:900 68px/64px BC}.y{color:#ffc20e}.m{color:#5fd3ff}.z{color:#46536e}.mx{width:120px;text-align:center;color:#5fd3ff;font-weight:700;font-size:19px;letter-spacing:2px}
.h{width:120px;text-align:center;color:#94a3bd;font-size:23px;font-weight:500;letter-spacing:2px}`;
const marca = x => `<div style="left:${x}px;top:1000px;font:700 43px/48px BC;letter-spacing:2px;border-left:11px solid #ffc20e;padding-left:15px">ESPAÑOLES <span style="color:#e63a2e">NBA</span></div>`;
const hash = r => `<div style="right:${r}px;top:1003px;font:700 43px/48px BC;color:#ffc20e">#EspañolesNBA</div>`;
const raya = (x, y) => `<div style="left:${x}px;top:${y}px;width:111px;height:7px;background:#e63a2e"></div><div style="left:${x + 120}px;top:${y}px;width:41px;height:7px;background:#ffc20e"></div>`;
const linea = '<div style="left:554px;top:0;width:7px;height:1080px;background:#e63a2e"></div>';
const foto1 = (id, s, sub) => `<img class=ph style="top:0;height:1080px;object-position:50% 0" src="${accion(id, s)}"><div class=sh style="top:0;height:1080px;background:linear-gradient(#0000 62%,#04070ff5 94%)"></div>${linea}
<div style="left:50px;top:900px;font:900 76px/80px BC;letter-spacing:1px">${nombre(id).toUpperCase()}</div><div style="left:52px;top:978px;font-size:28px;color:#a9b6cc;letter-spacing:1px">${esc(sub || '')}</div>`;
const kicker = (t, y) => `<div class=bar style="left:610px;top:${y + 4}px"></div><div style="left:636px;top:${y}px;font:600 43px/48px BC;letter-spacing:5px;color:#ffc20e">${esc(t).toUpperCase()}</div>`;
function filas(L, yo, y0) {
  let y = y0, h = '', prev = null;
  for (const x of L) {
    if (prev && x.i > prev.i + 1) { h += `<div style="left:630px;top:${y - 6}px;color:#64748f;font-size:24px;letter-spacing:9px">...</div>`; y += 36; }
    const me = x.id === yo, o = me ? -7 : 0;
    h += `<div class="r ${me ? 'me' : ''}" style="top:${y}px"><div class=k style="left:${8 + o}px;${me ? 'color:#ffc20e' : ''}">${x.p}</div><img style="left:${84 + o}px;${me ? 'border-color:#e63a2e' : ''}" src="${cara(x.id)}"><div class=nm style="left:${158 + o}px">${nombre(x.id).toUpperCase()}</div><div class=va style="${me ? 'color:#ffc20e' : ''}">${fmt(x.v)}</div>${me ? '' : '<div class=ln></div>'}</div>`;
    y += 82; prev = x;
  }
  return { h, y };
}
const T = {
  adelantamiento(s) {
    const [campo, est, ab] = STAT[s.stat] || err(`Estadística no válida: ${s.stat}`), A = s.jugador, B = s.superado;
    const L = ranking(j => j[campo]).map((x, i) => ({ ...x, i }));
    let a = L.find(x => x.id === A), b = L.find(x => x.id === B);
    if (!a || !b) err('Uno de los dos no tiene esa estadística en data.json');
    if (a.v <= b.v) err(`En data.json ${A} (${a.v}) NO supera a ${B} (${b.v}): no publiques esta tarjeta`);
    if (s.valor != null && s.valor !== a.v) err(`El correo dice ${s.valor} y data.json ${a.v}: no cuadra`);
    const emp = L.filter(x => x.v === a.v && x.id !== A), arr = L.filter(x => x.v > a.v);
    const orden = [...arr, ...emp, a, ...L.filter(x => x.v < a.v)].map((x, i) => ({ ...x, i }));
    const ia = orden.findIndex(x => x.id === A), ib = orden.findIndex(x => x.id === B);
    const sel = [...new Set([0, ia - 2, ia - 1, ia, ib])].filter(i => i >= 0).sort((x, y) => x - y).map(i => orden[i]);
    const { h, y } = filas(sel, A, 352), sig = arr[arr.length - 1];
    const pie = s.pie ? s.pie : emp.length ? ['Empata', `a ${a.v}`, `con ${TILDES[emp[0].id] || jug(emp[0].id).nombre}`] : a.p === 10 ? ['Ya es', 'top-10', `español en ${est} en la NBA`] : sig ? ['Le faltan', `+${fmt(sig.v - a.v)} ${ab}`, `para alcanzar a ${TILDES[sig.id] || jug(sig.id).nombre}`] : ['Es el', '#1', 'español de la historia'];
    const p = (id, t, pos, txt, c, f) => `<img class=ph style="top:${t}px;height:540px;object-position:50% 0" src="${accion(id, s)}"><div class=sh style="top:${t}px;height:540px;background:linear-gradient(#0000 50%,#04070ff2 96%)"></div><div class=tri style="top:${t + 431}px;color:${c}">${f}</div><div class=pn style="top:${t + 418}px">${nombre(id).toUpperCase()}</div><div class=ps style="top:${t + 479}px">${txt} #${pos}</div>`;
    return p(A, 0, a.p, `${fmt(a.v)} ${ab} · ${emp.length ? 'EMPATA EN EL' : 'SUBE AL'}`, '#ffc20e', '▲') + p(B, 540, b.p, `${fmt(b.v)} ${ab} · BAJA AL`, '#94a3bd', '▼') + linea +
      kicker(`Ranking · ${est}`, 84) + `<div style="right:69px;top:78px;height:47px;padding:0 21px;border-radius:7px;background:#e63a2e;font:700 32px/47px BC;letter-spacing:2px">ADELANTAMIENTO</div>
<div style="left:610px;top:153px;font:900 72px/76px BC">${corto(A).toUpperCase()} ADELANTA A ${corto(B).toUpperCase()}</div><div style="left:610px;top:232px;font:600 40px/42px BC;color:#94a3bd">${nombre(A)} supera a ${nombre(B)} en ${est} en la NBA</div>${raya(610, 282)}
<div class=g style="left:628px;top:316px">#</div><div class=g style="left:768px;top:316px">JUGADOR</div><div class=g style="right:86px;top:316px">${est.toUpperCase()}</div>${h}
<div class=bar style="left:610px;top:${y + 30}px"></div><div style="left:636px;top:${y + 25}px;font-size:30px;line-height:46px;color:#a9b6cc;font-weight:500">${esc(pie[0])} <span style="font:900 42px/46px BC;color:#ffc20e">${esc(pie[1])}</span> ${esc(pie[2])}</div>${marca(610)}${hash(69)}`;
  },
  maximo(s) {
    const k = HIGH[s.stat] || err('Estadística no válida para máximos'), est = STAT[s.stat][1], A = s.jugador;
    const L = ranking(j => (j.game_highs || {})[k]), a = L.find(x => x.id === A) || err('Sin máximo en data.json');
    if (s.valor != null && s.valor !== a.v) err(`El correo dice ${s.valor} y data.json ${a.v}: no cuadra`);
    const orden = [...L.filter(x => x.v > a.v), a, ...L.filter(x => x.v <= a.v && x.id !== A)].map((x, i) => ({ ...x, i }));
    const ia = orden.findIndex(x => x.id === A), n = orden.length;
    let sel = ia < 5 ? [0, 1, 2, 3, 4, 5] : [0, ia - 2, ia - 1, ia, ia + 1, ia + 2];
    sel = sel.filter(i => i < n).map(i => orden[i]);
    const { h } = filas(sel, A, 384);
    return foto1(A, s, s.sub) + kicker(`Máximos de carrera · ${est}`, 84) + `<div style="left:610px;top:151px;font:900 94px/96px BC">${a.v} ${est.toUpperCase()}</div><div style="left:610px;top:248px;font-size:26px;color:#94a3bd">Récord individual de cada español · Temporada regular</div>${raya(610, 306)}
<div class=g style="left:628px;top:342px">#</div><div class=g style="left:768px;top:342px">JUGADOR</div><div class=g style="right:86px;top:342px">MÁXIMO</div>${h}${marca(610)}${hash(69)}`;
  },
  partido(s) {
    const C = (s.stats || err('Faltan stats')).filter(x => x[1]);
    const w = Math.min(190, Math.floor((1241 - 16 * (C.length - 1)) / C.length));
    return foto1(s.jugador, s, s.sub) + kicker(s.rotulo || 'El español de anoche', 150) + `<div style="left:610px;top:235px;font:900 92px/96px BC">${esc(s.titulo).toUpperCase()}</div>${raya(610, 355)}` +
      C.map((x, i) => `<div style="left:${610 + i * (w + 16)}px;top:410px;width:${w}px;height:190px;border-radius:10px;background:${i ? '#10233f' : '#e63a2e'}"><div style="left:0;right:0;top:22px;text-align:center;font:900 96px/96px BC;${x[2] ? 'color:#5fd3ff' : ''}">${esc(x[1])}</div><div style="left:0;right:0;top:132px;text-align:center;font-size:25px;letter-spacing:3px;color:${i ? '#94a3bd' : '#fff'}">${esc(x[0])}${x[2] ? ' · MÁX' : ''}</div></div>`).join('') +
      `<div style="left:610px;top:640px;font-size:34px;color:#a9b6cc">${esc(s.equipo)} · ${res(s.gana)} ${esc(s.rival)}</div>${marca(610)}${hash(69)}`;
  },
  resumen(s) {
    const X = [960, 1075, 1190, 1305, 1420, 1535], U = [16, 11, 7, 2, 2, 99], P = [...s.jugadores].sort((a, b) => b.stats[0] - a.stats[0]);
    if (P.length < 2 || P.length > 5) err('El resumen admite de 2 a 5 jugadores');
    const hayMax = P.some(p => (p.max || []).length), K = ['PTS', 'REB', 'AST', 'ROB', 'TAP', '3P'];
    return kicker(`Anoche · ${s.fecha}`, 84).replace(/left:610px/g, 'left:110px').replace(/left:636px/g, 'left:136px') + `<div style="left:110px;top:140px;font:900 124px/130px BC">ASÍ JUGARON LOS ESPAÑOLES</div>${raya(110, 278)}
<div class=h style="left:270px;top:330px;text-align:left">JUGADOR</div>${K.map((h, k) => `<div class=h style="left:${X[k] - 60}px;top:330px">${h}</div>`).join('')}<div class=h style="left:1640px;top:330px">FG%</div>` +
      P.map((p, i) => { const y = 374 + i * 114, [a, t] = p.fg;
        return `<div class="row ${i ? '' : 'top'}" style="top:${y}px"></div><img class=c style="top:${y + 7}px;${i ? '' : 'border-color:#e63a2e'}" src="${cara(p.id)}"><div class=n style="top:${y + 10}px">${nombre(p.id).toUpperCase()}</div><div class=s style="top:${y + 64}px">${esc(p.equipo)} · ${res(p.gana)} ${esc(p.rival)} · ${p.min} min</div>` +
          p.stats.map((v, k) => { const m = (p.max || []).includes(K[k]); return `<div class="v ${m ? 'm' : v >= U[k] ? 'y' : ''} ${v ? '' : 'z'}" style="left:${X[k] - 60}px;top:${y + (m ? 8 : 20)}px">${v || '–'}</div>${m ? `<div class=mx style="top:${y + 73}px;left:${X[k] - 60}px">MÁX</div>` : ''}`; }).join('') +
          `<div class="v ${a ? '' : 'z'}" style="font-size:60px;line-height:58px;left:1640px;top:${y + 10}px">${a ? (100 * a / t).toFixed(1).replace('.', ',').replace(',0', '') : '–'}</div><div style="left:1640px;top:${y + 72}px;width:120px;text-align:center;color:#94a3bd;font-size:22px">${a}/${t}</div>`; }).join('') +
      marca(110) + `<div style="left:470px;top:1010px;font-size:25px;color:#94a3bd">${hayMax ? '<span class=m style="font-weight:700">MÁX</span>&nbsp; Máximo de su carrera' : ''}${s.sin_jugar ? `${hayMax ? ' · ' : ''}Sin jugar: ${esc(s.sin_jugar)}` : ''}</div>` + hash(110);
  },
};
const res = g => g ? '<b style="color:#2ecc71">Victoria</b>' : '<b style="color:#e63a2e">Derrota</b>';
(async () => {
  const spec = JSON.parse(fs.readFileSync(process.argv[2] || err('Falta el spec.json'), 'utf8')), out = process.argv[3] || '.';
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); let mal = 0;
  for (const s of spec) {
    try {
      if (!/^[\w-]+\.jpg$/.test(s.archivo || '')) err('"archivo" debe ser un nombre .jpg');
      await p.setContent(`<!doctype html><meta charset=utf8><style>${CSS}</style>${(T[s.tipo] || err(`Tipo no válido: ${s.tipo}`))(s)}`);
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
      await p.screenshot({ path: path.join(out, s.archivo), type: 'jpeg', quality: 90 }); console.log('OK   ', s.archivo);
    } catch (e) { mal++; console.error('ERROR', s.archivo || '?', '-', e.message); }
  }
  await b.close(); process.exit(mal ? 1 : 0);
})();
