// Sincroniza los datos entre dispositivos con un gist secreto de la cuenta de GitHub de cada usuario.
// Mezcla a tres bandas (lo último común, lo de aquí y lo de allí): los cambios de los dos lados se conservan.
const API = 'https://api.github.com', ARCHIVO = 'portafolio-onepiece.json';

/* ---------- Mezcla (sin red) ---------- */
const APARTE = [['s', 'sellado', 'id'], ['g', 'graduadas', 'g'], ['a', 'archivos', 'a']];
export function aplanar(d) {
  const m = new Map();
  for (const c of d?.carteras || []) { m.set('c|' + c.id, c.nombre); for (const x of c.cartas) m.set(`k|${c.id}|${x.id}|${x.estado || ''}`, JSON.stringify([x.n, x.pagado, x.alta, x.nombre])); }
  for (const l of ['album', 'favs', 'deseos', 'amigos', 'metas']) for (const x of d?.[l] || []) m.set(`${l}|${x}`, 1);
  for (const [f, v] of Object.entries(d?.hist || {})) m.set('h|' + f, v);
  for (const [f, v] of Object.entries(d?.retos || {})) m.set('r|' + f, v);
  for (const [f, v] of Object.entries(d?.semanas || {})) m.set('w|' + f, v);
  for (const [q, v] of Object.entries(d?.sim || {})) m.set('u|' + q, v);
  for (const [id, a] of Object.entries(d?.alertas || {})) m.set('z|' + id, JSON.stringify([a.d, a.p]));
  for (const v of d?.ventas || []) m.set('v|' + v.v, JSON.stringify(v));
  for (const z of d?.mazos || []) m.set('m|' + z.m, JSON.stringify(z));
  for (const p of d?.partidas || []) m.set('p|' + p.v, JSON.stringify(p));
  for (const [t, l, i] of APARTE) for (const o of d?.[l] || []) m.set(`${t}|${o[i]}`, JSON.stringify(o));
  for (const [q, v] of Object.entries(d?.perfil || {})) if (v && v.length !== 0 && !(q === 'color' && v === 'mar')) m.set('y|' + q, JSON.stringify(v));
  return m;
}
export const iguales = (a, b) => { const x = aplanar(a), y = aplanar(b); return x.size === y.size && [...x].every(([k, v]) => y.get(k) === v); };
function juntar(B, L, R, n) {
  const b = JSON.parse(B), l = JSON.parse(L), r = JSON.parse(R), v = JSON.parse(L); for (const q of Object.keys(r)) if (JSON.stringify(l[q]) === JSON.stringify(b[q])) v[q] = r[q];
  v[n] = Math.min(9999, Math.max(1, l[n] + r[n] - b[n])); return JSON.stringify(v);
}
export function mezclar(base, local, remoto) {
  if (!base) { // primera vez: los portafolios con el mismo nombre son el mismo, y el vacío de fábrica sobra
    const libres = remoto.carteras.filter(r => !local.carteras.some(l => l.id === r.id));
    local = { ...local, carteras: local.carteras.map(l => { const i = remoto.carteras.some(r => r.id === l.id) ? -1 : libres.findIndex(r => r.nombre === l.nombre); return i < 0 ? l : { ...l, id: libres.splice(i, 1)[0].id }; }) };
    local.carteras = local.carteras.filter(l => l.cartas.length || remoto.carteras.some(r => r.id === l.id));
  }
  const b = aplanar(base), l = aplanar(local), r = aplanar(remoto), m = new Map();
  for (const k of new Set([...l.keys(), ...r.keys()])) {
    const B = b.get(k), L = l.get(k), R = r.get(k);
    let v = L === B ? R : R === B || L === R ? L : L === undefined ? R : L;
    if (L !== R && B === undefined && L !== undefined && R !== undefined && k[0] === 'k' && JSON.parse(R)[0] > JSON.parse(L)[0]) v = R;
    // La misma carta cambiada en los dos lados: se suman las copias que puso o quitó cada uno
    if (/^[ks]\|/.test(k) && B !== undefined && L !== undefined && R !== undefined && L !== B && R !== B) v = juntar(B, L, R, k[0] === 'k' ? 0 : 'n');
    // Simulador: si han cambiado los dos lados, copias, puntos y sobres se suman; de lo demás, el mayor
    if (k.startsWith('u|') && L !== R && L !== B && R !== B && L !== undefined && R !== undefined) v = B !== undefined && /^u\|(c\d|p:|[ngvx]$)/.test(k) ? Math.max(0, Math.round((L + R - B) * 100) / 100) : Math.max(L, R);
    if (k.startsWith('w|') && L !== undefined && R !== undefined) v = L | R; // misiones: las cumplidas en cualquiera de los dos
    if (v !== undefined) m.set(k, v);
  }
  const d = { carteras: [], album: [], favs: [], deseos: [], amigos: [], metas: [], retos: {}, hist: {}, alertas: {}, ventas: [], mazos: [], partidas: [], sellado: [], graduadas: [], archivos: [], perfil: {}, sim: {}, semanas: {} }, por = new Map();
  const cartera = id => { if (!por.has(id)) { const c = { id, nombre: m.get('c|' + id) ?? l.get('c|' + id) ?? r.get('c|' + id), cartas: [] }; por.set(id, c); d.carteras.push(c); } return por.get(id); };
  for (const [k, v] of m) {
    const i = k.indexOf('|'), t = k.slice(0, i), x = k.slice(i + 1);
    if (t === 'c') cartera(x);
    else if (t === 'k') { const [en, id, estado] = x.split('|'), [n, pagado, alta, nombre] = JSON.parse(v); cartera(en).cartas.push({ id: Number(id), n, pagado, alta, nombre, estado }); }
    else if (t === 'h') d.hist[x] = v;
    else if (t === 'r') d.retos[x] = Math.max(v, r.get(k) || 0, l.get(k) || 0);
    else if (t === 'u') d.sim[x] = v; else if (t === 'w') d.semanas[x] = v;
    else if (t === 'z') { const [s, p] = JSON.parse(v); d.alertas[x] = { d: s, p }; }
    else if (t === 'v') d.ventas.push(JSON.parse(v));
    else if (t === 'm') d.mazos.push(JSON.parse(v));
    else if (t === 'y') d.perfil[x] = JSON.parse(v);
    else if (APARTE.some(q => q[0] === t)) d[APARTE.find(q => q[0] === t)[1]].push(JSON.parse(v));
    else if (t === 'p') d.partidas.push(JSON.parse(v));
    else d[t].push(t === 'favs' || t === 'amigos' || t === 'metas' ? x : Number(x));
  }
  return d;
}

