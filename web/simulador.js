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

// Encaje aparte del tipo: 'nombre' (nombra a tu líder), 'otronombre', 'atributo' (pide el de tu líder), 'otroatributo'
const NADA = [[], [], [], 1, 0], extra = (D, n) => D.extra?.[n] || NADA;
function lazos(D, lider, n) {
  const [atr, , [mio], , pelea] = extra(D, lider), [, pide, nombra] = extra(D, n);
  return { nombre: nombra.length ? nombra.includes(mio) ? 1 : -1 : 0, atributo: pide.length ? pide.some(a => atr.includes(a)) ? 1 : -1 : 0, gira: pelea && D.cartas[n][MARCAS].includes('g') ? 1 : 0 };
}
// Lo que se juega con un líder: torneos recientes o, si hay menos de 3 listas, también los anteriores (viejo: true)
const deAntes = new WeakMap();
export function metaDe(D, l) {
  const m = D.meta?.mazos.find(x => x.l === l), v = D.viejos?.[l]; if (m?.nl >= 3 || !v?.length) return m;
  if (!deAntes.has(v)) {
    const listas = [...(m?.listas || []).map(x => { const t = D.meta.torneos[x.t]; return { t: t[0], f: t[1], n: t[2], id: t[3], pos: x.pos, g: x.g, d: x.d, c: x.c }; }), ...v], uso = {};
    // Pesa más la lista que quedó más arriba, en un torneo más grande y más reciente
    let suma = 0; for (const x of listas) { const w = (.6 + Math.log2(Math.max(1, x.n / x.pos))) * .5 ** ((Date.now() - Date.parse(x.f)) / 1.3e10); suma += w; for (const [c, n] of x.c) { (uso[c] ??= [0, 0])[0] += w; uso[c][1] += n * w; } }
    for (const c in uso) uso[c] = [Math.max(1, Math.round(uso[c][0] / suma * 100)), Math.round(uso[c][1] / uso[c][0] * 10) / 10];
    deAntes.set(v, { l, n: 0, listas, nl: listas.length, uso, viejo: true });
  }
  return deAntes.get(v);
}
// Tu mazo frente a una lista: lo que lleváis los dos, lo que solo lleva la otra (o más copias) y lo que solo llevas tú
export function comparar(mia, otra) {
  const A = new Map(mia), B = new Map(otra), r = { iguales: [], faltan: [], sobran: [] };
  for (const n of new Set([...A.keys(), ...B.keys()])) { const x = A.get(n) || 0, y = B.get(n) || 0; if (Math.min(x, y)) r.iguales.push([n, Math.min(x, y)]); if (y > x) r.faltan.push([n, y - x]); if (x > y) r.sobran.push([n, x - y]); }
  return r;
}
// Lo bien que encaja cada carta con el líder: lo que juega la gente, los tipos y lo que hace
function puntuar(D, lider, estilo) {
  const L = D.cartas[lider], m = metaDe(D, lider), fuerte = new Set(L[NOMBRA]), suyos = new Set(L[TIPOS]);
  const fama = {}; for (const x of D.meta?.mazos || []) if (x.nl >= 3) for (const c in x.uso) fama[c] = Math.max(fama[c] || 0, x.uso[c][0] / 100);
  return n => {
    const c = D.cartas[n], k = c[MARCAS], tiene = x => k.includes(x), u = m?.uso[n], z = lazos(D, lider, n); let p = (z.nombre > 0 ? m?.nl >= 3 ? .6 : 3 : z.nombre * 2) + z.atributo * 1.2 + z.gira * 1.2;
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

/* ---------- El mazo meta de un líder ---------- */
// Apoyo de la copia número j de una carta: qué parte de las listas de torneo la lleva
const apoyo = (m, n, j, base) => { const u = m.uso[n], x = base ? (base.get(n) >= j ? 1 : 0) : 0; if (base) return x + (u ? u[0] / 1000 * Math.max(0, Math.min(1, u[1] - j + 1)) : 0); return u ? u[0] / 100 * Math.max(0, Math.min(1, u[1] - j + 1)) : 0; };
// Cartas que se usan ahora con un líder aunque sus listas publicadas sean anteriores (confirmado por jugadores): nueva -> [copias, a cuál sustituye]
export const ACTUALES = { 'OP12-020': { 'OP17-022': [1, 'OP13-028'] } };
export const relevada = (l, n) => Object.entries(ACTUALES[l] || {}).find(([, x]) => x[1] === n)?.[0];
// Las 50 cartas más parecidas a lo que se juega que salen de «fondo» (Map código -> copias; null = cualquier carta). Lo que ya está en «propio» gana los empates.
export function haciaMeta(D, lider, { fondo = null, propio = new Map(), estandar = true, base = null } = {}) {
  const m = metaDe(D, lider), mazo = new Map(); if (!m?.nl) return mazo;
  const copias = [], nota = puntuar(D, lider, 'equilibrado'); if (base) base = new Map(base);
  // Al fijarse en una lista concreta se respeta tal cual; en la mezcla entran las actuales
  const fijas = new Map(); if (!base) for (const [n, [k]] of Object.entries(ACTUALES[lider] || {})) { const q = Math.min(k, maximo(D, n), fondo ? Math.max(fondo.get(n) || 0, propio.get(n) || 0) : 50); if (D.cartas[n] && !pega(D, lider, n, estandar) && q > 0) { fijas.set(n, q); for (let j = 1; j <= q; j++) copias.push([n, 9]); } }
  for (const n of new Set([...Object.keys(m.uso), ...(base ? base.keys() : []), ...propio.keys()])) {
    if (!D.cartas[n] || pega(D, lider, n, estandar) || fijas.has(n) || fijas.has(relevada(lider, n))) continue; const hay = propio.get(n) || 0, x = nota(n) / 1000, tope = Math.min(maximo(D, n), fondo ? Math.max(fondo.get(n) || 0, hay) : 50);
    for (let j = 1; j <= tope; j++) { const s = apoyo(m, n, j, base); if (!s && j > hay) break; copias.push([n, s + (j <= hay ? base ? .02 : .12 : 0) + x - j / 1e5]); }
  }
  copias.sort((a, b) => b[1] - a[1]); let t = 0; const fuera = new Set();
  for (const [n] of copias) { if (t >= 50) break; if (fuera.has(n)) continue; if (!mazo.has(n) && D.veto?.pares.some(p => p.includes(n) && p.some(x => x !== n && mazo.has(x)))) { fuera.add(n); continue; } mazo.set(n, (mazo.get(n) || 0) + 1); t++; }
  return mazo;
}
const ideales = new WeakMap();
// El mazo tipo del líder: lo que más se repite en sus listas de torneo
// Con «base» (una lista concreta) se toma esa en vez de la mezcla de todas
export function ideal(D, lider, estandar = true, base = null) {
  const m = metaDe(D, lider); if (!m?.nl) return null; if (base) return haciaMeta(D, lider, { estandar, base }); if (!ideales.has(m)) ideales.set(m, {});
  const g = ideales.get(m); if (g[estandar]) return g[estandar];
  let t = haciaMeta(D, lider, { estandar });
  // Si algunas de sus cartas ya han rotado, se completa hasta 50 con las que mejor encajan
  if (contar(t) < 50) t = elegir(D, lider, new Map(Object.keys(D.cartas).filter(n => !pega(D, lider, n, estandar)).map(n => [n, Math.min(4, maximo(D, n))])), 'equilibrado', t);
  return g[estandar] = t;
}

// tengo: Map(código -> copias). Devuelve el mazo con tus cartas y, si no llega a 50, con qué completarlo.
export function armar(D, { lider, tengo, estilo = 'equilibrado', estandar = true, completar = false, precio = () => 0, base = null }) {
  const copias = new Map(); for (const [n, k] of tengo) if (k > 0 && !pega(D, lider, n, estandar)) copias.set(n, Math.min(k, maximo(D, n)));
  if (estilo === 'meta') {
    const tipo = ideal(D, lider, estandar, base), cerca = haciaMeta(D, lider, { fondo: copias, estandar, base }), mazo = contar(cerca) < 50 ? elegir(D, lider, copias, 'equilibrado', cerca) : cerca, n = contar(mazo), faltan = new Map(), aun = new Map();
    let hueco = 50 - n; for (const [c, k] of tipo) { const x = k - (copias.get(c) || 0); if (x > 0) { aun.set(c, x); if (completar && hueco > 0) { faltan.set(c, Math.min(x, hueco)); hueco -= Math.min(x, hueco); } } }
    return { lider, mazo, n, faltan, tipo, aun, comun: contar(tipo) - contar(aun) };
  }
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

/* ---------- Importar y exportar ---------- */
const INI = '(?:(?<![A-Za-z])|(?<=\\d\\s*[x×]))', COD = INI + '((?:OP|ST|EB|PRB)\\d\\d|P)[-_ ]?(\\d{3})(?!\\d)(?:_[a-z]\\d+)?', TRAS = '["\')\\]]*\\s*[x×*:=]\\s*(\\d{1,2})(?!\\d)';
// Entiende «4xOP17-040», «4 Kaido (OP17-042)», «OP17-040 x4», códigos repetidos, JSON de simuladores…
export function leerMazo(D, texto) {
  const suma = new Map(), raras = new Set(); let lider = '';
  const poner = (a, b, n) => {
    const c = `${a.toUpperCase()}-${b}`, r = D.cartas[c]; n = Math.max(1, Number(n) || 1);
    if (!r) raras.add(c); else if (r[CLASE] === 'L') lider ||= c; else suma.set(c, Math.min(50, (suma.get(c) || 0) + n));
  };
  for (const linea of String(texto).slice(0, 20000).split(/[\r\n]+/)) {
    const l = [...linea.matchAll(new RegExp(COD, 'gi'))]; if (!l.length) continue;
    if (l.length === 1) {
      const m = l[0], tras = linea.slice(m.index + m[0].length), antes = linea.slice(0, m.index);
      poner(m[1], m[2], tras.match(/^["')\]]*\s*[x×*:=]\s*(\d{1,2})(?!\d)/i)?.[1] || antes.match(/^\W*(\d{1,2})\s*(?:[x×*,;]\s*|\s|$|(?=["'(\[]))/i)?.[1] || tras.match(/^["')\]]*[\s,;]+(\d{1,2})(?!\d)/)?.[1]);
    } else for (const m of linea.matchAll(new RegExp(`(?<![\\dA-Za-z-])(\\d{1,2})\\s*[x×*]?\\s*${COD.slice(INI.length)}|${COD}(?:${TRAS})?`, 'gi'))) m[2] ? poner(m[2], m[3], m[1]) : poner(m[4], m[5], m[6]);
  }
  return { lider, lista: [...suma], raras: [...raras] };
}
export const textoMazo = (lider, lista) => [[lider, 1], ...lista].map(([n, k]) => `${k}x${n}`).join('\n');

/* ---------- Mejorar un mazo ---------- */
// Si hay listas de torneo del líder, los cambios llevan el mazo hacia lo que se juega; si no, se usa la nota de cada carta.
export function mejorar(D, o) { return metaDe(D, o.lider)?.nl ? mejorarHaciaMeta(D, o) : mejorarPorNota(D, o); }
function mejorarHaciaMeta(D, { lider, lista, tengo = new Map(), soloMias = false, estandar = true, precio = () => 0, base = null }) {
  const m = metaDe(D, lider), mazo = new Map(lista), bien = new Map(), L = D.cartas[lider], total = contar(mazo), tipo = ideal(D, lider, estandar, base);
  for (const [n, k] of mazo) if (D.cartas[n] && !pega(D, lider, n, estandar)) bien.set(n, Math.min(k, maximo(D, n)));
  const fondo = new Map(bien); if (soloMias) for (const [n, k] of tengo) if (D.cartas[n] && !pega(D, lider, n, estandar)) fondo.set(n, Math.min(maximo(D, n), Math.max(k, fondo.get(n) || 0)));
  let meta = haciaMeta(D, lider, { fondo: soloMias ? fondo : null, propio: bien, estandar, base });
  if (contar(meta) < 50) { if (!soloMias) for (const n in D.cartas) if (!fondo.has(n) && precio(n) > 0 && !pega(D, lider, n, estandar)) fondo.set(n, Math.min(4, maximo(D, n))); meta = elegir(D, lider, fondo, 'equilibrado', meta, soloMias ? null : precio); }
  const quita = [], pon = [], usa = n => m.uso[n];
  for (const [n, k] of mazo) { const x = k - (meta.get(n) || 0); if (x < 1) continue; const mal = D.cartas[n] ? pega(D, lider, n, estandar) : 'no la conozco', u = usa(n), tope = maximo(D, n), par = D.veto?.pares.find(p => p.includes(n) && p.some(y => y !== n && meta.has(y)));
    quita.push({ n, k: x, mal: !!(mal || par || k > tope), por: mal ? [['ilegal', mal]] : par ? [['ilegal', `pareja prohibida con ${par.find(y => y !== n)}`]] : k > tope ? [['copias', tope]] : !base && meta.has(relevada(lider, n)) ? [['relevo', relevada(lider, n)]] : !u ? [['nadie', m.nl]] : meta.has(n) ? [['media', u[1]]] : [['pocos', u[0]]] }); }
  for (const [n, k] of meta) { const x = k - (mazo.get(n) || 0); if (x < 1) continue; const u = usa(n), c = D.cartas[n], z = lazos(D, lider, n), t = c[TIPOS].filter(y => L[TIPOS].includes(y) || L[NOMBRA].includes(y)), por = !base && ACTUALES[lider]?.[n] ? [['actual']] : u ? [['uso', u[0], u[1], m.nl]] : t.length ? [['afin', D.tipos[t[0]]]] : [];
    if (z.nombre > 0) por.push(['nombre']); if (c[COUNTER] === 2) por.push(['counter']); if (z.gira) por.push(['gira']); for (const [y, w] of [['k', 'quita'], ['m', 'busca'], ['d', 'roba'], ['b', 'bloquea'], ['r', 'rapida'], ['c', 'defiende']]) if (c[MARCAS].includes(y)) por.push([w]); pon.push({ n, k: x, v: u ? u[0] : 0, por: por.slice(0, 4) }); }
  // Primero lo ilegal; luego, lo que más se juega entra por lo menos jugado, a poder ser de coste parecido
  pon.sort((a, b) => b.v - a.v); quita.sort((a, b) => b.mal - a.mal || (usa(a.n)?.[0] || 0) - (usa(b.n)?.[0] || 0));
  const cambios = [], une = (s, e, k) => { cambios.push({ quita: s ? [s.n, k] : null, pon: e ? [e.n, k] : null, porQuita: s?.por || [], porPon: e?.por || [] }); if (s) s.k -= k; if (e) e.k -= k; }, dif = (s, e) => Math.abs((D.cartas[s.n]?.[COSTE] || 0) - D.cartas[e.n][COSTE]) + (s.k === e.k ? 0 : .8) - (s.mal ? 20 : 0);
  let sobra = total - contar(meta); for (const s of quita) { if (sobra <= 0) break; const k = Math.min(s.k, sobra); une(s, null, k); sobra -= k; }
  for (const e of pon) while (e.k > 0) { const s = quita.filter(x => x.k > 0).sort((a, b) => dif(a, e) - dif(b, e))[0]; if (!s) { une(null, e, e.k); break; } une(s, e, Math.min(s.k, e.k)); }
  for (const s of quita) if (s.k > 0) une(s, null, s.k);
  const avisos = [], mal = errores(D, lider, lista, estandar).length; if (total !== 50) avisos.push(['numero', total]); if (mal) avisos.push(['ilegal', mal]);
  return { cambios, avisos, igual: cubrir(tipo, mazo), despues: cubrir(tipo, meta), nl: m.nl, viejo: !!m.viejo, meta: true };
}
// Propone cambios «quita X, pon Y» con sus motivos. Los motivos son [clase, datos] y la pantalla los redacta.
function mejorarPorNota(D, { lider, lista, tengo = new Map(), soloMias = false, estandar = true, precio = () => 0, max = 8 }) {
  // Atributos que piden las cartas del mazo: cuantas más los piden, más valen las que los tienen
  const pedido = new Map(); for (const [n, k] of lista) for (const a of extra(D, n)[1]) pedido.set(a, (pedido.get(a) || 0) + k);
  const deAtributo = n => extra(D, n)[0].filter(a => (pedido.get(a) || 0) >= 6).sort((a, b) => pedido.get(b) - pedido.get(a))[0];
  let giran = 0; for (const [n, k] of lista) if (D.cartas[n]?.[MARCAS].includes('g')) giran += k; // si el mazo gira rivales, valen más las que rematan girados
  const base = puntuar(D, lider, 'equilibrado'), nota = n => base(n) + Math.min(1, (pedido.get(deAtributo(n)) || 0) / 12) * 1.2 + (giran >= 8 && D.cartas[n][MARCAS].includes('h') ? 1.4 : 0) - (extra(D, n)[3] || m?.uso[n] ? 0 : 1), m = metaDe(D, lider), fiable = m && m.nl >= 3, L = D.cartas[lider], mazo = new Map(lista), afines = new Set([...L[TIPOS], ...L[NOMBRA]]);
  const total = contar(mazo), r = resumen(D, lista), pocos = r.c2 * 2 + r.c1 < 24, tipoL = c => c[TIPOS].filter(t => afines.has(t));
  // Copias de más que lleva el mazo frente a lo que conviene
  const sobran = [];
  for (const [n, k] of mazo) {
    const c = D.cartas[n], mal = pega(D, lider, n, estandar), tope = maximo(D, n), u = m?.uso[n];
    if (mal) { sobran.push({ n, k, v: -99, por: [['ilegal', mal]] }); continue; }
    const par = D.veto?.pares.find(p => p.includes(n) && p.some(x => x !== n && mazo.has(x)) && p[1] === n); if (par) { sobran.push({ n, k, v: -98, por: [['ilegal', `pareja prohibida con ${par[0]}`]] }); continue; }
    if (k > tope) sobran.push({ n, k: k - tope, v: -97, por: [['copias', tope]] });
    const por = []; if (fiable && !m.viejo && !u) por.push(['nadie', m.nl]); const z = lazos(D, lider, n); if (z.nombre < 0) por.push(['otrolider']); if (!tipoL(c).length && z.nombre < 1 && z.atributo < 1 && !deAtributo(n)) por.push(['tipo']); if (c[CLASE] === 'C' && !c[COUNTER]) por.push(['sincounter']); if (!extra(D, n)[3]) por.push(['basica']);
    const justas = u && u[0] >= 30 ? Math.min(tope, Math.round(u[1])) : 0, q = Math.min(k, tope);
    if (q > justas) sobran.push({ n, k: q - justas, v: nota(n) + (u ? u[0] / 100 * 2 : 0), por: justas ? [['media', u[1]], ...por] : por });
  }
  sobran.sort((a, b) => a.v - b.v);
  const entran = [];
  for (const n in D.cartas) {
    if (pega(D, lider, n, estandar) || D.veto?.pares.some(p => p.includes(n) && p.some(x => x !== n && mazo.has(x)))) continue;
    const c = D.cartas[n], u = m?.uso[n], tope = Math.min(4, maximo(D, n)), hay = mazo.get(n) || 0, mias = tengo.get(n) || 0;
    if (soloMias ? mias <= hay : !(precio(n) > 0) && mias <= hay) continue;
    let k = (u && u[0] >= 30 ? Math.min(tope, Math.round(u[1])) : tope) - hay; if (soloMias) k = Math.min(k, mias - hay); if (k < 1) continue;
    const por = []; if (u && fiable) por.push(['uso', u[0], u[1], m.nl]);
    else { const f = (D.meta?.mazos || []).filter(x => x.nl >= 3 && x.uso[n]?.[0] >= 40).sort((a, b) => b.n - a.n)[0]; if (f) por.push(['otro', f.l, f.uso[n][0]]); }
    const t = tipoL(c), z = lazos(D, lider, n), at = deAtributo(n); if (z.nombre > 0) por.push(['nombre']); if (t.length) por.push(['afin', D.tipos[t[0]]]); if (at) por.push(['atributo', at]); if (z.gira) por.push(['gira']); if (giran >= 8 && c[MARCAS].includes('h')) por.push(['remata']); if (c[COUNTER] === 2) por.push(['counter']); for (const [x, y] of [['k', 'quita'], ['m', 'busca'], ['d', 'roba'], ['b', 'bloquea'], ['r', 'rapida'], ['c', 'defiende']]) if (c[MARCAS].includes(x)) por.push([y]);
    entran.push({ n, k, v: nota(n) + (u && fiable ? u[0] / 100 * 2 : 0) + (pocos ? c[COUNTER] * .7 : 0) + (mias > hay ? .5 : 0), por: por.slice(0, 4) });
  }
  entran.sort((a, b) => b.v - a.v);
  const cambios = [], poner = (e, s, k) => { cambios.push({ quita: s ? [s.n, k] : null, pon: e ? [e.n, k] : null, porQuita: s?.por || [], porPon: e?.por || [] }); if (e) e.k -= k; if (s) s.k -= k; };
  // Primero el número: ni más ni menos de 50. Luego lo que no es legal y, al final, lo mejorable.
  let falta = 50 - total;
  for (const s of sobran) { if (falta >= 0) break; const k = Math.min(s.k, -falta); if (k > 0) { poner(null, s, k); falta += k; } }
  for (const e of entran) { if (falta <= 0) break; const k = Math.min(e.k, falta); poner(e, null, k); falta -= k; }
  const nuevas = new Set(cambios.filter(c => c.pon).map(c => c.pon[0]));
  for (const s of sobran) while (s.k > 0 && (cambios.length < max || s.v < -90)) {
    // Mejor que cueste parecido, para no estropear la curva
    const cs = D.cartas[s.n][COSTE]; let e = null, g = s.por.length ? 1.6 : 3.5; // sin un motivo claro para quitarla, solo si la otra es mucho mejor
    for (const x of entran) { if (x.k < 1 || x.n === s.n || D.veto?.pares.some(p => p.includes(x.n) && p.some(y => y !== x.n && nuevas.has(y)))) continue; const d = x.v - Math.max(s.v, -50) - Math.abs(D.cartas[x.n][COSTE] - cs) * .22; if (d > g) { g = d; e = x; } }
    if (!e) { if (s.v < -90) poner(null, s, s.k); break; }
    nuevas.add(e.n); poner(e, s, Math.min(e.k, s.k));
  }
  // Un mismo «pon» repartido en varias líneas o al revés se entiende igual: se deja tal cual
  const avisos = [], ilegales = errores(D, lider, lista, estandar);
  if (total !== 50) avisos.push(['numero', total]); if (ilegales.length) avisos.push(['ilegal', ilegales.length]);
  const igual = m?.listas.length ? Math.max(...m.listas.map(x => cubrir(x.c, mazo))) : null;
  // Si ya se parece mucho a una lista de torneo, su reparto es el que funciona con ese líder
  const probado = igual >= 40; if (pocos && !probado) avisos.push(['counter', r.c2, r.c1]);
  const baratas = r.curva[0] + r.curva[1] + r.curva[2], caras = r.curva.slice(7).reduce((a, b) => a + b, 0); if (!probado && total >= 40 && baratas < 10) avisos.push(['lento', baratas]); if (!probado && caras > 14) avisos.push(['caro', caras]); if (!probado && r.E > 16) avisos.push(['eventos', r.E]);
  return { cambios, avisos, igual, nl: m?.nl || 0, viejo: !!m?.viejo };
}
// Qué poner en el hueco de una carta (o para llegar a 50): lo que llevan otros con tu líder y lo que se juega en otros mazos de tu color
export function opciones(D, { lider, lista, sale = null, k = 4, tengo = new Map(), soloMias = false, estandar = true, precio = () => 0, base = null, max = 10, nombre = () => '' }) {
  const m = metaDe(D, lider), mazo = new Map(lista), L = D.cartas[lider], coste = sale && D.cartas[sale] ? D.cartas[sale][COSTE] : null, B = base && new Map(base), otros = {}, nota = puntuar(D, lider, 'equilibrado');
  for (const x of D.meta?.mazos || []) if (x.l !== lider && x.nl >= 3 && [...D.cartas[x.l][COL]].some(y => L[COL].includes(y))) for (const n in x.uso) if (x.uso[n][0] >= 25 && (!otros[n] || x.uso[n][0] > otros[n][1])) otros[n] = [x.l, x.uso[n][0], x.uso[n][1]];
  // Carta más nueva con el mismo nombre y coste que una de las que llevan (las listas viejas no podían incluirla)
  const serie = n => (D.cartas[n][8] || 0) * 1000 + Number(n.match(/\d+/)?.[0] || 0), llevan = Object.keys(m?.uso || {}).filter(n => D.cartas[n] && m.uso[n][0] >= 15), relevo = n => m?.viejo && nombre(n) && llevan.find(x => nombre(x) === nombre(n) && D.cartas[x][COSTE] === D.cartas[n][COSTE] && serie(n) > serie(x)) || null;
  const sol = [];
  for (const n of new Set([...Object.keys(m?.uso || {}), ...(B ? B.keys() : []), ...Object.keys(ACTUALES[lider] || {}), ...Object.keys(otros)])) {
    if (n === sale || !D.cartas[n] || pega(D, lider, n, estandar) || D.veto?.pares.some(p => p.includes(n) && p.some(x => x !== n && x !== sale && mazo.has(x)))) continue;
    const u = m?.uso[n], o = otros[n], hay = mazo.get(n) || 0, z = lazos(D, lider, n), dif = coste == null ? 0 : Math.abs(D.cartas[n][COSTE] - coste); if (z.nombre < 0) continue;
    const lleva = Math.max(1, Math.round(B?.get(n) || ACTUALES[lider]?.[n]?.[0] || u?.[1] || m?.uso[relevo(n)]?.[1] || o?.[2] || 1)); let q = Math.min(k, lleva - hay, maximo(D, n) - hay); if (soloMias) q = Math.min(q, (tengo.get(n) || 0) - hay); if (q < 1 || !soloMias && !(precio(n) > 0) && !((tengo.get(n) || 0) > hay)) continue;
    sol.push({ n, k: q, uso: u ? [u[0], u[1]] : null, otro: o || null, base: !!B?.get(n), relevo: u ? null : relevo(n), actual: !!ACTUALES[lider]?.[n], v: (ACTUALES[lider]?.[n] ? 1.2 : relevada(lider, n) ? -.5 : !u && relevo(n) ? .55 : 0) + (B?.get(n) ? 1 : 0) + (u ? u[0] / 100 : 0) + (u || !o ? 0 : o[1] / 400 + nota(n) / 40) - dif * .12 + ((tengo.get(n) || 0) > hay ? .08 : 0) });
  }
  sol.sort((a, b) => b.v - a.v); const suyas = sol.filter(x => x.uso || x.base || x.actual), de = sol.filter(x => !x.uso && !x.base && !x.actual), q = Math.min(de.length, Math.max(max > 12 ? 6 : 3, max - suyas.length)); // siempre un par de otros mazos
  return [...suyas.slice(0, max - q), ...de.slice(0, q)];
}
export function aplicar(lista, cambios) {
  const m = new Map(lista); for (const { quita, pon } of cambios) { if (quita) { const k = (m.get(quita[0]) || 0) - quita[1]; k > 0 ? m.set(quita[0], k) : m.delete(quita[0]); } if (pon) m.set(pon[0], (m.get(pon[0]) || 0) + pon[1]); }
  return [...m];
}
