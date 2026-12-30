// Copias automáticas de los datos de cada persona, solo en este dispositivo: una por día de uso, las diez últimas.
// Sirven aunque falle la nube o se borre algo sin querer. No se mandan a ningún sitio.
const MAX = 10, DIA = 864e5;
let base;
const abrir = () => base ||= new Promise((si, no) => {
  const r = indexedDB.open('op-copias', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('copias', { keyPath: ['c', 't'] });
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); base = null; }; si(r.result); }; r.onerror = () => { base = null; no(r.error); };
});
const pide = r => new Promise((si, no) => { r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
const rango = c => IDBKeyRange.bound([c, 0], [c, Infinity]);
const almacen = async modo => (await abrir()).transaction('copias', modo).objectStore('copias');
// Las de esa cuenta, de la más nueva a la más antigua
export const lista = async c => (await pide((await almacen('readonly')).getAll(rango(c)))).reverse();
// Guarda la copia del día si no la hay; con «ya» la guarda siempre
export async function guarda(c, d, ya = false, ahora = Date.now()) {
  const hay = await lista(c); if (hay[0]?.d === d) return false;
  if (!ya && hay.some(x => new Date(x.t).toDateString() === new Date(ahora).toDateString())) return false;
  const s = await almacen('readwrite'); await pide(s.put({ c, t: ahora, d }));
  for (const x of hay.slice(MAX - 1)) s.delete([c, x.t]);
  return true;
}
export async function borra(c) { try { await pide((await almacen('readwrite')).delete(rango(c))); } catch { /* este navegador no las guarda */ } }
export const haceDias = t => Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DIA + .5);
