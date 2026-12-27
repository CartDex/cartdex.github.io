// Motor de mazos (sin pantalla): reglas de construcción y simulador con las cartas que tienes.
// Una carta de reglas es [colores, clase, coste o vida, poder/1000, counter/1000, tipos, tipos que nombra, etiquetas, bloque, límite del líder]
export const COLOR = { R: 'Rojo', G: 'Verde', B: 'Azul', P: 'Morado', K: 'Negro', Y: 'Amarillo' };
const COL = 0, CLASE = 1, COSTE = 2, PODER = 3, COUNTER = 4, TIPOS = 5, NOMBRA = 6, MARCAS = 7, BLOQUE = 8, LIMITE = 9;
export const ESTILOS = {
  equilibrado: ['Equilibrado', [8, 10, 9, 8, 6, 6, 3]],
  agresivo: ['Agresivo', [12, 12, 10, 8, 4, 3, 1]],
  control: ['Control', [6, 8, 8, 8, 8, 7, 5]]
};
const tramo = c => c <= 1 ? 0 : c <= 5 ? c - 1 : c <= 7 ? 5 : 6;
// Estándar: entran los 4 bloques más nuevos; cada 1 de abril sale uno (desde abril de 2026 valen del 2 en adelante)
export const bloqueMinimo = (h = new Date()) => h.getFullYear() - 2024 - (h.getMonth() < 3 ? 1 : 0);
export const maximo = (D, n) => D.cartas[n]?.[MARCAS].includes('i') ? 50 : D.veto?.una.includes(n) ? 1 : 4;

// Por qué una carta no puede ir en el mazo de ese líder ('' = sí puede)
export function pega(D, lider, n, estandar = true, min = bloqueMinimo()) {
  const L = D.cartas[lider], c = D.cartas[n]; if (!L || !c || c[CLASE] === 'L') return 'no va en el mazo';
  if ([...c[COL]].some(x => !L[COL].includes(x))) return 'otro color';
  if (D.veto?.no.includes(n)) return 'prohibida';
  if (D.veto?.pares.some(p => p.includes(n) && p.includes(lider))) return 'prohibida con este líder';
  const m = L[LIMITE]; if (m && (m.tipo != null && !c[TIPOS].includes(m.tipo) || m.evento && c[CLASE] === 'E' && c[COSTE] >= m.evento || m.coste && c[COSTE] >= m.coste)) return 'no la permite el líder';
  if (estandar && c[BLOQUE] && c[BLOQUE] < min) return 'fuera de Estándar';
  return '';
}
export const liderVale = (D, l, estandar = true, min = bloqueMinimo()) => !D.veto?.no.includes(l) && !(estandar && D.cartas[l]?.[BLOQUE] && D.cartas[l][BLOQUE] < min);

