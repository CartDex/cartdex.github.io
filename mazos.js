// Genera web/datos/mazos.json: reglas de cada carta (TCGplayer), prohibidas (web oficial) y mazos de torneo (API pública de Limitless).
// Se ejecuta después de actualizar.js, que deja .productos.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerGrande, ultimosGrandes, repartir, calidad } from './limitless.js';

const RAIZ = path.dirname(fileURLToPath(import.meta.url)), SALIDA = path.join(RAIZ, 'web/datos/mazos.json');
const API = 'https://play.limitlesstcg.com/api/tournaments', PUBLICADO = 'https://cartdex.github.io/datos/mazos.json';
const DIAS = 45, MIN_JUGADORES = 24, MAX_TORNEOS = 40; // la API deja 50 consultas cada 5 minutos
const NUM = /^(?:OP|ST|EB|PRB)\d\d-\d{3}$|^P-\d{3}$/;

async function pide(url, tipo = 'json') {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'cartdex/1.0' }, signal: AbortSignal.timeout(30000) });
      if (r.status === 429) throw Object.assign(new Error('límite de consultas'), { fin: true });
      if (!r.ok) throw new Error(`${r.status} en ${url}`);
      return await r[tipo]();
    } catch (e) { if (e.fin || i >= 2) throw e; await new Promise(s => setTimeout(s, 2000 * (i + 1))); }
  }
}
const limpio = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&#?\w+;/g, ' ').replace(/\s+/g, ' ').trim();