/* ---------- GitHub ---------- */
async function gh(clave, ruta, metodo = 'GET', cuerpo) {
  let r;
  try { r = await fetch(API + ruta, { method: metodo, cache: 'no-store', headers: { Authorization: 'Bearer ' + clave, Accept: 'application/vnd.github+json', ...(cuerpo && { 'Content-Type': 'application/json' }) }, body: cuerpo && JSON.stringify(cuerpo) }); }
  catch { throw Object.assign(new Error('Sin conexión'), { red: true }); }
  if (r.ok) return r;
  throw Object.assign(new Error(r.status === 401 ? 'La clave no vale o ha caducado' : r.status === 403 || r.status === 429 ? 'GitHub no deja seguir por ahora' : r.status === 404 ? 'No encontrado' : 'Error de GitHub ' + r.status), { estado: r.status });
}
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

// Comprueba la clave y busca la copia en la nube; devuelve el estado inicial
export async function conectar(clave) {
  let gist = '', fecha = '';
  for (let p = 1, sigue = true; sigue && p <= 10; p++) {
    const r = await gh(clave, `/gists?per_page=100&page=${p}`), permisos = r.headers.get('X-OAuth-Scopes');
    if (permisos && !permisos.split(/,\s*/).includes('gist')) throw new Error('A la clave le falta el permiso «gist»');
    const l = await r.json(); sigue = l.length === 100;
    // Si hubiera varias, siempre la más antigua: así todos los dispositivos eligen la misma
    for (const g of l) if (!g.public && g.files?.[ARCHIVO] && (!gist || g.created_at < fecha)) { gist = g.id; fecha = g.created_at; }
  }
  return { clave, gist, base: null, previa: null, id: '', rastro: [] };
}
async function bajar(st) {
  const g = await (await gh(st.clave, '/gists/' + st.gist)).json(), f = g.files?.[ARCHIVO];
  if (!f) throw Object.assign(new Error('No encontrado'), { estado: 404 });
  const d = JSON.parse(f.truncated ? await (await fetch(f.raw_url, { cache: 'no-store' })).text() : f.content);
  if (!d?.datos || !d.id) throw new Error('La copia de la nube no se puede leer');
  return d;
}
// Una vuelta completa. leer() da los datos de aquí (o null si ahora no se puede), poner(d) los guarda, limpiar(d) valida lo que llega.
const revisadas = new Set();
export async function vuelta(st, { leer, poner, limpiar, guardarEstado }) {
  let nube = null;
  // Una vez por visita (y siempre antes de crearla) se mira cuál es la copia buena, por si dos dispositivos crearon una cada uno
  if (!st.gist || !revisadas.has(st.clave)) {
    const { gist } = await conectar(st.clave); if (gist && gist !== st.gist) { st.gist = gist; st.base = st.previa = null; st.id = ''; st.rastro = []; }
    if (st.gist) revisadas.add(st.clave);
  }
  if (st.gist) try { nube = await bajar(st); } catch (e) { 
    if (e.estado !== 404) throw e;
    // La han borrado: por si otro dispositivo ya ha creado otra, se busca antes de hacer una nueva
    st.gist = (await conectar(st.clave)).gist; st.base = st.previa = null; if (st.gist) nube = await bajar(st);
  }
  const local = leer(); if (!local) return false;
  if (nube && st.rastro.includes(nube.id) && nube.id !== st.id) return false; // GitHub ha dado una versión vieja: se espera a la siguiente
  let final = local;
  if (nube) {
    const remoto = limpiar(nube.datos);
    // Si la nube no viene de nuestra última versión, otro dispositivo la pisó a la vez: se compara con la anterior
    const pisada = st.id && nube.id !== st.id && !(nube.rastro || []).includes(st.id);
    final = limpiar(mezclar(pisada ? st.previa : st.base, local, remoto));
    if (!iguales(final, local)) poner(final);
    if (iguales(final, remoto)) { if (nube.id !== st.id) { st.rastro = [...st.rastro, st.id].filter(Boolean).slice(-30); st.previa = st.base; st.base = remoto; st.id = nube.id; guardarEstado(st); } return true; }
  }
  const id = nuevoId(), copia = JSON.parse(JSON.stringify(final));
  const texto = JSON.stringify({ app: 'portafolio-onepiece', id, rastro: [...(nube?.rastro || []), nube?.id].filter(Boolean).slice(-30), datos: copia });
  const files = { [ARCHIVO]: { content: texto } };
  if (st.gist) await gh(st.clave, '/gists/' + st.gist, 'PATCH', { files });
  else st.gist = (await (await gh(st.clave, '/gists', 'POST', { description: 'Mi portafolio de One Piece (lo usa la app, no lo borres)', public: false, files })).json()).id;
  st.rastro = [...st.rastro, st.id, nube?.id].filter(Boolean).slice(-30); st.previa = nube ? limpiar(nube.datos) : null; st.base = copia; st.id = id; guardarEstado(st);
  return true;
}
