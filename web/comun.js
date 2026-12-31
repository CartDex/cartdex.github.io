// Lo que es de la cuenta y no de cada web de CartDex: nombre público, amigos y si se comparan cartas y se juega la liga. Se guarda en comun/{uid}
// { a: nombre público, am: amigos, n: no comparar, l: liga, j: webs que ya lo usan, z: lo demás, en texto }
const NOMBRE = /^[a-z0-9._-]{3,20}$/;
export const limpio = d => ({ a: typeof d?.a === 'string' && NOMBRE.test(d.a) ? d.a : '', am: [...new Set((Array.isArray(d?.am) ? d.am : []).filter(x => typeof x === 'string' && NOMBRE.test(x)))].slice(0, 100), n: d?.n ? 1 : 0, l: d?.l ? 1 : 0, j: (Array.isArray(d?.j) ? d.j : []).filter(x => typeof x === 'string').slice(0, 4), z: typeof d?.z === 'string' ? d.z : '' });
export const igual = (p, q) => p.a === q.a && p.n === q.n && p.l === q.l && p.am.length === q.am.length && p.am.every(x => q.am.includes(x));
// base: lo último que vio este dispositivo; L: lo de aquí; R: lo de la nube, o null si todavía no hay nada
export function unir(base, L, R, web) {
  if (!R) return { ...L, j: [web] }; const j = [...new Set([...R.j, web])], de3 = k => L[k] === base[k] ? R[k] : L[k];
  // Dispositivo nuevo: si esta web ya lo usaba manda la nube, para que no vuelva alguien a quien se quitó. La primera vez se juntan las dos listas
  if (!base) return R.j.includes(web) ? { ...R, j } : { a: R.a || L.a, am: [...new Set([...R.am, ...L.am])].slice(0, 100), n: R.a ? R.n : L.n, l: R.a ? R.l : L.l, j };
  return { a: de3('a'), am: [...new Set([...R.am, ...L.am])].filter(x => base.am.includes(x) ? R.am.includes(x) && L.am.includes(x) : true).slice(0, 100), n: de3('n'), l: de3('l'), j };
}

/* Lo demás va en una lista de clave y valor:
   p.* perfil (nombre, lema, color, foto y banner) · a.* ajustes (aspecto, moneda, idioma) · b.<uid> persona bloqueada · v.<uid> hasta cuándo está leído su chat · n última novedad vista */
const PERFIL = ['nombre', 'lema', 'color', 'iCara', 'iBanner'], AJUSTES = { tema: ['claro', 'oscuro', 'auto'], moneda: ['EUR', 'USD'], lengua: ['es', 'en'] }, UID = /^[A-Za-z0-9]{10,128}$/;
const vale = (k, v) => { const [t, r] = [k[0], k.slice(2)]; return t === 'p' ? PERFIL.includes(r) && !!v : t === 'a' ? Object.hasOwn(AJUSTES, r) && AJUSTES[r].includes(v) : t === 'b' ? UID.test(r) && NOMBRE.test(v) : t === 'v' ? UID.test(r) && Number.isFinite(v) && v > 0 : k === 'n' && /^[\w-]{4,20}$/.test(v); };
export const leerMas = t => { let d; try { d = JSON.parse(t || '{}'); } catch { d = {}; } return new Map(Object.entries(d && typeof d === 'object' ? d : {}).filter(([k, v]) => vale(k, v)).slice(0, 700)); };
export const juntaMas = o => new Map(Object.entries(o).filter(([k, v]) => v != null && vale(k, v)));
export const aTexto = m => JSON.stringify(Object.fromEntries([...m].sort(([a], [b]) => a < b ? -1 : 1)));
const marca = v => { const s = JSON.stringify(v); let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h + '.' + s.length; };
// De cada valor solo se recuerda una marca: las fotos ocupan mucho
export const marcas = m => Object.fromEntries([...m].map(([k, v]) => [k, marca(v)]));
export const mismasMarcas = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(i => a[i] === b[i]); };
// base: marcas de lo último visto, o null; ya: esta web ya lo usaba
export function unirMas(base, L, R, ya) {
  const m = new Map();
  for (const k of new Set([...L.keys(), ...R.keys()])) {
    const l = L.get(k), r = R.get(k); let v;
    if (k === 'n' || k[0] === 'v') v = l === undefined || r > l ? r : l;                    // leído: lo más reciente
    else if (l !== undefined && r !== undefined) v = base && base[k] !== undefined && base[k] !== marca(l) ? l : base && base[k] === undefined && k[0] !== 'a' ? l : r;
    else if (k[0] === 'a') v = l ?? r;                                                      // un ajuste sin tocar no borra el de la otra
    else if (l === undefined) v = base && base[k] === marca(r) ? undefined : r;             // borrado aquí, o nuevo allí
    else v = base ? base[k] === marca(l) ? undefined : l : ya ? undefined : l;              // borrado allí, o nuevo aquí
    if (v !== undefined) m.set(k, v);
  }
  const leidos = [...m].filter(([k]) => k[0] === 'v').sort((a, b) => b[1] - a[1]); for (const [k] of leidos.slice(100)) m.delete(k); return m;
}
