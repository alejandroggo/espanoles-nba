// SEO generado desde data.json:
//  1. sitemap.xml con todas las páginas públicas y una ficha por jugador.
//  2. Datos estructurados (JSON-LD ProfilePage + Person) en cada jugador-<id>.html,
//     para que Google entienda que la página es el perfil de ese jugador.
// Es idempotente: se puede lanzar las veces que haga falta.
// Uso: tras añadir una página o un jugador nuevo, ejecuta  node tools/gen-seo.mjs
import fs from 'fs';

const ROOT = new URL('..', import.meta.url).pathname;
const BASE = 'https://espanoles-nba.alejandroggo.com/';
const NAME_FIX = {
  'Alex Abrines': 'Álex Abrines',
  'Raül Lopez': 'Raül López',
  'Juan Nuñez': 'Juan Núñez',
  'Sergio De Larrea': 'Sergio de Larrea',
};

// Páginas de sección, en el orden del sitemap, con su prioridad.
// Fuera a propósito: 404.html y jugador.html (ficha dinámica ?id=, duplica las estáticas).
const PAGES = [
  ['', '1.0'], ['jugadores.html', '0.9'], ['draft.html', '0.8'], ['debut.html', '0.8'],
  ['marcas.html', '0.8'], ['ranking.html', '0.8'], ['temporadas.html', '0.8'],
  ['career-highs.html', '0.7'], ['transacciones.html', '0.7'], ['premios.html', '0.8'],
  ['salarios.html', '0.8'], ['summer-league.html', '0.6'], ['dorsales.html', '0.7'],
  ['linea-temporal.html', '0.8'], ['por-equipo.html', '0.8'], ['comparador.html', '0.8'],
  ['parejas.html', '0.8'], ['cara-a-cara.html', '0.8'], ['graficos.html', '0.8'],
  ['efemerides.html', '0.8'], ['quinteto.html', '0.7'], ['test.html', '0.6'],
  ['preguntas.html', '0.6'],
];

const data = JSON.parse(fs.readFileSync(ROOT + 'data.json', 'utf8'));
const hoy = String(data.actualizado || new Date().toISOString()).slice(0, 10);

const MESES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, sept: 9, oct: 10, nov: 11, dic: 12 };
function isoFecha(txt) { // "6 jul 1980" -> "1980-07-06"
  const m = /^(\d{1,2})\s+([a-zé]+)\.?\s+(\d{4})$/i.exec(String(txt || '').trim());
  if (!m || !MESES[m[2].toLowerCase()]) return null;
  return `${m[3]}-${String(MESES[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}
const exists = p => fs.existsSync(ROOT + p);

// 1 · sitemap.xml
const missing = PAGES.filter(([p]) => p && !exists(p)).map(([p]) => p);
if (missing.length) throw new Error('Faltan páginas del sitemap: ' + missing.join(', '));
const urls = PAGES.map(([p, pr]) => [p, pr]);
const fichas = [];
for (const j of data.jugadores || []) {
  const f = `jugador-${j.id}.html`;
  if (exists(f)) { urls.push([f, '0.6']); fichas.push([j, f]); }
}
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(([p, pr]) => `  <url><loc>${BASE}${p}</loc><lastmod>${hoy}</lastmod><priority>${pr}</priority></url>`).join('\n') +
  '\n</urlset>\n';
fs.writeFileSync(ROOT + 'sitemap.xml', xml);

// 2 · JSON-LD en cada ficha
const LD_RE = /\n?<script type="application\/ld\+json" id="ld-jugador">[\s\S]*?<\/script>/;
let ld = 0;
for (const [j, f] of fichas) {
  const name = NAME_FIX[j.nombre] || j.nombre;
  const url = BASE + f;
  const img = exists(`img/og/${j.id}.jpg`) ? `img/og/${j.id}.jpg` : (exists(`img/players/${j.id}.jpg`) ? `img/players/${j.id}.jpg` : null);
  const person = {
    '@type': 'Person',
    name,
    url,
    nationality: { '@type': 'Country', name: 'España' },
    jobTitle: 'Jugador de baloncesto',
  };
  const nac = isoFecha(j.nacimiento_fecha);
  if (nac) person.birthDate = nac;
  if (img) person.image = BASE + img;
  if (j.bref_id) person.sameAs = [`https://www.basketball-reference.com/players/${j.bref_id[0]}/${j.bref_id}.html`];
  const obj = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url,
    inLanguage: 'es',
    isPartOf: { '@type': 'WebSite', name: 'Españoles en la NBA', url: BASE },
    mainEntity: person,
  };
  const tag = `\n<script type="application/ld+json" id="ld-jugador">\n${JSON.stringify(obj).replace(/</g, '\\u003c')}\n</script>`;
  let html = fs.readFileSync(ROOT + f, 'utf8');
  html = html.replace(LD_RE, '');
  if (!html.includes('</head>')) continue;
  html = html.replace('</head>', tag.slice(1) + '\n</head>');
  fs.writeFileSync(ROOT + f, html);
  ld++;
}
console.log(`sitemap: ${urls.length} URLs (lastmod ${hoy}) · JSON-LD en ${ld} fichas`);
