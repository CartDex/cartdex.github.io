// Pantalla «Mazos»: con mis cartas, de torneo y guardados. app.js le pasa sus herramientas en `a`.
import { COLOR, ESTILOS, armar, contar, cubrir, resumen, errores, robar, liderVale, maximo } from './simulador.js';

export function iniciarMazos(a) {
  const { $, eur, esc, ico, img, pulsa, barra, avisar, guardar, abrirCarta } = a;
  let D = null, cargando = null, fallo = false;
  const est = { modo: 'mios', lider: null, origen: 'mios', estilo: 'equilibrado', estandar: true, todos: false, lista: 0, orden: 'uso', color: '', guardado: null, mano: null };
  const caja = $('#mazos'), dec = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d });
  const plural = (n, s, p = s + 's') => `${n} ${n === 1 ? s : p}`, dia = f => new Date(f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

  async function cargar() {
    if (D) return; fallo = false;
    try { const r = await fetch('datos/mazos.json'); if (!r.ok) throw 0; D = await r.json(); } catch { fallo = true; }
    cargando = null; cache.clear(); pintar();
  }
  /* ---------- Tus cartas ---------- */
  // Copias por código: suma todos los portafolios; lo registrado solo en la colección cuenta como una
  function tuyas() {
    const m = new Map(), mis = a.mis(), sumar = (id, n) => { const c = a.carta(id); if (c?.num && c.tipo !== 'don') m.set(c.num, (m.get(c.num) || 0) + n); };
    for (const k of mis.carteras) for (const x of k.cartas) sumar(x.id, x.n);
    const ya = new Set(mis.carteras.flatMap(k => k.cartas.map(x => x.id))); for (const id of mis.album) if (!ya.has(id)) sumar(id, 1);
    return m;
  }
  const muestra = n => a.versiones(n) ? a.carta(a.preferida(n)) : null, nombre = n => (muestra(n)?.nombre || n);
  // La versión más barata: para jugar sirve cualquiera
  const precios = new Map();
  const barata = n => { const k = a.idioma() + n; if (!precios.has(k)) { const l = (a.versiones(n) || []).filter(c => c.precio > 0), mio = l.filter(c => c.idioma === a.idioma()); precios.set(k, Math.min(...(mio.length ? mio : l).map(c => c.precio))); } const p = precios.get(k); return Number.isFinite(p) ? p : 0; };
  const coste = l => l.reduce((s, [n, k]) => s + barata(n) * k, 0);
  const cache = new Map();
  let huella = '';
  function simular(l, estilo, completar, tengo) {
    const h = JSON.stringify([...tengo]); if (h !== huella) { huella = h; cache.clear(); }
    const k = [l, estilo, est.estandar, completar, a.idioma()].join(); if (!cache.has(k)) cache.set(k, armar(D, { lider: l, tengo, estilo, estandar: est.estandar, completar, precio: barata })); return cache.get(k);
  }
  /* ---------- Piezas ---------- */
  const puntos = l => `<span class="colores">${[...D.cartas[l][0]].map(c => `<i class="c${c}" title="${COLOR[c]}"></i>`).join('')}</span>`;
  const foto = n => { const c = muestra(n); return c ? img(c, 200) : '<span class="sin"></span>'; };
  const fila = (l, der, extra) => `<button class="carta mazo" data-lider="${l}">${foto(l)}<span class="t"><b>${esc(nombre(l))}</b><small>${puntos(l)}${l}</small>${extra}</span><span class="p">${der}</span></button>`;
  const orden = (x, y) => { const p = D.cartas[x[0]], q = D.cartas[y[0]], g = 'CES'; return g.indexOf(p?.[1]) - g.indexOf(q?.[1]) || (p?.[2] || 0) - (q?.[2] || 0) || x[0].localeCompare(y[0]); };
  // marcas: Map(código -> copias que tienes)
  function rejilla(lista, tengo) {
    return `<div class="rejilla mano">${[...lista].sort(orden).map(([n, k]) => {
      const t = Math.min(k, tengo?.get(n) ?? k), c = muestra(n);
      return `<button ${c ? `data-id="${c.id}"` : 'disabled'} class="${t ? '' : 'falta'}" aria-label="${esc(`${k} de ${nombre(n)}, ${n}${t < k ? `, te faltan ${k - t}` : ''}`)}"><span class="cromo">${c ? img(c, 200) : `<span class="vacia">${n}</span>`}<em>×${k}</em></span><b>${esc(nombre(n))}</b><small>${n}${t < k ? ` · <span class="baja">${t ? `faltan ${k - t}` : 'no la tienes'}</span>` : ''}</small></button>`;
    }).join('')}</div>`;
  }
  function analisis(lista) {
    const r = resumen(D, lista), max = Math.max(1, ...r.curva);
    return `<div class="panel analisis"><h3>Curva de coste</h3><div class="curva" role="img" aria-label="${esc('Cartas por coste: ' + r.curva.map((n, i) => `${i}: ${n}`).join(', '))}">${r.curva.map((n, i) => `<span><small>${n || ''}</small><i style="height:${n / max * 64}px"></i><b>${i === 10 ? '10' : i}</b></span>`).join('')}</div>
      <p class="datos"><span><b>${r.C}</b>personajes</span><span><b>${r.E}</b>eventos</span><span><b>${r.S}</b>escenarios</span><span><b>${r.c2}</b>counter 2000</span><span><b>${r.c1}</b>counter 1000</span></p></div>`;
  }
  const mano = lista => contar(new Map(lista)) < 5 ? '' : `<div class="panel"><div class="linea"><h3>Mano de prueba</h3><button data-robar>${est.mano ? 'Robar otra' : 'Robar 5 cartas'}</button></div>${est.mano ? `<div class="rejilla cinco">${est.mano.map(n => { const c = muestra(n); return `<button ${c ? `data-id="${c.id}"` : 'disabled'} aria-label="${esc(nombre(n))}"><span class="cromo">${c ? img(c, 200) : ''}</span></button>`; }).join('')}</div>` : '<p class="suave">Mira con qué cartas empezarías una partida.</p>'}</div>`;
  const portada = (l, centro, abajo) => `<div class="portada"><span class="arte-m">${muestra(l) ? img(muestra(l), 400).replace('<img', '<img class="arte"') : ''}</span><div class="sup"><button class="redondo" data-volver aria-label="Volver">${ico('volver')}</button>${centro || ''}<span class="redondo"></span></div><em>${l}</em><h2>${esc(nombre(l))} ${puntos(l)}</h2>${abajo}</div>`;
  const avisoLegal = () => est.estandar ? '' : '<p class="aviso">Con todas las cartas: vale para jugar con amigos o en formato Extra, no en torneos de Estándar.</p>';

  /* ---------- Con mis cartas ---------- */
  function vistaMios(tengo) {
    const lid = Object.keys(D.cartas).filter(n => D.cartas[n][1] === 'L' && muestra(n) && liderVale(D, n, est.estandar) && (!est.color || D.cartas[n][0].includes(est.color)));
    const propios = lid.filter(n => tengo.has(n)), uso = new Map((D.meta?.mazos || []).map(m => [m.l, m.n])), ver = (est.todos ? lid : propios).map(l => ({ l, r: simular(l, 'equilibrado', false, tengo) })).sort((x, y) => y.r.n - x.r.n || (uso.get(y.l) || 0) - (uso.get(x.l) || 0));
    return `${pulsa('todos', [['0', 'Mis líderes'], ['1', 'Todos los líderes']], est.todos ? '1' : '0')}${filtroColor()}${formato()}
      ${tengo.size ? '' : '<p class="aviso">Aún no has guardado cartas. Escanéalas o añádelas al portafolio y aquí verás qué mazos puedes montar.</p>'}
      ${ver.length ? `<div class="hojas">${ver.slice(0, 80).map(({ l, r }) => fila(l, `${r.n}<small>de 50</small>`, `<small>${tengo.has(l) ? '' : '<span class="baja">No tienes el líder</span>'}${r.n === 50 ? `${tengo.has(l) ? '' : ' · '}<span class="sube">Mazo completo</span>` : ''}</small>${barra(r.n, 50)}`)).join('')}</div>` : `<p class="suave">${est.color || propios.length || !tengo.size ? 'Ningún líder coincide.' : 'Todavía no tienes ningún líder.'} Prueba con «Todos los líderes».</p>`}`;
  }
  const filtroColor = () => `<div class="tipos"><button data-color="" aria-pressed="${!est.color}">Todos</button>${Object.entries(COLOR).map(([c, t]) => `<button data-color="${c}" aria-pressed="${est.color === c}"><span class="colores"><i class="c${c}"></i></span>${t}</button>`).join('')}</div>`;
  const formato = () => `<label class="rapido"><span><b>Solo cartas legales en Estándar</b><small>Quita las que ya han rotado${D.veto?.fecha ? '' : '. Hoy no tengo la lista de prohibidas'}</small></span><input type="checkbox" role="switch" data-estandar ${est.estandar ? 'checked' : ''}></label>`;
  let actual = null; // lo que se está viendo: para guardar, copiar y robar
  function detalleMio(tengo) {
    const l = est.lider, r = simular(l, est.estilo, true, tengo), mio = [...r.mazo], falta = [...r.faltan], junto = new Map(mio); for (const [n, k] of falta) junto.set(n, (junto.get(n) || 0) + k);
    const m = D.meta?.mazos.find(x => x.l === l), L = m?.listas[0]; actual = { l, c: [...junto], nombre: `${nombre(l)} ${ESTILOS[est.estilo][0].toLowerCase()}`, faltan: [...(tengo.has(l) ? [] : [[l, 1]]), ...falta] };
    return `${portada(l, '', `<p class="cuenta"><span><b>${r.n}</b> / 50 con tus cartas</span><span>${falta.length ? `Completarlo: unos ${eur(coste(actual.faltan))}` : '¡Lo puedes montar!'}</span></p>${barra(r.n, 50)}`)}
      ${pulsa('estilo', Object.entries(ESTILOS).map(([k, v]) => [k, v[0]]), est.estilo)}${avisoLegal()}${tengo.has(l) ? '' : `<p class="aviso">No tienes este líder. Cuesta unos ${eur(barata(l))}.</p>`}
      ${acciones(falta.length || !tengo.has(l))}${mio.length ? `<h3>Lo que ya tienes <small>${r.n}</small></h3>${rejilla(mio)}` : '<p class="suave">No tienes cartas de los colores de este líder.</p>'}
      ${falta.length ? `<h3>Para llegar a 50 <small>${contar(r.faltan)} cartas · unos ${eur(coste(falta))}</small></h3><p class="suave">Las que mejor encajan sin gastar mucho.</p>${rejilla(falta, new Map())}` : ''}
      ${analisis(actual.c)}${mano(actual.c)}
      ${L ? `<button class="opc" data-meta="${l}">${ico('grafica')}<span>Ver cómo lo juegan en torneos</span></button>` : ''}
      <p class="suave">Es una propuesta automática: mira colores, tipos, curva, counters y lo que se juega en torneos. No sustituye a probarlo.</p>`;
  }
  const acciones = faltan => `<div class="acc varias"><button class="pri" data-guardar>${ico('ok')}Guardar mazo</button><button data-copiar>Copiar lista</button>${faltan ? `<button data-deseos>${ico('corazon')}A deseos</button>` : ''}</div>`;

  /* ---------- De torneo ---------- */
  const victorias = m => m.g + m.p ? m.g / (m.g + m.p) * 100 : 0;
  function vistaMeta(tengo) {
    const M = D.meta; if (!M?.mazos?.length) return '<p class="suave">Hoy no se han podido leer los torneos. Vuelve a probar mañana.</p>';
    const f = M.torneos.map(t => t[1]).sort(), cub = m => m.listas.length ? Math.max(...m.listas.map(x => cubrir(x.c, tengo))) : -1, l = M.mazos.filter(m => muestra(m.l) && D.cartas[m.l] && (!est.color || D.cartas[m.l][0].includes(est.color)));
    const o = { uso: (x, y) => y.n - x.n, gana: (x, y) => (y.n >= 10) - (x.n >= 10) || victorias(y) - victorias(x), mio: (x, y) => cub(y) - cub(x) || y.n - x.n }[est.orden];
    return `<p class="suave">${M.ult ? `Formato OP${String(M.ult).padStart(2, '0')} · ` : ''}${plural(M.torneos.length, 'torneo')} · ${dec(M.total)} mazos · del ${dia(f[0])} al ${dia(f.at(-1))}</p>
      ${pulsa('orden', [['uso', 'Más usados'], ['gana', 'Más ganan'], ['mio', 'Más cerca']], est.orden)}${filtroColor()}
      <div class="hojas">${[...l].sort(o).slice(0, 60).map(m => { const c = cub(m); return fila(m.l, `${dec(m.n / M.total * 100, 1)} %<small>de uso</small>`, `<small>Gana ${dec(victorias(m))} %${m.n < 10 ? ' (pocos datos)' : ''}${m.uno ? ` · <span class="sube">${plural(m.uno, 'torneo ganado', 'torneos ganados')}</span>` : ''}</small><small>${c < 0 ? 'Sin lista publicada' : `Tienes ${c} de 50`}</small>${c < 0 ? '' : barra(c, 50)}`); }).join('') || '<p class="suave">Ninguno de ese color.</p>'}</div>
      <p class="suave">Datos de <a href="https://play.limitlesstcg.com/tournaments/completed?game=OP" target="_blank" rel="noopener">Limitless</a>, de torneos abiertos en internet con 24 jugadores o más. En tu tienda puede jugarse otra cosa.</p>`;
  }
  function detalleMeta(tengo) {
    const m = D.meta.mazos.find(x => x.l === est.lider), L = m.listas[Math.min(est.lista, m.listas.length - 1)], T = L && D.meta.torneos[L.t], falta = L ? L.c.map(([n, k]) => [n, k - Math.min(k, tengo.get(n) || 0)]).filter(x => x[1]) : [], n = L ? cubrir(L.c, tengo) : 0;
    if (L) actual = { l: m.l, c: L.c, nombre: `${nombre(m.l)} de torneo`, faltan: [...(tengo.has(m.l) ? [] : [[m.l, 1]]), ...falta] };
    return `${portada(m.l, '', L ? `<p class="cuenta"><span><b>${n}</b> / 50 tienes</span><span>${actual.faltan.length ? `Te falta: unos ${eur(coste(actual.faltan))}` : '¡Lo puedes montar!'}</span></p>${barra(n, 50)}` : '')}
      <div class="panel"><p class="datos"><span><b>${dec(m.n / D.meta.total * 100, 1)} %</b>de uso</span><span><b>${dec(victorias(m))} %</b>victorias</span><span><b>${m.top}</b>veces top 8</span><span><b>${m.uno}</b>${m.uno === 1 ? 'victoria' : 'ganados'}</span></p></div>
      ${L ? `${m.listas.length > 1 ? `<div class="tipos">${m.listas.map((x, i) => `<button data-lista="${i}" aria-pressed="${x === L}">${x.pos}.º <small>de ${D.meta.torneos[x.t][2]}</small></button>`).join('')}</div>` : ''}
        <p class="suave">Quedó ${L.pos}.º de ${T[2]} en <a href="https://play.limitlesstcg.com/tournament/${esc(T[3])}/standings" target="_blank" rel="noopener">${esc(T[0])}</a>, el ${dia(T[1])} (${L.g} ganadas, ${L.d} perdidas).</p>
        ${acciones(actual.faltan.length)}${rejilla(L.c, tengo)}${analisis(L.c)}${mano(L.c)}` : '<p class="suave">Este líder se ha jugado, pero nadie ha publicado su lista de cartas.</p>'}
      <button class="opc" data-montar="${m.l}">${ico('mazos')}<span>Montar uno con mis cartas</span></button>`;
  }
  /* ---------- Guardados ---------- */
  function vistaGuardados(tengo) {
    const l = a.mis().mazos.filter(m => D.cartas[m.l]);
    return l.length ? `<div class="hojas">${[...l].sort((x, y) => y.f - x.f).map(m => { const n = cubrir(m.c, tengo), e = errores(D, m.l, m.c).length; return fila(m.l, `${n}<small>de ${contar(new Map(m.c))}</small>`, `<small>${e ? '<span class="baja">Ya no es legal en Estándar</span>' : n === 50 && tengo.has(m.l) ? '<span class="sube">Lo tienes entero</span>' : 'Te faltan cartas'}</small>${barra(n, 50)}`).replace(`data-lider="${m.l}"`, `data-mazo="${m.m}"`).replace(/<b>.*?<\/b>/, `<b>${esc(m.nombre)}</b>`); }).join('')}</div>` : '<p class="suave">Todavía no has guardado ningún mazo. Ábrelo en «Con mis cartas» o en «De torneo» y pulsa «Guardar mazo».</p>';
  }
  function detalleGuardado(tengo) {
    const m = a.mis().mazos.find(x => x.m === est.guardado), n = cubrir(m.c, tengo), falta = m.c.map(([c, k]) => [c, k - Math.min(k, tengo.get(c) || 0)]).filter(x => x[1]), e = errores(D, m.l, m.c);
    actual = { l: m.l, c: m.c, nombre: m.nombre, faltan: [...(tengo.has(m.l) ? [] : [[m.l, 1]]), ...falta] };
    return `${portada(m.l, '', `<p class="cuenta"><span><b>${n}</b> / ${contar(new Map(m.c))} tienes</span><span>${actual.faltan.length ? `Te falta: unos ${eur(coste(actual.faltan))}` : '¡Lo puedes montar!'}</span></p>${barra(n, 50)}`)}
      <h3>${esc(m.nombre)}</h3>${e.length ? `<p class="aviso">No es legal en Estándar: ${e.slice(0, 6).map(x => `${esc(x[0])} (${x[1]})`).join(', ')}${e.length > 6 ? '…' : ''}</p>` : ''}
      <div class="acc varias"><button data-copiar>Copiar lista</button>${actual.faltan.length ? `<button data-deseos>${ico('corazon')}A deseos</button>` : ''}<button data-nombre>${ico('editar')}Nombre</button><button data-borrar>Borrar</button></div>
      ${rejilla(m.c, tengo)}${analisis(m.c)}${mano(m.c)}`;
  }

  function pintar() {
    if ($('#v-mazos').hidden) return;
    if (!D) { caja.innerHTML = fallo ? '<p class="suave">No se han podido cargar los mazos. Comprueba la conexión.</p><button data-reintentar>Reintentar</button>' : '<p class="suave">Cargando mazos…</p>'; if (!fallo) cargando ||= cargar(); return; }
    if (est.guardado && !a.mis().mazos.some(m => m.m === est.guardado)) est.guardado = null;
    if (est.lider && est.modo === 'meta' && !D.meta?.mazos.some(m => m.l === est.lider)) est.lider = null;
    const t = tuyas(), dentro = est.guardado || est.lider; actual = null; $('#maz-cab').hidden = !!dentro;
    caja.innerHTML = est.guardado ? detalleGuardado(t) : est.lider ? (est.modo === 'meta' ? detalleMeta(t) : detalleMio(t))
      : pulsa('modo', [['mios', 'Con mis cartas'], ['meta', 'De torneo'], ['guardados', `Guardados${a.mis().mazos.length ? ` ${a.mis().mazos.length}` : ''}`]], est.modo) + { mios: vistaMios, meta: vistaMeta, guardados: vistaGuardados }[est.modo](t);
  }
  let altura = 0;
  const entrar = f => { if (!est.lider && !est.guardado) altura = scrollY; f(); est.mano = null; pintar(); scrollTo(0, 0); };
  const salir = () => { est.lider = est.guardado = est.mano = null; pintar(); scrollTo(0, altura); };
  caja.onchange = e => { if ('estandar' in e.target.dataset) { est.estandar = e.target.checked; pintar(); } };
  caja.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('reintentar' in d) { fallo = false; return pintar(); }
    if (d.id) return abrirCarta(Number(d.id));
    if ('volver' in d) return salir();
    if (d.modo) { est.modo = d.modo; return pintar(); }
    if (d.todos) { est.todos = d.todos === '1'; return pintar(); }
    if ('color' in d) { est.color = d.color; return pintar(); }
    if (d.orden) { est.orden = d.orden; return pintar(); }
    if (d.estilo) { est.estilo = d.estilo; est.mano = null; return pintar(); }
    if (d.lista) { est.lista = Number(d.lista); est.mano = null; return pintar(); }
    if (d.lider) return entrar(() => { est.lider = d.lider; est.lista = 0; });
    if (d.mazo) return entrar(() => { est.guardado = d.mazo; });
    if (d.meta) return entrar(() => { est.modo = 'meta'; est.lider = d.meta; est.lista = 0; });
    if (d.montar) return entrar(() => { est.modo = 'mios'; est.lider = d.montar; });
    if ('robar' in d) { est.mano = robar(actual.c); const y = scrollY; pintar(); return scrollTo(0, y); }
    const mis = a.mis();
    if ('guardar' in d) {
      const c = [...actual.c].sort(orden), igual = mis.mazos.find(m => m.l === actual.l && JSON.stringify(m.c) === JSON.stringify(c)); if (igual) return avisar(`Ya lo tenías guardado como «${igual.nombre}»`);
      let n = actual.nombre.slice(0, 40), i = 2; while (mis.mazos.some(m => m.nombre === n)) n = `${actual.nombre.slice(0, 36)} ${i++}`;
      mis.mazos.push({ m: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), l: actual.l, nombre: n, c, f: Date.now() }); return guardar(`Mazo guardado: ${n}`);
    }
    if ('copiar' in d) {
      const t = [[actual.l, 1], ...[...actual.c].sort(orden)].map(([n, k]) => `${k}x${n}`).join('\n');
      try { await navigator.clipboard.writeText(t); avisar('Lista copiada'); } catch { prompt('Copia la lista:', t.replace(/\n/g, ' ')); } return;
    }
    if ('deseos' in d) {
      const l = actual.faltan.map(([n]) => a.masBarata(n)).filter(id => id != null && !mis.deseos.includes(id)); if (!l.length) return avisar('Ya estaban en tu lista de deseos');
      mis.deseos.push(...l); return guardar(`${plural(l.length, 'carta')} en tu lista de deseos`);
    }
    const g = mis.mazos.find(m => m.m === est.guardado); if (!g) return;
    if ('nombre' in d) { const n = prompt('Nombre del mazo:', g.nombre)?.trim().slice(0, 40); if (n && n !== g.nombre) { g.nombre = n; g.f = Date.now(); guardar('Nombre cambiado'); } return; }
    if ('borrar' in d) { mis.mazos = mis.mazos.filter(m => m !== g); est.guardado = null; return guardar(`Mazo borrado: ${g.nombre}`); }
  };
  return { pintar, inicio: () => { est.lider = est.guardado = est.mano = null; pintar(); } };
}
