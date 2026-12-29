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
console.log(`${hoy}: ${todos.length} días guardados, ${dias.length} en la gráfica`);
