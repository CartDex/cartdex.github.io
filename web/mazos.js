// Pantalla «Mazos»: con mis cartas, de torneo y guardados. app.js le pasa sus herramientas en `a`.
import { COLOR, ESTILOS, armar, contar, cubrir, resumen, errores, robar, liderVale, leerMazo, textoMazo, mejorar, aplicar, metaDe, comparar, ideal, opciones, pega, maximo } from './simulador.js';
import { iniciarExtras } from './extras.js';

import { esSencillo } from './empezar.js';
import { iniciarInicios } from './inicios.js';
import { TIENDA } from './moneda.js';

export function iniciarMazos(a) {
  const { $, eur, esc, ico, img, pulsa, barra, avisar, guardar, abrirCarta, ficha, mostrar, comunes } = a;
  let D = null, cargando = null, fallo = false;
  const est = { modo: 'mios', lider: null, origen: 'mios', estilo: 'meta', estandar: true, todos: false, lista: 0, orden: 'uso', color: '', guardado: null, mano: null, soloMias: false, base: '', verTodos: false, verRival: 'cambia', busca: '' };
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
  let arte = {}; const muestra = n => a.carta(arte[n])?.num === n ? a.carta(arte[n]) : a.versiones(n) ? a.carta(a.preferida(n)) : null, nombre = n => (muestra(n)?.nombre || n);
  // La versión más barata: para jugar sirve cualquiera
  const precios = new Map();
  const barata = n => { const k = a.idioma() + n; if (!precios.has(k)) { const l = (a.versiones(n) || []).filter(c => c.precio > 0), mio = l.filter(c => c.idioma === a.idioma()); precios.set(k, Math.min(...(mio.length ? mio : l).map(c => c.precio))); } const p = precios.get(k); return Number.isFinite(p) ? p : 0; };
  const coste = l => l.reduce((s, [n, k]) => s + barata(n) * k, 0);
  const cache = new Map();
  let huella = '';
  function simular(l, estilo, completar, tengo) {
    const h = JSON.stringify([...tengo]); if (h !== huella) { huella = h; cache.clear(); }
    const k = [l, estilo, est.estandar, completar, a.idioma(), est.base].join(); if (!cache.has(k)) cache.set(k, armar(D, { lider: l, tengo, estilo, estandar: est.estandar, completar, precio: barata, base: listaBase(l)?.c })); return cache.get(k);
  }
  /* ---------- Mazos de otros jugadores con ese líder ---------- */
  const popDe = l => (D.meta?.mazos.find(x => x.l === l)?.pop || []).map((x, i) => ({ ...x, clave: `pop${i}`, pop: i + 1 }));
  const torneoDe = l => (metaDe(D, l)?.listas || []).map(x => { const T = typeof x.t === 'number' ? D.meta.torneos[x.t] : [x.t, x.f, x.n, x.id]; return { clave: `${T[3]}|${x.pos}`, t: T[0], f: T[1], n: T[2], id: String(T[3]), pos: x.pos, g: x.g, d: x.d, c: x.c }; });
  const listasDe = l => [...popDe(l), ...torneoDe(l)], tituloDe = b => b.pop ? `Mazo popular ${b.pop}` : `${b.pos}.º de ${b.n}`;
  const listaBase = l => est.base ? listasDe(l).find(x => x.clave === est.base) || null : null;
  const urlTorneo = x => x.id[0] === 'L' ? `https://onepiece.limitlesstcg.com/tournaments/${x.id.slice(1)}` : `https://play.limitlesstcg.com/tournament/${x.id}/standings`;
  const cuando = f => `${dia(f)}${f.slice(0, 4) === String(new Date().getFullYear()) ? '' : ' ' + f.slice(0, 4)}`;
  const gana = x => { const t = (x.g || 0) + (x.d || 0); return t ? `<b class="${x.g / t >= .5 ? 'sube' : 'baja'}">${dec(x.g / t * 100, 1)} %</b> de victorias · ${plural(t, 'partida')}` : ''; };
  // Una fila con todas las cartas de un mazo; en tenue, las que no tienes (o no llevas)
  function filaMazo(b, l, mio, que, elegida) {
    const c = [...b.c].sort(orden), ya = cubrir(b.c, mio), falta = b.c.map(([n, k]) => [n, Math.max(0, k - (mio.get(n) || 0))]).filter(x => x[1]);
    return `<section class="mazo${elegida ? ' elegida' : ''}"><header><b>${b.titulo || tituloDe(b)}</b><small>${b.titulo ? b.nota : b.pop ? `${gana(b)} · ${plural(b.j, 'jugador', 'jugadores')}` : `<a href="${esc(urlTorneo(b))}" target="_blank" rel="noopener">${esc(b.t)}</a> · ${cuando(b.f)}${b.g != null ? ` · ${b.g}-${b.d}` : ''}`}</small></header>
      <div class="tira">${c.map(([n, k]) => { const x = muestra(n), u = Math.min(k, mio.get(n) || 0); return `<button ${x ? `data-id="${x.id}"` : 'disabled'} class="${u ? '' : 'no'}" aria-label="${esc(nombre(n))}, ${k} copias"><span class="cromo">${x ? img(x, 200) : `<span class="vacia">${n}</span>`}<em>${k}</em></span></button>`; }).join('')}</div>
      <footer><small><b>${ya} de 50</b> ${que}${falta.length ? ` · el resto, unos ${eur(coste(falta))}` : ''}</small><span><button data-base="${esc(b.clave)}" aria-pressed="${elegida}">${elegida ? 'Elegido' : 'Fijarme en este'}</button><button data-abrir="${esc(b.clave)}">Abrir en el editor</button></span></footer></section>`;
  }
  // Elegir en qué mazo fijarse: el promedio, los populares o el de un jugador
  function selBase(l, mio, que) {
    const M = metaDe(D, l), t = ideal(D, l, est.estandar); if (!t) return '';
    const x = listasDe(l), b = listaBase(l), todas = [{ clave: '', titulo: 'Mazo promedio', nota: `Lo que más se repite en ${plural(M.nl, 'lista')}`, c: [...t] }, ...x], i = b ? todas.findIndex(y => y.clave === b.clave) : 0, ver = est.verTodos ? todas : todas.filter((_, k) => k < 4 || k === i);
    return `<div class="mazos-meta">${ver.map(y => filaMazo(y, l, mio, que, y.clave === (b?.clave || ''))).join('')}</div>${todas.length > 4 ? `<div class="acc"><button data-vertodos="1">${est.verTodos ? 'Ver menos' : `Ver los ${todas.length} mazos`}</button></div>` : ''}
      <p class="suave">Datos del ${dia(D.hecho || D.meta.torneos[0]?.[1])}. Se actualizan solos cada día con los torneos de <a href="https://play.limitlesstcg.com/tournaments/completed?game=OP" target="_blank" rel="noopener">Limitless</a>. Con pocas partidas, el % de victorias es orientativo.</p>`;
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
    const propios = lid.filter(n => tengo.has(n)), uso = new Map((D.meta?.mazos || []).map(m => [m.l, m.n])), ver = (est.todos ? lid : propios).map(l => { const t = ideal(D, l, est.estandar); return { l, meta: t ? cubrir(t, tengo) : -1 }; }).sort((x, y) => y.meta - x.meta || (uso.get(y.l) || 0) - (uso.get(x.l) || 0));
    return `${pulsa('todos', [['0', 'Mis líderes'], ['1', 'Todos los líderes']], est.todos ? '1' : '0')}${filtroColor()}${formato()}
      ${tengo.size ? '' : '<p class="aviso">Aún no has guardado cartas. Escanéalas o añádelas al portafolio y aquí verás qué mazos puedes montar.</p>'}
      ${ver.length ? `<div class="hojas">${ver.slice(0, 80).map(({ l, meta }) => fila(l, meta < 0 ? '' : `${meta}<small>de 50</small>`, `<small>${tengo.has(l) ? '' : '<span class="baja">No tienes el líder</span> · '}${meta < 0 ? 'Sin mazos de torneo' : meta === 50 ? '<span class="sube">Tienes el mazo meta</span>' : 'cartas del mazo meta'}</small>${meta < 0 ? '' : barra(meta, 50)}`)).join('')}</div>` : `<p class="suave">${est.color || propios.length || !tengo.size ? 'Ningún líder coincide.' : 'Todavía no tienes ningún líder.'} Prueba con «Todos los líderes».</p>`}`;
  }
  const filtroColor = () => `<div class="tipos"><button data-color="" aria-pressed="${!est.color}">Todos</button>${Object.entries(COLOR).map(([c, t]) => `<button data-color="${c}" aria-pressed="${est.color === c}"><span class="colores"><i class="c${c}"></i></span>${t}</button>`).join('')}</div>`;
  const formato = () => `<label class="rapido"><span><b>Solo cartas legales en Estándar</b><small>Quita las que ya han rotado${D.veto?.fecha ? '' : '. Hoy no tengo la lista de prohibidas'}</small></span><input type="checkbox" role="switch" data-estandar ${est.estandar ? 'checked' : ''}></label>`;
  let actual = null; // lo que se está viendo: para guardar, copiar y robar
  function detalleMio(tengo) {
    const l = est.lider, M = metaDe(D, l), hayMeta = !!M?.nl, estilo = est.estilo === 'meta' && !hayMeta ? 'equilibrado' : est.estilo, esMeta = estilo === 'meta', r = simular(l, estilo, true, tengo), mio = [...r.mazo], falta = [...r.faltan], junto = new Map(mio); for (const [n, k] of falta) junto.set(n, (junto.get(n) || 0) + k);
    const m = D.meta?.mazos.find(x => x.l === l), L = m?.listas[0]; actual = { l, c: [...junto], nombre: `${nombre(l)} ${esMeta ? 'meta' : ESTILOS[estilo][0].toLowerCase()}`, faltan: [...(tengo.has(l) ? [] : [[l, 1]]), ...falta] };
    if (esMeta) {
      const del = mio.map(([n, k]) => [n, Math.min(k, r.tipo.get(n) || 0)]).filter(x => x[1]), otras = mio.map(([n, k]) => [n, k - Math.min(k, r.tipo.get(n) || 0)]).filter(x => x[1]), aun = [...r.aun]; actual.faltan = [...(tengo.has(l) ? [] : [[l, 1]]), ...aun];
      return `${portada(l, '', `<p class="cuenta"><span><b>${r.comun}</b> / 50 del mazo meta</span><span>${aun.length ? `Te falta: unos ${eur(coste(aun))}` : '¡Lo tienes entero!'}</span></p>${barra(r.comun, 50)}`)}
        ${selEstilo(estilo, true)}${avisoLegal()}${tengo.has(l) ? '' : `<p class="aviso">No tienes este líder. Cuesta unos ${eur(barata(l))}.</p>`}
        <p class="suave">Con tus cartas, lo más parecido al mazo que elijas aquí:</p>${selBase(l, tengo, 'que tienes')}${acciones(actual.faltan.length)}
        <h3>Del mazo meta, ya tienes <small>${contar(new Map(del))}</small></h3>${del.length ? rejilla(del) : '<p class="suave">Ninguna todavía.</p>'}
        ${otras.length ? `<h3>Para completar, con lo que tienes <small>${contar(new Map(otras))}</small></h3><p class="suave">Ocupan el hueco de las que te faltan.</p>${rejilla(otras)}` : ''}
        ${aun.length ? `<h3>Consigue estas para tener el mazo meta <small>${contar(r.aun)} · unos ${eur(coste(aun))}</small></h3>${rejilla(aun, new Map())}` : ''}
        ${cruces(l)}${analisis(actual.c)}${proba(actual.c)}${mano(actual.c)}${L ? `<button class="opc" data-meta="${l}">${ico('grafica')}<span>Ver cómo lo juegan en torneos</span></button>` : ''}`;
    }
    return `${portada(l, '', `<p class="cuenta"><span><b>${r.n}</b> / 50 con tus cartas</span><span>${falta.length ? `Completarlo: unos ${eur(coste(actual.faltan))}` : '¡Lo puedes montar!'}</span></p>${barra(r.n, 50)}`)}
      ${selEstilo(estilo, hayMeta)}${hayMeta ? '' : '<p class="suave">No he encontrado mazos de torneo de este líder, así que lo monto por tipos, efectos y counters.</p>'}${avisoLegal()}${tengo.has(l) ? '' : `<p class="aviso">No tienes este líder. Cuesta unos ${eur(barata(l))}.</p>`}
      ${acciones(falta.length || !tengo.has(l))}${mio.length ? `<h3>Lo que ya tienes <small>${r.n}</small></h3>${rejilla(mio)}` : '<p class="suave">No tienes cartas de los colores de este líder.</p>'}
      ${falta.length ? `<h3>Para llegar a 50 <small>${contar(r.faltan)} cartas · unos ${eur(coste(falta))}</small></h3><p class="suave">Las que mejor encajan sin gastar mucho.</p>${rejilla(falta, new Map())}` : ''}
      ${analisis(actual.c)}${proba(actual.c)}${mano(actual.c)}
      ${L ? `<button class="opc" data-meta="${l}">${ico('grafica')}<span>Ver cómo lo juegan en torneos</span></button>` : ''}
      <p class="suave">Es una propuesta automática: mira colores, tipos, curva, counters y lo que se juega en torneos. No sustituye a probarlo.</p>`;
  }
  const selEstilo = (e, hay) => pulsa('estilo', [...(hay ? [['meta', 'Meta']] : []), ...Object.entries(ESTILOS).map(([k, v]) => [k, v[0]])], e);
  const acciones = faltan => `<div class="acc varias"><button class="pri" data-guardar>${ico('ok')}Guardar mazo</button><button data-copiar>Copiar lista</button><button data-hoja>Hoja de torneo</button>${faltan ? `<button data-cm>Para ${TIENDA}</button>` : ''}${faltan ? `<button data-deseos>${ico('corazon')}A deseos</button>` : ''}</div>`;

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
    const m = D.meta.mazos.find(x => x.l === est.lider), b = listaBase(m.l), t = ideal(D, m.l, est.estandar), L = b?.c || t && [...t], falta = L ? L.map(([n, k]) => [n, k - Math.min(k, tengo.get(n) || 0)]).filter(x => x[1]) : [], n = L ? cubrir(L, tengo) : 0;
    if (L) actual = { l: m.l, c: L, nombre: `${nombre(m.l)} ${b ? tituloDe(b).toLowerCase() : 'promedio'}`, faltan: [...(tengo.has(m.l) ? [] : [[m.l, 1]]), ...falta] };
    return `${portada(m.l, '', L ? `<p class="cuenta"><span><b>${n}</b> / 50 tienes</span><span>${actual.faltan.length ? `Te falta: unos ${eur(coste(actual.faltan))}` : '¡Lo puedes montar!'}</span></p>${barra(n, 50)}` : '')}
      <div class="panel"><p class="datos"><span><b>${dec(m.n / D.meta.total * 100, 1)} %</b>de uso</span><span><b>${dec(victorias(m))} %</b>victorias</span><span><b>${m.top}</b>veces top 8</span><span><b>${m.uno}</b>${m.uno === 1 ? 'victoria' : 'ganados'}</span></p></div>
      ${L ? `<h3>Mazos de este líder</h3><p class="suave">En tenue, las cartas que no tienes.</p>${selBase(m.l, tengo, 'que tienes')}
        <h3>${b ? tituloDe(b) : 'Mazo promedio'}, carta a carta</h3>${acciones(actual.faltan.length)}${rejilla(L, tengo)}${cruces(m.l)}${analisis(L)}${proba(L)}${mano(L)}` : '<p class="suave">Este líder se ha jugado, pero nadie ha publicado su lista de cartas.</p>'}
      <button class="opc" data-montar="${m.l}">${ico('mazos')}<span>Montar uno con mis cartas</span></button>`;
  }
  /* ---------- Guardados ---------- */
  const enCombate = () => { try { return JSON.parse(localStorage.getItem('op-combate'))?.m; } catch { return ''; } };
  function vistaGuardados(tengo) {
    const l = a.mis().mazos.filter(m => D.cartas[m.l]);
    return `<div class="acc"><button class="pri" data-importar>${ico('subir')}Importar un mazo</button><label class="btn">${ico('camara')}Leer de una foto<input type="file" accept="image/*" data-foto hidden></label></div>${l.length ? '<p class="suave">Son los mismos mazos que en Combate: solo tienes que hacerlos una vez.</p>' : ''}` + (l.length ? `<div class="hojas">${[...l].sort((x, y) => y.f - x.f).map(m => { const n = cubrir(m.c, tengo), e = errores(D, m.l, m.c).length; return fila(m.l, `${n}<small>de ${contar(new Map(m.c))}</small>`, `<small>${enCombate() === m.m ? 'Equipado en Combate · ' : ''}${e ? '<span class="baja">Ya no es legal en Estándar</span>' : n === 50 && tengo.has(m.l) ? '<span class="sube">Lo tienes entero</span>' : 'Te faltan cartas'}</small>${barra(n, 50)}`).replace(`data-lider="${m.l}"`, `data-mazo="${m.m}"`).replace(/<b>.*?<\/b>/, `<b>${esc(m.nombre)}</b>`); }).join('')}</div>` : '<p class="suave">Todavía no tienes mazos. Importa el tuyo y te digo cómo mejorarlo, o guarda uno de «Con mis cartas» o «De torneo».</p>');
  }
  function detalleGuardado(tengo) {
    const m = a.mis().mazos.find(x => x.m === est.guardado), n = cubrir(m.c, tengo), falta = m.c.map(([c, k]) => [c, k - Math.min(k, tengo.get(c) || 0)]).filter(x => x[1]), e = errores(D, m.l, m.c);
    actual = { l: m.l, c: m.c, nombre: m.nombre, faltan: [...(tengo.has(m.l) ? [] : [[m.l, 1]]), ...falta] };
    return `${portada(m.l, '', `<p class="cuenta"><span><b>${n}</b> / ${contar(new Map(m.c))} tienes</span><span>${actual.faltan.length ? `Te falta: unos ${eur(coste(actual.faltan))}` : '¡Lo puedes montar!'}</span></p>${barra(n, 50)}`)}
      <h3>${esc(m.nombre)}</h3>${e.length ? `<p class="aviso">No es legal en Estándar: ${e.slice(0, 6).map(x => `${esc(x[0])} (${x[1]})`).join(', ')}${e.length > 6 ? '…' : ''}</p>` : ''}
      <div class="acc"><button class="pri" data-jugar>${ico('combate')}Jugar en Combate</button></div><div class="acc varias"><button data-exportar>${ico('bajar')}Exportar</button><button data-hoja>Hoja de torneo</button>${actual.faltan.length ? `<button data-cm>Para ${TIENDA}</button>` : ''}${actual.faltan.length ? `<button data-deseos>${ico('corazon')}A deseos</button>` : ''}<button data-nombre>${ico('editar')}Nombre</button><button data-borrar>Borrar</button></div>
      ${consejos(m, tengo)}${editor(m, tengo)}${comparacion(m, tengo)}${cruces(m.l)}${analisis(m.c)}${proba(m.c)}${mano(m.c)}`;
  }
  /* ---------- Comparar con los mazos de torneo del mismo líder ---------- */
  function comparacion(m, tengo) {
    const tipo = ideal(D, m.l, est.estandar), b = listaBase(m.l), mio = new Map(m.c); if (!tipo) return '';
    const R = b ? b.c : [...tipo], c = comparar(m.c, R), a1 = resumen(D, m.c), b1 = resumen(D, R), iguales = cubrir(R, mio), media = l => { let s = 0, k = 0; for (const [n, q] of l) { s += (D.cartas[n]?.[2] || 0) * q; k += q; } return k ? s / k : 0; };
    const libres = new Map(c.faltan.map(([n]) => [n, Math.max(0, (tengo.get(n) || 0) - (mio.get(n) || 0))])), compra = c.faltan.map(([n, k]) => [n, Math.max(0, k - libres.get(n))]).filter(x => x[1]), mal = errores(D, m.l, R), dato = (q, x, y) => `<tr><th scope="row">${q}</th><td>${x}</td><td>${y}</td></tr>`;
    return `<h3>Tu mazo y ${b ? `el ${b.pop ? `popular ${b.pop}` : `${b.pos}.º de ${esc(b.t)}`}` : 'el promedio'}</h3><div class="panel versus"><p><b>${iguales}</b> de 50 cartas iguales</p>${barra(iguales, 50)}
        <table><thead><tr><td></td><th scope="col">Tu mazo</th><th scope="col">Meta</th></tr></thead><tbody>${dato('Coste medio', dec(media(m.c), 1), dec(media(R), 1))}${dato('Personajes', a1.C, b1.C)}${dato('Eventos', a1.E, b1.E)}${a1.S || b1.S ? dato('Escenarios', a1.S, b1.S) : ''}${dato('Counter 2000', a1.c2, b1.c2)}${dato('Counter 1000', a1.c1, b1.c1)}</tbody></table></div>
      ${mal.length ? `<p class="aviso">Ese mazo ya no es legal en Estándar por ${mal.slice(0, 5).map(x => `${esc(nombre(x[0]))} (${x[0]})`).join(', ')}.</p>` : ''}
      ${pulsa('verrival', [['cambia', 'Diferencias'], ['iguales', `Iguales (${iguales})`]], est.verRival)}
      ${est.verRival === 'iguales' ? c.iguales.length ? rejilla(c.iguales) : '<p class="suave">No coincidís en ninguna carta.</p>' : `<h4>Lleva y tú no <small>${contar(new Map(c.faltan))}${compra.length ? ` · unos ${eur(coste(compra))}` : ''}</small></h4>${c.faltan.length ? rejilla(c.faltan, libres) : '<p class="suave">Nada: llevas todas sus cartas.</p>'}<h4>Llevas tú y ese mazo no <small>${contar(new Map(c.sobran))}</small></h4>${c.sobran.length ? rejilla(c.sobran) : '<p class="suave">Nada.</p>'}`}
      <div class="acc"><button data-copiarival>Guardar ese mazo aparte</button></div>`;
  }
  /* ---------- Cómo mejorarlo ---------- */
  const AVISOS = {
    numero: n => n < 50 ? `Tiene ${n} cartas: ${50 - n === 1 ? 'falta 1' : `faltan ${50 - n}`} para llegar a 50.` : `Tiene ${n} cartas: ${n - 50 === 1 ? 'sobra 1' : `sobran ${n - 50}`}.`,
    ilegal: n => `${plural(n, 'problema')} de reglas para jugar en Estándar.`,
    counter: (x, y) => `Pocos counters (${x} de 2000 y ${y} de 1000): te costará defenderte.`,
    lento: n => `Solo ${plural(n, 'carta')} de coste 0 a 2: puedes quedarte sin jugar nada los primeros turnos.`,
    caro: n => `${n} cartas de coste 7 o más: son muchas y se atascan en la mano.`,
    eventos: n => `${n} eventos: son muchos; los personajes atacan y defienden.`
  };
  const MOTIVO = {
    uso: (p, n, l) => `La llevan ${p} de cada 100 mazos de torneo con este líder (${dec(n, 1)} copias de media, ${l} listas)`, otro: (l, p) => `Muy jugada en torneos con ${nombre(l)} (${p} %)`, afin: t => `Encaja con el tipo «${t}» de tu líder`,
    nombre: () => 'está hecha para tu líder', atributo: t => `tiene el atributo ${t}, que piden otras cartas de tu mazo`, gira: () => 'gira personajes del rival para que tu líder los ataque', remata: () => 'remata personajes girados', otrolider: () => 'está hecha para otro líder', counter: () => 'counter 2000', quita: () => 'quita personajes al rival', busca: () => 'busca cartas en el mazo', roba: () => 'roba cartas', bloquea: () => 'bloquea ataques', rapida: () => 'ataca el turno que entra', defiende: () => 'sirve para defender',
    actual: () => 'Es la que se usa ahora con este líder', relevo: n => `Ahora se usa ${nombre(n)} ${n} en su lugar`,
    ilegal: t => `No vale: ${t}`, copias: n => `Máximo ${plural(n, 'copia', 'copias')}`, nadie: n => n === 1 ? 'No sale en la lista de torneo de este líder' : `No sale en ninguna de las ${n} listas de torneo de este líder`, pocos: p => `Solo la llevan ${p} de cada 100 mazos de torneo con este líder`, tipo: () => 'no comparte tipo con tu líder', sincounter: () => 'no tiene counter', basica: () => 'no tiene efecto', media: n => `en torneos llevan ${dec(n, 1)} copias de media`
  };
  const motivos = l => { const t = l.map(([k, ...d]) => MOTIVO[k](...d)).join(', '); return esc(t.charAt(0).toUpperCase() + t.slice(1)); };
  // En qué colecciones sale, para saber qué sobre o mazo comprar
  const saleEn = n => [...new Set((a.versiones(n) || []).filter(c => c.set !== 'Promos y especiales').map(c => c.set.split(':')[0]))].slice(0, 4).join(', ') || 'promos';
  let plan = null;
  const libre = (n, k, m, tengo) => { const hay = Math.max(0, (tengo.get(n) || 0) - (m.c.find(x => x[0] === n)?.[1] || 0)); return hay >= k ? '<span class="sube">La tienes</span>' : eur(barata(n) * (k - hay)); };
  const porque = o => o.base ? 'La lleva ese mazo' : o.actual ? 'La que se usa ahora' : o.uso ? `La lleva el ${o.uso[0]} %` : o.relevo ? `Más nueva que ${o.relevo}, que llevan otros` : `Se usa con ${esc(nombre(o.otro[0]))} (${o.otro[1]} %)`;
  // Una opción: la foto abre la carta y el botón la pone
  const opcion = (o, m, tengo, accion, texto) => { const c = muestra(o.n); return `<div class="op"><button ${c ? `data-id="${c.id}"` : 'disabled'} aria-label="Ver ${esc(nombre(o.n))}"><span class="cromo">${c ? img(c, 200) : `<span class="vacia">${o.n}</span>`}<em>×${o.k}</em></span></button><b>${esc(nombre(o.n))}</b><small>${o.n}</small><small class="${o.uso || o.base ? '' : 'suave'}">${porque(o)}</small><small>${libre(o.n, o.k, m, tengo)}</small><button class="poner" ${accion}>${texto}</button></div>`; };
  function consejos(m, tengo) {
    const B = listaBase(m.l), com = { lider: m.l, lista: m.c, tengo, soloMias: est.soloMias, estandar: est.estandar, precio: barata, base: B?.c, nombre }; plan = mejorar(D, com); const { cambios, avisos, igual, despues } = plan;
    const salen = new Map(); for (const { quita: q, porQuita } of cambios) if (q) { const x = salen.get(q[0]) || { n: q[0], k: 0, por: porQuita }; x.k += q[1]; salen.set(q[0], x); }
    const falta = 50 - contar(new Map(m.c)), compra = cambios.filter(c => c.pon).reduce((s, { pon: [n, k] }) => s + barata(n) * Math.max(0, k - Math.max(0, (tengo.get(n) || 0) - (m.c.find(x => x[0] === n)?.[1] || 0))), 0);
    const tira = (sale, k) => { const l = opciones(D, { ...com, sale, k }); return l.length ? `<div class="ops">${l.map(o => opcion(o, m, tengo, `data-cambia="${sale || ''}|${o.n}|${o.k}"`, `Poner ${o.k}`)).join('')}</div>` : '<p class="suave">No tienes ninguna que encaje aquí.</p>'; };
    return `<h3>Cómo mejorarlo</h3>${plan.meta ? `${paneles(m, tengo)}<h4>Mazos de otros jugadores</h4><p class="suave">Elige en cuál fijarte y los consejos de abajo cambian. En tenue, las cartas que tú no llevas.</p>${selBase(m.l, new Map(m.c), 'iguales')}${estructura(m, B ? B.c : [...ideal(D, m.l, est.estandar)])}<h4>Cambios carta a carta</h4><p>Llevas <b>${igual} de las 50 cartas</b> ${B ? `del ${tituloDe(B).toLowerCase()}` : 'del mazo promedio'}.</p>${barra(igual, 50)}${metaDe(D, m.l)?.viejo ? '<p class="suave">Este líder se juega poco ahora y muchas listas son de hace meses. Las cartas que salieron después tienen un % bajo por eso, no porque sean malas.</p>' : ''}` : '<p class="suave">No he encontrado mazos de torneo de este líder. Las opciones salen de otros mazos de tu color.</p>'}
      ${avisos.length ? `<ul class="avisos">${avisos.map(([k, ...d]) => `<li>${AVISOS[k](...d)}</li>`).join('')}</ul>` : ''}
      ${pulsa('solomias', [['0', 'Con cualquier carta'], ['1', 'Solo con las mías']], est.soloMias ? '1' : '0')}
      ${falta > 0 ? `<div class="cambio"><p><b>Te ${falta === 1 ? 'falta 1 carta' : `faltan ${falta} cartas`}</b> para llegar a 50. Puedes poner:</p>${tira(null, Math.min(4, falta))}</div>` : ''}
      ${[...salen.values()].map(({ n, k, por }) => { const c = muestra(n); return `<div class="cambio"><div class="linea"><button class="carta" ${c ? `data-id="${c.id}"` : 'disabled'}>${foto(n)}<span class="t"><small class="baja">Quita ${k}</small><b>${esc(nombre(n))}</b><small>${n}</small><small>${motivos(por)}</small></span></button><button data-quita="${n}|${k}">Quitar</button></div><p class="suave">Y pon en su lugar una de estas:</p>${tira(n, k)}</div>`; }).join('')}
      ${cambios.length ? `<div class="acc"><button data-aplicar="todos">Hacerlo todo de golpe: ${plan.meta ? `${despues} de 50 iguales` : `${cambios.length} cambios`}${compra ? ` · ${eur(compra)}` : ''}</button></div>` : `<p class="sube">${est.soloMias ? 'Con tus cartas no se puede acercar más.' : 'Ya es como el mazo que has elegido.'}</p>`}`;
  }
  // Dos paneles: lo que lleva casi todo el mundo y tú no, y lo que llevas tú y casi nadie
  function paneles(m, tengo) {
    const M = metaDe(D, m.l), mio = new Map(m.c); if (!M?.nl) return '';
    const van = Object.entries(M.uso).filter(([n, u]) => u[0] >= 40 && D.cartas[n] && !pega(D, m.l, n, est.estandar) && (mio.get(n) || 0) < Math.round(u[1])).sort((x, y) => y[1][0] - x[1][0]).slice(0, 8), no = m.c.filter(([n]) => (M.uso[n]?.[0] || 0) < 25 && !D.relevos?.[m.l]?.[n]).sort((x, y) => (M.uso[x[0]]?.[0] || 0) - (M.uso[y[0]]?.[0] || 0)).slice(0, 8);
    const mini = (n, pie) => { const c = muestra(n); return `<button ${c ? `data-id="${c.id}"` : 'disabled'} aria-label="${esc(nombre(n))}"><span class="cromo">${c ? img(c, 200) : `<span class="vacia">${n}</span>`}</span>${pie}</button>`; }, dif = (n, u) => Math.round(u[1]) - (mio.get(n) || 0);
    return `<div class="paneles">${van.length ? `<section class="bien"><h4>Casi todos la llevan</h4><p>Y a ti te faltan copias. Debajo, qué parte de los mazos la lleva y cuántas añadir.</p><div>${van.map(([n, u]) => mini(n, `<b>${u[0]} %</b><small>+${dif(n, u)}${(tengo.get(n) || 0) > (mio.get(n) || 0) ? ' · tienes' : ''}</small>`)).join('')}</div></section>` : ''}
      ${no.length ? `<section class="mal"><h4>Casi nadie la lleva</h4><p>Son las primeras que miraría si buscas hueco. Debajo, qué parte de los mazos la lleva y cuántas tienes puestas.</p><div>${no.map(([n, k]) => mini(n, `<b>${M.uso[n]?.[0] || 0} %</b><small>llevas ${k}</small>`)).join('')}</div></section>` : ''}</div>`;
  }
  // Diferencias de estructura frente al mazo elegido, en palabras
  function estructura(m, R) {
    const x = resumen(D, m.c), y = resumen(D, R), medio = l => { let s = 0, k = 0; for (const [n, q] of l) { s += (D.cartas[n]?.[2] || 0) * q; k += q; } return k ? s / k : 0; }, d = medio(m.c) - medio(R), t = [], con = (l, w) => l.reduce((s, [n, k]) => s + (D.cartas[n]?.[7].includes(w) ? k : 0), 0);
    if (y.c2 - x.c2 >= 3) t.push(`Defiendes peor: llevas ${x.c2} cartas de counter 2000 y ese mazo ${y.c2}.`); if (x.c2 - y.c2 >= 4) t.push(`Llevas ${x.c2} cartas de counter 2000 y ese mazo ${y.c2}: puedes cambiar alguna por ataque.`);
    if (d >= .4) t.push(`Tu mazo es más caro (coste medio ${dec(medio(m.c), 1)} frente a ${dec(medio(R), 1)}): mete cartas baratas para no quedarte parado al principio.`); if (d <= -.4) t.push(`Tu mazo es más barato (coste medio ${dec(medio(m.c), 1)} frente a ${dec(medio(R), 1)}): te puede faltar fuerza al final.`);
    if (y.E - x.E >= 3) t.push(`Llevas ${x.E} eventos y ese mazo ${y.E}.`); if (x.E - y.E >= 3) t.push(`Llevas ${x.E} eventos y ese mazo ${y.E}: quizá sobran.`);
    for (const [w, q] of [['m', 'buscan en el mazo'], ['k', 'quitan personajes'], ['b', 'bloquean']]) { const i = con(m.c, w), j = con([...R], w); if (j - i >= 4) t.push(`Llevas ${i} cartas que ${q} y ese mazo ${j}.`); }
    return t.length ? `<h4>Consejos</h4><ul class="avisos">${t.slice(0, 5).map(z => `<li>${z}</li>`).join('')}</ul>` : '';
  }
  /* ---------- Editor ---------- */
  function candidatas(m) {
    const t = est.busca.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), mio = new Map(m.c), M = metaDe(D, m.l), u = n => M?.uso[n]?.[0] || 0;
    if (!t) return opciones(D, { lider: m.l, lista: m.c, precio: barata, estandar: est.estandar, base: listaBase(m.l)?.c, max: 18, k: 4, nombre }).map(o => o.n);
    return Object.keys(D.cartas).filter(n => !pega(D, m.l, n, est.estandar) && muestra(n) && (mio.get(n) || 0) < maximo(D, n) && `${n} ${nombre(n)} ${(a.versiones(n) || [])[0]?.nombre || ''}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(t)).sort((x, y) => u(y) - u(x) || y.localeCompare(x)).slice(0, 30);
  }
  // Con qué otro líder se juega más
  const fuera = n => { const x = (D.meta?.mazos || []).filter(y => y.nl >= 3 && y.uso[n]).sort((p, q) => q.uso[n][0] - p.uso[n][0])[0]; return x ? `Se usa con ${esc(nombre(x.l))} (${x.uso[n][0]} %)` : 'No sale en torneos recientes'; };
  function resultados(m, tengo) {
    const M = metaDe(D, m.l), l = candidatas(m); if (!l.length) return '<p class="suave">No hay ninguna carta legal de tu color con ese nombre o código.</p>';
    return `<div class="rejilla mano edita">${l.map(n => { const c = muestra(n), u = M?.uso[n]; return `<div><button ${c ? `data-id="${c.id}"` : 'disabled'} aria-label="Ver ${esc(nombre(n))}"><span class="cromo">${c ? img(c, 200) : `<span class="vacia">${n}</span>`}</span></button><b>${esc(nombre(n))}</b><small>${n} · coste ${D.cartas[n][2]}</small><small>${u ? `La lleva el ${u[0]} %` : fuera(n)}</small><small>${libre(n, 1, m, tengo)}</small><button class="poner" data-mas="${n}">Añadir</button></div>`; }).join('')}</div>`;
  }
  function editor(m, tengo) {
    const M = metaDe(D, m.l), t = contar(new Map(m.c));
    return `<h3>Tu mazo <small class="${t === 50 ? '' : 'baja'}">${t} de 50</small></h3><p class="suave">Cambia las copias con − y +.${M?.nl ? ' El % es cuántos mazos de torneo con tu líder llevan esa carta.' : ''}</p>
      <div class="rejilla mano edita">${[...m.c].sort(orden).map(([n, k]) => { const c = muestra(n), u = M?.uso[n]; return `<div><button ${c ? `data-id="${c.id}"` : 'disabled'} aria-label="Ver ${esc(nombre(n))}"><span class="cromo">${c ? img(c, 200) : `<span class="vacia">${n}</span>`}</span></button><b>${esc(nombre(n))}</b><small>${n}${M?.nl ? ` · <span class="${u ? u[0] >= 50 ? 'sube' : '' : 'baja'}">${u ? u[0] : 0} %</span>` : ''}</small><span class="copias"><button data-menos="${n}" aria-label="Quitar una de ${esc(nombre(n))}">−</button><b>${k}</b><button data-mas="${n}" aria-label="Añadir una de ${esc(nombre(n))}" ${k >= maximo(D, n) ? 'disabled' : ''}>+</button></span></div>`; }).join('')}</div>
      <h3>Añadir cartas</h3><input type="search" id="maz-busca" placeholder="Nombre o código, por ejemplo Shanks" autocomplete="off" value="${esc(est.busca)}" aria-label="Buscar cartas para añadir"><div id="maz-res">${resultados(m, tengo)}</div>`;
  }
  /* ---------- Importar y exportar ---------- */
  const enlace = m => `${location.origin}${location.pathname}#mazo=${encodeURIComponent([m.nombre.slice(0, 40), m.l, ...m.c.map(([n, k]) => `${k}x${n}`)].join('~'))}`;
  const cab = t => `<div class="cab"><h2>${t}</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>`;
  function formImportar(texto = '', titulo = '') {
    ficha.innerHTML = `${cab('Importar un mazo')}<form><p class="suave">Pega la lista de tu simulador, de una web o escrita a mano. Tiene que llevar los códigos y el líder, por ejemplo:<br><b>1xOP17-039<br>4xOP17-040</b></p>
      <div class="campos una"><label>Nombre<input name="nombre" maxlength="40" autocomplete="off" placeholder="Mi mazo" value="${esc(titulo)}"></label><label>Lista<textarea name="lista" rows="9" spellcheck="false" autocapitalize="off" placeholder="1xOP17-039&#10;4xOP17-040&#10;4 Kaido (OP17-042)">${esc(texto)}</textarea></label></div>
      <p id="imp-estado" class="suave" role="status"></p><div class="acc varias"><button class="pri">Importar</button><button type="button" data-pegar>Pegar</button><label class="btn">Abrir archivo<input type="file" accept=".txt,.csv,.json,.dek,.deck,text/plain" hidden></label></div></form>`;
    const f = ficha.querySelector('form'), ver = () => {
      const r = leerMazo(D, f.lista.value), n = contar(new Map(r.lista)), p = $('#imp-estado'); p.className = 'suave';
      p.textContent = !f.lista.value.trim() ? '' : !r.lider && !n ? 'No encuentro ningún código de carta.' : `${r.lider ? `Líder: ${nombre(r.lider)}` : 'Falta el líder: añade su código en una línea'} · ${plural(n, 'carta')}${n !== 50 ? ' (lo normal son 50)' : ''}${r.raras.length ? ` · No conozco ${r.raras.slice(0, 4).join(', ')}` : ''}`; return { ...r, n };
    };
    f.lista.oninput = ver; f.querySelector('[type=file]').onchange = async e => { const x = e.target.files[0]; e.target.value = ''; if (!x) return; if (x.size > 2e5) return avisar('Ese archivo es demasiado grande'); f.lista.value = await x.text(); f.nombre.value ||= x.name.replace(/\.\w+$/, '').slice(0, 40); ver(); };
    ficha.onclick = async e => { if (e.target.closest('[data-pegar]')) { try { f.lista.value = await navigator.clipboard.readText(); ver(); } catch { f.lista.focus(); avisar('Mantén pulsado en la lista y elige «Pegar»'); } return; } comunes(e); };
    f.onsubmit = e => {
      e.preventDefault(); const r = ver(); if (!r.lider || !r.n) { $('#imp-estado').className = 'baja'; if (!f.lista.value.trim()) $('#imp-estado').textContent = 'Pega aquí tu lista.'; return; }
      est.modo = 'guardados'; est.lider = null; est.guardado = nuevo(r.lider, r.lista, f.nombre.value.trim() || nombre(r.lider)); est.mano = null;
      ficha.close(); guardar('Mazo importado'); a.irA('mazos');
    };
    ver(); mostrar();
  }
  /* ---------- Hoja de mazo para torneos ---------- */
  function formHoja() {
    const G = [['Personajes', 'C'], ['Eventos', 'E'], ['Escenarios', 'S']], l = [...actual.c].sort(orden), tot = contar(new Map(l)), mal = errores(D, actual.l, actual.c), fin = c => { const x = muestra(c); return x?.en || x?.nombre || c; };
    ficha.innerHTML = `${cab('Hoja de mazo')}${tot !== 50 || mal.length ? `<p class="aviso">${tot !== 50 ? `El mazo tiene ${tot} cartas y hacen falta 50. ` : ''}${mal.length ? 'Hay cartas que no son legales en Estándar.' : ''}</p>` : ''}<form><div class="campos"><label class="ancho">Nombre<input name="quien" maxlength="60" autocomplete="name" placeholder="Puedes dejarlo en blanco"></label><label>ID de jugador (BANDAI TCG+)<input name="num" maxlength="20" autocomplete="off"></label><label>Fecha<input name="fecha" type="date"></label><label class="ancho">Torneo<input name="torneo" maxlength="60" autocomplete="off"></label></div><p class="suave">Lo que dejes vacío sale con una línea para escribirlo a mano. Tus datos no se guardan. No es el formulario oficial: pregunta en la tienda si aceptan esta hoja.</p><div class="acc"><button class="pri">Imprimir o guardar en PDF</button></div></form>`;
    ficha.onclick = comunes; mostrar();
    ficha.querySelector('form').onsubmit = e => {
      e.preventDefault(); const f = e.target, dato = (t, v) => `<p><b>${t}</b><span>${esc(v)}</span></p>`, h = document.createElement('div'), fe = f.fecha.value;
      const filas = q => q.map(([n, k]) => `<tr><td>${k}</td><td>${n}</td><td>${esc(fin(n))}</td><td></td></tr>`).join('');
      h.id = 'hoja-t'; h.innerHTML = `<h1>Lista de mazo · One Piece Card Game</h1><div class="dat">${dato('Nombre', f.quien.value)}${dato('ID de jugador', f.num.value)}${dato('Torneo', f.torneo.value)}${dato('Fecha', fe ? fe.split('-').reverse().join('/') : '')}</div><table><thead><tr><th>N.º</th><th>Código</th><th>Carta</th><th>Revisión</th></tr></thead><tbody><tr class="g"><td colspan="4">Líder</td></tr>${filas([[actual.l, 1]])}${G.map(([t, c]) => [t, l.filter(([n]) => D.cartas[n]?.[1] === c)]).filter(g => g[1].length).map(([t, q]) => `<tr class="g"><td colspan="4">${t} (${contar(new Map(q))})</td></tr>${filas(q)}`).join('')}${(o => o.length ? `<tr class="g"><td colspan="4">Otras (${contar(new Map(o))})</td></tr>${filas(o)}` : '')(l.filter(([n]) => !G.some(g => g[1] === D.cartas[n]?.[1])))}</tbody></table><p class="tot"><b>Total: ${tot} cartas y 1 líder</b></p><p class="tot">Hecha con ${location.host} · Hoja no oficial</p>`;
      document.getElementById('hoja-t')?.remove(); document.body.append(h); ficha.close(); const quita = () => h.remove(); addEventListener('afterprint', quita, { once: true }); setTimeout(() => print(), 60);
    };
  }
  function nuevo(l, c, titulo) {
    const mis = a.mis(), m = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); let n = titulo.slice(0, 40), i = 2; while (mis.mazos.some(x => x.nombre === n)) n = `${titulo.slice(0, 36)} ${i++}`;
    mis.mazos.push({ m, l, nombre: n, c: [...c].sort(orden), f: Date.now() }); return m;
  }
  function formExportar(m) {
    ficha.innerHTML = `${cab('Exportar mazo')}<p class="suave">La lista en texto sirve para otras webs y simuladores. El enlace abre el mazo en CartDex.</p><textarea rows="9" readonly aria-label="Lista del mazo">${textoMazo(m.l, m.c)}</textarea><div class="acc varias"><button class="pri" data-x="copiar">Copiar lista</button><button data-x="enlace">Compartir enlace</button><button data-x="archivo">Guardar archivo</button></div>`;
    ficha.onclick = async e => {
      const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return comunes(e); const t = textoMazo(m.l, m.c);
      try {
        if (x === 'copiar') { await navigator.clipboard.writeText(t); ficha.close(); avisar('Lista copiada'); }
        else if (x === 'enlace') { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: m.nombre, url: enlace(m) }); else { await navigator.clipboard.writeText(enlace(m)); ficha.close(); avisar('Enlace copiado'); } }
        else { const q = document.createElement('a'); q.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' })); q.download = `${m.nombre.replace(/[^\p{L}\p{N} ._-]+/gu, '').trim() || m.l}.txt`; q.click(); setTimeout(() => URL.revokeObjectURL(q.href), 5000); ficha.close(); avisar('Archivo guardado'); }
      } catch (err) { if (err.name !== 'AbortError') { ficha.querySelector('textarea').select(); avisar('No se ha podido: copia la lista a mano'); } }
    };
    mostrar();
  }
  // Un mazo que llega por enlace: se enseña antes de guardarlo
  async function desdeEnlace() {
    if (!location.hash.startsWith('#mazo=')) return false; let p = []; try { p = decodeURIComponent(location.hash.slice(6)).split('~'); } catch { /* roto */ } history.replaceState(null, '', location.pathname);
    est.modo = 'guardados'; a.irA('mazos'); await (cargando ||= cargar()); if (!D) return true;
    formImportar(p.slice(1).join('\n').slice(0, 3000), (p[0] || '').slice(0, 40)); return true;
  }

  // Tres a la vista; lo demás, en «Más»
  const BASICAS = ['mios', 'guardados', 'meta'];
  function pestanas() {
    const b = ([v, n, k]) => `<button data-modo="${v}" aria-pressed="${est.modo === v}">${n}${k ? ` <small>${k}</small>` : ''}</button>`;
    const otras = [['compras', 'Qué me compro'], ['diario', 'Diario', a.mis().partidas.length], ['cambia', 'Qué cambia'], ['ban', 'Prohibidas']].filter(([v]) => !esSencillo() || !['cambia', 'diario'].includes(v)), abre = est.mas || !BASICAS.includes(est.modo);
    return `<div class="tipos modos">${[['mios', 'Con mis cartas'], ['guardados', 'Mis mazos', a.mis().mazos.length], ['meta', 'De torneo']].map(b).join('')}<button data-mas aria-expanded="${abre}">Más</button></div>${abre ? `<div class="tipos modos mas-m">${otras.map(b).join('')}</div>` : ''}`;
  }

  function pintar() {
    if ($('#v-mazos').hidden) return;
    if (!D) { caja.innerHTML = fallo ? '<p class="suave">No se han podido cargar los mazos. Comprueba la conexión.</p><button data-reintentar>Reintentar</button>' : '<p class="suave">Cargando mazos…</p>'; if (!fallo) cargando ||= cargar(); return; }
    if (est.guardado && !a.mis().mazos.some(m => m.m === est.guardado)) est.guardado = null;
    arte = a.mis().mazos.find(m => m.m === est.guardado)?.x || {};
    if (est.lider && est.modo === 'meta' && !D.meta?.mazos.some(m => m.l === est.lider)) est.lider = null;
    if (est.modo !== 'compras') est.compra = null; if (esSencillo() && ['cambia', 'diario'].includes(est.modo)) est.modo = 'mios';
    // Lo que depende de tus cartas o se guarda pide cuenta; el meta se ve sin ella
    const publico = ['meta', 'cambia', 'ban'].includes(est.modo); if (!a.libre()) { if (est.modo === 'mios' && !est.pedido) est.modo = 'meta'; else if (!publico) est.lider = est.guardado = est.compra = null; }
    const cerrado = !a.libre() && !publico, t = tuyas(), dentro = est.guardado || est.lider || est.compra; actual = null; $('#maz-cab').hidden = !!dentro;
    caja.innerHTML = est.guardado ? detalleGuardado(t) : est.lider ? (est.modo === 'meta' ? detalleMeta(t) : detalleMio(t))
      : est.compra ? extras.vistaCompras(t) : pestanas() + { mios: vistaMios, meta: vistaMeta, guardados: vistaGuardados, compras: extras.vistaCompras, cambia: extras.vistaCambios, ban: inicios.prohibidas, diario: extras.vistaDiario, cerrado: a.muro }[cerrado ? 'cerrado' : est.modo](t);
    const act = caja.querySelector('.modos [aria-pressed=true]'); if (act) act.parentElement.scrollLeft = act.offsetLeft - act.parentElement.clientWidth / 2 + act.offsetWidth / 2;
  }
  const extras = iniciarExtras({ a, est, D: () => D, dec, plural, dia, nombre, muestra, barata, coste, rejilla, portada, puntos, cab, pinta: () => pintar(), actual: x => { actual = x; }, importar: (t, n) => formImportar(t, n) }), cruces = l => esSencillo() ? '' : extras.cruces(l), proba = c => esSencillo() ? '' : extras.proba(c);
  const inicios = iniciarInicios({ a, est, D: () => D, nombre, muestra, coste, rejilla, analisis, puntos, cab, tuyas, plural, nuevo, lista: async () => { if (!D) await (cargando ||= cargar()); return D; } });
  let altura = 0;
  const entrar = f => { if (!est.lider && !est.guardado && !est.compra) altura = scrollY; est.base = est.busca = ''; est.verTodos = false; f(); est.mano = null; pintar(); scrollTo(0, 0); };
  const salir = () => { est.lider = est.guardado = est.mano = est.compra = null; pintar(); scrollTo(0, altura); };
  caja.oninput = e => { if (e.target.id !== 'maz-busca') return; est.busca = e.target.value; const m = a.mis().mazos.find(x => x.m === est.guardado); if (m) $('#maz-res').innerHTML = resultados(m, tuyas()); };
  caja.onsubmit = e => { e.preventDefault(); if ('bolsa' in e.target.dataset) extras.enviar(e.target); };
  caja.onchange = e => { if ('foto' in e.target.dataset) { const f = e.target.files[0]; e.target.value = ''; if (f) extras.formFoto(f); return; } if ('estandar' in e.target.dataset) { est.estandar = e.target.checked; pintar(); } };
  caja.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (!a.libre() && ['guardar', 'deseos', 'abrir', 'copiarival'].some(k => k in d)) return a.pedirCuenta();
    if ('reintentar' in d) { fallo = false; return pintar(); }
    if (d.id) return abrirCarta(Number(d.id));
    if ('volver' in d) return salir();
    const quieto = f => { const y = scrollY; f(); scrollTo(0, y); };
    if (extras.pulsar(d, quieto)) return;
    if (d.compra) return entrar(() => { est.compra = d.compra; });
    if (d.vertodos) return quieto(() => { est.verTodos = !est.verTodos; pintar(); });
    if ('abrir' in d) { const l = actual.l, x = listasDe(l).find(y => y.clave === d.abrir); nuevo(l, x ? x.c : [...ideal(D, l, est.estandar)], `${nombre(l)} ${x ? x.pop ? `popular ${x.pop}` : `${x.pos}.º ${x.t}` : 'promedio'}`.slice(0, 40)); const id = a.mis().mazos.at(-1); guardar(`Copiado en Mis mazos: ${id.nombre}`); return entrar(() => { est.modo = 'guardados'; est.lider = null; est.guardado = id.m; }); }
    if ('base' in d || d.verrival) return quieto(() => { if ('base' in d) { est.base = d.base; est.mano = null; } else est.verRival = d.verrival; pintar(); });
    if ('copiarival' in d) { const R = listaBase(actual.l), y = scrollY; nuevo(actual.l, R ? R.c : [...ideal(D, actual.l, est.estandar)], (R ? `${nombre(actual.l)} ${R.pop ? `popular ${R.pop}` : `${R.pos}.º ${R.t}`}` : `${nombre(actual.l)} promedio`).slice(0, 40)); guardar(`Mazo guardado: ${a.mis().mazos.at(-1).nombre}`); return scrollTo(0, y); }
    if ('importar' in d) return formImportar();
    if (d.solomias) { est.soloMias = d.solomias === '1'; const y = scrollY; pintar(); return scrollTo(0, y); }
    if ('mas' in d) { est.mas = b.getAttribute('aria-expanded') !== 'true'; if (!est.mas && !BASICAS.includes(est.modo)) { est.modo = 'mios'; est.pedido = true; } return pintar(); }
    if (d.modo) { est.modo = d.modo; est.pedido = true; if (BASICAS.includes(d.modo)) est.mas = false; return pintar(); }
    if (d.todos) { est.todos = d.todos === '1'; return pintar(); }
    if ('color' in d) { est.color = d.color; return pintar(); }
    if (d.orden) { est.orden = d.orden; return pintar(); }
    if (d.estilo) { est.estilo = d.estilo; est.mano = null; return pintar(); }
    if (d.lista) { est.lista = Number(d.lista); est.mano = null; return pintar(); }
    if (d.lider) return entrar(() => { if (est.modo === 'cambia') est.modo = D.meta?.mazos.some(m => m.l === d.lider) ? 'meta' : 'mios'; est.lider = d.lider; est.lista = 0; });
    if (d.mazo) return entrar(() => { est.guardado = d.mazo; });
    if (d.meta) return entrar(() => { est.modo = 'meta'; est.lider = d.meta; est.lista = 0; });
    if (d.montar) return entrar(() => { est.modo = 'mios'; est.pedido = true; est.compra = null; est.lider = d.montar; });
    if ('hoja' in d) return formHoja();
    if ('cm' in d) return a.paraCardmarket(actual.faltan.map(([n, k]) => [k, a.preferida(n)]), { titulo: 'Lo que te falta, para Cardmarket' });
    if ('robar' in d) { est.mano = robar(actual.c); const y = scrollY; pintar(); return scrollTo(0, y); }
    const mis = a.mis();
    if ('guardar' in d) {
      const c = [...actual.c].sort(orden), igual = mis.mazos.find(m => m.l === actual.l && JSON.stringify(m.c) === JSON.stringify(c)); if (igual) return avisar(`Ya lo tenías guardado como «${igual.nombre}»`);
      nuevo(actual.l, c, actual.nombre); return guardar(`Mazo guardado: ${mis.mazos.at(-1).nombre}`);
    }
    if ('copiar' in d) {
      const t = textoMazo(actual.l, [...actual.c].sort(orden));
      try { await navigator.clipboard.writeText(t); avisar('Lista copiada'); } catch { prompt('Copia la lista:', t.replace(/\n/g, ' ')); } return;
    }
    if ('deseos' in d) {
      const l = actual.faltan.map(([n]) => a.masBarata(n)).filter(id => id != null && !mis.deseos.includes(id)); if (!l.length) return avisar('Ya estaban en tu lista de deseos');
      mis.deseos.push(...l); return guardar(`${plural(l.length, 'carta')} en tu lista de deseos`);
    }
    const g = mis.mazos.find(m => m.m === est.guardado); if (!g) return;
    if ('jugar' in d) { const k = contar(new Map(g.c)); return k === 50 ? a.jugarCon(g.m) : avisar(`Para jugar hacen falta 50 cartas y este mazo lleva ${k}`); }
    if ('exportar' in d) return formExportar(g);
    if (d.cambia || d.quita || d.mas || d.menos) return quieto(() => {
      const x = (d.cambia || d.quita || '').split('|'), ch = d.cambia ? { quita: x[0] ? [x[0], Number(x[2])] : null, pon: [x[1], Number(x[2])] } : d.quita ? { quita: [x[0], Number(x[1])], pon: null } : d.mas ? { quita: null, pon: [d.mas, 1] } : { quita: [d.menos, 1], pon: null };
      g.c = aplicar(g.c, [ch]).sort(orden); g.f = Date.now(); est.mano = null; guardar(d.cambia ? `Puesta: ${nombre(x[1])}` : d.quita ? `Quitada: ${nombre(x[0])}` : d.mas ? `+1 ${nombre(d.mas)}` : `−1 ${nombre(d.menos)}`);
    });
    if (d.aplicar) {
      const l = d.aplicar === 'todos' ? plan.cambios : [plan.cambios[Number(d.aplicar)]], y = scrollY; g.c = aplicar(g.c, l).sort(orden); g.f = Date.now(); est.mano = null;
      guardar(l.length === 1 ? 'Cambio hecho' : `${l.length} cambios hechos`); return scrollTo(0, y);
    }
    if ('nombre' in d) { const n = prompt('Nombre del mazo:', g.nombre)?.trim().slice(0, 40); if (n && n !== g.nombre) { g.nombre = n; g.f = Date.now(); guardar('Nombre cambiado'); } return; }
    if ('borrar' in d) { mis.mazos = mis.mazos.filter(m => m !== g); est.guardado = null; return guardar(`Mazo borrado: ${g.nombre}`); }
  };
  return { pintar, desdeEnlace, datos: async () => { if (!D) await (cargando ||= cargar()); return D; }, verMeta: l => { est.guardado = est.compra = null; est.modo = D?.meta?.mazos.some(m => m.l === l) ? 'meta' : 'mios'; est.pedido = true; est.lider = l; est.lista = 0; est.base = ''; a.irA('mazos'); }, cambiaCuenta: () => { est.lider = est.guardado = est.mano = est.compra = null; est.pedido = false; }, ver: m => { est.lider = est.guardado = est.compra = null; est.modo = m; est.pedido = true; a.irA('mazos'); }, verST: s => inicios.abrir(s), modo: () => est.lider || est.guardado || est.compra ? '' : est.modo, inicio: () => { est.lider = est.guardado = est.mano = est.compra = null; pintar(); } };
}
