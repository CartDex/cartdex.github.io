// Fechas de lanzamiento de la web oficial, en inglés y en japonés -> web/datos/calendario.json
// Uso: node calendario.js [carpeta del historial]. Si una web no responde, se queda lo último que se leyó.
import fs from 'node:fs';
const [, , CARPETA] = process.argv, COPIA = CARPETA && `${CARPETA}/calendario.json`, SALIDA = 'web/datos/calendario.json';
const MES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const limpio = t => t.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&bull;/g, '·').replace(/\s+/g, ' ').trim();
export function leer(html) {
  return [...html.matchAll(/<li class="linkListColBox"[\s\S]*?<\/li>/g)].map(([l]) => {
    const t = limpio(l), en = t.match(new RegExp(`(${MES.join('|')}) (\\d{1,2}), (20\\d\\d)`)), jp = t.match(/(20\d\d)\.(\d\d)\.(\d\d)/), f = en ? `${en[3]}-${String(MES.indexOf(en[1]) + 1).padStart(2, '0')}-${en[2].padStart(2, '0')}` : jp ? jp.slice(1).join('-') : '';
    const nombre = limpio(l.match(/linkListColTitle"[^>]*>([\s\S]*?)<\/h4>/)?.[1] || ''), url = l.match(/href="(https:\/\/[a-z.]*onepiece-cardgame\.com\/[\w\/.-]+)"/)?.[1] || '', foto = l.match(/data-src="(\/[\w\/.-]+\.(?:webp|png|jpg))/)?.[1] || '';
    return { f, tipo: l.match(/data-cat="(boosters|decks|others)"/)?.[1] || 'others', cod: nombre.match(/[[【]([A-Z]{2,4}-?\d+)[\]】]/)?.[1] || '', nombre: nombre.replace(/\s*[[【][A-Z]{2,4}-?\d+[\]】]\s*$/, '').slice(0, 120), url, foto: /noimage/.test(foto) ? '' : foto };
  }).filter(x => x.f && x.nombre);
}
if (process.argv[1]?.endsWith('calendario.js')) {
  let antes = null; for (const f of [COPIA, SALIDA]) if (!antes && f) try { antes = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* aún no hay */ }
  const web = async base => { const l = (await Promise.all([1, 2].map(async p => { const r = await fetch(`${base}/products/?page=${p}`, { headers: { 'User-Agent': 'Mozilla/5.0 (cartdex)' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(r.status); return leer(await r.text()); }))).flat(); if (!l.length) throw new Error('sin productos'); return [...new Map(l.map(x => [x.url + x.nombre, x])).values()].sort((a, b) => a.f < b.f ? -1 : 1); };
  const una = async (id, base) => { try { return await web(base); } catch (e) { console.log(`calendario ${id}: ${e.message}, se deja el anterior`); return antes?.[id] || []; } };
  const [EN, JP] = await Promise.all([una('EN', 'https://en.onepiece-cardgame.com'), una('JP', 'https://www.onepiece-cardgame.com')]), d = JSON.stringify({ EN, JP });
  fs.writeFileSync(SALIDA, d); if (COPIA) fs.writeFileSync(COPIA, d); console.log(`calendario: ${EN.length} en inglés, ${JP.length} en japonés`);
}
