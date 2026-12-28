// Zona de combate: otra «pantalla» dentro de CartDex, con su propia portada y su mesa de juego
import { Partida, dilo, dicond, dqn, MIL, claveTxt } from './motor.js';
import { ia } from './rival.js';
import { errores } from './simulador.js';
import { iniciarTaller } from './taller.js';
import { iniciarMesa, estilo, leerMesa, ligera, conFotos } from './mesa.js';
import { abrirSala, nuevoCodigo, limpiarCodigo } from './sala.js';

export function iniciarCombate(a) {
  const { $, esc, ico, avisar } = a, caja = $('#combate'), K_MAZO = 'op-combate', K_SALA = 'op-sala', dormir = ms => new Promise(r => setTimeout(r, ms));
  let D = null, EF = null, dentro = false, G = null, mazo = null, rival = -1, pagina = 'inicio', error = '', codigo = '', S = null;
  const imagen = (n, t = 200, id = 0) => { const c = a.carta(n, id); return c?.img ? `<img src="${esc(a.foto(c, t))}" alt="" draggable="false">` : `<i class="cz-sin">${esc(EF?.[n]?.[0] || n || '')}</i>`; }, nom = n => EF[n]?.[0] || n;
  const metas = () => D.meta.mazos.filter(m => m.listas?.length && EF[m.l]).map(m => ({ nombre: nom(m.l), l: m.l, c: m.listas[0].c, de: `Torneo · ${m.g}` })), total = c => c.reduce((s, x) => s + x[1], 0), vale = m => m && D.cartas[m.l]?.[1] === 'L' && EF[m.l] && Array.isArray(m.c) && total(m.c) === 50 && m.c.every(([n, k]) => D.cartas[n] && EF[n] && Number.isInteger(k) && k > 0) && !errores(D, m.l, m.c, false).length;
  const mios = () => a.libre() ? a.mis().mazos.filter(m => EF[m.l]).map(m => ({ nombre: m.nombre || nom(m.l), l: m.l, c: m.c, m: m.m, x: m.x, mio: 1 })) : [];
  // El arte que ha elegido cada jugador: las 51 primeras cartas son del anfitrión
  const artes = x => x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([n, i]) => D.cartas[n] && Number.isInteger(i)).slice(0, 51)) : {}, figura = (c, t) => imagen(c.n, t, G.artes?.[c.u > 51 ? 1 : 0]?.[c.n]);
  async function cargar() { if (D && EF) return; const [d, e] = await Promise.all([a.datos(), fetch('datos/efectos.json').then(r => { if (!r.ok) throw new Error('efectos'); return r.json(); })]); if (!d) throw new Error('mazos'); D = d; EF = e; try { const g = JSON.parse(localStorage.getItem(K_MAZO)); if (vale(g)) mazo = g; } catch { /* nada guardado */ } mazo ||= metas().find(vale); reversos(); }

  /* ---------- Entrar y salir, como quien cambia de escritorio ---------- */
  async function abrir(sala) {
    if (!dentro) { dentro = true; history.pushState({ combate: 1 }, '', location.pathname + '#combate'); caja.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('en-combate'))); }
    pagina = 'inicio'; caja.innerHTML = `${barraArriba()}<p class="cz-carga">Preparando la mesa…</p>`; try { await cargar(); } catch { caja.innerHTML = `${barraArriba()}<p class="cz-carga">No se han podido cargar los mazos. Comprueba la conexión y vuelve a entrar.</p>`; return; }
    if (sala) { codigo = limpiarCodigo(sala); pagina = 'privada'; } pintar();
  }
  function cerrar() { dentro = false; document.documentElement.classList.remove('en-combate'); setTimeout(() => { if (!dentro) { caja.hidden = true; caja.innerHTML = ''; } }, 420); }
  const jugando = () => G && !G.v?.fin;
  async function salir() { if (!G) M.cierra(); if (jugando() && !confirm('¿Salir de la partida? Contará como derrota.')) return false; terminar(); history.state?.combate ? history.back() : cerrar(); return true; }
  addEventListener('popstate', () => { if (!dentro || history.state?.combate) return; if (jugando() && !confirm('¿Salir de la partida? Contará como derrota.')) { history.pushState({ combate: 1 }, '', location.pathname + '#combate'); return; } terminar(); cerrar(); });
  addEventListener('beforeunload', e => { if (jugando()) { e.preventDefault(); e.returnValue = ''; } });
  function terminar() { document.documentElement.classList.remove('anima'); document.querySelectorAll('.cz-dados').forEach(e => e.remove()); if (G) { G.muerta = true; if (S && !G.v?.fin) S.enviar({ adios: 1 }); } G = null; if (S) { const s = S; S = null; setTimeout(() => s.cerrar(s.mia), 900); if (s.mia) localStorage.removeItem(K_SALA); } }

  /* ---------- Portada ---------- */
  const barraArriba = () => `<header class="cz-arriba"><button data-z="salir">${ico('volver')}<span>CartDex</span></button><b class="cz-marca">COMBATE</b><span class="cz-hueco"></span></header>`;
  const tira = () => `<div class="cz-mazo"><span class="cz-lider">${imagen(mazo.l, 200, mazo.x?.[mazo.l])}</span><span><small>Mazo equipado</small><b>${esc(mazo.nombre)}</b><small>${esc(nom(mazo.l))} · ${mazo.mio ? 'tuyo' : 'de torneo'}</small></span><button data-z="mazos">Cambiar</button></div>`;
  const pestanas = () => ['inicio', 'mazos', 'meta', 'taller', 'privada', 'diseno'].includes(pagina) ? `<div class="cz-pest" role="group" aria-label="Secciones de Combate">${[['inicio', 'combate', 'Jugar'], ['mazos', 'mazos', 'Mazos'], ['meta', 'grafica', 'Meta'], ['diseno', 'editar', 'Mi mesa']].map(([k, i, t]) => `<button data-z="${k}" aria-pressed="${pagina === k || k === 'mazos' && pagina === 'taller' || k === 'inicio' && pagina === 'privada'}">${ico(i)}<span>${t}</span></button>`).join('')}</div>` : '';
  function pintar(quieto) {
    if (!dentro || G || !D) return; let h = ''; const y = caja.scrollTop; T.limpia();
    if (pagina === 'inicio') h = `<h1>Elige tu modalidad</h1>${tira()}<div class="cz-modos">
      <article class="cz-modo ia"><span class="cz-sello">En solitario</span>${ico('mazos')}<h2>Contra la IA</h2><p>Practica a tu ritmo contra un mazo de torneo. No hace falta cuenta.</p><label>Rival<select id="cz-rival"><option value="-1">Sorpresa</option>${metas().map((m, i) => `<option value="${i}"${i === rival ? ' selected' : ''}>${esc(m.nombre)} (${m.l})</option>`).join('')}</select></label><button class="pri" data-z="ia">Jugar</button></article>
      <article class="cz-modo priv"><span class="cz-sello">Online</span>${ico('amigos')}<h2>Partida privada</h2><p>Crea una sala y pasa el código a un amigo, o entra con el suyo.</p><button class="pri" data-z="privada">Entrar</button></article></div>
      <p class="cz-nota">Se juega con las reglas oficiales: la mesa solo deja hacer jugadas legales y aplica sola los costes, los ataques, los counters, los Trigger y los efectos.</p>`;
    else if (pagina === 'mazos') h = `${T.mazos()}<div class="cz-lista">${metas().map((m, i) => vale(m) ? `<button data-z="usar" data-i="${i}"><span class="cz-lider">${imagen(m.l)}</span><span><b>${esc(m.nombre)}</b><small>${m.l}</small></span></button>` : '').join('')}</div>`;
    else if (pagina === 'meta') h = T.meta(); else if (pagina === 'diseno') h = M.html(); else if (pagina === 'taller') h = T.taller();
    else if (pagina === 'privada') h = `<button class="cz-atras" data-z="inicio">${ico('volver')} Modalidades</button><h1>Partida privada</h1>${!a.cuenta() ? '<p class="cz-nota">Las partidas online no están disponibles aquí.</p>' : !a.cuenta().quien ? `<p class="cz-nota">Para jugar con un amigo hace falta una cuenta. Es gratis y no pide correo.</p><div class="cz-fila"><button class="pri" data-z="crear-cuenta">Crear cuenta</button><button data-z="cuenta">Iniciar sesión</button></div>` : `${tira()}<div class="cz-modos"><article class="cz-modo priv"><h2>Crear una sala</h2><p>Te damos un código de 6 letras para tu amigo.</p><button class="pri" data-z="crear">Crear sala</button></article><article class="cz-modo ia"><h2>Unirme con un código</h2><form id="cz-codigo"><input name="c" value="${esc(codigo)}" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234" aria-label="Código de la sala"><button class="pri">Entrar</button></form></article></div>`}${error ? `<p class="cz-error" role="alert">${esc(error)}</p>` : ''}`;
    else if (pagina === 'espera') h = `<h1>Sala creada</h1><p class="cz-nota">Pásale este código o el enlace a tu amigo. La partida empieza en cuanto entre.</p><p class="cz-cod" aria-label="Código">${esc(codigo)}</p><div class="cz-fila"><button class="pri" data-z="compartir">${ico('compartir')} Compartir enlace</button><button data-z="cancelar">Cancelar</button></div><p class="cz-esperando"><i></i>Esperando a tu rival. No cierres esta pantalla</p>`;
    else if (pagina === 'uniendo') h = `<h1>Entrando en ${esc(codigo)}</h1><p class="cz-esperando"><i></i>Conectando con la mesa…</p><button data-z="cancelar">Cancelar</button>`;
    caja.innerHTML = `${barraArriba()}${pestanas()}<div class="cz-portada${pagina === 'taller' ? ' ancha' : ''}">${h}</div>`; caja.scrollTop = quieto === true ? y : 0; if (pagina === 'diseno') M.muestra(); else M.cierra();
    $('#cz-rival')?.addEventListener('change', e => { rival = Number(e.target.value); }); $('#cz-codigo')?.addEventListener('submit', e => { e.preventDefault(); codigo = limpiarCodigo(e.target.c.value); codigo.length === 6 ? unirse() : (error = 'El código tiene 6 letras o números', pintar()); });
  }

  /* ---------- Diseño de cada jugador ---------- */
  const K_VER = 'op-mesa-rival', verSuyo = () => localStorage.getItem(K_VER) !== '0', artLider = (n, x) => (x && Number.isInteger(x[n]) ? a.carta(n, x[n]) : a.carta(n, 0))?.id || 0, hoja0 = document.head.appendChild(document.createElement('style'));
  // m: diseño de ese jugador. El suyo llega primero sin imágenes y luego entero
  async function viste(g, l, m) { g.dis ||= [null, null]; g.dis[l] = m = leerMesa(m); const n = (g.nd ||= [0, 0])[l] = (g.nd[l] || 0) + 1, v = l === G?.yo || verSuyo() ? m : null, li = g.v?.j[l].lider.n, s = await estilo(v, li ? artLider(li, g.artes?.[l]) : 0, a.fotoDe); if (g.nd[l] !== n || G !== g) return; (g.css ||= ['', ''])[l] = s; hoja0.textContent = g.css.map((x, i) => x && `.cz-d${i}{${x}}`).join('\n'); mesa(); }

  /* ---------- Empezar una partida ---------- */
  const apodo = () => (a.apodo() || 'Tú').slice(0, 20);
  const humano = g => pet => new Promise(r => { if (g.muerta) return; g.pet = pet; g.res = r; g.sel = []; g.don = 0; g.ata = null; g.abierta = null; mesa(); });
  const responder = r => { const f = G?.res; if (!f) return; G.res = null; G.pet = null; G.sel = []; G.don = 0; G.ata = null; G.abierta = null; f(r); if (G) mesa(); };
  function contraIA() {
    const l = metas().filter(vale), m = rival >= 0 && vale(metas()[rival]) ? metas()[rival] : l[Math.floor(Math.random() * l.length)], g = G = { tipo: 'ia', yo: 0, suyo: m, artes: [artes(mazo.x), {}] }; let P; const ver = () => P;
    const alCambiar = async p => { if (g.muerta) return new Promise(() => {}); g.v = p.vista(0); mesa(); if (p.activo === 1 || p.batalla) await dormir(p.batalla ? 330 : 160); };
    P = new Partida({ D, EF, mazos: [{ ...mazo, nombre: apodo() }, { ...m, nombre: `IA · ${m.nombre}` }], jug: [humano(g), ia(ver, 1, () => dormir(520))], alCambiar }); g.v = P.vista(0); hoja0.textContent = ''; mesa(); viste(g, 0, a.mesa.leer()); P.jugar();
  }
  const fallo = e => { error = e?.code === 'permission-denied' ? 'No se puede entrar en esa sala' : e?.message && !e.code ? e.message : 'No hay conexión con el servidor de partidas. Prueba más tarde'; terminar(); pagina = 'privada'; pintar(); };
  async function crear() {
    error = ''; codigo = nuevoCodigo(); pagina = 'espera'; pintar(); let g = null, P = null, fotos = null, pend = null, id = 0, hechos = 0, listo = false;
    const manda = () => { if (S && g?.v) S.enviar({ v: P.vista(1), id: pend?.id || 0, pet: pend?.pet || null, x: g.artes, y: ligera(a.mesa.leer()) }); };
    try {
      const vieja = localStorage.getItem(K_SALA); if (vieja) { localStorage.removeItem(K_SALA); a.cuenta().vivo().then(({ F, db }) => F.deleteDoc(F.doc(db, 'salas', vieja))).catch(() => {}); }
      const s = await abrirSala(a.cuenta(), codigo, true, m => {
        if (m.diseno) { fotos = m.diseno; if (g) viste(g, 1, fotos); return; }
        if (m.adios) { if (jugando() && G === g) { P.fin = { gana: 0, porque: 'salido' }; g.muerta = true; g.v = { ...P.vista(0), fin: P.fin }; g.pet = null; mesa(); } return; }
        if (m.mazo && !listo) { const n = { l: m.mazo.l, c: m.mazo.c }; if (!vale(n)) return s.enviar({ mal: 1 }); listo = true; empieza({ ...n, x: artes(m.mazo.x), nombre: String(m.nombre || 'Rival').slice(0, 20), y: m.y }); }
        if (pend && m.id === pend.id && 'r' in m) { const f = pend.res; pend = null; f(m.r); } else if (m.id !== undefined && m.id > hechos) hechos = m.id;
      }, e => { if (e === 'cerrada' && jugando()) avisar('Se ha cerrado la sala'); if (e === 'directo' && g) manda(); });
      if (pagina !== 'espera') return s.cerrar(true); s.mia = true; S = s; { const m = a.mesa.leer(); if (conFotos(m)) s.extra(m); } localStorage.setItem(K_SALA, codigo);
    } catch (e) { fallo(e); }
    function empieza(suyo) {
      g = G = { tipo: 'online', yo: 0, artes: [artes(mazo.x), suyo.x] }; const remoto = pet => new Promise(r => { pend = { id: ++id, pet, res: r }; manda(); });
      const alCambiar = async p => { if (g.muerta) return new Promise(() => {}); g.v = p.vista(0); mesa(); manda(); };
      P = new Partida({ D, EF, mazos: [{ ...mazo, nombre: apodo() === 'Tú' ? 'Anfitrión' : apodo() }, suyo], jug: [humano(g), remoto], alCambiar }); g.v = P.vista(0); hoja0.textContent = ''; mesa(); viste(g, 0, a.mesa.leer()); viste(g, 1, fotos || suyo.y); P.jugar();
    }
  }
  async function unirse() {
    error = ''; pagina = 'uniendo'; pintar(); let g = null, ultima = 0, fotos = null;
    try {
      const s = await abrirSala(a.cuenta(), codigo, false, m => {
        if (m.diseno) { fotos = m.diseno; if (g) viste(g, 0, fotos); return; }
        if (m.mal) return fallo(new Error('El anfitrión no puede usar tu mazo. Elige otro')); if (m.adios) { if (g && G === g && !g.v.fin) { g.v = { ...g.v, fin: { gana: 1, porque: 'salido' } }; g.pet = null; mesa(); } else if (!g) fallo(new Error('El anfitrión ha salido')); return; }
        if (!m.v || G && G !== g || !S && g) return; const nueva = !g; if (!g) { g = G = { tipo: 'online', yo: 1 }; hoja0.textContent = ''; } g.artes ||= [artes(m.x?.[0]), artes(m.x?.[1])]; g.v = m.v; if (nueva) { viste(g, 1, a.mesa.leer()); viste(g, 0, fotos || m.y); }
        if (m.id && m.id !== ultima && m.pet) { ultima = m.id; const n = m.id; g.pet = m.pet; g.sel = []; g.don = 0; g.ata = null; g.abierta = null; g.res = r => { S?.enviar({ id: n, r }); }; } else if (!m.id) { g.pet = null; g.res = null; } mesa();
      }, e => { if (e === 'cerrada' && (!g || !g.v.fin)) { if (g && G === g) { g.v = { ...g.v, fin: { gana: 1, porque: 'salido' } }; g.pet = null; mesa(); } else if (!g) fallo(new Error('El anfitrión ha cerrado la sala')); } });
      if (pagina !== 'uniendo') return s.cerrar(false); S = s; const miMesa = a.mesa.leer(); if (conFotos(miMesa)) s.extra(miMesa); s.enviar({ y: ligera(miMesa), mazo: { l: mazo.l, c: mazo.c, x: artes(mazo.x) }, nombre: apodo() === 'Tú' ? 'Rival' : apodo() });
    } catch (e) { fallo(e); }
  }

  /* ---------- La mesa ---------- */
  const enMesa = (v, l) => { const j = v.j[l]; return [j.lider, ...j.campo, ...(j.esc ? [j.esc] : [])]; }, todas = v => [...enMesa(v, 0), ...enMesa(v, 1)], dela = (v, u) => todas(v).find(c => c.u === u) || (Array.isArray(v.j[G.yo].mano) && v.j[G.yo].mano.find(c => c.u === u)) || [0, 1].flatMap(l => v.j[l].basura).find(c => c.u === u) || G.pet?.cartas?.find(c => c.u === u);
  const clase = n => D.cartas[n]?.[1];
  function carta(c, x = '') {
    const p = G.pet, ops = G.don && p?.k === 'turno' ? aDon() : p?.k === 'elegir' || p?.k === 'bloquear' || p?.k === 'counter' ? p.ops : G.ata ? p?.atacar?.[G.ata] || [] : null, puede = ops?.includes(c.u), t = p?.k === 'turno' && !G.ata && !G.don && (p.jugar.includes(c.u) || p.atacar[c.u] || p.act.some(y => y[0] === c.u)), b = G.v.batalla, lc = 'LC'.includes(clase(c.n));
    return `<button class="cz-c ${x}${c.g ? ' girada' : ''}${c.nv && !t && !puede && !c.k?.includes('prisa') && !c.k?.includes('prisaP') ? ' nueva' : ''}${puede ? ' puede' : ops ? ' no' : ''}${t ? ' lista' : ''}${G.sel?.includes(c.u) ? ' sel' : ''}${b?.de === c.u ? ' ataca' : b?.a === c.u ? ' blanco' : ''}${G.ata === c.u ? ' ataca' : ''}" data-u="${c.u}" data-f="${c.u}" aria-label="${esc(nom(c.n))}${c.g ? ', girada' : ''}">${x !== 'mano' && c.don ? '<s></s>'.repeat(Math.min(3, c.don)) : ''}${figura(c)}${x !== 'mano' && lc ? `<b class="cz-p${c.p > (D.cartas[c.n]?.[3] || 0) ? ' mas' : c.p < (D.cartas[c.n]?.[3] || 0) ? ' menos' : ''}">${MIL(c.p)}</b>` : ''}${c.don ? `<b class="cz-d">+${c.don}</b>` : ''}${c.k?.includes('bloqueador') ? '<i class="cz-k">Blocker</i>' : ''}${EF[c.n]?.[4] ? '<i class="cz-m" title="Una parte de su efecto aún no funciona">!</i>' : ''}</button>`;
  }
  const aDon = () => [G.v.j[G.yo].lider, ...G.v.j[G.yo].campo].map(c => c.u), DORSO = '<i class="cz-dorso"></i>', dorsoDe = l => `<i class="cz-dorso cz-d${l}"></i>`;
  // El tapete: vidas a un lado, personajes delante, líder en el centro, mazo y descarte al otro lado y DON!! abajo. El del rival va girado
  function lado(l) {
    const v = G.v, j = v.j[l], yo = l === G.yo, pet = G.pet, tr = pet?.p === 'trigger' && yo, tocaDon = yo && pet?.k === 'turno' && !G.ata, tope = j.basura.at(-1), n = j.vida.length, ult = pet?.atacar?.[G.ata]?.includes(j.lider.u);
    const campo = `<div class="cz-campo cz-zona" data-nz="Personajes">${j.campo.map(c => carta(c)).join('')}${'<span class="cz-vacio"></span>'.repeat(Math.max(0, 5 - j.campo.length))}</div>`;
    const vida = `<div class="cz-vida cz-zona${ult ? ' diana' : ''}" data-nz="Vidas" data-lv="${l}" style="--n:${Math.max(1, n - 1)}" aria-label="${n} vidas"><div>${j.vida.map((x, i) => `<span style="--i:${n - 1 - i}"${i === 0 ? ` class="tope${tr ? ' brilla' : ''}"` : ''}>${x ? imagen(x.n, 200, G.artes?.[l]?.[x.n]) : DORSO}</span>`).reverse().join('')}</div><b>${n}</b></div>`;
    const centro = `<div class="cz-centro">${carta(j.lider, 'lider')}${j.esc ? carta(j.esc, 'esc') : '<span class="cz-vacio esc">Escenario</span>'}</div>`;
    const mz = `<div class="cz-pila mz${j.mazo > 1 ? ' alta' : ''}" data-mz="${l}" title="Mazo">${j.mazo ? DORSO : ''}<b>${j.mazo}</b><small>Mazo</small></div>`;
    const bas = `<button class="cz-pila bas" data-z="basura" data-l="${l}" aria-label="Descarte: ${j.basura.length} cartas">${tope ? `<span data-f="${tope.u}">${figura(tope)}</span>` : ''}<b>${j.basura.length}</b><small>Descarte</small></button>`;
    const D1 = (i, g) => tocaDon && !g ? `<button class="cz-don${i < (G.don || 0) ? ' sel' : ''}" data-z="coge-don" data-i="${i}" aria-label="DON!! activo"><i></i></button>` : `<span class="cz-don${g ? ' g' : ''}"><i></i></span>`;
    const don = `<div class="cz-fdon"><div class="cz-dmazo" title="Mazo de DON!!" data-dm="${l}">${j.donMazo ? '<i></i>' : ''}<b>${j.donMazo}</b></div><div class="cz-coste cz-zona" data-nz="DON!!" data-cuenta="Activos: ${j.donA} · Girados: ${j.donG} · En cartas: ${[j.lider, ...j.campo].reduce((s, x) => s + (x.don || 0), 0)}">${Array.from({ length: j.donA }, (_, i) => D1(i)).join('')}${Array.from({ length: j.donG }, (_, i) => D1(i, 1)).join('')}</div><div class="cz-quien${v.activo === l ? ' turno' : ''}" data-q="${l}"><b>${esc(j.nombre)}</b>${v.activo === l ? '<em class="cz-tt">Turno</em>' : ''}<small>${j.donA} DON!! activos</small>${yo ? '' : `<span class="cz-dorsos" title="${j.mano} cartas en la mano">${DORSO.repeat(Math.min(10, j.mano))}<em>${j.mano}</em></span>`}</div></div>`;
    return `<section class="cz-lado cz-d${l} ${yo ? 'yo' : 'el'}${/--tapi/.test(G.css?.[l] || '') ? ' contapi' : ''}" data-l="${l}" style="--tap:${(yo || verSuyo()) && G.dis?.[l]?.tap?.c || `var(--c${(D.cartas[j.lider.n]?.[0] || 'U')[0]},#2a7fb9)`}">${campo}${vida}${centro}${mz}${bas}${don}</section>`;
  }
  // Qué se pregunta y con qué botones se responde
  function pregunta() {
    const p = G.pet, v = G.v, b = v.batalla, B = (z, t, x = '') => `<button data-z="${z}" ${x}>${t}</button>`; if (v.fin) return '';
    if (!p) return `<p>${v.batalla ? 'Se está resolviendo el ataque…' : v.espera != null && v.espera !== G.yo ? `Le toca decidir a ${esc(v.j[1 - G.yo].nombre)}…` : 'Un momento…'}</p>`; if (G.don) return `<p>Toca a quién le das <b>${G.don} DON!!</b> (+${MIL(G.don)} en tu turno)</p>${B('soltar', 'Cancelar')}`; if (G.ata) return `<p>Elige a quién ataca ${esc(nom(dela(v, G.ata)?.n))}</p>${B('soltar', 'Cancelar')}`;
    switch (p.k) {
      case 'turno': return `<p>Tu turno. <span class="cz-nota">Toca o arrastra una carta${p.don ? ' o un DON!!' : ''}</span></p>${B('fin', 'Terminar turno', 'class="pri"')}`; case 'mulligan': return `<p>${esc(p.texto)}</p>${B('si', 'Cambiar mano')}${B('no', 'Me la quedo', 'class="pri"')}`;
      case 'si': return `<p>${esc(p.texto)}</p>${B('no', esc(p.bot?.[1] || 'No'))}${B('si', esc(p.bot?.[0] || 'Sí'), 'class="pri"')}`; case 'opcion': return `<p>${esc(p.texto)}</p>${p.ops.map((o, i) => B('op', esc(o), `data-i="${i}"${i ? '' : ' class="pri"'}`)).join('')}`;
      case 'bloquear': return `<p>¿Bloqueas? Ataque de <b>${MIL(p.at)}</b> contra <b>${MIL(p.df)}</b></p>${B('nada', 'No bloquear', 'class="pri"')}`; case 'counter': return `<p>Ataque <b>${MIL(p.at)}</b> · Defensa <b>${MIL(p.df)}</b> · ${p.at >= p.df ? `<span class="mal">te da: te faltan ${MIL(p.at - p.df + 1)}</span>` : '<span class="bien">no te da</span>'}</p>${B('nada', p.at >= p.df ? 'Recibir el golpe' : 'Listo', 'class="pri"')}`;
      case 'elegir': return `<p>${esc(p.texto)}${p.max > 1 ? ` <b>${G.sel.length}/${p.max}</b>` : ''}</p>${p.min === 0 && !G.sel.length ? B('vale', p.orden ? 'Todas al fondo' : 'Ninguna') : B('vale', 'Confirmar', `class="pri"${G.sel.length < p.min ? ' disabled' : ''}`)}`;
      case 'ver': return `<p>${esc(p.texto)}</p>${B('si', 'Seguir', 'class="pri"')}`; default: return '';
    }
  }
  /* ---------- Mesa de ordenador: tapetes en el centro, tu mano a la izquierda y el registro a la derecha ---------- */
  const ANCHA = matchMedia('(min-width:1100px) and (min-aspect-ratio:7/5)'), K_ORDEN = 'op-orden-mano', FASE = { refresco: 'Refresco', principal: 'Principal', final: 'Final' };
  ANCHA.addEventListener('change', () => { if (dentro && G?.v) { G.abierta = null; mesa(); } });
  const previa = c => c ? `<div class="cz-grande">${figura(c, 400)}</div><div class="cz-texto"><b>${esc(nom(c.n))}</b>${efectos(c.n)}</div>` : '';
  const enOrden = l => localStorage.getItem(K_ORDEN) === 'coste' ? l.slice().sort((x, y) => (D.cartas[x.n]?.[2] ?? 0) - (D.cartas[y.n]?.[2] ?? 0) || x.n.localeCompare(y.n)) : l;
  // Los nombres de carta del registro se pueden señalar para verlas en grande
  const conNombres = ([, , t, ns]) => { let h = esc(t); for (const n of ns || []) { const e = esc(nom(n)); h = h.replace(e, `<i class="cz-nom" data-n="${n}">${n} ${e}</i>`); } return h; };
  const registro2 = () => G.v.log.map(x => /^Turno/.test(x[2]) ? `<p class="tt">${esc(x[2])}</p>` : `<p class="${x[1] === G.yo ? 'yo' : 'el'}"><small>${esc(x[1] === G.yo ? 'Tú' : G.v.j[x[1]].nombre)}</small> ${conNombres(x)}</p>`).join('');
  function ancha(v, p, mano, bat, trig) {
    const suya = 1 - G.yo, k = mano.length, b = v.batalla, flota = p && !p.oculta && (p.k !== 'turno' || G.don || G.ata), foco = (t, c, n) => `<p><small>${t}</small> <i class="cz-nom" data-n="${c.n}">${esc(nom(c.n))}</i><b>${MIL(n)}</b></p>`;
    return `<div class="cz-izq"><div class="cz-ver">${previa(trig || G.mira)}</div><div class="cz-mh"><b>${k}</b><button data-z="orden" title="Cambiar el orden de tu mano">${localStorage.getItem(K_ORDEN) === 'coste' ? 'Por coste' : 'Orden de robo'}</button></div>
        <div class="cz-mano" style="--k:${Math.max(2, k)}">${enOrden(mano).map((c, i) => { const m = i - (k - 1) / 2, g = Math.min(4, 22 / k); return carta(c, 'mano').replace('<button ', `<button style="--r:${(m * g).toFixed(1)}deg;--y:${(m * m * g * .35).toFixed(1)}px" `); }).join('')}</div></div>
      <div class="cz-mesa">${lado(suya)}${lado(G.yo)}${p?.oculta ? `<div class="cz-pide cz-flota" role="status">${`<p>${esc(p.texto)}</p><button data-z="ver-mesa" class="pri">Volver a las cartas</button>`}</div>` : trig ? `<div class="cz-pide cz-flota" role="status"><p>Puedes usar gratis su Trigger: <b>${esc(efTrig(p, trig))}</b></p></div>` : flota && !p.cartas ? `<div class="cz-pide cz-flota" role="status">${pregunta()}</div>` : ''}</div>
      <aside class="cz-der"><div class="cz-suya" data-q="${suya}" title="${v.j[suya].mano} cartas en la mano del rival"><div>${dorsoDe(suya).repeat(Math.min(12, v.j[suya].mano))}</div><b>${v.j[suya].mano}</b></div>
        <div class="cz-panel"><header><b>${v.turno ? `Turno ${v.turno} · ${FASE[v.fase] || 'Principal'}` : 'Preparación'}</b><button data-z="pantalla" title="Pantalla completa" aria-label="Pantalla completa">⛶</button><button data-z="menu" aria-label="Menú de la partida">${ico('ajustes')}</button></header>
        ${flota || trig ? '' : `<div class="cz-avisa" role="status">${pregunta().replace(/<button data-z="fin".*?<\/button>/, '')}</div>`}${bat?.[0] && bat[1] ? `<div class="cz-foco">${foco('Atacante', bat[0], b.at)}${foco('Objetivo', bat[1], b.df)}</div>` : ''}<div class="cz-log">${registro2()}</div></div>
        ${p?.k === 'turno' ? '<button class="pri cz-acaba" data-z="fin">Terminar turno</button>' : ''}</aside>`;
  }
  const efTrig = (p, c) => p.texto.replace(/^¡Trigger! /, '').replace(`${nom(c.n)}: `, '').replace(/\. ¿Lo usas.*$/s, '');
  // Tirada de dados del principio
  const PUNTOS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }, CARAS = { 1: [0, 0], 6: [0, 180], 3: [0, 90], 4: [0, -90], 2: [90, 0], 5: [-90, 0] };
  // Las imágenes de los mazos se piden antes de repartir, para que ninguna carta llegue en blanco
  const pedidas = new Set(), prepara = (m, x) => { for (const [n] of [[m.l], ...m.c]) for (const [, u] of imagen(n, 200, x?.[n]).matchAll(/src="([^"]+)"/g)) { const s = u.replaceAll('&amp;', '&'); if (!pedidas.has(s)) { pedidas.add(s); new Image().src = s; } } };
  const reversos = () => { const c = getComputedStyle(caja); for (const k of ['--dorso', '--dorsodon', '--don']) { const u = /url\("?([^")]+)"?\)/.exec(c.getPropertyValue(k))?.[1]; if (u && !pedidas.has(u)) { pedidas.add(u); new Image().src = u; } } };
  const dado = n => `<span class="dado"><i class="cubo" data-n="${n}">${Object.entries(CARAS).map(([k, [x, y]]) => `<span class="cara" style="transform:rotateX(${x}deg) rotateY(${y}deg) translateZ(27px)">${Array.from({ length: 9 }, (_, q) => `<i${PUNTOS[k].includes(q) ? ' class="p"' : ''}></i>`).join('')}</span>`).join('')}</i></span>`;
  function sorteo(v) {
    if (G.sorteado || !v.dados) return; G.sorteado = true; prepara(mazo, G.artes?.[G.yo]); if (G.tipo === 'ia' && G.suyo) prepara(G.suyo); reversos(); if (v.turno || v.log.length > 2 && !G.pet) return; const l = [G.yo, 1 - G.yo], g = v.dados[0] > v.dados[1] ? 0 : 1, f = document.createElement('div'), este = G; f.className = 'cz-dados';
    f.innerHTML = `<div role="status"><p>Sorteo de inicio</p><section>${l.map((x, i) => `<div class="${x === g ? 'gana' : ''}">${imagen(v.j[x].lider.n, 200, G.artes?.[x]?.[v.j[x].lider.n])}<small>${i ? esc(v.j[x].nombre) : 'Tú'}</small>${dado(v.dados[x])}</div>`).join('<b>VS</b>')}</section><footer><h2>${g === G.yo ? '¡Has ganado el sorteo!' : 'Tu rival ha ganado el sorteo'}</h2><small>${g === G.yo ? 'Elige quién empieza' : 'Tu rival elige quién empieza'}</small></footer></div>`;
    document.body.append(f); este.esp = true; caja.classList.add('esp'); const suelto = quieto.matches ? 0 : 1700;
    // Los dados caen, rebotan y se paran en su número
    if (suelto) f.querySelectorAll('.cubo').forEach((e, i) => { const [cx, cy] = CARAS[e.dataset.n], x = -cx, y = -cy, d = i ? 1 : -1, T = (dx, dy, k) => ({ transform: `translate3d(${dx * d}px,${dy}px,0) rotateX(${x + 810 * k}deg) rotateY(${y + 990 * k * d}deg)` }); e.animate([{ ...T(230, -260, 1), easing: 'cubic-bezier(.5,0,.9,.6)' }, { ...T(96, 0, .5), offset: .34, easing: 'cubic-bezier(.1,.5,.5,1)' }, { ...T(56, -74, .3), offset: .5, easing: 'cubic-bezier(.5,0,.9,.5)' }, { ...T(24, 0, .13), offset: .66, easing: 'cubic-bezier(.1,.5,.5,1)' }, { ...T(10, -20, .05), offset: .78, easing: 'cubic-bezier(.5,0,.9,.5)' }, { ...T(0, 0, 0), offset: .9 }, T(0, 0, 0)], { duration: suelto, delay: i * 130, fill: 'backwards' }); });
    f.querySelectorAll('.cubo').forEach(e => { const [x, y] = CARAS[e.dataset.n]; e.style.transform = `translate3d(0px,0px,0) rotateX(${-x}deg) rotateY(${-y}deg)`; });
    let hecho = false; const q = () => { if (hecho) return; hecho = true; f.remove(); este.esp = false; caja.classList.remove('esp'); if (G === este && dentro) reparte(); }; f.onclick = q; setTimeout(() => f.classList.add('ya'), suelto + 200); setTimeout(q, suelto + 2100);
  }
  const PORQUE = { vidas: 'Golpe final sin vidas', mazo: 'Sin cartas en el mazo', rendido: 'Rendición', salido: 'Tu rival ha salido de la partida', error: 'La partida se ha detenido por un fallo' };
  function mesa() {
    if (!G?.v || !dentro) return; const v = G.v, p = G.pet, yo = v.j[G.yo], b = v.batalla, mano = Array.isArray(yo.mano) ? yo.mano : [], corre = caja.querySelector('.cz-mano')?.scrollLeft || 0, bat = b && [todas(v).find(c => c.u === b.de), todas(v).find(c => c.u === b.a)];
    const pc = ANCHA.matches, trig = p?.p === 'trigger' && !p.oculta && p.cartas?.[0], lista = trig && pc ? '' : trig ? `<div class="cz-trig"><h2>¡Trigger!</h2><div class="cz-grande">${figura(trig, 400)}</div><h3>${esc(nom(trig.n))}</h3><p>Has perdido una vida y esta carta se puede usar <b>gratis</b> ahora mismo:</p><p class="cz-efe">${esc(efTrig(p, trig))}</p></div>` : p?.cartas && !p.oculta ? `<div class="cz-rejilla">${p.cartas.map(c => { const ok = p.k !== 'elegir' || p.ops.includes(c.u), i = (G.sel || []).indexOf(c.u); return `<button data-u="${c.u}" data-lista class="${ok ? '' : 'no'}${i >= 0 ? ' sel' : ''}" aria-label="${esc(nom(c.n))}">${figura(c)}${i >= 0 && p.orden ? `<b>${i + 1}</b>` : ''}</button>`; }).join('')}</div>` : '';
    const fin = v.fin && `<div class="cz-fin ${v.fin.gana === G.yo ? 'gana' : v.fin.gana == null ? '' : 'pierde'}"><div><h1>${v.fin.gana == null ? 'Partida anulada' : v.fin.gana === G.yo ? '¡Victoria!' : 'Derrota'}</h1><p>${esc(v.fin.porque === 'rendido' && v.fin.gana === G.yo ? 'Tu rival se ha rendido' : PORQUE[v.fin.porque] || '')} · turno ${v.turno}</p>${G.tipo === 'ia' ? '<button class="pri" data-z="revancha">Otra partida</button>' : ''}<button data-z="acabar">Volver a Combate</button></div></div>`;
    const antes = fotoMesa(); caja.classList.toggle('pc', pc); caja.classList.toggle('esp', !!G.esp); document.documentElement.classList.toggle('anima', !quieto.matches);
    caja.innerHTML = pc ? ancha(v, p, mano, bat, trig) + capas() : `<header class="cz-arriba"><button data-z="menu" aria-label="Menú de la partida">${ico('ajustes')}</button><b class="cz-turno">${v.turno ? `Turno ${v.turno} · ${v.activo === G.yo ? 'te toca' : 'rival'}` : 'Preparación'}</b><button data-z="historial" aria-label="Qué ha pasado">${ico('grafica')}<span>Historial</span></button></header>
      <div class="cz-mesa">${lado(1 - G.yo)}<div class="cz-medio">${bat?.[0] && bat[1] ? `<b>${esc(nom(bat[0].n))}</b> <em>${MIL(b.at)}</em> ⚔ <em>${MIL(b.df)}</em> <b>${esc(nom(bat[1].n))}</b>` : `<span>${esc(v.log.at(-1)?.[2] || '')}</span>`}</div>${lado(G.yo)}</div>
      <aside class="cz-log">${registro()}</aside><div class="cz-pide cz-abajo" role="status">${p?.oculta ? `<p>${esc(p.texto)}</p><button data-z="ver-mesa" class="pri">Volver a las cartas</button>` : pregunta()}</div><div class="cz-mano" style="--k:${mano.length}">${mano.map(c => carta(c, 'mano')).join('')}</div>${capas()}`;
    function capas() { return `${lista ? `<div class="cz-capa"><div class="cz-hoja${trig ? ' trig' : ''}">${lista}<div class="cz-pide">${trig ? '<button data-z="no">A la mano</button><button data-z="si" class="pri">Usar el Trigger</button>' : pregunta()}<button data-z="ver-mesa">Ver la mesa</button></div></div></div>` : ''}${v.limbo ? `<div class="cz-limbo">${/Trigger/.test(v.log.slice(-4).map(x => x[2]).join()) ? '<b>¡Trigger!</b>' : ''}${figura(v.limbo, 400)}</div>` : ''}${G.abierta && !lista ? hoja() : ''}${fin || ''}`; }
    caja.querySelector('.cz-mano').scrollLeft = corre; if (pc) { const g = caja.querySelector('.cz-log'); g.scrollTop = g.scrollHeight; if (trig) caja.querySelector('.cz-lado.yo').insertAdjacentHTML('beforeend', `<div class="cz-trg"><b>¡Trigger!</b>${figura(trig, 400)}<button data-z="si" class="pri">Activar Trigger</button><button data-z="no">A la mano</button></div>`); const m = caja.querySelector('.cz-menu'); if (m) situa(m); } mueve(antes); sorteo(v);
  }
  /* ---------- Movimiento: cada carta viaja desde donde estaba ---------- */
  // En la mesa las animaciones van puestas aunque el sistema las tenga quitadas; se apagan desde el menú de la partida
  const K_ANIM = 'op-animaciones', quieto = { get matches() { return localStorage.getItem(K_ANIM) === '0'; } }, centro = e => { const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2, q.width]; };
  const situa = m => { const e = caja.querySelector(`.cz-c[data-u="${m.dataset.de}"]`); if (!e) return; const q = e.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight; m.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, q.x + q.width / 2 - w / 2))}px`; m.style.top = `${q.top - h - 8 > 8 ? q.top - h - 8 : Math.min(innerHeight - h - 8, q.bottom + 8)}px`; };
  const fotoMesa = () => { const m = new Map(); if (caja.querySelector('.cz-mesa')) for (const e of caja.querySelectorAll('[data-f],[data-mz],[data-lv],[data-q],[data-dm]')) m.set(e.dataset.f || `${e.dataset.dm ? 'dm' + e.dataset.dm : e.dataset.mz ? 'mz' + e.dataset.mz : e.dataset.lv ? 'lv' + e.dataset.lv : 'q' + e.dataset.q}`, centro(e)); return m; };
  function vuela(html, de, a2, ms = 420) { const f = document.createElement('div'); f.className = 'cz-vuela'; f.innerHTML = html; document.body.append(f); f.animate([{ transform: `translate(${de[0]}px,${de[1]}px) translate(-50%,-50%)` }, { transform: `translate(${a2[0]}px,${a2[1]}px) translate(-50%,-50%)` }], { duration: ms, easing: 'cubic-bezier(.3,.7,.3,1)' }).finished.finally(() => f.remove()); }
  /* Una carta que sale del mazo y se da la vuelta por el camino. Mientras viaja, la de verdad queda oculta en su sitio */
  const tapadas = new Map(), tapar = (e, ms) => e?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms });
  const copia = e => e ? `<i style="background:${getComputedStyle(e).background.replace(/"/g, "'")}"></i>` : '', dorsoMazo = l => copia(caja.querySelector(`[data-mz="${l}"] .cz-dorso`)) || dorsoDe(l), retrato = e => e.querySelector('img,.cz-sin')?.outerHTML || '';
  function viaja(e, de, { frente = '', dorso, retraso = 0, ms = 620, clave, busca, tam = .6 }) {
    const [x, y] = centro(e), w = e.offsetWidth, h = e.offsetHeight, m = new DOMMatrix(getComputedStyle(e).transform), rz = Math.atan2(m.b, m.a) * 180 / Math.PI, f = document.createElement('div'), ry = frente ? 180 : 0; if (!w || !de) return;
    const T = (px, py, z, g, s) => `translate(${px}px,${py}px) translate(-50%,-50%) perspective(1200px) rotateZ(${z}deg) rotateY(${g}deg) scale(${s})`; f.className = 'cz-vc'; f.style.cssText = `width:${w}px;height:${h}px;visibility:hidden`; f.innerHTML = frente ? `<div>${frente}</div><div class="d">${dorso}</div>` : `<div>${dorso}</div>`; document.body.append(f);
    f.animate([{ transform: T(de[0], de[1], 0, ry, tam), visibility: 'visible' }, { transform: T(de[0] + (x - de[0]) * .45, de[1] + (y - de[1]) * .45 - 34, rz * .4, ry * .45, 1.06), visibility: 'visible', offset: .5 }, { transform: T(x, y, rz, 0, 1), visibility: 'visible' }], { duration: ms, delay: retraso, easing: 'cubic-bezier(.35,.1,.25,1)' }).finished.finally(() => f.remove());
    tapar(e, retraso + ms); if (clave) tapadas.set(clave, { fin: performance.now() + retraso + ms, busca });
  }
  const enMano = u => () => caja.querySelector(`.cz-mano [data-f="${u}"]`);
  const roba = (e, retraso) => viaja(e, centroDe(`[data-mz="${G.yo}"]`), { frente: retrato(e), dorso: dorsoMazo(G.yo), retraso, clave: 'm' + e.dataset.f, busca: enMano(e.dataset.f) });
  const centroDe = s => { const e = caja.querySelector(s); return e && centro(e); };
  // Las cartas que roba el rival, siempre boca abajo
  function robaRival(n, retraso) { const l = 1 - G.yo, de = centroDe(`[data-mz="${l}"]`), d = [...caja.querySelectorAll('.cz-suya .cz-dorso')], k = d.length; if (!de) return; if (k) d.slice(-n).forEach((e, i) => { const q = k - Math.min(n, k) + i; viaja(e, de, { dorso: dorsoMazo(l), retraso: retraso + i * 150, clave: 'r' + q, busca: () => caja.querySelectorAll('.cz-suya .cz-dorso')[q] }); }); else { const a2 = centroDe('.cz-lado.el .cz-quien'); if (a2) for (let i = 0; i < Math.min(5, n); i++) setTimeout(() => vuela(dorsoDe(l), de, a2, 480), retraso + i * 130); } }
  function reparte() { if (quieto.matches || document.hidden) return; [...caja.querySelectorAll('.cz-mano [data-f]')].forEach((e, i) => roba(e, i * 160)); robaRival(G.v.j[1 - G.yo].mano, 80); }
  function cartel(t, mio) { document.querySelector('.cz-cartel')?.remove(); const f = document.createElement('div'); f.className = `cz-cartel${mio ? ' mio' : ''}`; f.innerHTML = `<b>${t}</b>`; const m = caja.querySelector('.cz-mesa')?.getBoundingClientRect(); if (m) f.style.top = `${m.y + m.height / 2}px`; document.body.append(f); f.animate([{ opacity: 0, transform: 'translateY(-50%) scaleY(.2)' }, { opacity: 1, transform: 'translateY(-50%) scaleY(1)', offset: .16 }, { opacity: 1, transform: 'translateY(-50%) scaleY(1)', offset: .8 }, { opacity: 0, transform: 'translateY(-50%) scaleY(.2)' }], { duration: 1300, easing: 'ease-out' }).finished.finally(() => f.remove()); }
  function mueve(antes) {
    const v = G.v, ya = G.fue, mano = Array.isArray(v.j[G.yo].mano) ? v.j[G.yo].mano : [], suyas = v.j[1 - G.yo].mano, ahora = performance.now(); G.fue = { turno: v.turno, suyas, vida: v.j.map(j => j.vida.length), don: v.j.map(j => j.donMazo), mano: new Map(mano.map(c => [c.u, c])), dadas: (ya?.dadas || new Set()) }; if (G.pet?.p === 'trigger') G.fue.dadas.add(G.pet.cartas?.[0]?.u); flecha();
    for (const [k, t] of tapadas) { if (t.fin > ahora) tapar(t.busca(), t.fin - ahora); else tapadas.delete(k); }
    if (!ya || !antes.size || document.hidden || G.esp) return; if (v.turno && v.turno !== ya.turno && !v.fin) cartel(v.activo === G.yo ? 'Tu turno' : 'Turno del rival', v.activo === G.yo); if (quieto.matches) return;
    const menos = v.j.map((j, l) => ya.vida[l] - j.vida.length); let robadas = 0;
    // Cambio de mano: las viejas vuelven al mazo boca abajo y luego llegan las nuevas
    const cambio = !v.turno && ya.mano.size && (mano.length !== ya.mano.size || mano.some(c => !ya.mano.has(c.u)));
    if (cambio) { const a2 = centroDe(`[data-mz="${G.yo}"]`); let i = 0; for (const [u, c] of ya.mano) { const de = antes.get(String(u)); if (!de || !a2) continue; const f = document.createElement('div'), w = caja.querySelector('.cz-lider,.lider')?.offsetWidth || 90, T = (p, g, s) => `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) perspective(1200px) rotateY(${g}deg) scale(${s})`; f.className = 'cz-vc'; f.style.cssText = `width:${w}px;height:${w * 1.4}px`; f.innerHTML = `<div>${figura(c)}</div><div class="d">${dorsoMazo(G.yo)}</div>`; document.body.append(f); f.animate([{ transform: T(de, 0, 1) }, { transform: T(a2, 180, .9) }], { duration: 460, delay: 45 * i++, fill: 'both', easing: 'cubic-bezier(.4,0,.3,1)' }).finished.finally(() => f.remove()); } G.baraja = ahora + 780; const z = caja.querySelector(`[data-mz="${G.yo}"]`); z?.animate([{ rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '5deg' }, { rotate: '-3deg' }, { rotate: '0deg' }], { duration: 300, delay: 520 }); }
    const base = Math.max(0, (G.baraja || 0) - ahora);
    // Reparto de las vidas y llegada de los DON!!
    v.j.forEach((j, l) => { const s = caja.querySelector(`.cz-lado.cz-d${l}`), de = antes.get(`mz${l}`), dm = antes.get(`dm${l}`); if (!s) return; if (menos[l] < 0 && de) { const t = [...s.querySelectorAll('.cz-vida span')], n = -menos[l]; t.slice(-n).forEach((e, i) => { const q = t.length - n + i; viaja(e, de, { dorso: dorsoMazo(l), retraso: base + i * 130, clave: `v${l}-${q}`, busca: () => caja.querySelectorAll(`.cz-lado.cz-d${l} .cz-vida span`)[q] }); }); }
      const mas = (ya.don?.[l] ?? j.donMazo) - j.donMazo, dd = copia(s.querySelector('.cz-dmazo i')) || copia(caja.querySelector('.cz-dmazo i')); if (mas > 0 && dm) { const t = [...s.querySelectorAll('.cz-coste .cz-don:not(.g)')], k = t.length - Math.min(mas, t.length); t.slice(k).forEach((e, i) => viaja(e, dm, { frente: copia(e.querySelector('i')), dorso: dd, retraso: 160 + i * 150, ms: 560, tam: 1.1, clave: `d${l}-${k + i}`, busca: () => caja.querySelectorAll(`.cz-lado.cz-d${l} .cz-coste .cz-don:not(.g)`)[k + i] })); } });
    const rob = suyas - (ya.suyas ?? suyas); if (rob > 0 && menos[1 - G.yo] <= 0) robaRival(rob, base);
    for (const e of caja.querySelectorAll('[data-f]')) { const u = e.dataset.f, mia = e.closest('.cz-mano'), l = mia ? G.yo : e.closest('.cz-lado.yo') ? G.yo : 1 - G.yo, suya = l !== G.yo, vista = antes.get(u);
      if (mia && (!vista || cambio) && menos[G.yo] <= 0) { roba(e, base + 150 * robadas++); continue; }
      if (suya && !vista && e.closest('.cz-campo,.cz-centro')) { const q = antes.get(`q${l}`); if (q) viaja(e, q, { frente: retrato(e), dorso: dorsoMazo(l), clave: 'c' + u, busca: () => caja.querySelector(`.cz-lado.el [data-f="${u}"]`) }); continue; }
      const de = vista || (mia ? antes.get(`lv${l}`) : antes.get(suya ? `q${l}` : `mz${l}`)); if (!de) continue; const [x, y] = centro(e), dx = de[0] - x, dy = de[1] - y, lejos = Math.hypot(dx, dy); if (lejos > 14) e.animate(lejos > 160 && !mia ? [{ translate: `${dx}px ${dy}px`, scale: '1', zIndex: 5 }, { translate: `${dx * .4}px ${dy * .4 - 20}px`, scale: '1.14', zIndex: 5, offset: .55 }, { translate: '0 0', scale: '1', zIndex: 5 }] : [{ translate: `${dx}px ${dy}px`, zIndex: 5 }, { translate: '0 0', zIndex: 5 }], { duration: lejos > 160 ? 440 : 300, easing: 'cubic-bezier(.3,.7,.3,1)' }); }
    if (menos[1 - G.yo] > 0) { const q = caja.querySelector('.cz-suya') || caja.querySelector('.cz-lado.el .cz-quien'); if (q) vuela(dorsoDe(1 - G.yo), antes.get(`lv${1 - G.yo}`), centro(q)); }
    // La vida que acabas de perder se enseña un momento antes de ir a tu mano
    if (menos[G.yo] > 0) for (const c of mano) if (!ya.mano.has(c.u) && !G.fue.dadas.has(c.u)) { const f = document.createElement('div'); f.className = 'cz-perdida'; f.innerHTML = `<b>Vida perdida</b>${figura(c, 400)}<small>Te quedan ${v.j[G.yo].vida.length} · va a tu mano</small>`; const z = caja.classList.contains('pc') && caja.querySelector('.cz-lado.yo .cz-vida')?.getBoundingClientRect(); if (z) { f.classList.add('en'); f.style.cssText = `left:${z.x + z.width / 2}px;top:${z.y + z.height * .42}px;--a:${z.width}px`; } document.body.append(f); f.animate([{ opacity: 0, scale: .5 }, { opacity: 1, scale: 1, offset: .16 }, { opacity: 1, scale: 1, offset: .82 }, { opacity: 0, scale: .7 }], { duration: 1300 }).finished.finally(() => f.remove()); }
  }
  function flecha() { const b = G.v.batalla, m = caja.querySelector('.cz-mesa'); if (!b || !m) return; const x = m.querySelector(`[data-u="${b.de}"]`), y = m.querySelector(`[data-u="${b.a}"]`); if (!x || !y) return; const o = m.getBoundingClientRect(), [x1, y1] = centro(x), [x2, y2] = centro(y), k = Math.hypot(x2 - x1, y2 - y1) || 1, f = [x2 - (x2 - x1) / k * 26 - o.x, y2 - (y2 - y1) / k * 26 - o.y]; m.insertAdjacentHTML('beforeend', `<svg class="cz-flecha" aria-hidden="true"><defs><linearGradient id="cz-deg" gradientUnits="userSpaceOnUse" x1="${x1 - o.x}" y1="${y1 - o.y}" x2="${f[0]}" y2="${f[1]}"><stop offset="0" stop-color="#4aa3ff"/><stop offset=".55" stop-color="#f8bd35"/></linearGradient><marker id="cz-pta" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0 0 10 5 0 10 3 5z" fill="#f8bd35"/></marker></defs><path d="M${x1 - o.x} ${y1 - o.y}L${f[0]} ${f[1]}" marker-end="url(#cz-pta)"/></svg>`); }
  /* ---------- Arrastrar: jugar, atacar y dar DON!! moviendo la carta ---------- */
  let arr = null, soltada = 0;
  const destinos = x => { const p = G.pet; return x.t === 'don' ? aDon() : p.k === 'turno' ? p.atacar[x.u] || [] : []; };
  caja.addEventListener('pointerdown', e => {
    if (!G?.pet || e.button || G.abierta || e.target.closest('.cz-capa')) return; const p = G.pet, d = e.target.closest('.cz-don[data-z]'), c = e.target.closest('.cz-c'), u = Number(c?.dataset.u), enMano = c?.classList.contains('mano'); let x = null;
    if (d && p.k === 'turno') x = { t: 'don', n: Math.max(1, G.don || 0), el: d }; else if (c && enMano && (p.k === 'turno' && p.jugar.includes(u) || p.k === 'counter' && p.ops.includes(u))) x = { t: 'mano', u, el: c }; else if (c && !enMano && p.k === 'turno' && p.atacar[u]) x = { t: 'atacar', u, el: c };
    if (x) arr = { ...x, id: e.pointerId, x: e.clientX, y: e.clientY, pet: p };
  });
  const suelta = () => { arr?.f?.remove(); caja.querySelectorAll('.cae').forEach(e => e.classList.remove('cae')); if (arr?.el) arr.el.style.opacity = ''; arr = null; };
  addEventListener('pointermove', e => {
    if (!arr || e.pointerId !== arr.id) return; if (G?.pet !== arr.pet) return suelta(); if (!arr.f) { if (Math.hypot(e.clientX - arr.x, e.clientY - arr.y) < 9) return; const f = arr.f = document.createElement('div'); f.className = 'cz-vuela arr'; const m = arr.el.cloneNode(true); m.removeAttribute('data-u'); m.style.cssText = ''; f.append(m); f.style.setProperty('--w', `${arr.el.offsetWidth}px`); if (arr.t === 'don') f.innerHTML = `<i class="cz-dcarta cz-d${G.yo}"></i>${arr.n > 1 ? `<b>×${arr.n}</b>` : ''}`; else f.innerHTML = arr.el.querySelector('img,.cz-sin')?.outerHTML || ''; document.body.append(f); arr.el.style.opacity = .35; if (arr.t === 'mano') caja.querySelector('.cz-lado.yo').classList.add('cae'); else for (const u of destinos(arr)) caja.querySelector(`.cz-mesa [data-u="${u}"]`)?.classList.add('cae'); }
    arr.f.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-60%)`;
  });
  addEventListener('pointerup', e => {
    if (!arr || e.pointerId !== arr.id) return; const x = arr; suelta(); if (!x.f) return; soltada = Date.now(); if (G?.pet !== x.pet) return; const en = document.elementFromPoint(e.clientX, e.clientY); if (!en) return;
    if (x.t === 'mano') { if (en.closest('.cz-mesa')) responder(x.pet.k === 'counter' ? x.u : { t: 'jugar', u: x.u }); return; }
    const vd = en.closest('.cz-lado.el .cz-vida') && G.v.j[1 - G.yo].lider.u, u = Number(en.closest('.cz-mesa [data-u]')?.dataset.u) || vd; if (!destinos(x).includes(u)) return; responder(x.t === 'don' ? { t: 'don', u, n: x.n } : { t: 'atacar', u: x.u, a: u });
  });
  addEventListener('pointercancel', e => { if (arr?.id === e.pointerId) suelta(); });
  const registro = () => G.v.log.slice().reverse().map(([, l, t]) => `<p class="${l === G.yo ? 'yo' : 'el'}">${/^Turno/.test(t) ? `<b>${esc(t)}</b>` : `<small>${esc(l === G.yo ? 'Tú' : G.v.j[l].nombre)}</small> ${esc(t)}`}</p>`).join('');
  const TIEMPO = { jugar: 'Al jugarla', atacar: 'Al atacar', ko: 'Al ser derrotada', act: 'Activar', main: 'Principal', counter: 'Counter', trig: 'Trigger', bloq: 'Al bloquear', rival: 'Cuando ataca el rival', fin: 'Al final de tu turno', finrival: 'Al final del turno rival', cont: 'Siempre', salvar: 'Para salvarse', alKo: 'Cuando derrotan a uno de los tuyos', alBajar: 'Cuando juegas un personaje', alEvento: 'Cuando usas un evento', alEventoR: 'Cuando el rival usa un evento', alDano: 'Cuando recibes daño', dano: 'Cuando quita vidas', inicio: 'Al empezar tu turno', salvarVida: 'Para evitar el daño', alAtaqueL: 'Cuando tu líder ataca o es atacado', alDonDev: 'Cuando devuelves DON!!', alTirarMano: 'Cuando un efecto te hace descartar', alVida: 'Cuando se va una vida', yoGirada: 'Cuando se gira', alBloqR: 'Cuando el rival bloquea', alBajarR: 'Cuando el rival juega un personaje', alSalir: 'Cuando uno de los tuyos sale de la mesa', mano: 'En tu mano', manoDe: 'Siempre', counterYo: 'En tu mano', counterDe: 'Siempre' };
  const fijo = x => ({ mano: () => `cuesta ${-x.n} menos`, counterYo: () => `counter +${MIL(x.n)}`, manoDe: () => `${dqn({ ...x.f, n: 99 }).replace('todos: ', '')} de tu mano: cuestan ${-x.n} menos`, counterDe: () => `${dqn({ ...x.f, n: 99 }).replace('todos: ', '')} de tu mano: counter ${x.b != null ? `de ${MIL(x.b)}` : `+${MIL(x.n)}`}` })[x.k[0]]?.() || '';
  const efectos = n => { const [, , kw, ab, m] = EF[n] || [0, 0, [], [], 0]; const l = [...(kw.length ? [`<p><b>${kw.map(claveTxt).join(', ')}</b></p>`] : []), ...ab.filter(x => TIEMPO[x.k[0]] && (x.l.length || x.c || fijo(x))).map(x => `<p><b>${x.k.map(k => TIEMPO[k]).filter(Boolean).join(' / ')}${x.don ? ` · DON!! x${x.don}` : ''}${x.una ? ' · 1 vez por turno' : ''}</b> ${esc([x.si?.length ? `Si ${x.si.map(dicond).join(' y ')}` : '', dilo(x.c), dilo(x.l), fijo(x)].filter(Boolean).join(' → '))}</p>`)]; return (l.join('') || (m ? '' : '<p class="cz-nota">Sin efecto</p>')) + (m ? '<p class="cz-nota">Una parte del efecto de esta carta aún no funciona en la mesa: no se aplicará.</p>' : ''); };
  function hoja() {
    const x = G.abierta, v = G.v, p = G.pet, B = (z, t, e = '') => `<button data-z="${z}" ${e}>${t}</button>`, cap = (h, k = '') => `<div class="cz-capa" data-cierra><div class="cz-hoja ${k}">${h}<button class="cz-x" data-z="cierra" aria-label="Cerrar">${ico('cerrar')}</button></div></div>`;
    if (x === 'historial') return cap(`<h2>Qué ha pasado</h2><div class="cz-reg">${registro()}</div>`); if (x === 'menu') return cap(`<h2>Partida</h2><div class="cz-ops">${G.tipo === 'online' ? B('ver-suyo', verSuyo() ? 'Ocultar el diseño del rival' : 'Ver el diseño del rival') : ''}${B('animar', quieto.matches ? 'Activar las animaciones' : 'Quitar las animaciones')}${p ? B('rendirse', 'Rendirme') : ''}${B('salir', 'Salir de la partida')}</div>${p ? '' : '<p class="cz-nota">Para rendirte, espera a que te toque decidir.</p>'}`);
    if (x.basura != null) return cap(`<h2>Descarte de ${esc(v.j[x.basura].nombre)}</h2><div class="cz-rejilla">${v.j[x.basura].basura.slice().reverse().map(c => `<button data-u="${c.u}" data-ver aria-label="${esc(nom(c.n))}">${figura(c)}</button>`).join('') || '<p class="cz-nota">Vacío</p>'}</div>`);
    const c = dela(v, x.u); if (!c) return ''; const d = D.cartas[c.n], mia = enMesa(v, G.yo).some(y => y.u === c.u), enMano = v.j[G.yo].mano.some?.(y => y.u === c.u), sobre = todas(v).some(y => y.u === c.u); let o = '';
    { const t = p?.k === 'turno', L = []; if (t && enMano) L.push(p.jugar.includes(c.u) ? B('jugar', `Jugar · ${c.c} DON!!`, 'class="pri"') : `<p class="cz-nota">Ahora no puedes jugarla (cuesta ${c.c})</p>`); if (t && mia && p.atacar[c.u]) L.push(B('atacar', 'Atacar', 'class="pri"')); if (t && mia && p.don && 'LC'.includes(clase(c.n))) L.push(B('don', 'Dar 1 DON!!', 'data-n="1"'), ...(p.don > 1 ? [B('don', `Dar los ${p.don}`, `data-n="${p.don}"`)] : [])); if (t) for (const [u, i, txt] of p.act) if (u === c.u) L.push(B('act', `Usar efecto: ${esc(txt)}`, `data-i="${i}"`)); if (ANCHA.matches && t && L.length && !(x.ficha)) return `<div class="cz-menu" data-de="${c.u}">${L.join('')}${B('ficha', 'Ver la carta')}</div>`; o = `<div class="cz-ops">${L.join('')}</div>`; }
    return cap(`<div class="cz-grande">${figura(c, 400)}</div><div class="cz-texto"><h2>${esc(nom(c.n))}</h2><p class="cz-nota">${c.n} · ${d?.[1] === 'L' ? `${d[2]} vidas` : `coste ${c.c ?? d?.[2]}`}${c.p != null && 'LC'.includes(d?.[1]) ? ` · ${MIL(sobre ? c.p : d[3])}` : ''}${d?.[4] ? ` · counter +${MIL(d[4])}` : ''}${c.don ? ` · ${c.don} DON!!` : ''}</p>${efectos(c.n)}${o}</div>`, 'ficha');
  }

  /* ---------- Mazos y meta ---------- */
  function usar(m, callado) { if (!vale(m)) return avisar('Ese mazo no se puede jugar: revisa que lleve 50 cartas permitidas'); mazo = m; localStorage.setItem(K_MAZO, JSON.stringify(m)); if (callado) return; pagina = 'inicio'; pintar(); avisar(`Mazo equipado: ${m.nombre}`); }
  const T = iniciarTaller({ a, D: () => D, EF: () => EF, nom, imagen, efectos, caja, mios, usar, pintar, pagina: () => pagina, equipado: () => mazo, ir: p => { pagina = p; pintar(); } });
  const M = iniciarMesa({ a: { ...a, lider: () => artLider(mazo.l, mazo.x), color: () => `var(--c${D.cartas[mazo.l][0][0]},#2a7fb9)`, fotoLider: () => imagen(mazo.l, 200, mazo.x?.[mazo.l]) }, caja, pintar, activa: () => dentro && !G && pagina === 'diseno' });
  addEventListener('deshecho', () => { if (dentro && !G && pagina === 'mazos') pintar(true); });

  /* ---------- Toques ---------- */
  caja.onclick = async e => {
    if (Date.now() - soltada < 350) return;
    if (!G) { const t = e.target.closest('[data-t]'); if (t) return T.pulsar(t.dataset); if (e.target.classList.contains('ct-hoja')) return T.cierra(); }
    const z = e.target.closest('[data-z]'), c = e.target.closest('[data-u]'), k = z?.dataset.z;
    if (!z && !c && G?.abierta && caja.querySelector('.cz-menu')) { G.abierta = null; return mesa(); }
    if (!z && !c) { const lv = e.target.closest('.cz-vida.diana'); if (lv && G?.ata) return responder({ t: 'atacar', u: G.ata, a: G.v.j[lv.dataset.lv].lider.u }); if (e.target.matches('[data-cierra]') && G) { G.abierta = null; mesa(); } return; }
    if (c && !z) {
      const u = Number(c.dataset.u), p = G.pet; if ('ver' in c.dataset) { G.abierta = { u }; return mesa(); }
      if (G.don && p?.k === 'turno') { if (aDon().includes(u)) return responder({ t: 'don', u, n: G.don }); G.don = 0; }
      if (G.ata && p?.atacar[G.ata]?.includes(u)) return responder({ t: 'atacar', u: G.ata, a: u }); if ((p?.k === 'bloquear' || p?.k === 'counter') && p.ops.includes(u)) return responder(u);
      if (p?.k === 'elegir' && p.ops.includes(u)) { if (p.max === 1 && p.min === 1 && !p.cartas) return responder([u]); if (p.max > 1 && !G.sel.includes(u) && (p.dif || p.tot)) { const de = x => nom((p.cartas?.find(c => c.u === x) || dela(G.v, x))?.n); if (p.dif && G.sel.some(x => de(x) === de(u))) return avisar('Tienen que ser cartas de nombre distinto'); if (p.tot && [...G.sel, u].reduce((n, x) => n + (p.cs[x] || 0), 0) > p.tot) return avisar(`Entre todas no pueden pasar de coste ${p.tot}`); }
        G.sel = G.sel.includes(u) ? G.sel.filter(x => x !== u) : p.max === 1 ? [u] : G.sel.length < p.max ? [...G.sel, u] : G.sel; return mesa(); }
      if ('lista' in c.dataset) return; G.abierta = { u }; G.ata = null; return mesa();
    }
    const d = z.dataset, ab = G?.abierta;
    switch (k) {
      case 'salir': return salir(); case 'meta': T.alMeta(); // sigue
      case 'inicio': case 'mazos': case 'diseno': case 'privada': error = ''; pagina = k; return pintar(); case 'cuenta': return a.pedirCuenta(false, pintar); case 'crear-cuenta': return a.pedirCuenta(true, pintar); case 'ia': return contraIA(); case 'crear': return crear(); case 'cancelar': terminar(); pagina = 'privada'; return pintar();
      case 'usar': return usar(metas()[d.i]);
      case 'compartir': { const u = `${location.origin}${location.pathname}#sala=${codigo}`; if (navigator.share) return navigator.share({ title: 'Partida en CartDex', text: `Juega conmigo en CartDex. Código: ${codigo}`, url: u }).catch(() => {}); try { await navigator.clipboard.writeText(u); avisar('Enlace copiado'); } catch { prompt('Copia el enlace', u); } return; }
      case 'revancha': terminar(); return contraIA(); case 'acabar': terminar(); pagina = 'inicio'; return pintar();
      case 'menu': case 'historial': G.abierta = k; return mesa(); case 'ver-mesa': if (G.pet) G.pet.oculta = !G.pet.oculta; return mesa(); case 'cierra': G.abierta = null; return mesa(); case 'basura': G.abierta = { basura: Number(d.l) }; return mesa();
      case 'animar': localStorage.setItem(K_ANIM, quieto.matches ? '1' : '0'); G.abierta = null; return mesa();
      case 'ver-suyo': localStorage.setItem(K_VER, verSuyo() ? '0' : '1'); G.abierta = null; mesa(); return viste(G, 1 - G.yo, G.dis?.[1 - G.yo]); case 'rendirse': if (confirm('¿Rendirte?')) responder({ rendirse: 1 }); return; case 'fin': return responder({ t: 'fin' }); case 'si': return responder(true); case 'no': return responder(false); case 'nada': return responder(null); case 'op': return responder(Number(d.i)); case 'vale': return responder(G.sel);
      case 'ficha': G.abierta = { ...ab, ficha: 1 }; return mesa(); case 'orden': localStorage.setItem(K_ORDEN, localStorage.getItem(K_ORDEN) === 'coste' ? 'robo' : 'coste'); return mesa(); case 'pantalla': return document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
      case 'jugar': return responder({ t: 'jugar', u: ab.u }); case 'atacar': G.ata = ab.u; G.abierta = null; return mesa(); case 'coge-don': { const i = Number(d.i), n = G.don || 0; G.abierta = G.ata = null; G.don = i < n ? n - 1 : Math.min(n + 1, G.pet?.don || 0); return mesa(); } case 'soltar': G.ata = null; G.don = 0; return mesa(); case 'don': return responder({ t: 'don', u: ab.u, n: Number(d.n) }); case 'act': return responder({ t: 'act', u: ab.u, i: Number(d.i) });
    }
  };
  caja.addEventListener('pointerover', e => {
    if (!G?.v || arr || !caja.classList.contains('pc')) return; const x = e.target.closest('[data-u],[data-n],.cz-pila.bas'); if (!x || x.closest('.cz-capa')) return; const u = Number(x.dataset.u), c = x.dataset.n ? { n: x.dataset.n } : u ? dela(G.v, u) : G.v.j[x.dataset.l]?.basura.at(-1); if (!c || c.n === G.mira?.n && c.u === G.mira?.u) return;
    G.mira = { n: c.n, u: c.u }; const q = caja.querySelector('.cz-ver'); if (q) { q.innerHTML = previa(G.mira); q.scrollTop = 0; }
  });
  addEventListener('resize', () => { if (dentro && G?.v?.batalla) { caja.querySelector('.cz-flecha')?.remove(); flecha(); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && dentro && !G) T.cierra(); if (e.key === 'Escape' && dentro && G && (G.abierta || G.ata || G.don)) { G.abierta = G.ata = null; G.don = 0; mesa(); } });
  return { abrir, cambiaCuenta: () => { if (dentro && !G) pintar(); }, dentro: () => dentro };
}