// Lo bien que encaja cada carta con el líder: lo que juega la gente, los tipos y lo que hace
function puntuar(D, lider, estilo) {
  const L = D.cartas[lider], m = D.meta?.mazos.find(x => x.l === lider), fuerte = new Set(L[NOMBRA]), suyos = new Set(L[TIPOS]);
  const fama = {}; for (const x of D.meta?.mazos || []) if (x.nl >= 3) for (const c in x.uso) fama[c] = Math.max(fama[c] || 0, x.uso[c][0] / 100);
  return n => {
    const c = D.cartas[n], k = c[MARCAS], tiene = x => k.includes(x), u = m?.uso[n]; let p = 0;
    if (u) p += u[0] / 100 * 7 * Math.min(1, m.nl / 3); p += (fama[n] || 0) * 1.4;
    if (c[TIPOS].some(t => fuerte.has(t))) p += 2.6; else if (c[TIPOS].some(t => suyos.has(t))) p += fuerte.size ? .9 : 1.7;
    if (c[NOMBRA].length) p += c[NOMBRA].some(t => suyos.has(t) || fuerte.has(t)) ? 1 : -1.6;
    p += c[COUNTER] === 2 ? 1.2 : c[COUNTER] ? .6 : 0;
    p += (tiene('b') ? .5 : 0) + (tiene('r') ? .4 : 0) + (tiene('m') ? .8 : 0) + (tiene('d') ? .5 : 0) + (tiene('k') ? .9 : 0) + (tiene('t') ? .15 : 0);
    if (c[CLASE] === 'E') p += tiene('c') ? .7 : -.2; if (c[CLASE] === 'S') p -= .2;
    if (c[CLASE] === 'C') p += Math.max(-1, Math.min(1, (c[PODER] - c[COSTE] - 1) * .25));
    if (estilo === 'agresivo') p += (c[COSTE] <= 4 ? .8 : 0) + (tiene('r') ? 1.2 : 0) - (c[COSTE] >= 7 ? 1.5 : 0);
    if (estilo === 'control') p += (tiene('k') ? 1.2 : 0) + (tiene('b') ? .7 : 0) + (tiene('d') ? .4 : 0) + (c[COSTE] >= 7 ? .7 : 0);
    return p;
  };
}
function elegir(D, lider, copias, estilo, inicio, precio) {
  const nota = puntuar(D, lider, estilo), meta = ESTILOS[estilo][1], pool = [...copias.keys()], base = new Map(pool.map(n => [n, nota(n)]));
  const pasada = extra => {
    const mazo = new Map(inicio), curva = Array(7).fill(0); let t = 0, ev = 0, es = 0;
    const cuenta = (n, k) => { const c = D.cartas[n]; curva[tramo(c[COSTE])] += k; t += k; if (c[CLASE] === 'E') ev += k; if (c[CLASE] === 'S') es += k; };
    for (const [n, k] of mazo) cuenta(n, k);
    const quedan = new Set(pool.filter(n => copias.get(n) > (mazo.get(n) || 0)));
    while (t < 50 && quedan.size) {
      let mejor = null, v = -Infinity;
      for (const n of quedan) {
        const c = D.cartas[n], b = tramo(c[COSTE]); if (D.veto?.pares.some(p => p.includes(n) && p.some(x => x !== n && mazo.has(x)))) { quedan.delete(n); continue; }
        const x = base.get(n) + (extra?.(c) || 0) - Math.max(0, curva[b] + 1 - meta[b]) * .4 - (c[CLASE] === 'E' ? Math.max(0, ev - 9) * .6 : 0) - (c[CLASE] === 'S' ? Math.max(0, es - 1) * 1 : 0) + Math.min(copias.get(n), 4) * .12 - (precio ? Math.min(3, Math.log1p(precio(n)) * .8) : 0);
        if (x > v) { v = x; mejor = n; }
      }
      if (!mejor) break; quedan.delete(mejor);
      const k = Math.min(copias.get(mejor) - (mazo.get(mejor) || 0), 50 - t, 4); mazo.set(mejor, (mazo.get(mejor) || 0) + k); cuenta(mejor, k);
    }
    return mazo;
  };
  // Segunda vuelta: se premian los tipos que más han salido en la primera
  const uno = pasada(), peso = new Map(); let total = 0;
  for (const [n, k] of uno) { total += k; for (const t of D.cartas[n][TIPOS]) peso.set(t, (peso.get(t) || 0) + k); }
  return pasada(c => Math.max(0, ...c[TIPOS].map(t => (peso.get(t) || 0) / (total || 1))) * 1.3 + (c[NOMBRA].length ? Math.max(0, ...c[NOMBRA].map(t => (peso.get(t) || 0) / (total || 1))) * 1.2 : 0));
}
export const contar = m => [...m.values()].reduce((s, n) => s + n, 0);

// tengo: Map(código -> copias). Devuelve el mazo con tus cartas y, si no llega a 50, con qué completarlo.
export function armar(D, { lider, tengo, estilo = 'equilibrado', estandar = true, completar = false, precio = () => 0 }) {
  const copias = new Map(); for (const [n, k] of tengo) if (k > 0 && !pega(D, lider, n, estandar)) copias.set(n, Math.min(k, maximo(D, n)));
  const mazo = elegir(D, lider, copias, estilo, []), n = contar(mazo), faltan = new Map();
  if (completar && n < 50) {
    const todas = new Map(); for (const c in D.cartas) { const p = precio(c); if (p > 0 && !pega(D, lider, c, estandar)) todas.set(c, maximo(D, c) > 4 ? 4 : maximo(D, c)); }
    for (const [c, k] of elegir(D, lider, todas, estilo, mazo, precio)) { const x = k - (mazo.get(c) || 0); if (x > 0) faltan.set(c, x); }
  }
  return { lider, mazo, n, faltan };
}
// Compara una lista con lo que tienes: copias que tienes de cada carta
export const cubrir = (lista, tengo) => { let n = 0; for (const [c, k] of lista) n += Math.min(k, tengo.get(c) || 0); return n; };
export function resumen(D, lista) {
  const curva = Array(11).fill(0), r = { curva, c2: 0, c1: 0, C: 0, E: 0, S: 0, n: 0 };
  for (const [n, k] of lista) { const c = D.cartas[n]; if (!c) continue; curva[Math.min(10, c[COSTE])] += k; r[c[CLASE]] += k; r.n += k; if (c[COUNTER] === 2) r.c2 += k; else if (c[COUNTER]) r.c1 += k; }
  return r;
}
// Errores de una lista ya hecha (por si han cambiado las prohibidas o los bloques)
export const errores = (D, lider, lista, estandar = true) => [...(liderVale(D, lider, estandar) ? [] : [[lider, 'el líder no es legal']]), ...lista.map(([n]) => [n, pega(D, lider, n, estandar)]).filter(x => x[1]),
  ...(D.veto?.pares || []).filter(p => p.every(x => lista.some(([n]) => n === x))).map(p => [p.join(' + '), 'pareja prohibida'])];
export function robar(lista, n = 5) { const m = lista.flatMap(([c, k]) => Array(k).fill(c)); for (let i = 0; i < Math.min(n, m.length); i++) { const j = i + Math.floor(Math.random() * (m.length - i)); [m[i], m[j]] = [m[j], m[i]]; } return m.slice(0, n); }
