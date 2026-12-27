// Se ejecuta a mano: guarda en mazos-antiguos.json listas de torneos de formatos anteriores, para líderes que ya no salen en los recientes.
// Uso: node archivo.js [torneos]. Limitless deja 50 consultas cada 5 minutos, así que va por tandas.
import fs from 'node:fs';
const API = 'https://play.limitlesstcg.com/api/tournaments', NUM = /^(?:OP|ST|EB|PRB)\d\d-\d{3}$|^P-\d{3}$/, MAX = Number(process.argv[2]) || 80, POR_LIDER = 8, F = 'mazos-antiguos.json';
let pedidas = 0; const espera = ms => new Promise(r => setTimeout(r, ms));
async function pide(u) { if (pedidas && pedidas % 44 === 0) { console.log('pausa'); await espera(305000); } pedidas++; const r = await fetch(u, { headers: { 'User-Agent': 'cartdex/1.0' }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(r.status); return r.json(); }
const l = []; for (let p = 1; p <= 14; p++) { const x = await pide(`${API}?game=OP&limit=100&page=${p}`); l.push(...x); if (x.length < 100 || x.at(-1).date < '2025-08') break; }
// Los más grandes de cada mes
const mes = {}; for (const t of l) if (t.players >= 32 && Date.parse(t.date) < Date.now() - 45 * 864e5) (mes[t.date.slice(0, 7)] ??= []).push(t);
const porMes = Object.values(mes).map(x => x.sort((a, b) => b.players - a.players)), elegidos = []; for (let i = 0; elegidos.length < MAX && i < 60; i++) for (const m of porMes) if (m[i] && elegidos.length < MAX) elegidos.push(m[i]);
console.log(l.length, 'torneos;', elegidos.length, 'elegidos;', Object.entries(mes).map(([k, v]) => `${k}:${v.length}`).join(' '));
const lid = {}, guarda = () => { const o = {}; for (const k in lid) o[k] = lid[k].sort((a, b) => a.pos / a.n - b.pos / b.n).slice(0, 24).sort((a, b) => b.f.localeCompare(a.f)).slice(0, POR_LIDER); fs.writeFileSync(F, JSON.stringify(o)); return o; };
for (const t of elegidos) {
  let s; try { s = await pide(`${API}/${t.id}/standings`); } catch (e) { console.warn(t.id, e.message); continue; }
  for (const p of s) { const d = p.decklist; if (!d?.leader) continue; const k = `${d.leader.set}-${d.leader.number}`, c = ['character', 'event', 'stage'].flatMap(x => d[x] || []).map(x => [`${x.set}-${x.number}`, x.count]);
    if (NUM.test(k) && c.reduce((a, x) => a + x[1], 0) === 50 && c.every(x => NUM.test(x[0]))) (lid[k] ??= []).push({ t: t.name.slice(0, 60), f: t.date.slice(0, 10), n: t.players, id: t.id, pos: p.placing || t.players, g: p.record?.wins || 0, d: p.record?.losses || 0, c }); }
  guarda();
}
const o = guarda(); console.log(Object.keys(o).length, 'líderes; Zoro', o['OP12-020']?.map(x => `${x.f} ${x.pos}/${x.n}`));
