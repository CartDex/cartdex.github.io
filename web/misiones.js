// Misiones semanales: tres por semana, iguales para todo el mundo. El avance sale de lo que ya se guarda; solo se apunta cuáles se cumplieron
import { huella, diaDe } from './reto.js';
import { BANNERS, MARCOS } from './adornos.js';
export function lunes(d = new Date()) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
export const leerSemanas = l => Object.fromEntries(Object.entries(l && typeof l === 'object' ? l : {}).filter(([f, v]) => /^\d{4}-\d\d-\d\d$/.test(f) && Number.isInteger(v) && v > 0 && v < 8).sort().slice(-400));
export const cumplidas = s => Object.values(s || {}).reduce((n, v) => n + (v & 1) + (v >> 1 & 1) + (v >> 2 & 1), 0);
const cartas = (m, t) => m.carteras.reduce((s, c) => s + c.cartas.reduce((k, y) => k + (y.alta >= t ? y.n : 0), 0), 0);
// [icono, texto, meta, cuánto llevas desde el lunes, a dónde lleva]
const GRUPOS = [
  [['coleccion', 'Añade 3 cartas nuevas a tu portafolio', 3, cartas, 'escanear'], ['coleccion', 'Añade 10 cartas nuevas a tu portafolio', 10, cartas, 'escanear']],
  [['combate', 'Juega 2 partidas', 2, (m, t) => m.partidas.filter(p => p.f >= t).length, 'combate'], ['combate', 'Gana 1 partida', 1, (m, t) => m.partidas.filter(p => p.f >= t && p.g).length, 'combate']],
  [['buscar', 'Haz el reto diario 3 días', 3, (m, t) => Object.keys(m.retos).filter(f => f >= diaDe(new Date(t))).length, 'reto'], ['mazos', 'Guarda o mejora un mazo', 1, (m, t) => m.mazos.filter(z => z.f >= t).length, 'mazos']]
];
const PREMIOS = [[5, 'Título «Tripulante Constante»'], [10, `Marco «${MARCOS.timon[0]}»`], [20, `Banner «${BANNERS.brujula[0]}»`], [25, 'Título «Navegante Incansable»'], [75, 'Título «Alma de la Tripulación»']];
export function semana(mis, ahora = new Date()) {
  const l = lunes(ahora), f = diaDe(l), ya = mis.semanas?.[f] || 0, t = l.getTime();
  const m = GRUPOS.map((g, i) => { const [ico, texto, meta, cuanto, ir] = g[huella(`${f}|${i}`) % g.length], n = Math.min(meta, cuanto(mis, t)); return { ico, texto, meta, ir, n: ya >> i & 1 ? meta : n, ok: !!(ya >> i & 1) || n >= meta }; });
  const fin = new Date(l); fin.setDate(fin.getDate() + 7); return { f, m, quedan: Math.max(1, Math.round((fin - new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())) / 864e5)) };
}
// Apunta las que se acaban de cumplir y dice cuántas son
export function apuntar(mis, ahora) {
  const s = semana(mis, ahora), antes = mis.semanas[s.f] || 0, v = s.m.reduce((n, x, i) => n | (x.ok ? 1 << i : 0), antes); if (v === antes) return 0;
  mis.semanas[s.f] = v; return cumplidas({ a: v }) - cumplidas({ a: antes });
}
export function tarjeta({ esc, ico, mis }) {
  const s = semana(mis), n = cumplidas(mis.semanas), sig = PREMIOS.find(p => p[0] > n), hechas = s.m.filter(x => x.ok).length;
  return `<section class="p-c p-mi"><div class="p-t">${ico('estrella')}<h2>Misiones de la semana</h2><small class="suave">${s.quedan === 1 ? 'Acaban hoy' : `Quedan ${s.quedan} días`}</small></div>${s.m.map(x => `<button class="mision${x.ok ? ' ok' : ''}" ${x.ir === 'combate' ? 'data-zona="combate"' : `data-pir="${x.ir}"`}><span class="p-o ${x.ok ? 've' : 'na'}">${ico(x.ok ? 'ok' : x.ico)}</span><span><b>${esc(x.texto)}</b><span class="barra"><i style="width:${x.n / x.meta * 100}%"></i></span></span><small>${x.n} / ${x.meta}</small></button>`).join('')}
    <p class="suave mini">${hechas === 3 ? '¡Las tres hechas! El lunes hay otras. ' : ''}${sig ? `Próximo premio: ${esc(sig[1])}, te faltan ${sig[0] - n}.` : 'Tienes todos los premios de las misiones.'}</p></section>`;
}
