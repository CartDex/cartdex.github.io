// Cuentas de «Qué me compro», probabilidades, diario y cambios del meta. Sin pantalla.
import { ideal, liderVale, contar, resumen } from './simulador.js';

/* ---------- Qué me compro ---------- */
// Lo que falta para un mazo, comprando primero lo más barato hasta agotar el presupuesto
function compraMazo(lider, mazo, tengo, bolsa, precio) {
  const falta = [], compra = []; let n = 0, total = 0; const pl = tengo.get(lider) ? 0 : precio(lider);
  for (const [c, k] of mazo) { const x = Math.max(0, k - (tengo.get(c) || 0)); n += k - x; if (x) falta.push([c, x, precio(c)]); }
  const entero = falta.every(x => x[2] > 0) && (pl > 0 || tengo.get(lider)) ? falta.reduce((s, x) => s + x[1] * x[2], pl) : null, ya = n;
  if (!tengo.get(lider)) { if (!(pl > 0) || pl > bolsa) return { lider, ya, n, compra: [], total: 0, entero, sinLider: true }; total = pl; compra.push([lider, 1, pl]); }
  for (const [c, k, p] of falta.filter(x => x[2] > 0).sort((a, b) => a[2] - b[2])) { const q = Math.min(k, Math.floor((bolsa - total + 1e-9) / p)); if (q < 1) continue; compra.push([c, q, p]); total += q * p; n += q; }
  return { lider, ya, n, compra, total, entero };
}
export function comprar(D, { tengo, bolsa, precio, estandar = true }) {
  const uso = new Map((D.meta?.mazos || []).map(m => [m.l, m.n / D.meta.total])), mazos = [];
  for (const l of new Set([...uso.keys(), ...Object.keys(D.viejos || {})])) { if (!D.cartas[l] || estandar && !liderVale(D, l)) continue; const t = ideal(D, l, estandar); if (!t || contar(t) < 50) continue; mazos.push({ ...compraMazo(l, t, tengo, bolsa, precio), uso: uso.get(l) || 0, mazo: t }); }
  // Los que más se juegan tienen algo de ventaja: hasta 8 cartas
  const nota = m => m.n + 8 * Math.min(1, m.uso / .03); mazos.sort((a, b) => !!a.sinLider - !!b.sinLider || nota(b) - nota(a) || a.total - b.total);
  // Cartas que sirven para varios de los 12 mazos más jugados: cada copia vale según cuánto se juegan los mazos que la necesitan
  const top = mazos.filter(m => m.uso).sort((a, b) => b.uso - a.uso).slice(0, 12), copias = [];
  for (const c of new Set(top.flatMap(m => [...m.mazo.keys()]))) {
    const p = precio(c), en = top.filter(m => m.mazo.has(c)); if (!(p > 0) || en.length < 2) continue;
    for (let j = (tengo.get(c) || 0) + 1; j <= 4; j++) { const q = en.filter(m => m.mazo.get(c) >= j); if (q.length < 2) break; copias.push({ c, p, en: en.map(m => m.lider), v: q.reduce((s, m) => s + m.uso, 0) / Math.max(p, .1), j }); }
  }
  copias.sort((a, b) => b.v - a.v || a.j - b.j); const varias = new Map(); let gasto = 0;
  for (const x of copias) { if (gasto + x.p > bolsa + 1e-9) continue; const y = varias.get(x.c) || { c: x.c, k: 0, p: x.p, en: x.en }; if (y.k !== x.j - 1 - (tengo.get(x.c) || 0)) continue; y.k++; varias.set(x.c, y); gasto += x.p; }
  return { mazos, varias: [...varias.values()].sort((a, b) => b.en.length - a.en.length || b.k * b.p - a.k * a.p), gasto };
}

/* ---------- Probabilidades ---------- */
// Probabilidad de no ver ninguna de las k copias en m cartas de un mazo de n
export function ninguna(n, k, m) { let p = 1; for (let i = 0; i < m; i++) p *= Math.max(0, n - k - i) / (n - i); return p; }
// Quien empieza no roba en su primer turno. Con mulligan se cambia la mano entera una vez si no ha salido.
export function salir(n, k, turno, primero) {
  const robos = Math.max(0, Math.min(n - 5, turno - (primero ? 1 : 0))), a = ninguna(n, k, 5);
  return { mano: 1 - a, mulligan: 1 - a * a, turno: 1 - ninguna(n, k, 5 + robos), ambos: 1 - a * ninguna(n, k, 5 + robos) };
}

/* ---------- Diario ---------- */
export function cuentas(l) {
  const g = x => ({ g: x.filter(p => p.g).length, n: x.length }), por = k => [...l.reduce((m, p) => m.set(p[k], [...(m.get(p[k]) || []), p]), new Map())].map(([c, x]) => [c, g(x), x]).sort((a, b) => b[1].n - a[1].n);
  return { todo: g(l), primero: g(l.filter(p => p.p === 1)), segundo: g(l.filter(p => p.p === 2)), mazos: por('m'), rivales: por('r') };
}

