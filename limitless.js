// Lee las listas publicadas de un torneo presencial o grande (onepiece.limitlesstcg.com). No guarda nombres de jugadores.
const WEB = 'https://onepiece.limitlesstcg.com', H = { headers: { 'User-Agent': 'cartdex/1.0' } }, NUM = /^(?:OP|ST|EB|PRB)\d\d-\d{3}$|^P-\d{3}$/;
const limpio = s => s.replace(/<[^>]+>/g, ' ').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export async function leerGrande(id) {
  const r = await fetch(`${WEB}/tournaments/${id}/decklists`, { ...H, signal: AbortSignal.timeout(40000) }); if (!r.ok) throw new Error(`${r.status} en el torneo ${id}`);
  const h = await r.text(), cab = limpio(h.slice(h.search(/class="infobox/), h.indexOf('tournament-decklists'))), m = cab.match(/(?:> ?)?(.*?) (\d+)(?:st|nd|rd|th) (\w+) (\d{4}) • (\d+)\*? Players/); if (!m) return null;
  return { id: `L${id}`, t: m[1].replace(/^.*> ?/, '').slice(0, 60), f: new Date(`${m[2]} ${m[3]} ${m[4]} 12:00 UTC`).toISOString().slice(0, 10), n: +m[5], l: h.split('class="tournament-decklist"').slice(1).map(p => ({ pos: +(p.match(/>\s*(\d+)(?:st|nd|rd|th)/)?.[1] || 0), c: [...p.matchAll(/data-count="(\d+)" data-id="([A-Z0-9-]+)"/g)].map(x => [x[2], +x[1]]) })) };
}
export async function ultimosGrandes() { const h = await (await fetch(`${WEB}/tournaments`, { ...H, signal: AbortSignal.timeout(30000) })).text(); return [...new Set([...h.matchAll(/\/tournaments\/(\d+)"/g)].map(m => +m[1]))].sort((a, b) => a - b); }
// Añade sus listas a un índice por líder
export function repartir(t, destino) {
  for (const x of t?.l || []) { const [l, ...c] = x.c; if (!l || l[1] !== 1 || !x.pos || !NUM.test(l[0]) || c.some(y => !NUM.test(y[0])) || c.reduce((s, y) => s + y[1], 0) !== 50) continue; (destino[l[0]] ??= []).push({ t: t.t, f: t.f, n: t.n, id: t.id, pos: x.pos, c }); }
}
// Mejor cuanto más arriba quedó, más grande era el torneo y más reciente es
export const calidad = x => Math.log2(Math.max(1, x.n / x.pos)) - (Date.now() - Date.parse(x.f)) / 2.63e9 * .35;
