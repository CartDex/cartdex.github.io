// Historial de precios: guarda un archivo por día (rama «historial») y genera web/datos/hist/NN.json para la app.
// Uso: node historial.js <carpeta con los días>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url)), DIAS = process.argv[2] || path.join(RAIZ, 'historial'), SALIDA = path.join(RAIZ, 'web/datos/hist');
const TROZOS = 100, DIARIOS = 120; // los últimos 120 días enteros; más atrás, uno por semana

const d = JSON.parse(fs.readFileSync(path.join(RAIZ, 'web/datos/cartas.json'), 'utf8')), hoy = d.fecha.slice(0, 10);
if (!/^\d{4}-\d\d-\d\d$/.test(hoy)) throw new Error('Fecha de precios no válida: ' + d.fecha);
fs.mkdirSync(DIAS, { recursive: true });
// Cartas y producto sellado (los números de Cardmarket no se repiten entre ellos). Mismo precio que enseña la app: tendencia, o media de 30 días, o el más bajo. En céntimos.
fs.writeFileSync(path.join(DIAS, hoy + '.json'), JSON.stringify(Object.fromEntries([...(d.sell || []).map(s => [s[0], Math.round((s[5] || 0) * 100)]), ...d.cartas.map(c => [c[0], Math.round((c[4] || c[7] || c[5]) * 100)])].filter(x => x[1] > 0))));

const todos = fs.readdirSync(DIAS).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().map(f => f.slice(0, 10));
const dias = todos.filter((f, i) => i >= todos.length - DIARIOS || i === 0 || Math.floor(Date.parse(f) / 6048e5) !== Math.floor(Date.parse(todos[i - 1]) / 6048e5));
// Precios de hace una semana, para el resumen semanal: el día guardado más cercano, entre 6 y 9 días atrás
const hace = f => Math.round((Date.parse(hoy) - Date.parse(f)) / 864e5), sem = todos.filter(f => hace(f) >= 6 && hace(f) <= 9).sort((a, b) => Math.abs(hace(a) - 7) - Math.abs(hace(b) - 7))[0], SEM = path.join(RAIZ, 'web/datos/semana.json');
if (sem) fs.writeFileSync(SEM, `{"f":"${sem}","p":${fs.readFileSync(path.join(DIAS, sem + '.json'), 'utf8')}}`); else fs.rmSync(SEM, { force: true });
const trozos = Array.from({ length: TROZOS }, () => ({ f: dias, p: {} }));
dias.forEach((f, i) => {
  for (const [id, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(DIAS, f + '.json'), 'utf8')))) (trozos[id % TROZOS].p[id] ??= Array(dias.length).fill(0))[i] = v;
});
fs.rmSync(SALIDA, { recursive: true, force: true }); fs.mkdirSync(SALIDA, { recursive: true });
trozos.forEach((t, i) => fs.writeFileSync(path.join(SALIDA, i + '.json'), JSON.stringify(t)));

/* Lo mismo con TCGplayer, en céntimos de dólar. Se guarda por producto suyo ([normal, foil]) y aquí se pasa a los números de Cardmarket, que son los de la app */
const UD = path.join(DIAS, 'usd'), UJ = path.join(RAIZ, 'web/datos/usd.json'), UH = path.join(RAIZ, 'web/datos/hist-usd'), USEM = path.join(RAIZ, 'web/datos/semana-usd.json');
fs.mkdirSync(UD, { recursive: true }); fs.copyFileSync(path.join(RAIZ, '.usd.json'), path.join(UD, hoy + '.json'));
const ut = fs.readdirSync(UD).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().map(f => f.slice(0, 10)), ud = ut.filter((f, i) => i >= ut.length - DIARIOS || i === 0 || Math.floor(Date.parse(f) / 6048e5) !== Math.floor(Date.parse(ut[i - 1]) / 6048e5));
const u = JSON.parse(fs.readFileSync(UJ, 'utf8')), diasU = ud.map(f => JSON.parse(fs.readFileSync(path.join(UD, f + '.json'), 'utf8'))), serie = x => diasU.map(q => q[x[4]]?.[x[5] === 'F' ? 1 : 0] || 0);
const media = (s, n) => { const l = s.filter((v, i) => v && hace(ud[i]) < n); return l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) / 100 : 0; }, ut7 = Array.from({ length: TROZOS }, () => ({ f: ud, p: {} }));
const is = ud.map((f, i) => [Math.abs(hace(f) - 7), i]).filter(([n]) => n <= 2).sort((a, b) => a[0] - b[0])[0]?.[1], usem = {};
for (const l of [u.c, u.s]) for (const [id, x] of Object.entries(l)) { const s = serie(x); x[2] = media(s, 7); x[3] = media(s, 30); ut7[Math.abs(id) % TROZOS].p[id] = s; if (is != null && s[is]) usem[id] = s[is]; }
fs.writeFileSync(UJ, JSON.stringify({ f: hoy, ...u })); if (is != null) fs.writeFileSync(USEM, `{"f":"${ud[is]}","p":${JSON.stringify(usem)}}`); else fs.rmSync(USEM, { force: true });
fs.rmSync(UH, { recursive: true, force: true }); fs.mkdirSync(UH, { recursive: true }); ut7.forEach((t, i) => fs.writeFileSync(path.join(UH, i + '.json'), JSON.stringify(t)));
console.log(`${ut.length} días en dólares`);
console.log(`${hoy}: ${todos.length} días guardados, ${dias.length} en la gráfica`);
