// Amigos: perfiles públicos y comparación de repetidas y faltantes. Solo compara, no gestiona cambios.
import { dibujaQr } from './qr.js';
import { unir, igual, limpio, leerMas, juntaMas, aTexto, marcas, mismasMarcas, unirMas } from './comun.js';
import { leerPerfil } from './perfil.js';
import { publica, leer as leerLiga, tabla, mesDe } from './liga.js';
export const ALIAS = /^[a-z0-9._-]{3,20}$/;
export const limpiarAlias = t => String(t || '').trim().toLowerCase().replace(/^@/, '');
// Lista [[carta, cantidad]] que ha podido escribir cualquiera
export const leerCartas = l => new Map((Array.isArray(l) ? l : []).slice(0, 20000).filter(x => Number.isInteger(x?.[0]) && Number.isInteger(x[1]) && x[1] > 0).map(([i, n]) => [i, Math.min(9999, n)]));
export function comparar(mias, suyas) {
  const sobra = (a, b) => [...a].filter(([i, n]) => n > 1 && !b.has(i)).map(([i, n]) => [i, n - 1]);
  return { tiene: sobra(suyas, mias), tengo: sobra(mias, suyas), comun: [...mias.keys()].filter(i => suyas.has(i)).length };
}

export function iniciarSocial(x) {
  const { $, esc, ico, eur, avisar, guardar, fila, carta, perfil, ficha, mostrar, comunes } = x, P = () => x.mis().perfil, cache = new Map();
  const URLde = a => `${location.origin}${location.pathname}#u=${a}`, cab = (t, s = '') => `<div class="cab"><h2>${t}${s && `<small class="suave">${s}</small>`}</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>`;
  async function traer(a, fresco) {
    const c = cache.get(a); if (c && !fresco && Date.now() - c.t < 3e5) return c.d; const d = await x.cuenta.verPublico(a); let r = null;
    if (d) { const v = perfil.leerPublico(d.p); r = v && { v, f: /^\d{4}-\d\d-\d\d$/.test(d.f) ? d.f : '', cartas: Array.isArray(d.r) ? leerCartas(d.r) : null, liga: Array.isArray(d.l) ? leerLiga(d.l) : null, s: Array.isArray(d.s) ? d.s.filter(Number.isInteger).slice(0, 12) : null }; }
    cache.set(a, { t: Date.now(), d: r }); return r;
  }
  /* ---------- Mi perfil público ---------- */
  let pub = null, reloj, ultimo = 0;
  function datosPublicos() { const m = [...x.mias()].map(([i, n]) => [i, n]); return { p: perfil.publico(), f: new Date().toISOString().slice(0, 10), ...(P().noCmp ? {} : { r: m }), ...(P().liga ? { l: publica(x.mis().partidas) } : {}), ...(x.sobre() && { s: x.sobre() }) }; }
  // Se sube solo cuando algo ha cambiado, y como mucho una vez cada 2 minutos
  async function publicar(ya) {
    const q = x.quien(), a = P().alias; if (!q || !a || !x.hay()) return; const k = 'op-pub-' + q.uid, d = datosPublicos(), s = JSON.stringify([a, d]); let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; h = `${a} ${h} ${s.length}`;
    if (!ya && localStorage.getItem(k) === h) return; const falta = ultimo + 12e4 - Date.now(); if (!ya && falta > 0) { clearTimeout(reloj); reloj = setTimeout(publicar, falta); return; }
    ultimo = Date.now(); try { await x.cuenta.publicar(a, d, !ya && localStorage.getItem(k)?.startsWith(a + ' ')); localStorage.setItem(k, h); pub = ''; } catch (e) { pub = e.message; if (ya) throw e; }
  }
  /* ---------- Lo mismo en todas las webs de CartDex ---------- */
  // Solo después de sincronizar: así lo de aquí está al día. Sin cambios, como mucho cada 10 minutos
  let juntando = false, primera = true; const mio = () => limpio({ a: P().alias, am: x.mis().amigos, n: P().noCmp, l: P().liga }), json = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const bloq = () => json('op-bloq-' + x.quien()?.uid) || {}, ponBloq = d => localStorage.setItem('op-bloq-' + x.quien().uid, JSON.stringify(d)), leidos = () => json('op-mer-visto-' + x.quien()?.uid) || {};
  const mas = () => { const p = P(), d = x.ajustes.leer(), con = (l, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [l + k, v])); return juntaMas({ ...con('p.', { nombre: p.nombre, lema: p.lema, color: p.color === 'oro' ? '' : p.color, iCara: p.iCara, iBanner: p.iBanner }), ...con('a.', d), ...con('b.', bloq()), ...con('v.', leidos()), n: d.nuevo }); };
  // Pone aquí lo que ha llegado de la nube
  function ponMas(D) {
    const p = P(), t = k => D.get('p.' + k), n = leerPerfil({ ...p, nombre: t('nombre'), lema: t('lema'), color: t('color'), iCara: t('iCara'), iBanner: t('iBanner') }), de = l => Object.fromEntries([...D].filter(([k]) => k.startsWith(l + '.')).map(([k, v]) => [k.slice(2), v]));
    for (const k of ['nombre', 'lema', 'color', 'iCara', 'iBanner']) p[k] = n[k]; ponBloq(de('b')); localStorage.setItem('op-mer-visto-' + x.quien().uid, JSON.stringify(de('v'))); x.ajustes.poner({ ...de('a'), nuevo: D.get('n') });
  }
  async function juntar(ya) {
    const q = x.quien()?.uid; if (!q || juntando) return; const k = 'op-comun-' + q, g = json(k), base = g ? limpio(g.d) : null, bm = g?.m || null, L = mio(), M = mas();
    if (base && igual(base, L) && mismasMarcas(bm || {}, marcas(M)) && Date.now() - g.h < (primera ? 0 : ya ? 2e4 : 6e5)) return;
    juntando = true; primera = false;
    try {
      const D = await x.cuenta.comun((R, web) => {
        if (!R && !L.a && !L.am.length && !M.size) return null; const d = unir(base, L, R, web); d.z = aTexto(unirMas(bm, M, leerMas(R?.z), R?.j.includes(web))); return R && igual(R, d) && R.z === d.z && R.j.includes(web) ? null : d;
      }); if (x.quien()?.uid !== q) return;
      // Mientras tanto ha podido cambiar algo aquí: se conserva y se sube la próxima vez
      const N = mio(), F = igual(N, L) ? D : unir(L, N, D, ''), Z = leerMas(D.z), T = mas(), G = mismasMarcas(marcas(T), marcas(M)) ? Z : unirMas(marcas(M), T, Z, true);
      localStorage.setItem(k, JSON.stringify({ h: Date.now(), d: { ...D, z: '' }, m: marcas(Z) })); x.webs?.();
      const otro = !igual(N, F), otroM = !mismasMarcas(marcas(T), marcas(G)); if (!otro && !otroM) return;
      if (otro) { const antes = P().alias; P().alias = F.a; P().noCmp = F.n; P().liga = F.l; x.mis().amigos = F.am; if (antes && antes !== F.a) x.cuenta.soltar(antes).catch(() => {}); }
      if (otroM) ponMas(G); guardar(); pintar(); if (otro) x.alJuntar?.();
    } catch { /* sin conexión: ya se juntará */ } finally { juntando = false; }
  }
  /* ---------- Personas bloqueadas ---------- */
  function bloquear(u, a) { ponBloq({ ...bloq(), [u]: a }); juntar(); }
  const bloqueado = u => Object.hasOwn(bloq(), u), pintaBloq = () => { const l = Object.entries(bloq()); return l.length ? `<details class="mer-falta"><summary>Personas bloqueadas (${l.length})</summary>${l.map(([u, a]) => `<div class="panel llega"><b>@${esc(a)}</b><button data-desbloquea="${esc(u)}">Desbloquear</button></div>`).join('')}</details>` : ''; };
  let trasAlias = null;
  function formAlias(tras = null, porque = '') {
    trasAlias = tras; const p = P(), ya = p.alias; ficha.innerHTML = `${cab(ya ? 'Mi perfil público' : 'Activar mi perfil público')}${porque && `<p><b>${porque}</b></p>`}<p>Cualquiera que sepa tu nombre público podrá ver tu perfil, siempre al día: nombre, vitrina, medallas, logros y números. <b>Nunca se ve lo que pagaste, tus ventas ni tu correo.</b></p>
      <form><div class="campos una"><label>Nombre público<input name="alias" required maxlength="20" autocapitalize="none" spellcheck="false" autocomplete="off" placeholder="Por ejemplo: zoro92" value="${esc(ya || x.quien()?.usuario || '')}"></label></div>
      <label class="rapido"><span>Dejar que comparen cartas<small>Se verá qué cartas tienes y cuántas repetidas</small></span><input type="checkbox" role="switch" name="cmp"${p.noCmp ? '' : ' checked'}></label><label class="rapido"><span>Jugar la liga entre amigos<small>Se verán tus partidas privadas: contra quién, qué día y quién ganó</small></span><input type="checkbox" role="switch" name="liga"${p.liga || !ya || x.unirse ? ' checked' : ''}></label><p class="suave">${p.valor ? 'También se ve cuánto vale tu colección, porque lo tienes activado en tu perfil. ' : ''}Las imágenes que has subido no salen: en su lugar se ven tus cartas.</p>
      <p class="baja" role="alert" hidden></p><div class="acc varias"><button class="pri">${ya ? 'Guardar' : 'Activar'}</button>${ya ? '<button type="button" class="baja" data-apagar>Dejar de ser público</button>' : ''}</div></form>`;
    const f = ficha.querySelector('form'), e = f.querySelector('[role=alert]'), b = f.querySelector('.pri'), mal = t => { e.textContent = t + '.'; e.hidden = false; b.disabled = false; };
    ficha.onclick = async y => { if (!y.target.closest('[data-apagar]')) return comunes(y); try { await x.cuenta.despublicar(P().alias); P().alias = ''; localStorage.removeItem('op-pub-' + x.quien().uid); ficha.close(); guardar(); pintar(); avisar('Tu perfil ya no es público'); } catch (z) { mal(z.message); } };
    f.onsubmit = async y => {
      y.preventDefault(); if (!x.quien()) return; e.hidden = true; b.disabled = true; const a = limpiarAlias(f.alias.value); if (!ALIAS.test(a)) return mal('Entre 3 y 20 caracteres: letras sin acentos, números, puntos o guiones');
      const antes = P().alias, no = P().noCmp, li = P().liga; P().alias = a; P().noCmp = f.cmp.checked ? 0 : 1; P().liga = f.liga.checked ? 1 : 0;
      try { await publicar(true); if (antes && antes !== a) await x.cuenta.despublicar(antes).catch(() => {}); } catch (z) { P().alias = antes; P().noCmp = no; P().liga = li; return mal(z.message); }
      ficha.close(); guardar(); pintar(); const t = trasAlias; trasAlias = null; if (t) return t(); avisar(antes ? 'Guardado' : 'Tu perfil ya es público');
    };
    mostrar();
  }
  async function compartir() { const url = URLde(P().alias); try { if (navigator.share) await navigator.share({ title: 'Mi perfil en CartDex', url }); else { await navigator.clipboard.writeText(url); avisar('Enlace copiado'); } } catch (e) { if (e.name !== 'AbortError') prompt('Copia el enlace:', url); } }

  /* ---------- Invitar a un amigo ---------- */
  // Quien invita comparte su enlace. Quien lo abre le añade, y a quien invitó le sale para añadirle con un toque: nadie entra solo
  const invitarA = a => `${location.origin}${location.pathname}#amigo=${a}`; let llegan = [];
  function invitar() {
    if (!x.quien()) return x.pedir(invitar, true); const a = P().alias; if (!a) return formAlias(invitar, 'Para invitar, primero elige tu nombre público.'); const url = invitarA(a);
    ficha.innerHTML = `${cab('Invitar a un amigo')}<p>Que escanee este código con la cámara de su móvil, o pásale el enlace.</p><div class="qr-caja">${dibujaQr(url)}<b>@${esc(a)}</b></div><div class="acc varias"><button class="pri" data-manda>${navigator.share ? 'Compartir enlace' : 'Copiar enlace'}</button></div><p class="suave">Cuando te añada, te saldrá aquí para añadirle tú también. Quien tenga el enlace puede ver tu perfil público: pásalo solo a quien conozcas.</p>`;
    ficha.onclick = async e => { if (!e.target.closest('[data-manda]')) return comunes(e); try { if (navigator.share) await navigator.share({ title: 'CartDex', text: `Añádeme en CartDex, soy @${a}`, url }); else { await navigator.clipboard.writeText(url); avisar('Enlace copiado'); } } catch (z) { if (z.name !== 'AbortError') prompt('Copia el enlace:', url); } }; mostrar();
  }
  async function contesta(a) {
    if (!P().alias) { await x.alDia().catch(() => {}); if (!P().alias) return formAlias(() => contesta(a), `Para que @${esc(a)} pueda añadirte a ti, elige tu nombre público.`); }
    try { const { F, db, uid } = await x.cuenta.nube(), otro = await x.cuenta.uidDe(a); if (!otro || otro === uid) return; await publicar(true); await F.setDoc(F.doc(db, 'invitaciones', `${otro}_${uid}`), { a: otro, b: uid, n: P().alias, t: F.serverTimestamp() }); avisar(`@${a} ya puede añadirte`); }
    catch { avisar(`Has añadido a @${a}, pero no se le ha podido avisar. Abre otra vez su enlace`); }
  }
  const tira = async i => { llegan = llegan.filter(y => y !== i); try { const { F } = await x.cuenta.nube(); await F.deleteDoc(i.ref); } catch { /* saldrá otra vez */ } };
  async function mirarInvitaciones(avisa, suave) {
    const q = x.quien()?.uid; if (!q || !P().alias) { llegan = []; return; }
    // Al abrir la app, como mucho cada 10 minutos
    if (suave && Date.now() - (Number(localStorage.getItem('op-inv')) || 0) < 6e5) return; localStorage.setItem('op-inv', Date.now());
    try { const { F, db, uid } = await x.cuenta.nube(), r = await F.getDocs(F.query(F.collection(db, 'invitaciones'), F.where('a', '==', uid), F.limit(20))); if (x.quien()?.uid !== q) return; const t = r.docs.map(d => ({ n: String(d.data().n), u: String(d.data().b), ref: d.ref })); for (const i of t.filter(y => bloqueado(y.u))) tira(i); llegan = t.filter(i => ALIAS.test(i.n) && !bloqueado(i.u)); for (const i of llegan.filter(y => x.mis().amigos.includes(y.n))) tira(i); } catch { return; }
    pintarInvitaciones(); if (avisa && llegan.length) avisar(llegan.length === 1 ? `@${llegan[0].n} ha aceptado tu invitación` : `${llegan.length} personas han aceptado tu invitación`, 'Ver', () => x.abrir());
  }
  function pintarInvitaciones() { const c = $('#invitaciones'); if (c) c.innerHTML = llegan.length ? `<h2 class="sub">Han aceptado tu invitación <small>${llegan.length}</small></h2>${llegan.map((i, k) => `<div class="panel llega"><button class="llano" data-ver="${esc(i.n)}">@${esc(i.n)}</button><button class="pri" data-acepta="${k}">Añadir</button><button data-ignora="${k}">Ignorar</button></div>`).join('')}` : ''; }

  /* ---------- Página de amigos ---------- */
  function pintar() {
    const c = $('#amigos'); if (!c) return; if (!x.quien()) { c.innerHTML = x.muro(); return; } const a = P().alias, l = x.mis().amigos;
    c.innerHTML = `<div class="panel publico">${a ? `<p><b>Tu nombre público es @${esc(a)}</b><small class="suave">${P().noCmp ? 'No dejas comparar tus cartas' : 'Tus amigos pueden comparar cartas contigo'}${pub ? `. No se ha podido actualizar: ${esc(pub)}` : ''}</small></p><div class="acc varias"><button data-compartir-yo class="pri">Compartir</button><button data-alias>Cambiar</button></div>` : `<p><b>Tu perfil es privado</b><small class="suave">Actívalo para que tus amigos te encuentren y comparen cartas contigo.</small></p><div class="acc"><button class="pri" data-alias>Activar perfil público</button></div>`}</div>
      <button class="opc invita" data-invitar>${ico('mas')}<span>Invitar a un amigo<small>Con un enlace o un código QR</small></span></button><div id="invitaciones"></div>
      <form id="f-amigo"><input name="a" placeholder="Nombre público de tu amigo" autocapitalize="none" spellcheck="false" autocomplete="off" maxlength="21" aria-label="Nombre público de tu amigo" required><button class="pri">Buscar</button></form>
      <div id="liga"></div><h2 class="sub">Mis amigos <small>${l.length}</small></h2><div class="amigos">${l.map(i => `<button class="amigo" data-ver="${esc(i)}"><span class="suave">@${esc(i)}</span></button>`).join('') || '<p class="suave">Todavía no sigues a nadie. Pídele a un amigo su nombre público y búscalo aquí. No se le avisa de que lo añades.</p>'}</div>${pintaBloq()}`;
    pintarInvitaciones(); pintarLiga(c.querySelector('#liga'));
    for (const b of c.querySelectorAll('.amigo')) traer(b.dataset.ver).then(d => { if (d) b.innerHTML = perfil.mini(d.v, '@' + b.dataset.ver, d.cartas ? (k => `${k.tiene.length} repetidas que te faltan · ${k.tengo.length} tuyas que le faltan`)(comparar(x.mias(), d.cartas)) : 'No comparte sus cartas'); else b.innerHTML = `<span><b>@${esc(b.dataset.ver)}</b><small>Ya no es público</small></span>`; }, e => { b.innerHTML = `<span><b>@${esc(b.dataset.ver)}</b><small>${esc(e.message)}</small></span>`; });
  }
  /* ---------- Liga ---------- */
  let mes = true;
  async function pintarLiga(c) {
    const yo = P().alias, cab = `<h2 class="sub">Liga entre amigos</h2>`; if (!yo || !P().liga) { c.innerHTML = `${cab}<div class="panel publico"><p><b>Clasificación con vuestras partidas privadas</b><small class="suave">Ganar da 3 puntos y perder, 1. Se apunta sola al terminar cada partida de Combate y empieza de cero cada mes.</small></p><div class="acc"><button class="pri" data-alias="liga">Unirme a la liga</button></div></div>`; return; }
    c.innerHTML = `${cab}<p class="suave">Cargando la clasificación…</p>`; const am = x.mis().amigos.filter(i => i !== yo), r = await Promise.all(am.map(i => traer(i).then(d => [i, d], () => [i, null]))); if (!c.isConnected) return;
    const gente = new Map([[yo, leerLiga(publica(x.mis().partidas))], ...r.filter(y => y[1]?.liga).map(([i, d]) => [i, d.liga])]), nom = new Map(r.filter(y => y[1]).map(([i, d]) => [i, d.v.nombre])), t = tabla(gente, mes ? mesDe() : ''), fuera = am.length - (gente.size - 1), hay = t.filas.some(f => f.g + f.p);
    c.innerHTML = `${cab}<div class="idioma"><button data-liga="1" aria-pressed="${mes}">Este mes</button><button data-liga="0" aria-pressed="${!mes}">Siempre</button></div>
      ${gente.size < 2 ? '<p class="suave">Todavía no hay nadie más. Añade abajo a tus amigos y pídeles que se unan a la liga desde esta misma página.</p>' : `<ol class="liga">${t.filas.map((f, i) => `<li class="${f.k === yo ? 'yo' : ''}"><i>${hay ? i + 1 : '–'}</i><span><b>${esc(f.k === yo ? 'Tú' : nom.get(f.k) || f.k)}</b><small>@${esc(f.k)} · ${f.g} ${f.g === 1 ? 'ganada' : 'ganadas'}, ${f.p} ${f.p === 1 ? 'perdida' : 'perdidas'}</small></span><strong>${f.pts}<small> pts</small></strong></li>`).join('')}</ol>${hay ? '' : '<p class="suave">Aún no hay partidas. Jugad una privada en Combate y saldrá aquí.</p>'}`}
      ${t.espera ? `<p class="suave">${t.espera === 1 ? '1 partida espera' : `${t.espera} partidas esperan`} a que tu rival abra CartDex para confirmarla.</p>` : ''}${fuera > 0 && gente.size > 1 ? `<p class="suave">${fuera === 1 ? '1 amigo no juega' : `${fuera} amigos no juegan`} la liga.</p>` : ''}<p class="suave">Solo cuentan las partidas privadas entre personas de esta lista, con la liga activada y confirmadas por los dos.</p>`;
  }
  async function ver(a, invita = false) {
    a = limpiarAlias(a); if (!ALIAS.test(a)) return avisar('Ese nombre no es válido'); ficha.innerHTML = `${cab('@' + a)}<p class="suave">Buscando…</p>`; ficha.onclick = comunes; mostrar(); let d;
    try { d = await traer(a, true); } catch (e) { ficha.innerHTML = `${cab('@' + a)}<p class="aviso">No se ha podido abrir: ${esc(e.message)}.</p>`; return; }
    if (!d) { ficha.innerHTML = `${cab('@' + a)}<p>No hay ningún perfil público con ese nombre.</p><p class="suave">Comprueba que está bien escrito y que esa persona ha activado su perfil público en Portafolio → Amigos.</p>${x.mis().amigos.includes(a) ? '<div class="acc"><button data-quitar>Quitar de mis amigos</button></div>' : ''}`; ficha.onclick = e => e.target.closest('[data-quitar]') ? quitar(a) : comunes(e); return; }
    if (Object.values(bloq()).includes(a)) { ficha.innerHTML = `${cab('@' + esc(a))}<p><b>Has bloqueado a esta persona.</b></p><p class="suave">Si quieres volver a añadirla, desbloquéala abajo del todo, en Amigos.</p>`; return; }
    const yo = P().alias === a, sin = !x.quien(), es = x.mis().amigos.includes(a);
    ficha.innerHTML = `${cab('@' + esc(a), d.f ? `Al día del ${new Date(d.f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}` : '')}${invita && !yo ? `<p class="te-invita"><b>@${esc(a)} te invita a CartDex</b> ${es ? 'Ya está en tus amigos.' : sin ? 'Crea tu cuenta gratis para añadiros. No hace falta correo.' : 'Añádele para comparar cartas y jugar juntos.'}</p>` : ''}<div class="acc varias">${yo ? '<p class="suave">Así te ven los demás.</p>' : invita && sin ? '<button class="pri" data-entra="1">Crear cuenta</button><button data-entra>Ya tengo cuenta</button>' : `${invita && !es ? '<button class="pri" data-seguir>Añadir a amigos</button>' : ''}${d.cartas ? `<button${invita && !es ? '' : ' class="pri"'} data-comparar${x.quien() ? '' : ' data-acceso'}>Comparar cartas</button>` : ''}${invita && !es ? '' : `<button data-${es ? 'quitar' : 'seguir'}${x.quien() ? '' : ' data-acceso'}>${es ? 'Quitar de amigos' : 'Añadir a amigos'}</button>`}`}</div><div class="ajeno">${perfil.ajeno(d.v)}</div>`;
    ficha.onclick = e => { const n = e.target.closest('[data-entra]'); if (n) { ficha.close(); return x.pedir(() => ver(a, true), n.dataset.entra === '1'); } if (e.target.closest('[data-seguir]')) { if (x.mis().amigos.length >= 100) return avisar('Puedes tener hasta 100 amigos'); x.mis().amigos.push(a); ficha.close(); guardar(); pintar(); for (const i of llegan.filter(y => y.n === a)) tira(i).then(pintarInvitaciones); return invita ? contesta(a) : avisar(`@${a} está en tus amigos`); } if (e.target.closest('[data-quitar]')) return quitar(a); if (e.target.closest('[data-comparar]')) return verComparacion(a, d); comunes(e); };
  }
  function quitar(a) { x.mis().amigos = x.mis().amigos.filter(i => i !== a); ficha.close(); guardar(`@${a} ya no está en tus amigos`); pintar(); x.alQuitar?.(a); }
  function verComparacion(a, d) {
    const k = comparar(x.mias(), d.cartas), quiero = new Set(x.mis().deseos); let lado = 'tiene', set = '', tope = 40; const nombre = esc(d.v.nombre);
    const cartas = l => l.filter(([i]) => carta(i)).map(([i, n]) => ({ c: carta(i), n })).sort((p, q) => quiero.has(q.c.id) - quiero.has(p.c.id) || (q.c.precio || 0) - (p.c.precio || 0)), L = { tiene: cartas(k.tiene), tengo: cartas(k.tengo) };
    const dibujar = () => {
      const sets = [...new Set(L[lado].map(y => y.c.set))].sort((p, q) => p.localeCompare(q, 'es', { numeric: true })); if (!sets.includes(set)) set = ''; const l = L[lado].filter(y => !set || y.c.set === set);
      ficha.innerHTML = `${cab('Comparar con ' + nombre, `${k.comun} ${k.comun === 1 ? 'carta' : 'cartas'} en común`)}<div class="idioma"><button data-lado="tiene" aria-pressed="${lado === 'tiene'}">Te faltan (${L.tiene.length})</button><button data-lado="tengo" aria-pressed="${lado === 'tengo'}">Le faltan (${L.tengo.length})</button></div>
        <p class="suave">${lado === 'tiene' ? `Cartas que ${nombre} tiene repetidas y tú no tienes.` : `Cartas que tú tienes repetidas y ${nombre} no tiene.`} Cada versión e idioma cuenta por separado.</p>
        ${sets.length > 1 ? `<label class="campo">Colección<select><option value="">Todas</option>${sets.map(s => `<option${s === set ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></label>` : ''}
        <div>${l.slice(0, tope).map(y => fila(y.c, y.c.precio ? eur(y.c.precio) : '', `<small>${y.n} ${y.n === 1 ? 'repetida' : 'repetidas'}</small>${lado === 'tiene' && quiero.has(y.c.id) ? '<small class="sube">✓ La buscas</small>' : ''}`)).join('') || '<p class="suave">Ninguna por ahora.</p>'}</div>${l.length > tope ? `<div class="acc"><button data-mas>Ver más (${l.length - tope})</button></div>` : ''}<div class="acc"><button data-volver>Volver a su perfil</button></div>`;
      const s = ficha.querySelector('select'); if (s) s.onchange = () => { set = s.value; tope = 40; dibujar(); };
    };
    ficha.onclick = e => { const b = e.target.closest('button'); if (b?.dataset.lado) { lado = b.dataset.lado; tope = 40; return dibujar(); } if (b && 'mas' in b.dataset) { tope += 100; return dibujar(); } if (b && 'volver' in b.dataset) return ver(a); comunes(e); }; dibujar(); mostrar();
  }
  $('#v-otra').addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.liga) { mes = d.liga === '1'; return pintarLiga($('#liga')); } if ('alias' in d) { x.unirse = d.alias === 'liga'; formAlias(); } if ('compartirYo' in d) compartir(); if (d.ver) ver(d.ver); if ('invitar' in d) invitar(); if (d.desbloquea) { const l = bloq(), a = l[d.desbloquea]; delete l[d.desbloquea]; ponBloq(l); juntar(); pintar(); avisar(`@${a} ya no está en tus bloqueados`); }
    const i = llegan[d.acepta ?? d.ignora]; if (i) { if (d.acepta) { if (x.mis().amigos.length >= 100) return avisar('Puedes tener hasta 100 amigos'); if (!x.mis().amigos.includes(i.n)) x.mis().amigos.push(i.n); guardar(`@${i.n} está en tus amigos`); } tira(i); pintar(); } });
  $('#v-otra').addEventListener('submit', e => { if (e.target.id !== 'f-amigo') return; e.preventDefault(); ver(e.target.a.value); });
  function desdeEnlace() { const inv = location.hash.startsWith('#amigo='); if (!inv && !location.hash.startsWith('#u=') || !x.hay()) return false; let a = ''; try { a = decodeURIComponent(location.hash.slice(inv ? 7 : 3)); } catch { /* no vale */ } history.replaceState(null, '', location.pathname); if (!x.cuenta) return false; ver(a, inv); return true; }
  addEventListener('hashchange', desdeEnlace);
  return { juntar, bloquear, bloqueado, invitar, mirarInvitaciones, pintar, publicar, desdeEnlace, ver, quitar, traer };
}