/* ---------- Qué sube y qué baja ---------- */
export function cambiosMeta(M, dias = 14) {
  const t = Object.values(M.t || {}); if (!t.length) return null; const fin = Math.max(...t.map(x => Date.parse(x.f))), hace = x => (fin - Date.parse(x.f)) / 864e5, A = t.filter(x => hace(x) < dias), B = t.filter(x => hace(x) >= dias && hace(x) < dias * 2);
  if (!A.length || !B.length) return null;
  const suma = (l, de, total) => { const m = {}; let n = 0; for (const x of l) { n += x[total]; for (const k in x[de]) m[k] = (m[k] || 0) + (Array.isArray(x[de][k]) ? x[de][k][0] : x[de][k]); } return { m, n }; };
  const antesK = t.filter(x => x.k && hace(x) >= dias && hace(x) < 60), dif = (de, total, min, B2 = B) => { const a = suma(A, de, total), b = suma(B2, de, total); if (!a.n || !b.n) return []; return [...new Set([...Object.keys(a.m), ...Object.keys(b.m)])].map(k => { const x = (a.m[k] || 0) / a.n * 100, y = (b.m[k] || 0) / b.n * 100; return { k, antes: y, ahora: x, d: x - y }; }).filter(x => Math.abs(x.d) >= min).sort((x, y) => y.d - x.d); };
  return { desde: A.map(x => x.f).sort()[0], hasta: new Date(fin).toISOString().slice(0, 10), torneos: [A.length, B.length], lideres: dif('l', 'n', .5), cartas: dif('c', 'k', 3, antesK), conListas: [A.filter(x => x.k).length, antesK.length], antes: antesK.map(x => x.f).sort().at(-1) || '' };
}

/* ---------- Cruces ---------- */
export function rivales(M, D, l) {
  return (D.meta?.mazos || []).filter(m => m.l !== l).slice(0, 14).map(m => { const [g, p] = M.cruces?.[l]?.[m.l] || [0, 0]; return { l: m.l, uso: m.n / D.meta.total * 100, g, n: g + p }; });
}
// Cómo es el mazo de un rival, en palabras
export function retrato(D, l) {
  const t = ideal(D, l); if (!t) return null; let s = 0, k = 0; const con = w => [...t].reduce((q, [n, x]) => q + (D.cartas[n]?.[7].includes(w) ? x : 0), 0); for (const [n, q] of t) { s += D.cartas[n][2] * q; k += q; }
  const m = s / k, r = resumen(D, t), f = [];
  f.push(m <= 3 ? 'Es un mazo barato: sale rápido, así que guarda counters para los primeros turnos.' : m >= 4.4 ? 'Es un mazo caro: tarda en arrancar, conviene presionar pronto.' : 'Tiene un coste medio normal: ni muy rápido ni muy lento.');
  if (con('b') >= 8) f.push(`Lleva ${con('b')} cartas que bloquean: guarda las que quitan o giran personajes.`); if (con('k') >= 12) f.push(`Lleva ${con('k')} cartas que quitan personajes: no lo apuestes todo a uno solo.`);
  if (con('r') >= 6) f.push(`${con('r')} de sus cartas pueden atacar el turno que entran: no te confíes con pocas vidas.`); if (r.c2 >= 14) f.push(`Defiende bien (${r.c2} counters de 2000): ataca con poder de sobra.`); else if (r.c2 <= 6) f.push(`Defiende poco en mano (${r.c2} counters de 2000): aguanta mal muchos ataques seguidos.`);
  const clave = [...t.keys()].filter(n => D.cartas[n][1] === 'C').sort((a, b) => D.cartas[b][2] - D.cartas[a][2]).slice(0, 5);
  return { f, clave };
}

/* ---------- Enlace de un portafolio ---------- */
const b64 = u => btoa(Array.from(u, x => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const pasa = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
export const textoAEnlace = async t => b64(await pasa(new TextEncoder().encode(t), new CompressionStream('deflate-raw')));
export async function empaquetar(nombre, l) { // l = [[id, copias, estado], ...]; no lleva lo que pagaste
  let ant = 0; const t = [...l].sort((a, b) => a[0] - b[0]).map(([id, n, e]) => { const d = id - ant; ant = id; return d.toString(36) + (n > 1 || e ? '.' + n.toString(36) : '') + (e ? '.' + e : ''); }).join(',');
  return b64(await pasa(new TextEncoder().encode(`${new Date().toISOString().slice(0, 10)}\n${nombre}\n${t}`), new CompressionStream('deflate-raw')));
}
export async function enlaceATexto(s) {
  if (s.length > 60000) throw new Error('largo'); const u = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  // Tope al descomprimir: un enlace malicioso no puede llenar la memoria
  const R = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), p = []; let n = 0; for (;;) { const { done, value } = await R.read(); if (done) break; n += value.length; if (n > 5e5) { R.cancel(); throw new Error('largo'); } p.push(value); }
  return new TextDecoder().decode(await new Blob(p).arrayBuffer());
}
export async function desempaquetar(s) {
  const [f, nombre, t] = (await enlaceATexto(s)).split('\n'); let ant = 0;
  return { f: /^\d{4}-\d\d-\d\d$/.test(f) ? f : '', nombre: String(nombre || '').slice(0, 40), l: (t || '').split(',').filter(Boolean).slice(0, 10000).map(x => { const [d, k, e] = x.split('.'); ant += parseInt(d, 36); return [ant, Math.max(1, Math.min(9999, parseInt(k || '1', 36) || 1)), e || '']; }).filter(x => Number.isInteger(x[0])) };
}
