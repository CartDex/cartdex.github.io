// Mercado entre amigos: anuncios de «vendo» y «busco» y un chat por pareja. CartDex no cobra, no envía y no interviene.
// Solo se ven y se escriben dos personas que se siguen mutuamente; lo comprueban las reglas de la base de datos (firestore.rules)
import { crearFiltro } from './filtros.js';
import { TIENDA, SIGNO, alCampo } from './moneda.js';
const TOPE = 200, LARGO = 500, CABE = 38000, RATO = 3e5;
export const leerAnuncios = (z, estados) => { let l; try { l = JSON.parse(z); } catch { l = []; } return (Array.isArray(l) ? l : []).slice(0, TOPE).filter(a => a && (a.k === 'v' || a.k === 'b') && Number.isInteger(a.id) && a.n >= 1).map(a => ({ a: String(a.a || '').slice(0, 20), k: a.k, id: a.id, n: Math.min(999, Math.floor(a.n)), p: Number.isFinite(a.p) && a.p > 0 ? Math.min(1e6, a.p) : null, e: Object.hasOwn(estados, a.e) ? a.e : '', t: String(a.t || '').slice(0, 140), f: Number(a.f) || 0 })); };
export const leerMensajes = (z, ahora = Date.now()) => { let l; try { l = JSON.parse(z || '[]'); } catch { l = []; } return (Array.isArray(l) ? l : []).slice(-400).filter(m => Array.isArray(m) && typeof m[1] === 'string' && m[1]).map(m => ({ f: Math.min(Number(m[0]) || 0, ahora), t: m[1].slice(0, LARGO), id: Number.isInteger(m[2]) ? m[2] : 0 })); };
// Añade un mensaje a los míos y quita los más antiguos si no caben
export const sumar = (z, m) => { let l; try { l = JSON.parse(z || '[]'); } catch { l = []; } if (!Array.isArray(l)) l = []; l.push(m); while (l.length > 1 && JSON.stringify(l).length > CABE) l.shift(); return JSON.stringify(l); };

