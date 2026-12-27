// Zona de combate: otra «pantalla» dentro de CartDex, con su propia portada y su mesa de juego
import { Partida, dilo, MIL, claveTxt } from './motor.js';
import { ia } from './rival.js';
import { errores } from './simulador.js';
import { iniciarTaller } from './taller.js';
import { abrirSala, nuevoCodigo, limpiarCodigo } from './sala.js';

export function iniciarCombate(a) {
  const { $, esc, ico, avisar } = a, caja = $('#combate'), K_MAZO = 'op-combate', K_SALA = 'op-sala', dormir = ms => new Promise(r => setTimeout(r, ms));
  let D = null, EF = null, dentro = false, G = null, mazo = null, rival = -1, pagina = 'inicio', error = '', codigo = '', S = null;
  const imagen = (n, t = 200, id = 0) => { const c = a.carta(n, id); return c?.img ? `<img src="${esc(a.foto(c, t))}" alt="" draggable="false">` : `<i class="cz-sin">${esc(EF?.[n]?.[0] || n || '')}</i>`; }, nom = n => EF[n]?.[0] || n;
  const metas = () => D.meta.mazos.filter(m => m.listas?.length && EF[m.l]).map(m => ({ nombre: nom(m.l), l: m.l, c: m.listas[0].c, de: `Torneo · ${m.g}` })), total = c => c.reduce((s, x) => s + x[1], 0), vale = m => m && D.cartas[m.l]?.[1] === 'L' && EF[m.l] && Array.isArray(m.c) && total(m.c) === 50 && m.c.every(([n, k]) => D.cartas[n] && EF[n] && Number.isInteger(k) && k > 0) && !errores(D, m.l, m.c, false).length;
  const mios = () => a.libre() ? a.mis().mazos.filter(m => EF[m.l]).map(m => ({ nombre: m.nombre || nom(m.l), l: m.l, c: m.c, m: m.m, x: m.x, mio: 1 })) : [];
  // El arte que ha elegido cada jugador: las 51 primeras cartas son del anfitrión
  const artes = x => x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([n, i]) => D.cartas[n] && Number.isInteger(i)).slice(0, 51)) : {}, figura = (c, t) => imagen(c.n, t, G.artes?.[c.u > 51 ? 1 : 0]?.[c.n]);
  async function cargar() { if (D && EF) return; const [d, e] = await Promise.all([a.datos(), fetch('datos/efectos.json').then(r => { if (!r.ok) throw new Error('efectos'); return r.json(); })]); if (!d) throw new Error('mazos'); D = d; EF = e; try { const g = JSON.parse(localStorage.getItem(K_MAZO)); if (vale(g)) mazo = g; } catch { /* nada guardado */ } mazo ||= metas().find(vale); }

  /* ---------- Entrar y salir, como quien cambia de escritorio ---------- */
  async function abrir(sala) {
    if (!dentro) { dentro = true; history.pushState({ combate: 1 }, '', location.pathname + '#combate'); caja.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('en-combate'))); }
    pagina = 'inicio'; caja.innerHTML = `${barraArriba()}<p class="cz-carga">Preparando la mesa…</p>`; try { await cargar(); } catch { caja.innerHTML = `${barraArriba()}<p class="cz-carga">No se han podido cargar los mazos. Comprueba la conexión y vuelve a entrar.</p>`; return; }
    if (sala) { codigo = limpiarCodigo(sala); pagina = 'privada'; } pintar();
  }
  function cerrar() { dentro = false; document.documentElement.classList.remove('en-combate'); setTimeout(() => { if (!dentro) { caja.hidden = true; caja.innerHTML = ''; } }, 420); }
  const jugando = () => G && !G.v?.fin;
  async function salir() { if (jugando() && !confirm('¿Salir de la partida? Contará como derrota.')) return false; terminar(); history.state?.combate ? history.back() : cerrar(); return true; }
  addEventListener('popstate', () => { if (!dentro || history.state?.combate) return; if (jugando() && !confirm('¿Salir de la partida? Contará como derrota.')) { history.pushState({ combate: 1 }, '', location.pathname + '#combate'); return; } terminar(); cerrar(); });
  addEventListener('beforeunload', e => { if (jugando()) { e.preventDefault(); e.returnValue = ''; } });
  function terminar() { if (G) { G.muerta = true; if (S && !G.v?.fin) S.enviar({ adios: 1 }); } G = null; if (S) { const s = S; S = null; setTimeout(() => s.cerrar(s.mia), 900); if (s.mia) localStorage.removeItem(K_SALA); } }

  /* ---------- Portada ---------- */
  const barraArriba = () => `<header class="cz-arriba"><button data-z="salir">${ico('volver')}<span>CartDex</span></button><b class="cz-marca">COMBATE</b><span class="cz-hueco"></span></header>`;
  const tira = () => `<div class="cz-mazo"><span class="cz-lider">${imagen(mazo.l, 200, mazo.x?.[mazo.l])}</span><span><small>Mazo equipado</small><b>${esc(mazo.nombre)}</b><small>${esc(nom(mazo.l))} · ${mazo.mio ? 'tuyo' : 'de torneo'}</small></span><button data-z="mazos">Cambiar</button></div>`;
  const pestanas = () => ['inicio', 'mazos', 'meta', 'taller', 'privada'].includes(pagina) ? `<div class="cz-pest" role="group" aria-label="Secciones de Combate">${[['inicio', 'combate', 'Jugar'], ['mazos', 'mazos', 'Mazos'], ['meta', 'grafica', 'Meta']].map(([k, i, t]) => `<button data-z="${k}" aria-pressed="${pagina === k || k === 'mazos' && pagina === 'taller' || k === 'inicio' && pagina === 'privada'}">${ico(i)}<span>${t}</span></button>`).join('')}</div>` : '';
  function pintar(quieto) {
    if (!dentro || G || !D) return; let h = ''; const y = caja.scrollTop; T.limpia();
    if (pagina === 'inicio') h = `<h1>Elige tu modalidad</h1>${tira()}<div class="cz-modos">
      <article class="cz-modo ia"><span class="cz-sello">En solitario</span>${ico('mazos')}<h2>Contra la IA</h2><p>Practica a tu ritmo contra un mazo de torneo. No hace falta cuenta.</p><label>Rival<select id="cz-rival"><option value="-1">Sorpresa</option>${metas().map((m, i) => `<option value="${i}"${i === rival ? ' selected' : ''}>${esc(m.nombre)} (${m.l})</option>`).join('')}</select></label><button class="pri" data-z="ia">Jugar</button></article>
      <article class="cz-modo priv"><span class="cz-sello">Online</span>${ico('amigos')}<h2>Partida privada</h2><p>Crea una sala y pasa el código a un amigo, o entra con el suyo.</p><button class="pri" data-z="privada">Entrar</button></article></div>
      <p class="cz-nota">La mesa lleva sola los DON!!, los ataques, los counters, las vidas y los efectos que sabe traducir. Si una carta necesita algo más, sale marcada y lo aplicas con «A mano».</p>`;
    else if (pagina === 'mazos') h = `${T.mazos()}<div class="cz-lista">${metas().map((m, i) => vale(m) ? `<button data-z="usar" data-i="${i}"><span class="cz-lider">${imagen(m.l)}</span><span><b>${esc(m.nombre)}</b><small>${m.l}</small></span></button>` : '').join('')}</div>`;
    else if (pagina === 'meta') h = T.meta(); else if (pagina === 'taller') h = T.taller();
    else if (pagina === 'privada') h = `<button class="cz-atras" data-z="inicio">${ico('volver')} Modalidades</button><h1>Partida privada</h1>${!a.cuenta() ? '<p class="cz-nota">Las partidas online no están disponibles aquí.</p>' : !a.cuenta().quien ? `<p class="cz-nota">Para jugar con un amigo hace falta una cuenta. Es gratis y no pide correo.</p><div class="cz-fila"><button class="pri" data-z="crear-cuenta">Crear cuenta</button><button data-z="cuenta">Iniciar sesión</button></div>` : `${tira()}<div class="cz-modos"><article class="cz-modo priv"><h2>Crear una sala</h2><p>Te damos un código de 6 letras para tu amigo.</p><button class="pri" data-z="crear">Crear sala</button></article><article class="cz-modo ia"><h2>Unirme con un código</h2><form id="cz-codigo"><input name="c" value="${esc(codigo)}" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234" aria-label="Código de la sala"><button class="pri">Entrar</button></form></article></div>`}${error ? `<p class="cz-error" role="alert">${esc(error)}</p>` : ''}`;
    else if (pagina === 'espera') h = `<h1>Sala creada</h1><p class="cz-nota">Pásale este código o el enlace a tu amigo. La partida empieza en cuanto entre.</p><p class="cz-cod" aria-label="Código">${esc(codigo)}</p><div class="cz-fila"><button class="pri" data-z="compartir">${ico('compartir')} Compartir enlace</button><button data-z="cancelar">Cancelar</button></div><p class="cz-esperando"><i></i>Esperando a tu rival. No cierres esta pantalla</p>`;
    else if (pagina === 'uniendo') h = `<h1>Entrando en ${esc(codigo)}</h1><p class="cz-esperando"><i></i>Conectando con la mesa…</p><button data-z="cancelar">Cancelar</button>`;
    caja.innerHTML = `${barraArriba()}${pestanas()}<div class="cz-portada${pagina === 'taller' ? ' ancha' : ''}">${h}</div>`; caja.scrollTop = quieto === true ? y : 0;
    $('#cz-rival')?.addEventListener('change', e => { rival = Number(e.target.value); }); $('#cz-codigo')?.addEventListener('submit', e => { e.preventDefault(); codigo = limpiarCodigo(e.target.c.value); codigo.length === 6 ? unirse() : (error = 'El código tiene 6 letras o números', pintar()); });
  }

  /* ---------- Empezar una partida ---------- */
  const apodo = () => (a.apodo() || 'Tú').slice(0, 20);
  const humano = g => pet => new Promise(r => { if (g.muerta) return; g.pet = pet; g.res = r; g.sel = []; g.ata = null; g.abierta = null; mesa(); });
  const responder = r => { const f = G?.res; if (!f) return; G.res = null; G.pet = null; G.sel = []; G.ata = null; G.abierta = null; f(r); if (G) mesa(); };
  function contraIA() {
    const l = metas().filter(vale), m = rival >= 0 && vale(metas()[rival]) ? metas()[rival] : l[Math.floor(Math.random() * l.length)], g = G = { tipo: 'ia', yo: 0, artes: [artes(mazo.x), {}] }; let P; const ver = () => P;
    const alCambiar = async p => { if (g.muerta) return new Promise(() => {}); g.v = p.vista(0); mesa(); if (p.activo === 1 || p.batalla) await dormir(p.batalla ? 330 : 160); };
    P = new Partida({ D, EF, mazos: [{ ...mazo, nombre: apodo() }, { ...m, nombre: `IA · ${m.nombre}` }], jug: [humano(g), ia(ver, 1, () => dormir(520))], alCambiar }); g.v = P.vista(0); mesa(); P.jugar();
  }
  const fallo = e => { error = e?.code === 'permission-denied' ? 'No se puede entrar en esa sala' : e?.message && !e.code ? e.message : 'No hay conexión con el servidor de partidas. Prueba más tarde'; terminar(); pagina = 'privada'; pintar(); };
  async function crear() {
    error = ''; codigo = nuevoCodigo(); pagina = 'espera'; pintar(); let g = null, P = null, pend = null, id = 0, hechos = 0, listo = false;
    const manda = () => { if (S && g?.v) S.enviar({ v: P.vista(1), id: pend?.id || 0, pet: pend?.pet || null, x: g.artes }); };
    try {
      const vieja = localStorage.getItem(K_SALA); if (vieja) { localStorage.removeItem(K_SALA); a.cuenta().vivo().then(({ F, db }) => F.deleteDoc(F.doc(db, 'salas', vieja))).catch(() => {}); }
      const s = await abrirSala(a.cuenta(), codigo, true, m => {
        if (m.adios) { if (jugando() && G === g) { P.fin = { gana: 0, porque: 'salido' }; g.muerta = true; g.v = { ...P.vista(0), fin: P.fin }; g.pet = null; mesa(); } return; }
        if (m.mazo && !listo) { const n = { l: m.mazo.l, c: m.mazo.c }; if (!vale(n)) return s.enviar({ mal: 1 }); listo = true; empieza({ ...n, x: artes(m.mazo.x), nombre: String(m.nombre || 'Rival').slice(0, 20) }); }
        if (pend && m.id === pend.id && 'r' in m) { const f = pend.res; pend = null; f(m.r); } else if (m.id !== undefined && m.id > hechos) hechos = m.id;
      }, e => { if (e === 'cerrada' && jugando()) avisar('Se ha cerrado la sala'); if (e === 'directo' && g) manda(); });
      if (pagina !== 'espera') return s.cerrar(true); s.mia = true; S = s; localStorage.setItem(K_SALA, codigo);
    } catch (e) { fallo(e); }
    function empieza(suyo) {
      g = G = { tipo: 'online', yo: 0, artes: [artes(mazo.x), suyo.x] }; const remoto = pet => new Promise(r => { pend = { id: ++id, pet, res: r }; manda(); });
      const alCambiar = async p => { if (g.muerta) return new Promise(() => {}); g.v = p.vista(0); mesa(); manda(); };
      P = new Partida({ D, EF, mazos: [{ ...mazo, nombre: apodo() === 'Tú' ? 'Anfitrión' : apodo() }, suyo], jug: [humano(g), remoto], alCambiar }); g.v = P.vista(0); mesa(); P.jugar();
    }
  }
  async function unirse() {
    error = ''; pagina = 'uniendo'; pintar(); let g = null, ultima = 0;
    try {
      const s = await abrirSala(a.cuenta(), codigo, false, m => {
        if (m.mal) return fallo(new Error('El anfitrión no puede usar tu mazo. Elige otro')); if (m.adios) { if (g && G === g && !g.v.fin) { g.v = { ...g.v, fin: { gana: 1, porque: 'salido' } }; g.pet = null; mesa(); } else if (!g) fallo(new Error('El anfitrión ha salido')); return; }
        if (!m.v || G && G !== g || !S && g) return; if (!g) g = G = { tipo: 'online', yo: 1 }; g.artes ||= [artes(m.x?.[0]), artes(m.x?.[1])]; g.v = m.v;
        if (m.id && m.id !== ultima && m.pet) { ultima = m.id; const n = m.id; g.pet = m.pet; g.sel = []; g.ata = null; g.abierta = null; g.res = r => { S?.enviar({ id: n, r }); }; } else if (!m.id) { g.pet = null; g.res = null; } mesa();
      }, e => { if (e === 'cerrada' && (!g || !g.v.fin)) { if (g && G === g) { g.v = { ...g.v, fin: { gana: 1, porque: 'salido' } }; g.pet = null; mesa(); } else if (!g) fallo(new Error('El anfitrión ha cerrado la sala')); } });
      if (pagina !== 'uniendo') return s.cerrar(false); S = s; s.enviar({ mazo: { l: mazo.l, c: mazo.c, x: artes(mazo.x) }, nombre: apodo() === 'Tú' ? 'Rival' : apodo() });
    } catch (e) { fallo(e); }
  }

  /* ---------- La mesa ---------- */
  const enMesa = (v, l) => { const j = v.j[l]; return [j.lider, ...j.campo, ...(j.esc ? [j.esc] : [])]; }, todas = v => [...enMesa(v, 0), ...enMesa(v, 1)], dela = (v, u) => todas(v).find(c => c.u === u) || (Array.isArray(v.j[G.yo].mano) && v.j[G.yo].mano.find(c => c.u === u)) || [0, 1].flatMap(l => v.j[l].basura).find(c => c.u === u) || G.pet?.cartas?.find(c => c.u === u);
  const clase = n => D.cartas[n]?.[1];
  function carta(c, x = '') {
    const p = G.pet, ops = p?.k === 'elegir' || p?.k === 'bloquear' || p?.k === 'counter' ? p.ops : G.ata ? p?.atacar?.[G.ata] || [] : null, puede = ops?.includes(c.u), t = p?.k === 'turno' && !G.ata && (p.jugar.includes(c.u) || p.atacar[c.u] || p.act.some(y => y[0] === c.u)), b = G.v.batalla, lc = 'LC'.includes(clase(c.n));
    return `<button class="cz-c ${x}${c.g ? ' girada' : ''}${puede ? ' puede' : ops ? ' no' : ''}${t ? ' lista' : ''}${G.sel?.includes(c.u) ? ' sel' : ''}${b?.de === c.u ? ' ataca' : b?.a === c.u ? ' blanco' : ''}${G.ata === c.u ? ' ataca' : ''}" data-u="${c.u}" aria-label="${esc(nom(c.n))}${c.g ? ', girada' : ''}">${figura(c)}${x !== 'mano' && lc ? `<b class="cz-p${c.p > (D.cartas[c.n]?.[3] || 0) ? ' mas' : c.p < (D.cartas[c.n]?.[3] || 0) ? ' menos' : ''}">${MIL(c.p)}</b>` : ''}${c.don ? `<b class="cz-d">+${c.don}</b>` : ''}${c.k?.includes('bloqueador') ? '<i class="cz-k">Blocker</i>' : ''}${EF[c.n]?.[4] ? '<i class="cz-m" title="Tiene algo que se aplica a mano">✋</i>' : ''}</button>`;
  }
  const dones = j => `<span class="cz-dones" title="DON!! activos: ${j.donA}, girados: ${j.donG}"><b>DON!! ${j.donA}<small>/${j.donA + j.donG}</small></b><span>${'<i></i>'.repeat(j.donA)}${'<i class="g"></i>'.repeat(j.donG)}</span></span>`;
  const monton = (j, l) => `<span class="cz-montones"><span class="cz-vidas" title="Vidas">${j.vida.map(x => x ? `<i class="v">${imagen(x.n, 200, G.artes?.[l]?.[x.n])}</i>` : '<i></i>').join('')}<b>${j.vida.length}</b><small>vidas</small></span><span class="cz-mz"><b>${j.mazo}</b><small>mazo</small></span><button class="cz-mz" data-z="basura" data-l="${l}"><b>${j.basura.length}</b><small>descarte</small></button></span>`;
  function lado(l) {
    const v = G.v, j = v.j[l], yo = l === G.yo, fila1 = `<div class="cz-fila1">${monton(j, l)}<span class="cz-centro">${carta(j.lider, 'lider')}${j.esc ? carta(j.esc, 'esc') : '<span class="cz-vacio esc">Escenario</span>'}</span><span class="cz-info"><b class="cz-nombre${v.activo === l ? ' turno' : ''}">${esc(j.nombre)}</b>${dones(j)}${yo ? '' : `<small>${j.mano} en la mano</small>`}</span></div>`;
    const fila2 = `<div class="cz-campo">${j.campo.map(c => carta(c)).join('')}${'<span class="cz-vacio"></span>'.repeat(Math.max(0, 5 - j.campo.length))}</div>`; return `<section class="cz-lado ${yo ? 'yo' : 'el'}">${yo ? fila2 + fila1 : fila1 + fila2}</section>`;
  }
  // Qué se pregunta y con qué botones se responde
  function pregunta() {
    const p = G.pet, v = G.v, b = v.batalla, B = (z, t, x = '') => `<button data-z="${z}" ${x}>${t}</button>`; if (v.fin) return '';
    if (!p) return `<p>${v.batalla ? 'Se está resolviendo el ataque…' : v.espera != null && v.espera !== G.yo ? `Le toca decidir a ${esc(v.j[1 - G.yo].nombre)}…` : 'Un momento…'}</p>`; if (G.ata) return `<p>Elige a quién ataca ${esc(nom(dela(v, G.ata)?.n))}</p>${B('soltar', 'Cancelar')}`;
    switch (p.k) {
      case 'turno': return `<p>Tu turno${p.don ? ` · ${p.don} DON!! activos` : ''}</p>${B('fin', 'Terminar turno', 'class="pri"')}`; case 'mulligan': return `<p>${esc(p.texto)}</p>${B('si', 'Cambiar mano')}${B('no', 'Me la quedo', 'class="pri"')}`;
      case 'si': return `<p>${esc(p.texto)}</p>${B('no', esc(p.bot?.[1] || 'No'))}${B('si', esc(p.bot?.[0] || 'Sí'), 'class="pri"')}`; case 'opcion': return `<p>${esc(p.texto)}</p>${p.ops.map((o, i) => B('op', esc(o), `data-i="${i}"${i ? '' : ' class="pri"'}`)).join('')}`;
      case 'bloquear': return `<p>¿Bloqueas? Ataque de <b>${MIL(p.at)}</b> contra <b>${MIL(p.df)}</b></p>${B('nada', 'No bloquear', 'class="pri"')}`; case 'counter': return `<p>Ataque <b>${MIL(p.at)}</b> · Defensa <b>${MIL(p.df)}</b> · ${p.at >= p.df ? `<span class="mal">te da: te faltan ${MIL(p.at - p.df + 1)}</span>` : '<span class="bien">no te da</span>'}</p>${B('nada', p.at >= p.df ? 'Recibir el golpe' : 'Listo', 'class="pri"')}`;
      case 'elegir': return `<p>${esc(p.texto)}${p.max > 1 ? ` <b>${G.sel.length}/${p.max}</b>` : ''}</p>${p.min === 0 && !G.sel.length ? B('vale', p.orden ? 'Todas al fondo' : 'Ninguna') : B('vale', 'Confirmar', `class="pri"${G.sel.length < p.min ? ' disabled' : ''}`)}`;
      case 'mano': return `<p>${esc(p.texto)}</p>${B('manual', '✋ A mano')}${B('si', 'Hecho', 'class="pri"')}`; case 'ver': return `<p>${esc(p.texto)}</p>${B('si', 'Seguir', 'class="pri"')}`; default: return '';
    }
  }
  const PORQUE = { vidas: 'Golpe final sin vidas', mazo: 'Sin cartas en el mazo', rendido: 'Rendición', salido: 'Tu rival ha salido de la partida', error: 'La partida se ha detenido por un fallo' };
  function mesa() {
    if (!G?.v || !dentro) return; const v = G.v, p = G.pet, yo = v.j[G.yo], b = v.batalla, mano = Array.isArray(yo.mano) ? yo.mano : [], corre = caja.querySelector('.cz-mano')?.scrollLeft || 0, bat = b && [todas(v).find(c => c.u === b.de), todas(v).find(c => c.u === b.a)];
    const lista = p?.cartas && !p.oculta ? `<div class="cz-rejilla">${p.cartas.map(c => { const ok = p.k !== 'elegir' || p.ops.includes(c.u), i = (G.sel || []).indexOf(c.u); return `<button data-u="${c.u}" data-lista class="${ok ? '' : 'no'}${i >= 0 ? ' sel' : ''}" aria-label="${esc(nom(c.n))}">${figura(c)}${i >= 0 && p.orden ? `<b>${i + 1}</b>` : ''}</button>`; }).join('')}</div>` : '';
    const fin = v.fin && `<div class="cz-fin ${v.fin.gana === G.yo ? 'gana' : v.fin.gana == null ? '' : 'pierde'}"><div><h1>${v.fin.gana == null ? 'Partida anulada' : v.fin.gana === G.yo ? '¡Victoria!' : 'Derrota'}</h1><p>${esc(v.fin.porque === 'rendido' && v.fin.gana === G.yo ? 'Tu rival se ha rendido' : PORQUE[v.fin.porque] || '')} · turno ${v.turno}</p>${G.tipo === 'ia' ? '<button class="pri" data-z="revancha">Otra partida</button>' : ''}<button data-z="acabar">Volver a Combate</button></div></div>`;
    caja.innerHTML = `<header class="cz-arriba"><button data-z="menu" aria-label="Menú de la partida">${ico('ajustes')}</button><b class="cz-turno">${v.turno ? `Turno ${v.turno} · ${v.activo === G.yo ? 'te toca' : 'rival'}` : 'Preparación'}</b><button data-z="historial" aria-label="Qué ha pasado">${ico('grafica')}<span>Historial</span></button></header>
      <div class="cz-mesa">${lado(1 - G.yo)}<div class="cz-medio">${bat?.[0] && bat[1] ? `<b>${esc(nom(bat[0].n))}</b> <em>${MIL(b.at)}</em> ⚔ <em>${MIL(b.df)}</em> <b>${esc(nom(bat[1].n))}</b>` : `<span>${esc(v.log.at(-1)?.[2] || '')}</span>`}</div>${lado(G.yo)}</div>
      <aside class="cz-log">${registro()}</aside><div class="cz-abajo"><div class="cz-pide" role="status">${pregunta()}</div><div class="cz-mano">${mano.map(c => carta(c, 'mano')).join('')}</div></div>
      ${lista ? `<div class="cz-capa"><div class="cz-hoja">${lista}<div class="cz-pide">${pregunta()}</div></div></div>` : ''}${v.limbo ? `<div class="cz-limbo">${figura(v.limbo, 400)}</div>` : ''}${G.abierta && !lista ? hoja() : ''}${fin || ''}`;
    caja.querySelector('.cz-mano').scrollLeft = corre;
  }
  const registro = () => G.v.log.slice().reverse().map(([, l, t]) => `<p class="${l === G.yo ? 'yo' : 'el'}">${/^Turno/.test(t) ? `<b>${esc(t)}</b>` : `<small>${esc(l === G.yo ? 'Tú' : G.v.j[l].nombre)}</small> ${esc(t)}`}</p>`).join('');
  const TIEMPO = { jugar: 'Al jugarla', atacar: 'Al atacar', ko: 'Al ser derrotada', act: 'Activar', main: 'Principal', counter: 'Counter', trig: 'Trigger', bloq: 'Al bloquear', rival: 'Cuando ataca el rival', fin: 'Al final de tu turno', finrival: 'Al final del turno rival', cont: 'Siempre', salvar: 'Para salvarse', alKo: 'Cuando derrotan a uno de los tuyos', alBajar: 'Cuando juegas un personaje', alEvento: 'Cuando usas un evento', alEventoR: 'Cuando el rival usa un evento', alDano: 'Cuando recibes daño', dano: 'Cuando quita vidas' };
  const efectos = n => { const [, , kw, ab, m] = EF[n] || [0, 0, [], [], 0]; const l = [...(kw.length ? [`<p><b>${kw.map(claveTxt).join(', ')}</b></p>`] : []), ...ab.filter(x => TIEMPO[x.k[0]] && (x.l.length || x.c)).map(x => `<p><b>${x.k.map(k => TIEMPO[k]).filter(Boolean).join(' / ')}${x.don ? ` · DON!! x${x.don}` : ''}${x.una ? ' · 1 vez por turno' : ''}</b> ${esc([dilo(x.c), dilo(x.l)].filter(Boolean).join(' → '))}</p>`)]; return (l.join('') || (m ? '' : '<p class="cz-nota">Sin efecto</p>')) + (m ? '<p class="cz-nota">✋ Esta carta tiene algo que la mesa no hace sola. Léela y aplícalo con «A mano».</p>' : ''); };
  function hoja() {
    const x = G.abierta, v = G.v, p = G.pet, B = (z, t, e = '') => `<button data-z="${z}" ${e}>${t}</button>`, cap = (h, k = '') => `<div class="cz-capa" data-cierra><div class="cz-hoja ${k}">${h}<button class="cz-x" data-z="cierra" aria-label="Cerrar">${ico('cerrar')}</button></div></div>`;
    if (x === 'historial') return cap(`<h2>Qué ha pasado</h2><div class="cz-reg">${registro()}</div>`); if (x === 'menu') return cap(`<h2>Partida</h2><div class="cz-ops">${p ? B('manual', '✋ Aplicar algo a mano') : ''}${p ? B('rendirse', 'Rendirme') : ''}${B('salir', 'Salir de la partida')}</div>${p ? '' : '<p class="cz-nota">Para rendirte o usar «A mano», espera a que te toque decidir.</p>'}`);
    if (x.basura != null) return cap(`<h2>Descarte de ${esc(v.j[x.basura].nombre)}</h2><div class="cz-rejilla">${v.j[x.basura].basura.slice().reverse().map(c => `<button data-u="${c.u}" data-ver aria-label="${esc(nom(c.n))}">${figura(c)}</button>`).join('') || '<p class="cz-nota">Vacío</p>'}</div>`);
    if (x === 'mano') return cap(`<h2>A mano</h2><p class="cz-nota">Para lo que la mesa no hace sola. Tu rival lo ve en el historial. Para una carta concreta, tócala y pulsa «A mano».</p><div class="cz-ops dos">${[['robar', 'Robar 1'], ['buscar', 'Buscar en mi mazo'], ['arriba', 'Mirar 5 de arriba', 5], ['moler', 'Descartar 1 del mazo'], ['don+', 'Añadir 1 DON!!'], ['don-', 'Devolver 1 DON!!'], ['donA', 'Activar 1 DON!!'], ['donG', 'Girar 1 DON!!'], ['vida+', 'Añadir 1 vida'], ['vida-', 'Coger 1 vida']].map(([m, t, n]) => B('hazlo', t, `data-m="${m}"${n ? ` data-n="${n}"` : ''}`)).join('')}</div>`);
    const c = dela(v, x.u); if (!c) return ''; const d = D.cartas[c.n], mia = enMesa(v, G.yo).some(y => y.u === c.u), enMano = v.j[G.yo].mano.some?.(y => y.u === c.u), sobre = todas(v).some(y => y.u === c.u), tirada = v.j[G.yo].basura.some(y => y.u === c.u); let o = '';
    if (x.mano) o = `<div class="cz-ops dos">${[...(sobre ? [['poder', '+1.000 este turno', 1], ['poder', '−1.000 este turno', -1], ['coste', '+1 de coste', 1], ['coste', '−1 de coste', -1], ['girar', c.g ? 'Activar' : 'Girar']] : []), ...(sobre && mia ? [['dar', 'Darle 1 DON!!']] : []), ...(sobre && clase(c.n) !== 'L' ? [['ko', 'Derrotar'], ['volver', 'A la mano'], ['fondo', 'Al fondo del mazo']] : []), ...(enMano ? [['descartar', 'Descartar'], ['fondo', 'Al fondo del mazo']] : []), ...((enMano || tirada) && 'CS'.includes(clase(c.n)) ? [['gratis', 'Jugar gratis']] : []), ...(tirada ? [['volver', 'A la mano'], ['fondo', 'Al fondo del mazo']] : [])].map(([m, t, n]) => B('hazlo', t, `data-m="${m}"${n ? ` data-n="${n}"` : ''}`)).join('')}</div>`;
    else { const t = p?.k === 'turno', L = []; if (t && enMano) L.push(p.jugar.includes(c.u) ? B('jugar', `Jugar · ${c.c} DON!!`, 'class="pri"') : `<p class="cz-nota">Ahora no puedes jugarla (cuesta ${c.c})</p>`); if (t && mia && p.atacar[c.u]) L.push(B('atacar', 'Atacar', 'class="pri"')); if (t && mia && p.don && 'LC'.includes(clase(c.n))) L.push(B('don', 'Dar 1 DON!!', 'data-n="1"'), ...(p.don > 1 ? [B('don', `Dar los ${p.don}`, `data-n="${p.don}"`)] : [])); if (t) for (const [u, i, txt] of p.act) if (u === c.u) L.push(B('act', `Usar efecto: ${esc(txt)}`, `data-i="${i}"`)); if (p && (sobre || enMano || tirada)) L.push(B('mano-carta', '✋ A mano')); o = `<div class="cz-ops">${L.join('')}</div>`; }
    return cap(`<div class="cz-grande">${figura(c, 400)}</div><div class="cz-texto"><h2>${esc(nom(c.n))}</h2><p class="cz-nota">${c.n} · ${d?.[1] === 'L' ? `${d[2]} vidas` : `coste ${c.c ?? d?.[2]}`}${c.p != null && 'LC'.includes(d?.[1]) ? ` · ${MIL(sobre ? c.p : d[3])}` : ''}${d?.[4] ? ` · counter +${MIL(d[4])}` : ''}${c.don ? ` · ${c.don} DON!!` : ''}</p>${efectos(c.n)}${o}</div>`, 'ficha');
  }

  /* ---------- Mazos y meta ---------- */
  function usar(m, callado) { if (!vale(m)) return avisar('Ese mazo no se puede jugar: revisa que lleve 50 cartas permitidas'); mazo = m; localStorage.setItem(K_MAZO, JSON.stringify(m)); if (callado) return; pagina = 'inicio'; pintar(); avisar(`Mazo equipado: ${m.nombre}`); }
  const T = iniciarTaller({ a, D: () => D, EF: () => EF, nom, imagen, efectos, caja, mios, usar, pintar, pagina: () => pagina, equipado: () => mazo, ir: p => { pagina = p; pintar(); } });
  addEventListener('deshecho', () => { if (dentro && !G && pagina === 'mazos') pintar(true); });

  /* ---------- Toques ---------- */
  caja.onclick = async e => {
    if (!G) { const t = e.target.closest('[data-t]'); if (t) return T.pulsar(t.dataset); if (e.target.classList.contains('ct-hoja')) return T.cierra(); }
    const z = e.target.closest('[data-z]'), c = e.target.closest('[data-u]'), k = z?.dataset.z;
    if (!z && !c) { if (e.target.matches('[data-cierra]') && G) { G.abierta = null; mesa(); } return; }
    if (c && !z) {
      const u = Number(c.dataset.u), p = G.pet; if ('ver' in c.dataset) { G.abierta = { u }; return mesa(); }
      if (G.ata && p?.atacar[G.ata]?.includes(u)) return responder({ t: 'atacar', u: G.ata, a: u }); if ((p?.k === 'bloquear' || p?.k === 'counter') && p.ops.includes(u)) return responder(u);
      if (p?.k === 'elegir' && p.ops.includes(u)) { if (p.max === 1 && p.min === 1 && !p.cartas) return responder([u]); G.sel = G.sel.includes(u) ? G.sel.filter(x => x !== u) : p.max === 1 ? [u] : G.sel.length < p.max ? [...G.sel, u] : G.sel; return mesa(); }
      if ('lista' in c.dataset) return; G.abierta = { u }; G.ata = null; return mesa();
    }
    const d = z.dataset, ab = G?.abierta;
    switch (k) {
      case 'salir': return salir(); case 'meta': T.alMeta(); // sigue
      case 'inicio': case 'mazos': case 'privada': error = ''; pagina = k; return pintar(); case 'cuenta': return a.pedirCuenta(false, pintar); case 'crear-cuenta': return a.pedirCuenta(true, pintar); case 'ia': return contraIA(); case 'crear': return crear(); case 'cancelar': terminar(); pagina = 'privada'; return pintar();
      case 'usar': return usar(metas()[d.i]);
      case 'compartir': { const u = `${location.origin}${location.pathname}#sala=${codigo}`; if (navigator.share) return navigator.share({ title: 'Partida en CartDex', text: `Juega conmigo en CartDex. Código: ${codigo}`, url: u }).catch(() => {}); try { await navigator.clipboard.writeText(u); avisar('Enlace copiado'); } catch { prompt('Copia el enlace', u); } return; }
      case 'revancha': terminar(); return contraIA(); case 'acabar': terminar(); pagina = 'inicio'; return pintar();
      case 'menu': case 'historial': G.abierta = k; return mesa(); case 'manual': G.abierta = 'mano'; if (G.pet?.cartas) G.pet.oculta = 1; return mesa(); case 'cierra': G.abierta = null; return mesa(); case 'basura': G.abierta = { basura: Number(d.l) }; return mesa(); case 'mano-carta': G.abierta = { ...ab, mano: 1 }; return mesa();
      case 'rendirse': if (confirm('¿Rendirte?')) responder({ rendirse: 1 }); return; case 'hazlo': return responder({ mano: { m: d.m, u: ab?.u, n: Number(d.n) || 0 } }); case 'fin': return responder({ t: 'fin' }); case 'si': return responder(true); case 'no': return responder(false); case 'nada': return responder(null); case 'op': return responder(Number(d.i)); case 'vale': return responder(G.sel);
      case 'jugar': return responder({ t: 'jugar', u: ab.u }); case 'atacar': G.ata = ab.u; G.abierta = null; return mesa(); case 'soltar': G.ata = null; return mesa(); case 'don': return responder({ t: 'don', u: ab.u, n: Number(d.n) }); case 'act': return responder({ t: 'act', u: ab.u, i: Number(d.i) });
    }
  };
  addEventListener('keydown', e => { if (e.key === 'Escape' && dentro && !G) T.cierra(); if (e.key === 'Escape' && dentro && G && (G.abierta || G.ata)) { G.abierta = G.ata = null; mesa(); } });
  return { abrir, cambiaCuenta: () => { if (dentro && !G) pintar(); }, dentro: () => dentro };
}
