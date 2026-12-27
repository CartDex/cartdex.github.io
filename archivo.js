// Se ejecuta a mano: completa mazos-antiguos.json con listas de torneo de los líderes que casi no salen en los torneos recientes.
// Uso: node archivo.js [torneos]. Primero mira la página de cada líder en Limitless y luego pide esos torneos (50 consultas cada 5 minutos).
import fs from 'node:fs';
const WEB = 'https://play.limitlesstcg.com', NUM = /^(?:OP|ST|EB|PRB)\d\d-\d{3}$|^P-\d{3}$/, MAX = Number(process.argv[2]) || 84, SETS = (process.argv[3] || 'OP18,OP17,OP16,OP15').split(','), F = 'mazos-antiguos.json', H = { headers: { 'User-Agent': 'cartdex/1.0' } };
const D = JSON.parse(fs.readFileSync('web/datos/mazos.json', 'utf8')), lid = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : {}, espera = ms => new Promise(r => setTimeout(r, ms));
const min = new Date().getFullYear() - 2024 - (new Date().getMonth() < 3 ? 1 : 0), faltan = Object.keys(D.cartas).filter(l => D.cartas[l][1] === 'L' && !D.veto?.no.includes(l) && !(D.cartas[l][8] && D.cartas[l][8] < min) && (D.meta.mazos.find(m => m.l === l)?.nl || 0) < 3);
// calidad de una lista: victorias, tamaño del torneo y lo reciente que es
export const calidad = x => x.g / Math.max(1, x.g + x.d) * Math.log2(Math.max(2, x.n)) - (Date.now() - Date.parse(x.f)) / 2.6e9 * .15;
const guarda = () => { for (const k in lid) { const v = new Map(lid[k].map(x => [`${x.id}|${x.pos}|${JSON.stringify(x.c)}`, x])); lid[k] = [...v.values()].sort((a, b) => calidad(b) - calidad(a)).slice(0, 14); } fs.writeFileSync(F, JSON.stringify(lid)); };
const sale = new Map(), cola = faltan.flatMap(l => SETS.map(s => [l, s]));
await Promise.all([0, 1, 2].map(async () => { for (let x; (x = cola.shift());) {
  try { const h = await (await fetch(`${WEB}/decks/${x[0]}?game=OP&set=${x[1]}`, { ...H, signal: AbortSignal.timeout(25000) })).text();
    for (const r of h.match(/<tr[\s\S]*?<\/tr>/g) || []) { const id = r.match(/\/tournament\/([0-9a-f]+)\/player\/[^"/]+\/decklist/)?.[1], s = r.replace(/<[^>]+>/g, ' ').match(/(\d+) - (\d+) - \d+/); if (id && s && +s[1] >= +s[2] && +s[1] >= 2) (sale.get(id) || sale.set(id, new Set()).get(id)).add(x[0]); } } catch (e) { console.warn(x.join(), e.message); }
  await espera(250);
} }));
const hechos = new Set(Object.values(lid).flat().map(x => x.id)), cuenta = {}, elegidos = [];
for (const l of ['OP12-020']) for (const [id, s] of sale) if (s.has(l) && !hechos.has(id) && elegidos.length < 14) { elegidos.push(id); for (const x of s) cuenta[x] = (cuenta[x] || 0) + 1; }
while (elegidos.length < MAX) { let m, v = 0; for (const [id, s] of sale) if (!elegidos.includes(id) && !hechos.has(id)) { let p = 0; for (const l of s) p += 1 / (1 + (cuenta[l] || 0)) ** 2; if (p > v) { v = p; m = id; } } if (!m) break; elegidos.push(m); for (const l of sale.get(m)) cuenta[l] = (cuenta[l] || 0) + 1; }
console.log(faltan.length, 'líderes sin listas recientes;', sale.size, 'torneos con ellos;', elegidos.length, 'elegidos');
const T = new Map(); let pedidas = 0;
const pide = async u => { if (pedidas && pedidas % 44 === 0) { guarda(); console.log('pausa', pedidas); await espera(302000); } pedidas++; const r = await fetch(`${WEB}/api/tournaments/${u}`, { ...H, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
for (const id of elegidos) try {
  const t = await pide(`${id}/details`), s = await pide(`${id}/standings`);
  for (const p of s) { const d = p.decklist; if (!d?.leader) continue; const k = `${d.leader.set}-${d.leader.number}`, c = ['character', 'event', 'stage'].flatMap(x => d[x] || []).map(x => [`${x.set}-${x.number}`, x.count]), g = p.record?.wins || 0, m = p.record?.losses || 0;
    if (faltan.includes(k) && g >= m && g >= 2 && c.reduce((a, x) => a + x[1], 0) === 50 && c.every(x => NUM.test(x[0]))) (lid[k] ??= []).push({ t: t.name.slice(0, 60), f: t.date.slice(0, 10), n: t.players || s.length, id, pos: p.placing || s.length, g, d: m, c }); }
  guarda();
} catch (e) { console.warn(e.message); }
guarda(); console.log(Object.keys(lid).length, 'líderes; Zoro', lid['OP12-020']?.map(x => `${x.f} ${x.pos}/${x.n}`).join(', '));