export function iniciarMercado(x) {
  const { $, esc, ico, eur, avisar, fila, carta, ficha, mostrar, comunes, estados, leerEuros } = x, yo = () => x.quien()?.uid, alias = () => x.mis().perfil.alias, enPagina = () => ['mercado', 'chats'].includes(x.pagina()) && !$('#v-otra').hidden;
  const cab = (t, s = '') => `<div class="cab"><h2>${t}${s && `<small class="suave">${s}</small>`}</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>`, activoEn = u => 'op-mer-' + u, vistoEn = u => 'op-mer-visto-' + u;
  let caja = null, E = null, lado = 'todo', clase = '', filtro = null, oir = null, abierto = null, vez = 0;
  const nuevo = () => ({ u: yo(), mios: null, de: new Map(), otros: new Map(), chats: new Map(), hora: 0 }), idChat = o => [yo(), o].sort().join('_'), campo = p => p[0] === yo() ? 'ma' : 'mb';
  const visto = () => { try { return JSON.parse(localStorage.getItem(vistoEn(yo()))) || {}; } catch { return {}; } };
  const denegado = e => String(e?.code || '').endsWith('permission-denied');
  /* ---------- Nube ---------- */
  const doc = (n, ...r) => n.F.doc(n.db, ...r);
  async function guardarMios(l) { const n = await x.cuenta.nube(); try { await n.F.setDoc(doc(n, 'mercado', n.uid), { z: JSON.stringify(l), t: n.F.serverTimestamp() }); } catch (e) { throw n.traducir(e); } E.mios = l; localStorage.setItem(activoEn(n.uid), l.length); }
  // Pone al día a quién sigo. Solo se quita a alguien si los datos de este dispositivo están al día con la nube
  async function seguidos(n) {
    const de = new Map((await n.F.getDocs(n.F.collection(n.db, 'sigue', n.uid, 'a'))).docs.map(d => [d.id, String(d.data().n)])), al = await x.alDia(), am = x.mis().amigos.filter(a => a !== alias()), hay = new Set(de.values());
    await Promise.all(am.filter(a => !hay.has(a)).map(async a => { const u = await x.cuenta.uidDe(a).catch(() => ''); if (!u || u === n.uid || x.bloqueado(u)) return; await n.F.setDoc(doc(n, 'sigue', n.uid, 'a', u), { n: a, t: n.F.serverTimestamp() }); de.set(u, a); }));
    for (const [u, a] of [...de]) if (!am.includes(a)) { if (al) await n.F.deleteDoc(doc(n, 'sigue', n.uid, 'a', u)).catch(() => {}); de.delete(u); }
    return de;
  }
  async function cargar(fresco) {
    if (E?.u !== yo()) { E = nuevo(); callar(); } const am = x.mis().amigos.join(); if (!fresco && E.mios && E.am === am && Date.now() - E.hora < 6e4) return; const este = E, n = await x.cuenta.nube();
    try {
      const m = await n.F.getDoc(doc(n, 'mercado', n.uid)); if (!m.exists() && await x.cuenta.mercadoFuera()) await n.F.setDoc(doc(n, 'mercado', n.uid), { z: '[]', t: n.F.serverTimestamp() }); else if (!m.exists()) { este.mios = null; este.hora = Date.now(); localStorage.removeItem(activoEn(n.uid)); return; }
      este.mios = m.exists() ? leerAnuncios(m.data().z, estados) : []; localStorage.setItem(activoEn(n.uid), este.mios.length); este.de = await seguidos(n); este.otros = new Map();
      // Si esa persona no me sigue o no ha activado el mercado, no se ve nada suyo
      await Promise.all([...este.de.keys()].map(async u => { try { const s = await n.F.getDoc(doc(n, 'mercado', u)); este.otros.set(u, s.exists() ? leerAnuncios(s.data().z, estados) : await x.cuenta.mercadoFuera(u) ? 'fuera' : 'sin'); } catch (e) { if (!denegado(e)) throw e; este.otros.set(u, 'no'); } })); este.hora = Date.now(); este.am = am;
    } catch (e) { throw n.traducir(e); }
  }
  /* ---------- Chats ---------- */
  function callar() { oir?.(); oir = null; }
  const entra = docs => { E.chats = new Map(docs.map(d => { const v = d.data(), otro = v.p.find(u => u !== yo()), mio = campo(v.p); return [otro, { mio: v[mio] || '', l: [...leerMensajes(v[mio]).map(m => ({ ...m, yo: true })), ...leerMensajes(v[mio === 'ma' ? 'mb' : 'ma']).map(m => ({ ...m, yo: false }))].sort((a, b) => a.f - b.f) }]; })); };
  async function escuchar() {
    if (oir || !E?.mios) return; const v = ++vez, u = E.u; oir = () => { vez++; };
    try { const { F, db } = await x.cuenta.vivo(); if (v !== vez) return; const q = F.query(F.collection(db, 'chats'), F.where('p', 'array-contains', u)); oir = F.onSnapshot(q, s => { if (E?.u !== u) return; entra(s.docs); if (abierto) pintarChat(); dibujar(); marca(); }, () => { oir = null; }); } catch (e) { if (v === vez) oir = null; if (enPagina()) avisar(e.message); }
  }
  let espera; const nuevos = o => { const h = visto()[o] || 0; return (E?.chats.get(o)?.l || []).filter(m => !m.yo && m.f > h).length; }, conocido = o => E?.de.get(o), total = () => E ? [...E.chats.keys()].filter(conocido).reduce((s, o) => s + nuevos(o), 0) : 0;
  const leido = o => { const l = E.chats.get(o)?.l.filter(m => !m.yo) || []; if (l.length && visto()[o] !== l.at(-1).f) { localStorage.setItem(vistoEn(yo()), JSON.stringify({ ...visto(), [o]: l.at(-1).f })); clearTimeout(espera); espera = setTimeout(() => x.leido(), 4000); } };
  const marca = () => { for (const b of document.querySelectorAll('[data-otra=mercado],[data-otra=chats]')) { let i = b.querySelector('.n-mer'); const n = total(); if (!i) { i = document.createElement('i'); i.className = 'n-mer'; b.append(i); } i.hidden = !n; i.textContent = n; } };
  async function mandar(o, texto, id) {
    const { F, db, uid } = await x.cuenta.vivo(), p = [uid, o].sort(), r = F.doc(db, 'chats', p.join('_')), k = campo(p), m = [Date.now(), texto, ...(id ? [id] : [])];
    try { await F.runTransaction(db, async t => { const s = await t.get(r); if (s.exists()) t.update(r, { [k]: sumar(s.data()[k], m), t: F.serverTimestamp() }); else t.set(r, { p, [k]: JSON.stringify([m]), t: F.serverTimestamp() }); }); }
    catch (e) { throw denegado(e) ? new Error(`No se puede escribir a @${conocido(o)}: tenéis que seguiros los dos y tener el mercado activado`) : (await x.cuenta.nube()).traducir(e); }
  }
  function abrirChat(o, anuncio) {
    const a = conocido(o); if (!a) return; abierto = { o, id: anuncio?.id || 0 };
    ficha.innerHTML = `${cab('@' + esc(a), 'Chat entre amigos')}<p class="aviso">Quedad en un sitio público y mira la carta antes de pagar. No mandes dinero por adelantado ni des contraseñas. Si eres menor, díselo antes a tu familia.</p><div class="chat" role="log" aria-label="Mensajes"></div>
      <form class="escribe"><textarea name="t" rows="2" maxlength="${LARGO}" required placeholder="Escribe un mensaje" aria-label="Mensaje">${anuncio ? esc(anuncio.k === 'v' ? `Hola, me interesa tu ${carta(anuncio.id)?.nombre || 'carta'}` : `Hola, tengo la ${carta(anuncio.id)?.nombre || 'carta'} que buscas`) : ''}</textarea><button class="pri">Enviar</button></form>
      <div class="acc varias"><button class="llano" data-borra-mios>Borrar mis mensajes</button><button class="llano" data-bloquea>Bloquear</button><button class="llano" data-abuso>Avisar de un abuso</button></div>`;
    const f = ficha.querySelector('form'), b = f.querySelector('button');
    f.onsubmit = async e => { e.preventDefault(); const t = f.t.value.trim(); if (!t || b.disabled) return; b.disabled = true; try { await mandar(o, t, abierto?.id); x.push.avisa(o); if (abierto) abierto.id = 0; f.t.value = ''; } catch (z) { avisar(z.message); } b.disabled = false; f.t.focus(); };
    f.t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover)').matches) { e.preventDefault(); f.requestSubmit(); } };
    ficha.onclick = async e => {
      if (e.target.closest('[data-borra-mios]')) { if (!confirm('¿Borrar todos los mensajes que has escrito en este chat? También dejará de verlos la otra persona.')) return; try { await vaciar(o); avisar('Mensajes borrados'); } catch (z) { avisar(z.message); } return; }
      if (e.target.closest('[data-bloquea]')) { if (!confirm(`¿Bloquear a @${a}? Saldrá de tus amigos, dejaréis de ver vuestros anuncios y no podréis escribiros.`)) return; try { await dejar(a); } catch (z) { return avisar(z.message); } x.quitarAmigo(a); x.bloquear(o, a); return; }
      if (e.target.closest('[data-abuso]')) { const c = x.contacto; if (!c?.includes('@')) return; const l = document.createElement('a'); l.href = `mailto:${c}?subject=${encodeURIComponent('Abuso en el mercado de CartDex')}&body=${encodeURIComponent(`Persona: @${a}\n\n`)}`; l.click(); return avisar(`Cuéntalo y añade capturas de pantalla en un correo a ${c}`); }
      comunes(e);
    };
    pintarChat(true); mostrar(); escuchar();
  }
  const dia = f => new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
  function pintarChat(baja) {
    const c = ficha.querySelector('.chat'); if (!ficha.open && !baja || !c) return; const l = E.chats.get(abierto.o)?.l || [], abajo = baja || c.scrollHeight - c.scrollTop - c.clientHeight < 60; let d = '';
    c.innerHTML = l.map(m => { const h = dia(m.f), s = h !== d ? `<p class="dia">${h}</p>` : '', y = m.id && carta(m.id); d = h; return `${s}<div class="msj${m.yo ? ' yo' : ''}">${y ? `<small>${esc(y.nombre)} · ${esc(y.num)}</small>` : ''}<span>${esc(m.t)}</span><time>${new Date(m.f).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</time></div>`; }).join('') || '<p class="suave">Todavía no hay mensajes.</p>';
    if (abajo) requestAnimationFrame(() => { c.scrollTop = c.scrollHeight; }); leido(abierto.o); marca();
  }
  async function vaciar(o) { const n = await x.cuenta.nube(), r = doc(n, 'chats', idChat(o)); try { const s = await n.F.getDoc(r); if (!s.exists()) return; const k = campo(s.data().p); if (s.data()[k === 'ma' ? 'mb' : 'ma']) await n.F.updateDoc(r, { [k]: '', t: n.F.serverTimestamp() }); else await n.F.deleteDoc(r); } catch (e) { throw n.traducir(e); } }
  ficha.addEventListener('close', () => { if (!abierto) return; abierto = null; if (enPagina()) dibujar(); });
  /* ---------- Seguir y dejar de seguir ---------- */
  const usa = () => yo() && localStorage.getItem(activoEn(yo()));
  // Al quitar a un amigo se corta al momento, aunque no se abra el mercado
  async function dejar(a) { const n = await x.cuenta.nube(); try { const s = await n.F.getDocs(n.F.collection(n.db, 'sigue', n.uid, 'a')); await Promise.all(s.docs.filter(d => d.data().n === a).map(d => n.F.deleteDoc(d.ref))); } catch (e) { throw n.traducir(e); } if (E) { E.hora = 0; for (const [u, k] of E.de) if (k === a) { E.de.delete(u); E.otros.delete(u); } } marca(); }
  /* ---------- Página ---------- */
  function pagina(c, chats) { lado = chats ? 'chat' : 'todo'; caja = c; c.id = 'mercado'; filtro = null; abre(); }
  async function abre(fresco) {
    const c = caja; if (!yo()) { c.innerHTML = x.muro(); return; }
    if (!alias()) { c.innerHTML = `<div class="panel publico"><p><b>Para usar el mercado hace falta un nombre público</b><small class="suave">Así tus amigos te encuentran y sabéis quién es cada uno.</small></p><div class="acc"><button class="pri" data-alias>Activar perfil público</button></div></div>`; return; }
    try { await cargar(fresco); } catch (e) { if (c.isConnected) c.innerHTML = `<p class="aviso">No se ha podido abrir el mercado: ${esc(e.message)}.</p><div class="acc"><button data-mer="otra">Probar otra vez</button></div>`; return; }
    if (!c.isConnected || caja !== c) return; if (!E.mios) return activar(); esqueleto(); escuchar(); cuentaAvisos();
  }
  function activar() {
    caja.innerHTML = `<div class="panel mer-alta"><h2>${x.pagina() === 'chats' ? 'Para chatear con tus amigos, activa el mercado' : 'Compra y vende cartas con tus amigos'}</h2><ul><li><b>Solo amigos:</b> ven tus anuncios y te escriben las personas que sigues y que también te siguen a ti.</li><li><b>Sin pagos ni envíos:</b> CartDex solo os pone en contacto. El precio, la entrega y el dinero los acordáis vosotros.</li><li><b>Con cuidado:</b> añade solo a gente que conozcas y quedad en un sitio público.</li></ul>
      <form><label class="ver"><input type="checkbox" required> Tengo al menos 14 años y entiendo que CartDex no responde de los tratos. Si soy menor, lo hablaré con mi familia.</label><div class="acc"><button class="pri">Activar el mercado</button></div></form><p class="suave">Puedes desactivarlo cuando quieras. Más detalles en la <a href="privacidad.html" target="_blank">página de privacidad</a>.</p></div>`;
    caja.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('.pri'); b.disabled = true; try { await guardarMios([]); await abre(true); avisar('Mercado activado'); } catch (z) { avisar(z.message); b.disabled = false; } };
  }
  function esqueleto() {
    caja.innerHTML = `<div class="idioma" id="mer-lados"></div><div id="mer-anuncios"><div class="tipos" id="mer-clase"></div><div id="mer-filtro" class="filtro"></div></div><div id="mer-lista"></div>`;
    filtro = crearFiltro(caja.querySelector('#mer-filtro'), x.usoFiltro(), () => dibujar()); x.pideDatos(() => dibujar()); dibujar();
  }
  const detalle = (a, quien) => `<small class="mer-d"><b class="${a.k}">${a.k === 'v' ? 'Vende' : 'Busca'}</b> ${quien ? `@${esc(quien)} · ` : ''}${a.n} ${a.n === 1 ? 'copia' : 'copias'}${a.e ? ` · ${estados[a.e]}` : ''}</small>${a.t ? `<small class="mer-t">${esc(a.t)}</small>` : ''}`, dinero = a => a.p ? eur(a.p) : a.k === 'v' ? 'A convenir' : '';
  // Avisos en el móvil: se ve si están puestos y, tras probarlos, dónde se ha quedado el aviso
  let dicho = '', haciendo = '', fuera = 0; const cuentaAvisos = async () => { if (!x.push.hay || x.push.activo()) return; try { const n = await x.cuenta.avisosEn(); if (n !== fuera) { fuera = n; dibujar(); } } catch { /* sin conexión */ } };
  const panelAvisos = () => !x.push.hay ? '' : x.push.bloqueados() ? `<div class="panel publico"><p><b>Los avisos están bloqueados</b><small class="suave">Tu dispositivo no deja que CartDex te avise. Para permitirlo:</small></p><ol class="pasos">${x.push.pasos().map(t => `<li>${t}</li>`).join('')}</ol><div class="acc"><button class="pri" data-mer="push">Ya lo he permitido</button></div></div>` : `<div class="panel publico"><p><b>${x.push.activo() ? 'Avisos activados en este dispositivo' : fuera ? 'Avisos activados en tu cuenta' : 'Entérate cuando te escriban'}</b><small class="suave">${x.push.activo() ? 'Te avisa cuando te escriben, aunque tengas CartDex cerrada.' : fuera ? 'Te llegan donde ya los activaste. Si los activas también aquí, te llegarán a los dos sitios.' : 'Recibe un aviso en este dispositivo, aunque tengas CartDex cerrada. No enseña el nombre ni el mensaje.'}</small></p>${dicho ? `<p class="aviso" role="status">${esc(dicho)}</p>` : ''}<div class="acc">${haciendo ? `<button disabled>${haciendo}</button>` : x.push.activo() ? '<button class="pri" data-mer="probar">Probar aviso</button><button data-mer="push">Quitar los avisos</button>' : `<button${fuera ? '' : ' class="pri"'} data-mer="push">${fuera ? 'Activar también aquí' : 'Activar los avisos'}</button>`}</div></div>`;
  async function probarAviso() { const r = await x.push.probar(); dicho = r.sale ? 'El aviso ha llegado a este dispositivo. Si no lo has visto, el móvil lo está escondiendo: abre sus ajustes, entra en Notificaciones y permite las de CartDex o las de tu navegador. Mira también que no esté en «No molestar».' : r.llega ? 'El aviso ha llegado, pero el navegador no ha podido enseñarlo. Permite las notificaciones de CartDex en los ajustes del navegador.' : `El aviso ha salido, pero todavía no ha llegado (${r.dato}). La primera vez puede tardar: espera un minuto y repite la prueba. Si sigue igual, quita el ahorro de batería para tu navegador.`; }
  function dibujar() {
    if (!enPagina() || !caja?.querySelector('#mer-lados') || !E?.mios) return; caja.querySelector('#mer-lados').hidden = x.pagina() === 'chats'; const n = total(), L = caja.querySelector('#mer-lista');
    caja.querySelector('#mer-lados').innerHTML = [['todo', 'Anuncios'], ['mio', `Los míos (${E.mios.length})`], ['chat', `Chats${n ? ` (${n})` : ''}`]].map(([k, t]) => `<button data-lado-m="${k}" aria-pressed="${lado === k}">${t}</button>`).join(''); caja.querySelector('#mer-anuncios').hidden = lado !== 'todo';
    if (lado === 'chat') { const l = [...E.de].filter(([u]) => Array.isArray(E.otros.get(u)) || E.otros.get(u) === 'fuera' || E.chats.get(u)?.l.length).map(([u, a]) => ({ u, a, m: E.chats.get(u)?.l.at(-1), n: nuevos(u) })).sort((a, b) => (b.m?.f || 0) - (a.m?.f || 0)); L.innerHTML = `${panelAvisos()}<div class="amigos">${l.map(y => `<button class="amigo" data-chat="${y.u}"><span><b>@${esc(y.a)}</b><small>${y.m ? `${y.m.yo ? 'Tú: ' : ''}${esc(y.m.t.slice(0, 80))}` : 'Empezar un chat'}</small></span>${y.n ? `<i class="n-mer">${y.n}</i>` : ''}</button>`).join('') || vacio()}</div>`; return; }
    if (lado === 'mio') { L.innerHTML = `<div class="acc"><button class="pri" data-mer="nuevo">${ico('mas')}Nuevo anuncio</button></div>${E.mios.filter(a => carta(a.id)).map(a => fila(carta(a.id), dinero(a), detalle(a)).replace(/data-id="[^"]*"/, `data-mio="${esc(a.a)}"`)).join('') || '<p class="suave">No tienes ningún anuncio. Pon lo que vendes o lo que buscas y lo verán tus amigos.</p>'}<div class="acc"><button class="llano" data-mer="cerrar">Desactivar el mercado</button></div>`; return; }
    const quiero = new Set(x.mis().deseos), mias = x.mias(), t = [...E.otros].filter(([, l]) => Array.isArray(l)).flatMap(([u, l]) => l.map(a => ({ ...a, u }))).filter(a => carta(a.id)), interesa = a => a.k === 'v' ? quiero.has(a.id) : mias.has(a.id);
    caja.querySelector('#mer-clase').innerHTML = t.length ? [['', 'Todos'], ['v', 'Venden'], ['b', 'Buscan']].map(([k, y]) => `<button data-clase-m="${k}" aria-pressed="${clase === k}">${y} <small>${k ? t.filter(a => a.k === k).length : t.length}</small></button>`).join('') : '';
    filtro.pon(t.map(a => carta(a.id))); const l = t.filter(a => (!clase || a.k === clase) && filtro.pasa(carta(a.id))).sort((a, b) => interesa(b) - interesa(a) || b.f - a.f);
    L.innerHTML = l.map(a => fila(carta(a.id), dinero(a), detalle(a, conocido(a.u)) + (interesa(a) ? `<small class="sube">✓ ${a.k === 'v' ? 'La buscas' : 'La tienes'}</small>` : '')).replace(/data-id="[^"]*"/, `data-anuncio="${a.u}|${esc(a.a)}"`)).join('') || (t.length ? '<p class="suave">Ningún anuncio coincide. Prueba a quitar filtros.</p>' : vacio());
    const falta = [...E.otros].filter(([, l]) => l === 'no' || l === 'sin').map(([u, l]) => [conocido(u), l]); if (falta.length) L.insertAdjacentHTML('beforeend', `<details class="mer-falta"><summary>Amigos que aún no salen (${falta.length})</summary>${falta.map(([a, l]) => `<p><b>@${esc(a)}</b><small class="suave">${l === 'no' ? 'No te sigue todavía. Pídele que te añada a sus amigos y que abra el mercado.' : 'Todavía no ha activado el mercado.'}</small></p>`).join('')}</details>`);
  }
  const vacio = () => `<div class="panel publico"><p><b>${E.de.size ? 'Tus amigos no tienen anuncios' : 'Todavía no tienes amigos en CartDex'}</b><small class="suave">Para veros, los dos tenéis que añadiros como amigos y activar el mercado. Tu nombre es @${esc(alias())}.</small></p><div class="acc"><button data-otra="amigos">Ir a Amigos</button></div></div>`;
  function verAnuncio(u, k) {
    const a = E.otros.get(u)?.find?.(y => y.a === k), c = a && carta(a.id); if (!c) return;
    ficha.innerHTML = `${cab(`${a.k === 'v' ? 'Vende' : 'Busca'} @${esc(conocido(u))}`)}${fila(c, dinero(a), detalle(a))}<p class="suave">${c.precio ? `En ${TIENDA} vale unos ${eur(c.precio)}. ` : ''}Toca la carta para ver su ficha.</p><div class="acc"><button class="pri" data-hablar>${ico('mensaje')}Escribir a @${esc(conocido(u))}</button></div>`;
    ficha.onclick = e => e.target.closest('[data-hablar]') ? abrirChat(u, a) : comunes(e); mostrar();
  }
  // Nuevo anuncio o cambiar uno. Sin carta, primero se elige
  function elegir() {
    ficha.innerHTML = `${cab('Nuevo anuncio', 'Elige la carta')}<label class="lupa">${ico('buscar')}<input type="search" placeholder="Nombre o código" autocomplete="off" aria-label="Buscar carta"></label><div data-l></div>`; const i = ficha.querySelector('input'), l = ficha.querySelector('[data-l]');
    const ver = () => { const p = x.usoFiltro().llano(i.value).split(/\s+/).filter(Boolean), m = x.mias(), r = (p.length ? x.cartas() : [...m.keys()].map(carta).filter(Boolean)).filter(c => p.every(w => c.busca.includes(w))).sort((a, b) => m.has(b.id) - m.has(a.id) || (b.precio || 0) - (a.precio || 0)).slice(0, 40); l.innerHTML = r.map(c => fila(c, c.precio ? eur(c.precio) : '', m.has(c.id) ? '<small class="sube">✓ La tienes</small>' : '').replace('data-id=', 'data-pon=')).join('') || `<p class="suave">${p.length ? 'No hay ninguna carta así.' : 'Escribe el nombre o el código de la carta.'}</p>`; };
    i.oninput = ver; ver(); ficha.onclick = e => { const b = e.target.closest('[data-pon]'); if (b) return formar(Number(b.dataset.pon)); comunes(e); }; mostrar();
  }
  function formar(id, k) {
    const a = E.mios.find(y => y.a === k), c = carta(id), tengo = x.mias().has(id); if (!c) return; const v = a?.k || (tengo ? 'v' : 'b');
    ficha.innerHTML = `${cab(a ? 'Cambiar anuncio' : 'Nuevo anuncio')}${fila(c, c.precio ? eur(c.precio) : '')}<form><div class="idioma"><button type="button" data-k="v" aria-pressed="${v === 'v'}">La vendo</button><button type="button" data-k="b" aria-pressed="${v === 'b'}">La busco</button></div>
      <div class="campos"><label>Cantidad<input name="n" type="number" inputmode="numeric" min="1" max="999" step="1" required value="${a?.n || 1}"></label><label>Precio por carta (${SIGNO})<input name="p" inputmode="decimal" placeholder="Opcional" value="${a?.p ? alCampo(a.p) : ''}"></label><label class="ancho">Estado<select name="e">${Object.entries(estados).map(([e, t]) => `<option value="${e}"${(a?.e || '') === e ? ' selected' : ''}>${t}</option>`).join('')}</select></label><label class="ancho">Nota<input name="t" maxlength="140" placeholder="Por ejemplo: la puedo llevar a la tienda el sábado" value="${esc(a?.t || '')}"></label></div>
      <p class="suave">Lo verán solo los amigos que también te siguen. No pongas tu teléfono ni tu dirección.</p><div class="acc varias"><button class="pri">${a ? 'Guardar cambios' : 'Publicar anuncio'}</button>${a ? '<button type="button" class="baja" data-quita>Quitar</button>' : ''}</div></form>`;
    const f = ficha.querySelector('form'), hecho = async (l, t) => { const b = f.querySelector('.pri'); b.disabled = true; try { await guardarMios(l); ficha.close(); lado = 'mio'; if (enPagina()) dibujar(); avisar(t, ...(enPagina() ? [] : ['Ver', () => x.abrir()])); } catch (z) { b.disabled = false; avisar(z.message); } };
    let tipo = v; ficha.onclick = e => { const b = e.target.closest('button'); if (b?.dataset.k) { tipo = b.dataset.k; for (const y of f.querySelectorAll('[data-k]')) y.setAttribute('aria-pressed', y === b); return; } if (b && 'quita' in b.dataset) return hecho(E.mios.filter(y => y !== a), 'Anuncio quitado'); comunes(e); };
    f.onsubmit = e => { e.preventDefault(); const p = leerEuros(f.p); if (p === undefined) return; if (!a && E.mios.length >= TOPE) return avisar(`Puedes tener hasta ${TOPE} anuncios`); const y = { a: a?.a || Math.random().toString(36).slice(2, 10), k: tipo, id, n: Number(f.n.value), p: p || null, e: f.e.value, t: f.t.value.trim(), f: Date.now() }; hecho(a ? E.mios.map(z => z === a ? y : z) : [y, ...E.mios], a ? 'Anuncio cambiado' : 'Anuncio publicado'); };
    mostrar();
  }
  // Desde la ficha de una carta
  async function anunciar(id) { if (!alias()) return x.abrir(); try { await cargar(); } catch (e) { return avisar(e.message); } if (!E.mios) return x.abrir(); formar(id); }
  $('#v-otra').addEventListener('click', async e => {
    if (!enPagina()) return; const b = e.target.closest('button'), d = b?.dataset; if (!d) return;
    if (d.ladoM) { lado = d.ladoM; return dibujar(); } if ('claseM' in d) { clase = d.claseM; return dibujar(); } if (d.chat) return abrirChat(d.chat); if (d.mio) { const a = E.mios.find(y => y.a === d.mio); return a && formar(a.id, a.a); } if (d.anuncio) return verAnuncio(...d.anuncio.split('|'));
    if (d.mer === 'otra') return abre(true); if (d.mer === 'nuevo') return elegir();
    if (d.mer === 'push' || d.mer === 'probar') {
      const quita = d.mer === 'push' && x.push.activo(); haciendo = quita ? 'Quitando…' : d.mer === 'probar' ? 'Enviando… espera sin salir' : 'Activando… puede tardar un minuto o dos'; dicho = ''; dibujar();
      try { if (quita) await x.push.quitar(); else { if (d.mer === 'push') { await x.push.activar(); haciendo = 'Enviando… espera sin salir'; dibujar(); } await probarAviso(); } } catch (z) { dicho = z.message; if (x.push.bloqueados()) avisar('Los avisos siguen bloqueados en este dispositivo'); } haciendo = ''; return dibujar();
    }
    if (d.mer === 'cerrar') { if (!confirm('¿Desactivar el mercado? Se borran tus anuncios y los mensajes que has escrito, y nadie podrá escribirte.')) return; b.disabled = true; try { await x.cuenta.borrarMercado(); x.push.quitar().catch(() => {}); callar(); localStorage.removeItem(activoEn(yo())); E = null; avisar('Mercado desactivado'); abre(true); } catch (z) { b.disabled = false; avisar(z.message); } }
  });
  ficha.addEventListener('close', () => { if (enPagina() && caja?.querySelector('[data-alias]') && alias()) abre(true); });
  // Mensajes nuevos: se miran al abrir la app y al volver a ella, como mucho cada 5 minutos
  let mirado = 0; async function mirar() { if (!usa() || oir || document.hidden || Date.now() - mirado < RATO) return; mirado = Date.now(); try { if (E?.u !== yo()) E = nuevo(); const n = await x.cuenta.nube(), s = await n.F.getDocs(n.F.query(n.F.collection(n.db, 'chats'), n.F.where('p', 'array-contains', n.uid))); if (!E.de.size) E.de = new Map((await n.F.getDocs(n.F.collection(n.db, 'sigue', n.uid, 'a'))).docs.map(d => [d.id, String(d.data().n)]).filter(d => x.mis().amigos.includes(d[1]))); entra(s.docs); marca(); const k = total(); if (k && !enPagina()) avisar(k === 1 ? 'Tienes un mensaje nuevo en el mercado' : `Tienes ${k} mensajes nuevos en el mercado`, 'Ver', () => x.abrir('chats')); } catch { /* sin conexión: ya se mirará */ } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!abierto) callar(); } else if (enPagina() && E?.mios) { escuchar(); dibujar(); } else mirar(); });
  // Los amigos o el nombre han cambiado en otra web de CartDex
  const refresca = () => { if (enPagina() && !abierto) abre(true); };
  // Al salir de la página se deja de escuchar, para no gastar
  new MutationObserver(() => { if ($('#v-otra').hidden && !abierto) callar(); }).observe($('#v-otra'), { attributes: true, attributeFilter: ['hidden'] });
  const verChats = () => x.abrir('chats');
  return { refresca, pagina, dibujar, verChats, dejar: a => usa() ? dejar(a) : Promise.resolve(), anunciar, mirar, cambiaCuenta: () => { callar(); E = null; mirado = 0; marca(); if (enPagina()) abre(true); } };
}