/* ---------- Reglas: del texto solo se guardan etiquetas, no el texto ---------- */
const COLORES = { Red: 'R', Green: 'G', Blue: 'B', Purple: 'P', Black: 'K', Yellow: 'Y' };
// Datos que faltan en TCGplayer
const ARREGLOS = { 'OP17-064': { Color: 'Purple' }, 'OP16-019': { Color: 'Red' }, 'OP16-020': { Color: 'Red' } };
export function reglas(productos, bloques) {
  const mejor = new Map(), textos = new Map(), ATR = 'Slash|Strike|Ranged|Wisdom|Special';
  for (const p of productos) {
    const e = Object.fromEntries((p.extendedData || []).map(x => [x.name, x.value])), n = (e.Number || '').trim();
    if (NUM.test(n) && e.CardType) textos.set(n, `${textos.get(n) || ''} ${limpio(e.Description).replace(/Disclaimer:.*/, '')}`), mejor.set(n, { ...e, ...mejor.get(n), nombre: mejor.get(n)?.nombre || p.name });
  }
  const tipos = [...new Set([...mejor.values()].flatMap(e => (e.Subtypes || '').split(';').map(s => s.trim()).filter(Boolean)))].sort(), iT = new Map(tipos.map((t, i) => [t.toLowerCase(), i]));
  const cartas = {}, extra = {};
  for (const [n, e0] of mejor) {
    const raro = Number(e0.Counterplus) || 0; // a veces TCGplayer pone el coste o el poder en la casilla del counter
    const e = { ...(raro && raro < 20 && !e0.Cost && { Cost: raro }), ...(raro > 2000 && !e0.Power && { Power: raro }), ...e0, ...ARREGLOS[n] }, d = limpio(e.Description), clase = { Leader: 'L', Character: 'C', Event: 'E', Stage: 'S' }[e.CardType]; if (!clase || !e.Color) continue;
    // Tipos que la carta nombra en su texto: {Straw Hat Crew} o type including "Whitebeard Pirates"
    const pide = new Set(); for (const m of d.matchAll(/\{([^}]+)\}|"([^"]+)"/g)) { const i = iT.get((m[1] || m[2]).trim().toLowerCase()); if (i != null) pide.add(i); }
    const f = [/\[Blocker\]/.test(d) && 'b', /\[Rush/.test(d) && 'r', /[Ll]ook at .{0,40}top of your deck/.test(d) && 'm', /[Dd]raw \d/.test(d) && 'd', /K\.O\. (up to|all|\d)|[Rr]eturn up to .{0,60}(owner's hand|bottom)|[Pp]lace up to .{0,80}bottom of the owner|[Tt]rash up to .{0,30}opponent/.test(d) && 'k', /\[Counter\]/.test(d) && 'c', /\[Trigger\]/.test(d) && 't', /any number of this card/.test(d) && 'i', /[Rr]est up to .{0,40}opponent's/.test(d) && 'g', /K\.O\..{0,40}rested/.test(d) && 'h'].filter(Boolean).join('');
    // [color, clase, coste (o vida), poder/1000, counter/1000, tipos, tipos que nombra, etiquetas, bloque]
    cartas[n] = [e.Color.split(';').map(c => COLORES[c.trim()] || '').join(''), clase, Number(clase === 'L' ? e.Life : e.Cost) || 0, (Number(e.Power) || 0) / 1000, [1000, 2000].includes(Number(e.Counterplus)) ? Number(e.Counterplus) / 1000 : 0,
      (e.Subtypes || '').split(';').map(s => iT.get(s.trim().toLowerCase())).filter(i => i != null), [...pide], f, bloques[n] || 0];
    // Con qué líder encaja aparte del tipo: [atributos, atributos que pide, líderes que nombra (o su propio nombre), tiene texto, el líder pelea contra personajes]
    const todo = textos.get(n), atr = (e.Attribute || '').split(';').filter(a => ATR.includes(a) && a), sin = todo.replace(/\bby\s+(?:your opponent's\s+)?[("'<]*\w*[)"'>]*\s*attribute/g, ' ').replace(/opponent's\s+[("'<]*\w*[)"'>]*\s*attribute/g, ' ');
    const pideA = new Set([...sin.matchAll(new RegExp(`[("'<](${ATR})[)"'>]\\s*attribute`, 'g'))].map(m => m[1])); if (!pideA.size && /(?:the|your|1) attribute/.test(sin)) atr.forEach(a => pideA.add(a)); // a veces el icono del atributo se pierde en el texto
    const lideres = new Set([...todo.matchAll(/\[([^\]]+)\] Leader/g)].map(m => m[1])); for (const m of todo.matchAll(/Leader is ((?:\[[^\]]+\](?:, or |, | or )?)+)/g)) for (const x of m[1].matchAll(/\[([^\]]+)\]/g)) lideres.add(x[1]);
    extra[n] = [atr, [...pideA], clase === 'L' ? [e.nombre.replace(/\s*\(.*/, '').trim()] : [...lideres], todo.trim() ? 1 : 0, clase === 'L' && /battles your opponent's Character/.test(d) ? 1 : 0];
    if (clase === 'L' && /you can(not| only) include/.test(d)) {
      const solo = d.match(/only include [{"]([^}"]+)[}"] type/), ev = d.match(/cannot include Events with a cost of (\d+) or more/), co = d.match(/cannot include cards with a cost of (\d+) or more/);
      cartas[n].push(solo ? { tipo: iT.get(solo[1].toLowerCase()) } : ev ? { evento: +ev[1] } : co ? { coste: +co[1] } : {});
      if (!solo && !ev && !co) console.warn('Líder con regla de mazo desconocida:', n);
    }
  }
  return { tipos, cartas, extra };
}

/* ---------- Prohibidas y parejas prohibidas vigentes ---------- */
async function prohibidas() {
  const t = limpio(await pide('https://en.onepiece-cardgame.com/news/restriction.html', 'text')), a = t.indexOf('Cards with Active Restrictions'); if (a < 0) throw new Error('la lista de prohibidas ha cambiado de formato');
  const fin = t.indexOf('Banned/Restricted Cards effective', a), v = t.slice(a, fin < 0 ? undefined : fin), num = s => s.match(/(?:OP|ST|EB|PRB)\d\d-\d{3}|\bP-\d{3}/g) || [];
  const iR = v.indexOf('Restricted Cards', v.indexOf('Banned Cards')), iP = v.indexOf('Banned Pair Cards'), par = iP < 0 ? [] : num(v.slice(iP));
  const no = num(v.slice(v.indexOf('Banned Cards'), iR < 0 ? iP < 0 ? undefined : iP : iR)); if (!no.length || par.length % 2) throw new Error('no se entiende la lista de prohibidas');
  return { no, una: iR < 0 ? [] : num(v.slice(iR, iP < 0 ? undefined : iP)), pares: Array.from({ length: par.length / 2 }, (_, i) => par.slice(i * 2, i * 2 + 2)), fecha: v.match(/effective from (\w+ \d+, \d+)/)?.[1] || t.slice(0, a).match(/effective from (\w+ \d+, \d+)/)?.[1] || '' };
}

/* ---------- Mazos de torneo ---------- */
async function torneos() {
  const desde = Date.now() - DIAS * 864e5; let l = [];
  for (let p = 1; p <= 3; p++) { const x = await pide(`${API}?game=OP&limit=100&page=${p}`); l.push(...x); if (x.length < 100 || Date.parse(x.at(-1).date) < desde) break; }
  l = l.filter(t => t.players >= MIN_JUGADORES && Date.parse(t.date) > desde && Date.parse(t.date) < Date.now());
  // Solo el formato actual: si el nombre dice [OP17] y ya se juega OP18, fuera
  const set = t => Number(t.name.match(/OP-?(\d\d)\b/i)?.[1] || 0), ult = Math.max(0, ...l.map(set)), primero = Math.min(...l.filter(t => set(t) === ult).map(t => Date.parse(t.date)));
  l = l.filter(t => set(t) ? set(t) === ult : Date.parse(t.date) >= primero).slice(0, MAX_TORNEOS);
  const lid = new Map(), hechos = []; let total = 0;
  for (const t of l) {
    let s; try { s = await pide(`${API}/${t.id}/standings`); } catch (e) { console.warn(e.message); if (e.fin) break; continue; }
    const con = s.filter(p => NUM.test(p.deck?.id || '')); if (con.length < 8) continue;
    const i = hechos.push([t.name.replace(/^\[OP\d+\]\s*/i, '').slice(0, 60), t.date.slice(0, 10), t.players, t.id]) - 1; total += con.length;
    for (const p of con) {
      if (!lid.has(p.deck.id)) lid.set(p.deck.id, { l: p.deck.id, n: 0, g: 0, p: 0, e: 0, top: 0, uno: 0, listas: [] });
      const m = lid.get(p.deck.id), d = p.decklist; m.n++; m.g += p.record?.wins || 0; m.p += p.record?.losses || 0; m.e += p.record?.ties || 0; if (p.placing >= 1 && p.placing <= 8) m.top++; if (p.placing === 1) m.uno++;
      if (d?.leader && `${d.leader.set}-${d.leader.number}` === p.deck.id) {
        const c = ['character', 'event', 'stage'].flatMap(k => d[k] || []).map(c => [`${c.set}-${c.number}`, c.count]);
        if (c.reduce((a, x) => a + x[1], 0) === 50 && c.every(x => NUM.test(x[0]))) m.listas.push({ t: i, pos: p.placing || 999, g: p.record?.wins || 0, d: p.record?.losses || 0, c });
      }
    }
  }
  if (total < 100) throw new Error('muy pocos torneos');
  const mazos = [...lid.values()].sort((a, b) => b.n - a.n).map(m => {
    // Qué cartas lleva la gente con ese líder: [% de listas, copias de media]
    const uso = {}; for (const x of m.listas) for (const [c, n] of x.c) { (uso[c] ??= [0, 0])[0]++; uso[c][1] += n; }
    for (const c in uso) { const [v, n] = uso[c]; uso[c] = [Math.round(v / m.listas.length * 100), Math.round(n / v * 10) / 10]; if (uso[c][0] < 5) delete uso[c]; }
    const nl = m.listas.length; m.listas.sort((a, b) => a.pos / hechos[a.t][2] - b.pos / hechos[b.t][2]); return { ...m, listas: m.listas.slice(0, 8), nl, uso };
  });
  return { ult, total, torneos: hechos, mazos };
}

const J = {}; for (const f of ['japones.json', 'historial/japones.json']) if (fs.existsSync(path.join(RAIZ, f))) for (const [n, b] of Object.entries(JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8')).bloques || {})) J[n] = Math.max(b, J[n] || 0);
const productos = JSON.parse(fs.readFileSync(path.join(RAIZ, '.productos.json'), 'utf8'));
let antes = {}; try { antes = await pide(PUBLICADO); } catch { try { antes = JSON.parse(fs.readFileSync(SALIDA, 'utf8')); } catch { /* primera vez */ } }
const r = reglas(productos, J); if (Object.keys(r.cartas).length < 2500) throw new Error('Pocas cartas con reglas');
// Si una fuente falla un día, se queda lo del día anterior
const o = async (f, viejo, que) => { try { return await f(); } catch (e) { console.warn(`${que}: ${e.message}; ${viejo ? 'se mantiene lo anterior' : 'sin datos'}`); return viejo || null; } };
const [veto, meta] = await Promise.all([o(prohibidas, antes.veto, 'Prohibidas'), o(torneos, antes.meta, 'Torneos')]);
// Más listas por líder: torneos presenciales y grandes (mazos-grandes.json y los que hayan salido después), torneos anteriores (mazos-antiguos.json) y lo que ayer aún era reciente
const lee = f => fs.existsSync(path.join(RAIZ, f)) ? JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8')) : null, G = lee('mazos-grandes.json') || { max: Infinity, listas: {} }, viejos = lee('mazos-antiguos.json') || {}, ahora = new Set((meta?.torneos || []).map(t => t[3]));
for (const o of [G.listas, antes.viejos || {}]) for (const [l, x] of Object.entries(o)) (viejos[l] ??= []).push(...x);
for (const m of antes.meta?.mazos || []) for (const x of m.listas) { const t = antes.meta.torneos[x.t]; if (t) (viejos[m.l] ??= []).push({ t: t[0], f: t[1], n: t[2], id: t[3], pos: x.pos, g: x.g, d: x.d, c: x.c }); }
let visto = Math.max(G.max, antes.visto || 0);
try {
  for (const id of (await ultimosGrandes()).filter(i => i > visto).slice(0, 8)) { const t = await leerGrande(id); if (!t || !t.l.length && Date.now() - Date.parse(t.f) < 20 * 864e5) break; repartir(t, viejos); visto = id; } // sin listas todavía: se mira otra vez mañana
} catch (e) { console.warn('Torneos grandes:', e.message); }
const hoy = new Date(), min = hoy.getFullYear() - 2024 - (hoy.getMonth() < 3 ? 1 : 0), malas = x => x.c.reduce((s, [n, k]) => s + (!r.cartas[n] || veto?.no.includes(n) || r.cartas[n][8] && r.cartas[n][8] < min ? k : 0), 0);
for (const l of Object.keys(viejos)) {
  const nl = meta?.mazos.find(m => m.l === l)?.nl || 0, v = new Map(viejos[l].filter(x => !ahora.has(x.id) && (nl < 3 || hoy - Date.parse(x.f) < 120 * 864e5)).map(x => [`${x.id}|${x.pos}`, x]));
  // Las ilegales, solo si son pocas cartas; siempre entran las 3 más recientes
  const x = [...v.values()].map(y => [malas(y), y]).filter(y => y[0] <= 12).sort((a, b) => a[0] - b[0] > 4 ? 1 : b[0] - a[0] > 4 ? -1 : calidad(b[1]) - calidad(a[1])).map(y => y[1]), nuevas = [...x].sort((a, b) => b.f.localeCompare(a.f)).slice(0, 3), t = [...new Set([...nuevas, ...x])].slice(0, nl < 3 ? 14 : 5);
  if (!r.cartas[l] || !t.length) delete viejos[l]; else viejos[l] = t;
}
fs.writeFileSync(SALIDA + '.tmp', JSON.stringify({ ...r, veto, meta, viejos, visto })); fs.renameSync(SALIDA + '.tmp', SALIDA);
console.log(`${Object.keys(r.cartas).length} cartas con reglas · ${veto?.no.length ?? 0} prohibidas y ${veto?.pares.length ?? 0} parejas · ${meta?.torneos.length ?? 0} torneos, ${meta?.total ?? 0} mazos, ${meta?.mazos.length ?? 0} líderes (OP${meta?.ult}) · ${Object.keys(viejos).length} líderes con listas de torneos anteriores`);
