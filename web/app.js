import { apuntar, leerSemanas } from './misiones.js';
import { iniciarPanel } from './panel.js';
import { ZONA, variantes, extraerCodigo } from './ocr.js';
import { segura, posible, endereza } from './lector.js';
import { iniciarMazos } from './mazos.js';
import { copiasDe } from './inicios.js';
import { eventoDe, nombreEvento, EVENTOS } from './eventos.js';
import { sobreDePack, fotoProducto } from './packs.js';
import * as copias from './copias.js';
import { corto } from './adornos.js';
import { iniciarCombate } from './combate.js';
import { empaquetar, desempaquetar } from './juego.js';
import { iniciarEmpezar } from './empezar.js';
import { veredicto } from './inicio.js';
import { iniciarSocial, ALIAS } from './social.js';
import { iniciarNovedades } from './novedades.js';
import { leerMesa } from './mesa.js';
import { iniciarColector, leerSellado, leerGraduadas, leerArchivos } from './colector.js';
import { pantallaCentrado } from './centrado.js';
import { iniciarPerfil, leerPerfil } from './perfil.js';
import { conectar, vuelta as vueltaGist, mezclar, iguales } from './sync.js';
import config from './firebase-config.js';
import { iniciarMetas, leerMetas } from './metas.js';
import { iniciarFallo } from './fallo.js';
import { iniciarNuevo } from './nuevo.js';
import { iniciarVarias } from './varias.js';
import { iniciarSobres, leerSim, foto as fotoSobre } from './sobres.js';
import { iniciarReto, leerRetos } from './reto.js';
import { iniciarPostal } from './postal.js';
import { crearFiltro } from './filtros.js';
import { iniciarMercado } from './mercado.js';
import { crearUso, iniciarAdmin } from './uso.js';
import { iniciarPush } from './push.js';
import { iniciarInstalar } from './instalar.js';
import { crearCuenta, REGLAS } from './cuenta.js';
import { USD, TIENDA, SIGNO, eur, enEuros, alCampo, delCampo, aDolares, elige as eligeMoneda } from './moneda.js';

const $ = s => document.querySelector(s), ficha = $('#ficha');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ico = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const espera = ms => new Promise(r => setTimeout(r, ms));
let idiomaPref = localStorage.getItem('op-idioma') || 'EN';
// Cajas de ST cuyo nombre no coincide en las dos webs: producto de Cardmarket -> foto de TCGplayer
const FOTO_ST = { 714451: 502982, 747229: 502982, 750524: 543595, 767014: 545033, 802087: 545033, 767018: 545039, 802086: 545039, 767024: 545045, 802090: 545045, 767026: 545048, 802085: 545048, 845924: 628448, 824444: 628448 };
const FOTO_SET = { 'EB02 s': 594068, 'EB02 c': 594069, 'EB03 s': 666727, 'EB03 c': 666891, 'PRB01 s': 545398, 'PRB01 c': 545399, 'PRB02 s': 628451, 'PRB02 c': 628452 };
let sellados = {}, productos = new Map(), porId = new Map(), porNum = new Map(), exps = [], cartas = [], fecha = '';

/* ---------- Datos ---------- */
const ACABADO = { N: 'Normal', F: 'Foil', G: 'Gold' };
// «Alt Art · Foil», «Jolly Roger Foil», «Normal»…
const etiqueta = c => [c.version, c.version.includes(ACABADO[c.ac]) ? '' : ACABADO[c.ac]].filter(Boolean).join(' · ');
// La misma carta de la misma colección en otro acabado
const hermanas = c => cartas.filter(x => x.set === c.set && x.idioma === c.idioma && x.set !== 'Promos y especiales' && (c.tipo === 'don' ? x.tipo === 'don' && x.nombre === c.nombre : c.num && x.num === c.num && ['', 'foil'].includes(x.tipo) && ['', 'foil'].includes(c.tipo)) && x.ac);
let cambioU = 1;
function cargar(d, u) {
  sellados = d.sellados || {}; exps = d.exps; fecha = d.fecha;
  cartas = d.cartas.flatMap(([id, num, nombre, e, trend, low, m7, m30, img, seguro, version, tipo = '', ac = '']) => { const c = { id, num, nombre: nombre.replaceAll('""', '"'), set: exps[e][0], idioma: exps[e][1], grupo: exps[e][2] || '', trend, low, m7, m30, img, seguro, version, tipo, ac, precio: trend || m30 || low };
    // Normal y foil en un mismo producto de Cardmarket: se separan aquí; la foil lleva el id en negativo
    const l = ac === 'FN' ? [{ ...c, ac: 'N', junto: true }, { ...c, id: -id, ac: 'F', junto: true, tipo: tipo || 'foil' }] : [c];
    const ev = tipo === 'don' ? null : eventoDe(c); if (ev) for (const x of l) { x.ev = ev; if (!x.version) x.version = ev.sello; }
    for (const x of l) x.busca = sinTildes(`${nombre} ${num} ${ACABADO[x.ac] || ''} ${tipo === 'don' ? x.set : ''} ${ev ? `${ev.sello} ${ev.pack} ${nombreEvento(ev.ev)}` : ''}`);
    return l;
  });
  // Japonés: nombre e ilustración de la lista oficial. Los DON!! no llevan código: su nombre sale del personaje
  const J = d.jp || { nombres: {}, sets: {}, imgs: {} }, personaje = new Map();
  setsJp = J.sets;
  for (const c of cartas) if (c.num && J.nombres[c.num]) personaje.set(c.nombre, J.nombres[c.num]);
  for (const c of cartas) if (c.idioma !== 'EN') {
    c.en = c.nombre; const don = c.tipo === 'don' && c.en.replace(/^DON!!\s*/, '');
    c.nomJp = c.tipo === 'don' ? personaje.has(don) ? 'DON!! ' + personaje.get(don) : c.en : J.nombres[c.num] || c.en;
    c.imgJp = J.imgs[c.img] || ''; c.busca += ' ' + sinTildes(c.nomJp);
  }
  productos = new Map((d.sell || []).map(([id, nombre, clase, idioma, set, precio, m7, img]) => [id, { id, nombre, clase, idioma, set, precio, m7, img: img || FOTO_ST[id] || FOTO_SET[`${set} ${/ Booster$/.test(nombre) ? 's' : / Booster Box$/.test(nombre) ? 'c' : ''}`] || 0, busca: sinTildes(`${nombre} ${set} ${{ s: 'sobre', c: 'caja', m: 'mazo', o: 'pack' }[clase]} ${idioma === 'JP' ? 'japones' : ''}`) }]));
  if (u) { cambioU = aDolares(cartas, productos, u); for (const [id, v] of Object.entries(sellados)) sellados[id] = productos.get(Number(id))?.precio ?? v * cambioU; }
  // Packs sin foto de los que sí se sabe qué cartas traen: se enseña la mejor
  { const sin = [...productos.values()].filter(p => !p.img && p.idioma === 'EN'), por = new Map(); for (const c of cartas) if (c.ev?.pack && c.img && c.seguro && (c.precio || 0) >= (por.get(c.ev.pack)?.precio || 0)) por.set(c.ev.pack, c); for (const [k, c] of por) { const p = sobreDePack(k, sin); if (p) p.img = 'c' + c.img; } }
  segunIdioma();
  porId = new Map(cartas.map(c => [c.id, c])); porNum = new Map();
  for (const c of cartas) if (c.num) porNum.set(c.num, [...(porNum.get(c.num) || []), c]);
}
let setsJp = {};
// Las cartas japonesas van siempre en japonés; las promos, que no dicen su idioma, según el que tengas elegido
function segunIdioma() { for (const c of cartas) if (c.idioma !== 'EN') { const si = c.idioma === 'JP' || idiomaPref === 'JP'; c.nombre = si ? c.nomJp : c.en; c.jp = si ? c.imgJp : ''; } }
const codigoSet = n => n.match(/^[A-Z]{2,4}\d+/)?.[0] || '';
const nomSet = (n, idioma) => n === 'Promos y especiales' ? 'Promos, packs y premios' : idioma === 'JP' && setsJp[codigoSet(n)] ? `${n.split(':')[0]}: ${setsJp[codigoSet(n)]}` : n;
const sinTildes = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\u3041-\u309c\u30a1-\u30fa\u30fc\u4e00-\u9fff]+/g, ' ').trim();

/* ---------- Tus datos (en este dispositivo y, si se conecta, en su GitHub) ---------- */
// Con cuentas activadas, cada persona tiene sus datos aparte; sin entrar se puede mirar, pero no guardar
const cuenta = config ? crearCuenta(config, alCambiarCuenta) : null, libre = () => !cuenta || !!cuenta.quien, uso = crearUso(config, () => !!cuenta?.quien), SUELTOS = 'op-datos', VIEJA = 'op-portafolio';
let CLAVE = cuenta?.quien ? 'op-datos-' + cuenta.quien.uid : SUELTOS;
const ESTADOS = { '': 'Sin indicar', MT: 'Mint', NM: 'Near Mint', EX: 'Excellent', GD: 'Good', LP: 'Light Played', PL: 'Played', PO: 'Poor' };
const euros = x => Number.isFinite(x) && x >= 0 ? x : null;
// Un lote es la misma carta en el mismo estado: puedes tener a la vez una Near Mint y una Played
const limpiar = l => [...new Map((Array.isArray(l) ? l : []).filter(x => Number.isInteger(x?.id) && x.n >= 1).map(x => { const estado = Object.hasOwn(ESTADOS, x.estado) ? x.estado : ''; return [x.id + '|' + estado, { id: x.id, n: Math.min(9999, Math.floor(x.n)), pagado: euros(x.pagado), alta: Number(x.alta) || 0, nombre: String(x.nombre || ''), estado }]; })).values()];
const nuevaCartera = (nombre, cartas = []) => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), nombre: String(nombre || 'Mi portafolio').slice(0, 40), cartas });
// Acepta tanto el formato actual como el antiguo (una lista única de cartas)
function leerDatos(d) {
  if (Array.isArray(d)) d = { carteras: [{ nombre: 'Mi portafolio', cartas: d }] };
  const usados = new Set(), lista = (x, vale) => [...new Set((Array.isArray(x) ? x : []).filter(vale))];
  const l = (Array.isArray(d?.carteras) ? d.carteras : []).map(c => {
    const k = nuevaCartera(c?.nombre, limpiar(c?.cartas)); if (/^[a-z0-9]{6,24}$/.test(c?.id) && !usados.has(c.id)) k.id = c.id; // el mismo id en todos los dispositivos
    usados.add(k.id); return k;
  });
  const hist = Object.fromEntries(Object.entries(d?.hist || {}).filter(([f, v]) => /^u?\d{4}-\d\d-\d\d$/.test(f) && Number.isFinite(v)).sort().slice(-3000));
  const alertas = Object.fromEntries(Object.entries(d?.alertas || {}).filter(([i, a]) => /^-?\d+$/.test(i) && a?.p > 0 && Number.isFinite(a.p)).map(([i, a]) => [i, { d: a.d === 's' ? 's' : 'b', p: a.p }]));
  const ventas = [...new Map((Array.isArray(d?.ventas) ? d.ventas : []).filter(v => /^[a-z0-9]{6,24}$/.test(v?.v) && Number.isInteger(v.id) && v.n >= 1 && euros(v.precio) != null)
    .map(v => [v.v, { v: v.v, id: v.id, n: Math.floor(v.n), precio: v.precio, pagado: euros(v.pagado), fecha: Number(v.fecha) || 0, nombre: String(v.nombre || ''), estado: Object.hasOwn(ESTADOS, v.estado) ? v.estado : '', k: String(v.k || '') }])).values()];
  const COD = /^([A-Z]{2,3}\d\d|P)-\d{3}$/, mazos = [...new Map((Array.isArray(d?.mazos) ? d.mazos : []).filter(z => /^[a-z0-9]{6,24}$/.test(z?.m) && COD.test(z.l) && Array.isArray(z.c))
    .map(z => [z.m, { m: z.m, l: z.l, nombre: String(z.nombre || z.l).slice(0, 40), c: z.c.filter(x => COD.test(x?.[0]) && x[1] >= 1).slice(0, 50).map(x => [x[0], Math.min(50, Math.floor(x[1]))]), f: Number(z.f) || 0, ...(z.x && typeof z.x === 'object' && { x: Object.fromEntries(Object.entries(z.x).filter(([n, i]) => COD.test(n) && Number.isInteger(i)).slice(0, 51)) }) }])).values()];
  const partidas = [...new Map((Array.isArray(d?.partidas) ? d.partidas : []).filter(p => /^[a-z0-9]{6,24}$/.test(p?.v) && COD.test(p.l) && COD.test(p.r))
    .map(p => [p.v, { v: p.v, m: String(p.m || '').slice(0, 24), l: p.l, nombre: String(p.nombre || '').slice(0, 40), r: p.r, p: p.p === 1 || p.p === 2 ? p.p : 0, g: p.g ? 1 : 0, f: Number(p.f) || 0, nota: String(p.nota || '').slice(0, 200), ...(['p', 'f', 'n', 'd'].includes(p.o) && { o: p.o }), ...(/^[a-z0-9]{6,12}$/.test(p.u) && ALIAS.test(p.a) && { u: p.u, a: p.a }) }])).values()];
  return { carteras: l.length ? l : [nuevaCartera()], album: lista(d?.album, Number.isInteger), favs: lista(d?.favs, x => typeof x === 'string'), deseos: lista(d?.deseos, Number.isInteger), amigos: lista(d?.amigos, x => typeof x === 'string' && ALIAS.test(x)).slice(0, 100), metas: leerMetas(d?.metas), retos: leerRetos(d?.retos), hist, alertas, ventas, mazos, partidas, sellado: leerSellado(d?.sellado), graduadas: leerGraduadas(d?.graduadas), archivos: leerArchivos(d?.archivos), perfil: leerPerfil(d?.perfil), sim: leerSim(d?.sim), semanas: leerSemanas(d?.semanas) };
}
// Lo guardado antes de que hubiera cuentas pasa a la primera cuenta que entre en este dispositivo
const deAqui = () => { if (!libre()) return leerDatos(null); try { return leerDatos(JSON.parse(localStorage.getItem(CLAVE) ?? localStorage.getItem(SUELTOS) ?? localStorage.getItem(VIEJA))); } catch { return leerDatos(null); } };
let mis = deAqui();
let previo = JSON.stringify(mis); // lo último guardado
let vistaP = localStorage.getItem('op-vista') === 'carpeta' ? 'carpeta' : 'lista', vista = 'todos', ultima = mis.carteras[0].id;
const cartera = id => mis.carteras.find(c => c.id === id) || mis.carteras[0];
const enCartera = id => mis.carteras.reduce((s, c) => s + c.cartas.reduce((t, x) => t + (x.id === id ? x.n : 0), 0), 0);
const poseidas = () => new Set([...mis.album, ...mis.carteras.flatMap(c => c.cartas.map(x => x.id)), ...mis.graduadas.map(x => x.id)]);
function escribir() { if (!libre()) return; previo = JSON.stringify(mis); try { localStorage.setItem(CLAVE, previo); } catch { alert('El navegador no deja guardar datos. ¿Estás en modo incógnito?'); } }
const pintar = () => { dejarAvisos(); colector.refresca(); mercado?.dibujar(); if (!$('#v-otra').hidden && paginaOtra === 'amigos') social?.pintar(); if (!$('#v-otra').hidden && paginaOtra === 'archivador') colector.pintarArchivador(); if (!$('#v-otra').hidden) metas.pintar(); pintarPortafolio(); pintarColeccion(); mazos.pintar(); perfil.pintar(); panel.pintar(); };
// Añade un lote a un portafolio; si ya había uno igual, se suman
function meter(k, y) {
  const x = k.cartas.find(m => m.id === y.id && m.estado === y.estado); if (!x) return k.cartas.push(y);
  x.pagado = x.pagado != null && y.pagado != null ? Math.round((x.pagado * x.n + y.pagado * y.n) / (x.n + y.n) * 1e4) / 1e4 : x.pagado ?? y.pagado; x.n = Math.min(9999, x.n + y.n);
}
// Con mensaje, enseña un aviso con «Deshacer»
function guardar(mensaje) {
  if (!libre()) { mis = leerDatos(null); pintar(); return pedirCuenta(); }
  const antes = previo, logro = apuntar(mis); { const n = d => d.carteras.reduce((a, c) => a + c.cartas.reduce((b, x) => b + x.n, 0), 0); try { uso.dentro('g', n(mis) - n(JSON.parse(antes))); } catch { /* sin datos de antes */ } } copiaHoy(antes); anotar(); escribir(); const despues = previo; if (poseidas().size) uso.paso('g');
  navigator.storage?.persist?.(); pintar(); programar();
  // Se deshace solo ese cambio: lo que haya llegado después de otro dispositivo se conserva
  const cumple = logro ? 'Misión de la semana cumplida' : ''; if (cumple && !mensaje) avisar(cumple, 'Ver', () => irA('inicio'));
  if (mensaje) avisar(cumple ? `${mensaje}. ${cumple}` : mensaje, 'Deshacer', () => { mis = leerDatos(mezclar(leerDatos(JSON.parse(despues)), mis, leerDatos(JSON.parse(antes)))); guardar(); avisar('Deshecho'); dispatchEvent(new Event('deshecho')); });
}
// La copia del día es de cómo estaba todo antes del primer cambio
const conAlgo = m => m.carteras.some(c => c.cartas.length) || ['album', 'mazos', 'ventas', 'partidas', 'sellado', 'graduadas', 'deseos'].some(k => m[k].length);
function copiaHoy(d = previo, ya) { try { if (!libre() || !conAlgo(leerDatos(JSON.parse(d)))) return Promise.resolve(); return copias.guarda(CLAVE, d, ya).catch(() => {}); } catch { return Promise.resolve(); } }
async function formCopias() {
  let l = []; try { l = await copias.lista(CLAVE); } catch { /* este navegador no las guarda */ }
  const que = l.map(x => { try { const m = leerDatos(JSON.parse(x.d)); return { m, n: m.carteras.reduce((s, c) => s + c.cartas.reduce((t, y) => t + y.n, 0), 0) }; } catch { return null; } });
  ficha.innerHTML = `<div class="cab"><h2>Copias automáticas</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div><p>CartDex guarda sola una copia cada día que cambias algo, en este dispositivo. Si pierdes cartas o borras algo sin querer, puedes volver a un día anterior.</p>
    ${l.map((x, i) => que[i] ? `<div class="copia"><span><b>${new Date(x.t).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}</b><small>${que[i].n === 1 ? '1 carta' : `${que[i].n} cartas`}${que[i].m.mazos.length ? ` · Mazos: ${que[i].m.mazos.length}` : ''}</small></span><button data-volver-a="${i}">Volver a esta</button></div>` : '').join('') || '<p class="suave">Todavía no hay ninguna. La primera se guarda con tu próximo cambio.</p>'}
    <p class="suave">Se guardan las diez últimas y se borran de aquí al salir de tu cuenta. Para tener una copia fuera del dispositivo, usa «Guardar copia» en Ajustes.</p>`;
  ficha.onclick = async e => {
    const b = e.target.closest('[data-volver-a]'); if (!b) return comunes(e); const i = Number(b.dataset.volverA);
    if (!confirm(`Todo quedará como en esa copia (cartas: ${que[i].n})${sinc ? ', también en tus otros dispositivos' : ''}. Antes se guarda una copia de lo que tienes ahora. ¿Seguir?`)) return;
    await copiaHoy(previo, true); ficha.close(); mis = que[i].m; vista = 'todos'; ultima = mis.carteras[0].id; guardar('Copia recuperada');
  };
  mostrar();
}
let quitarAviso;
function avisar(texto, boton, alPulsar) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(texto)}</span>${boton ? `<button>${esc(boton)}</button>` : ''}`; t.hidden = false;
  if (t.showPopover) { t.popover = 'manual'; try { t.hidePopover(); t.showPopover(); } catch { /* se ve igual, pero debajo de las ventanas */ } } // por encima de cualquier ventana abierta
  document.body.style.setProperty('--aviso', t.offsetHeight + 14 + 'px'); // el premio de un título sube para no quedar debajo
  if (boton) t.querySelector('button').onclick = () => { t.hidden = true; alPulsar(); };
  clearTimeout(quitarAviso); quitarAviso = setTimeout(() => { t.hidden = true; }, boton ? 7000 : 2500);
}
// Apunta el valor total de hoy para la gráfica
function anotar() {
  const todas = mis.carteras.flatMap(c => c.cartas); if (!porId.size || !todas.length && !mis.sellado.length && !mis.graduadas.length && !Object.keys(mis.hist).length) return false;
  const h = new Date(), f = `${USD ? 'u' : ''}${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`, v = Math.round((valorDe(todas) + colector.total()) * 100) / 100;
  if (mis.hist[f] === v) return false; mis.hist[f] = v; return true;
}

// Las cartas recién salidas tardan en tener foto: se usa la de otra edición igual o, si es la normal, la oficial
const repuestos = new Map(), sinFoto = new Set(), deTienda = (n, t) => `https://tcgplayer-cdn.tcgplayer.com/product/${n}_in_${t}x${t}.jpg`;
const fotoEn = (c, t) => repuestos.get(c.img)?.(t) || deTienda(c.img, t);
function repon(i) {
  const m = /product\/(\d+)_in_(\d+)x/.exec(i.src); if (!m) return false; const id = Number(i.dataset.foto0 || m[1]), t = Number(m[2]); sinFoto.add(Number(m[1])); i.dataset.foto0 = id;
  const c = cartas.find(x => x.img === id); if (!c?.num) return false; const o = porNum.get(c.num)?.find(x => x.img && x.tipo === c.tipo && !sinFoto.has(x.img));
  if (!o && c.tipo) return false; repuestos.set(id, o ? k => deTienda(o.img, k) : k => `https://wsrv.nl/?url=en.onepiece-cardgame.com/images/cardlist/card/${c.num}.png&w=${k === 200 ? 200 : 480}&output=webp`); const s = repuestos.get(id)(t); i.src = i.crossOrigin ? s + (s.includes('?') ? '&c' : '?c') : s; return true;
}
// La imagen japonesa es la oficial, reducida por wsrv.nl; si fallara, se enseña la inglesa
const foto = (c, t) => c.jp ? `https://wsrv.nl/?url=www.onepiece-cardgame.com/images/cardlist/card/${c.jp}.png&w=${t === 200 ? 200 : 480}&output=webp` : fotoEn(c, t);
const img = (c, t) => c?.img ? `<img src="${esc(foto(c, t))}" alt="" loading="lazy"${c.jp ? ` onerror="this.onerror=null;this.src='${fotoEn(c, t)}'"` : ''}>` : '<span class="sin"></span>';
const datos = c => [c.num, c.idioma, etiqueta(c), nomSet(c.set, c.idioma)].filter(Boolean).map(esc).join(' · ');
// Debajo del nombre japonés, el inglés
const subtitulo = c => c.en && c.en !== c.nombre ? `<small class="una">${esc(c.en)}</small>` : '';
// En qué sobre (o mazo, o caja) sale una carta: { p: producto o null, t: por qué }
let dePack = new Map(), deQuien = null;
const elPack = k => { if (deQuien !== productos) { deQuien = productos; dePack = new Map(); } if (!dePack.has(k)) dePack.set(k, k ? sobreDePack(k, [...productos.values()]) : null); return dePack.get(k); };
function origen(c) {
  if (c.tipo === 'don' || !c.num) return null;
  if (c.ev?.grupo) return { p: null, t: c.ev.ev === 'demo' ? 'Venía en un mazo de demostración de los que se dan en las tiendas. Búscala suelta.' : c.ev.ev === 'jp' ? 'Es una promo repartida en Japón y no se sabe de qué pack es. Búscala suelta.' : c.ev.ev === 'asia' ? 'Es una promo repartida en Asia y no se sabe de qué pack es. Búscala suelta.' : 'Es un premio de torneo. Búscala suelta.' };
  if (c.ev) { const p = elPack(c.ev.pack); return { p, t: p ? 'Busca este sobre o pack:' : c.ev.pack ? `Se repartió en ${c.ev.pack}. No tenemos su sobre en Sellado: búscala suelta.` : 'Es un premio de eventos oficiales y no se sabe de qué pack: búscala suelta.' }; }
  if (c.set === 'Promos y especiales') return { p: null, t: 'Es una promo: no sale en los sobres normales y no se sabe de qué pack es. Búscala suelta.' };
  const s = c.set.split(':')[0], clave = `${s}|${c.idioma}`; if (!c.idioma) return null; elPack('');
  if (!dePack.has(clave)) { const l = [...productos.values()].filter(p => p.set === s && p.idioma === c.idioma && (p.clase === 's' ? / Booster$/.test(p.nombre) && !/Sleeved/.test(p.nombre) : p.clase === 'm' && !/Super PreRelease|Deck Pack|Deck Set/i.test(p.nombre))); dePack.set(clave, l.find(p => p.clase === 's') || l[0] || null); }
  const p = dePack.get(clave); return p && { p, t: p.clase === 'm' ? 'Viene en este mazo:' : c.tipo && c.tipo !== 'foil' ? 'Puede salir en este sobre, pero es difícil:' : 'Puede salir en este sobre:' };
}
const tiraProducto = p => p ? `<button class="tira-p" data-prod="${p.id}">${p.img ? `<img src="${fotoProducto(p.img, 200)}" alt="" loading="lazy">` : ico('caja')}<span><b>${esc(p.nombre)}</b><small>Ver el sobre y su precio</small></span><strong>${p.precio ? eur(p.precio) : 'Sin precio'}</strong></button>` : '';
const fila = (c, der, extra = '') => `<button class="carta" data-id="${c.id}">${img(c, 200)}<span class="t"><b>${esc(c.nombre)}</b>${subtitulo(c)}<small>${[c.num, etiqueta(c)].filter(Boolean).map(esc).join(' · ')}</small><small class="una">${[c.idioma, nomSet(c.set, c.idioma)].filter(Boolean).map(esc).join(' · ')}</small>${c.ev && elPack(c.ev.pack) ? `<small class="una">Sobre: ${esc(elPack(c.ev.pack).nombre)}</small>` : ''}${extra}</span><span class="p">${der}</span></button>`;
const signo = n => `<span class="${n < 0 ? 'baja' : 'sube'}">${n < 0 ? '' : '+'}${eur(n)}</span>`;

const pct = c => c?.precio && c.m7 ? (c.precio / c.m7 - 1) * 100 : null; // frente a la media de 7 días
const signoPct = p => p == null ? '' : `<span class="${p < 0 ? 'baja' : 'sube'}">${p < 0 ? '▼' : '▲'} ${Math.abs(p).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %</span>`;
// Dibuja una línea con [[fecha, valor], ...]
function curva(l, tono = 'oro') {
  const t = l.map(x => Date.parse(x[0])), v = l.map(x => x[1]), min = Math.min(...v), max = Math.max(...v), alto = max - min || 1;
  const p = l.map((_, i) => `${((t[i] - t[0]) / (t.at(-1) - t[0]) * 600).toFixed(1)},${(max === min ? 70 : 130 - (v[i] - min) / alto * 120).toFixed(1)}`), d = f => new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  return `<svg viewBox="0 0 600 140" preserveAspectRatio="none" role="img" aria-label="${esc(`De ${eur(v[0])} a ${eur(v.at(-1))}`)}"><polygon fill="url(#g-${tono})" points="0,140 ${p.join(' ')} 600,140"/><polyline points="${p.join(' ')}"/></svg>
    <p class="suave ejes"><span>${d(t[0])}</span><span>de ${eur(min)} a ${eur(max)}</span><span>${d(t.at(-1))}</span></p>`;
}
// El valor de cada día, en la moneda elegida: los de TCGplayer llevan una «u» delante y no se mezclan con los de Cardmarket
const valores = () => Object.entries(mis.hist).filter(([f]) => f[0] === 'u' === USD).map(([f, v]) => [f.replace('u', ''), v]);
function grafica() {
  const l = valores().sort(([a], [b]) => a < b ? -1 : 1).slice(-90);
  return l.length < 2 ? '<p class="suave">La gráfica de tu valor empieza hoy: verás la línea a partir de mañana.</p>' : curva(l);
}
// Precio de una carta día a día (lo guarda la tarea diaria desde el 27-12-2026)
async function historia(id) {
  const n = Math.abs(id), r = await fetch(`datos/hist${USD && porId.get(id)?.tcg ? '-usd' : ''}/${n % 100}.json`), tcg = USD && (porId.get(id) || productos.get(id))?.tcg; if (!r.ok) throw 0;
  const d = await r.json(); return (d.p[tcg ? id : n] || []).map((v, i) => [d.f[i], v / 100 * (tcg ? delCampo(1) : cambioU)]).filter(x => x[1]);
}
const valorDe = l => l.reduce((s, x) => s + (porId.get(x.id)?.precio || 0) * x.n, 0);
const LISTAS = { deseos: ['corazon', 'Deseos'], avisos: ['campana', 'Avisos'], cambios: ['cambio', 'Cambios'], sellado: ['caja', 'Sellado'], graduadas: ['medalla', 'Gradeadas'], ventas: ['venta', 'Ventas'] };
const cumplida = ([id, a]) => { const p = porId.get(Number(id))?.precio; return !!p && (a.d === 'b' ? p <= a.p : p >= a.p); };
const perdida = (x, extra = '') => `<div class="carta"><span class="sin"></span><span class="t"><b>${esc(x.nombre || x.id)}</b><small>Ya no está a la venta</small></span>${extra}</div>`;
// Clase y color de cada carta: están en los datos de los mazos, que se piden una vez
let datosM = null, pedidos = false; const usoFiltro = () => ({ esc, ico, llano: sinTildes, codigo: codigoSet, titulo: n => nomSet(n, idiomaPref), dato: n => datosM?.cartas[n] });
const pideDatos = luego => { if (pedidos) return; pedidos = true; mazos.datos().then(d => { if (d) { datosM = d; luego(); } else pedidos = false; }).catch(() => { pedidos = false; }); };
const filtroP = crearFiltro($('#filtro-p'), usoFiltro(), () => pintarPortafolio());
function pintarPortafolio() {
  const lista = LISTAS[vista] && vista;
  if (vista !== 'todos' && !lista && !mis.carteras.some(c => c.id === vista)) vista = 'todos';
  const extra = colector.total(), aparte = mis.sellado.length + mis.graduadas.length > 0, todas = mis.carteras.flatMap(c => c.cartas), chip = (id, n, v) => `<button data-cartera="${id}" aria-pressed="${vista === id}">${esc(n)}<small>${v}</small></button>`;
  $('#carteras').innerHTML = (mis.carteras.length > 1 || aparte ? chip('todos', 'Todos', eur(valorDe(todas) + extra)) : '') + mis.carteras.map(c => chip(c.id, c.nombre, eur(valorDe(c.cartas)))).join('') + `<button data-nueva>${ico('mas')}Nuevo</button>`;
  if (mis.carteras.length === 1 && !aparte && !lista) { vista = mis.carteras[0].id; $('#carteras').firstElementChild.setAttribute('aria-pressed', 'true'); }
  const hechas = Object.entries(mis.alertas).filter(cumplida).length, cuentas = { deseos: mis.deseos.length, avisos: Object.keys(mis.alertas).length, cambios: sobrantes().length, sellado: mis.sellado.length, graduadas: mis.graduadas.length, ventas: mis.ventas.length };
  $('#listas').innerHTML = Object.entries(LISTAS).map(([v, [i, t]]) => `<button data-cartera="${v}" aria-pressed="${vista === v}">${ico(i)}${t}<small>${v === 'avisos' && hechas ? `<b class="sube">${hechas} ✓</b>` : cuentas[v]}</small></button>`).join('');
  document.querySelector('nav [data-v=portafolio]').classList.toggle('punto', hechas > 0);
  $('#editar').hidden = vista === 'todos' || !!lista; $('#compartir').hidden = !!lista || !todas.length; $('#orden').hidden = $('#anadir').hidden = !!lista && lista !== 'deseos'; $('#grafica').hidden = !!lista; $('#vista-p').hidden = $('#filtro-p').hidden = !!lista;
  if (lista && lista !== 'deseos') { $('#grafica').innerHTML = ''; return { avisos: pintarAvisos, cambios: pintarCambios, sellado: colector.pintarSellado, graduadas: colector.pintarGraduadas, ventas: pintarVentas }[lista](); }
  const deseos = lista === 'deseos';
  $('#etiqueta').textContent = deseos ? 'Lo que costaría tu lista de deseos' : `Valor según ${TIENDA}`;
  $('#grafica').innerHTML = deseos ? '' : grafica();
  // La misma carta en varios portafolios o estados sale una sola vez
  const suma = new Map();
  for (const x of deseos ? mis.deseos.map((id, i) => ({ id, n: 1, pagado: null, alta: i, nombre: '', estado: '' })) : vista === 'todos' ? todas : cartera(vista).cartas) {
    const y = suma.get(x.id) || { id: x.id, nombre: x.nombre, n: 0, conPago: 0, coste: 0, alta: 0, estados: new Set() };
    y.n += x.n; y.alta = Math.max(y.alta, x.alta); if (x.estado) y.estados.add(x.estado); if (x.pagado != null) { y.conPago += x.n; y.coste += x.n * x.pagado; } suma.set(x.id, y);
  }
  const l = [...suma.values()].map(x => { const c = porId.get(x.id), p = c?.precio || 0; return { x, c, v: p * x.n, g: x.conPago ? p * x.conPago - x.coste : null }; });
  const con = l.filter(i => i.g != null), total = l.reduce((s, i) => s + i.v, 0), g = con.reduce((s, i) => s + i.g, 0), n = l.reduce((s, i) => s + i.x.n, 0);
  const todo = vista === 'todos' && aparte; $('#total').textContent = eur(total + (todo ? extra : 0));
  const s7 = l.filter(i => pct(i.c) != null).reduce((s, i) => s + (i.c.precio - i.c.m7) * i.x.n, 0);
  $('#resumen').innerHTML = `<span>${n} ${n === 1 ? 'carta' : 'cartas'}</span>` + (todo ? [['sellado', colector.sellado()], ['graduadas', colector.graduadas()]].filter(y => y[1]).map(([k, v]) => `<span>${eur(v)} en ${k === 'sellado' ? k : 'gradeadas'}</span>`).join('') : '') + (n ? `<span>${signo(s7)} en 7 días</span>` : '') + (con.length ? `<span>${signo(g)} sobre lo pagado</span>` : '');
  const o = $('#orden').value;
  l.sort((a, b) => o === 'sube' ? (pct(b.c) ?? -1e9) - (pct(a.c) ?? -1e9) : o === 'baja' ? (pct(a.c) ?? 1e9) - (pct(b.c) ?? 1e9) : o === 'nombre' ? (a.c?.nombre || '').localeCompare(b.c?.nombre || '') : o === 'reciente' ? b.x.alta - a.x.alta : o === 'ganancia' ? (b.g ?? -1e12) - (a.g ?? -1e12) : b.v - a.v);
  const enteras = l.length; filtroP.pon(l.map(i => i.c).filter(Boolean)); if (!$('#v-portafolio').hidden && l.length) setTimeout(() => pideDatos(() => pintarPortafolio()));
  if (filtroP.activo()) l.splice(0, l.length, ...l.filter(i => filtroP.pasa(i.c)));
  const nota = filtroP.activo() ? `<p class="suave f-nota" role="status">${l.length ? `${l.length} de ${enteras} cartas · ${eur(l.reduce((s, i) => s + i.v, 0))}` : 'Ninguna de tus cartas coincide. Prueba a quitar filtros.'}</p>` : '';
  const enCarpeta = !deseos && l.length > 0 && vistaP === 'carpeta', deEsta = vista === 'todos' ? null : cartera(vista); $('#vista-p').hidden = deseos || !enteras; for (const b of $('#vista-p').children) b.setAttribute('aria-pressed', b.dataset.vp === vistaP);
  if (enCarpeta) { $('#orden').hidden = !nota && colector.conOrden(deEsta); return colector.carpeta($('#lista'), deEsta, l.map(i => i.x.id), new Map(l.map(i => [i.x.id, i.x.n])), nota); }
  $('#lista').innerHTML = nota + (deseos && l.length ? `<div class="acc ancha"><button data-col="cm">${ico('compartir')}Lista para ${TIENDA}</button></div>` : '') + (l.map(({ x, c, v, g }) => c
    ? fila(c, `${c.precio ? eur(v) : 'Sin precio'}${pct(c) == null ? '' : `<br><small>${signoPct(pct(c))}</small>`}${g == null ? '' : `<br><small>${signo(g)}</small>`}`, x.n > 1 || x.estados.size ? `<small>${[x.n > 1 && `${x.n} × ${eur(c.precio)}`, [...x.estados].join(', ')].filter(Boolean).join(' · ')}</small>` : '')
    : perdida(x)).join('') || nota && ' ' || `<p class="suave">${deseos ? 'Abre cualquier carta y pulsa «La quiero» para apuntarla aquí.' : 'Aún no hay cartas aquí. Escanéalas o pulsa «Añadir carta» para buscarlas a mano.'}</p>`);
}

/* ---------- Sellado, gradeadas y archivador ---------- */
const colector = iniciarColector({ $, repon, esc, ico, eur, img, foto, fila, signo, datos, etiqueta, avisar, guardar, sinTildes, meter, nuevaCartera, leerEuros, ficha, mostrar, comunes, repinta: () => pintarPortafolio(), abrirCarta: id => abrirCarta(id), albumes: i => albumes(i), poseidas, mis: () => mis, carta: id => porId.get(id), cartas: () => cartas, versiones: n => porNum.get(n), producto: id => productos.get(id), pedirCuenta: () => pedirCuenta(), productos: () => [...productos.values()], idioma: () => idiomaPref, quien: libre, muro: () => muro('portafolio'), pagina: () => paginaOtra, cartasST: s => mazos.verST(s), hayST: s => !!copiasDe(s), historia: id => historia(id), curva: l => curva(l, 'ac') });

/* ---------- Avisos de precio ---------- */
function pintarAvisos() {
  const l = Object.entries(mis.alertas).sort((a, b) => cumplida(b) - cumplida(a)), n = l.filter(cumplida).length;
  $('#etiqueta').textContent = 'Avisos cumplidos'; $('#total').textContent = `${n} de ${l.length}`; $('#resumen').textContent = notis() ? 'También te llegan notificaciones a este dispositivo.' : 'Los precios se miran al abrir la app.';
  $('#lista').innerHTML = `<label class="rapido ancha"><span>Notificaciones en este dispositivo<small>Android con Chrome y CartDex instalada</small></span><input type="checkbox" role="switch" data-notis${notis() ? ' checked' : ''}></label>` + (l.map(([id, a]) => { const c = porId.get(Number(id)), t = `${a.d === 'b' ? 'Baja de' : 'Sube de'} ${eur(a.p)}`; return c ? fila(c, c.precio ? eur(c.precio) : 'Sin precio', `<small class="${cumplida([id, a]) ? 'sube' : ''}">${cumplida([id, a]) ? '✓ ' : ''}${t}</small>`) : perdida({ id }); }).join('')
    || '<p class="suave">Abre una carta y pulsa «Avisarme del precio» para poner tu primer aviso.</p>');
}
// Con la app cerrada, el servicio de avisos-sw.js mira los precios con esta copia de tus avisos
const NOTIS = 'op-notis', notis = () => localStorage.getItem(NOTIS) === '1' && globalThis.Notification?.permission === 'granted';
let copiado = '';
async function dejarAvisos() {
  if (!globalThis.caches || !porId.size) return; const l = notis() ? Object.entries(mis.alertas).map(([id, a]) => ({ id: Number(id), d: a.d, p: a.p, n: porId.get(Number(id))?.nombre || 'Una carta' })) : [], vistos = l.filter(a => cumplida([a.id, a])).map(a => a.id + a.d + a.p), t = JSON.stringify({ l, vistos, usd: USD, en: document.documentElement.lang === 'en' });
  if (t === copiado) return; copiado = t; try { const k = await caches.open('op-avisos'); l.length ? await k.put('./_avisos', new Response(t)) : await k.delete('./_avisos'); } catch { /* incógnito */ }
}
async function ponerNotis(si) {
  const fin = t => { pintarPortafolio(); dejarAvisos(); if (t) avisar(t); };
  const reg = await navigator.serviceWorker?.getRegistration(); if (!si) { localStorage.removeItem(NOTIS); reg?.periodicSync?.unregister('precios').catch(() => {}); return fin('Notificaciones quitadas'); }
  const no = m => { fin(); ficha.innerHTML = `<div class="cab"><h2>Notificaciones</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div><p>${m}</p><p class="suave">Mientras tanto, los avisos cumplidos los verás al abrir CartDex.</p>`; ficha.onclick = comunes; mostrar(); };
  if (!reg || !('periodicSync' in reg) || !globalThis.Notification) return no('Este navegador no puede mirar los precios con la app cerrada. Funciona en <b>Android con Chrome</b>, y también en Chrome o Edge de ordenador, con CartDex instalada. En iPhone y en Firefox no se puede.');
  if (await Notification.requestPermission() !== 'granted') return no('Las notificaciones están bloqueadas. Permítelas en los ajustes de esta página del navegador y vuelve a activarlas.');
  try { await reg.periodicSync.register('precios', { minInterval: 12 * 36e5 }); } catch { return no('Falta <b>instalar CartDex</b>: en el menú ⋮ de Chrome, pulsa «Añadir a pantalla de inicio» o «Instalar». Ábrela desde su icono y activa esto otra vez. Si ya la tienes instalada, úsala unos días y prueba de nuevo: Chrome solo lo permite en apps que se usan.'); }
  localStorage.setItem(NOTIS, '1'); fin('Notificaciones activadas');
}

/* ---------- Ventas ---------- */
function pintarVentas() {
  const l = [...mis.ventas].sort((a, b) => b.fecha - a.fecha), con = l.filter(v => v.pagado != null), g = con.reduce((s, v) => s + (v.precio - v.pagado) * v.n, 0);
  $('#etiqueta').textContent = 'Total vendido'; $('#total').textContent = eur(l.reduce((s, v) => s + v.precio * v.n, 0));
  $('#resumen').innerHTML = !l.length ? '' : con.length ? `<span>Ganancia real: ${signo(g)}</span>${con.length < l.length ? ' (sin contar las que no tienen lo pagado)' : ''}` : 'Apunta lo que pagaste por tus cartas para ver la ganancia.';
  $('#lista').innerHTML = l.map(v => { const c = porId.get(v.id), extra = `<small>${v.n} × ${eur(v.precio)}${v.estado ? ' · ' + v.estado : ''} · ${new Date(v.fecha).toLocaleDateString('es-ES')}</small>`;
    return `<div class="con">${c ? fila(c, `${eur(v.precio * v.n)}${v.pagado == null ? '' : `<br><small>${signo((v.precio - v.pagado) * v.n)}</small>`}`, extra) : perdida(v, eur(v.precio * v.n))}<button data-anular="${v.v}" aria-label="${esc(`Anular la venta de ${v.nombre}`)}">Anular</button></div>`; }).join('')
    || '<p class="suave">Abre una carta de tu portafolio y pulsa «Vender» para apuntar una venta.</p>';
}
function formVenta(k, x, c) {
  ficha.innerHTML = `<div class="cab"><h2>Vender ${esc(c.nombre)}<small class="suave">${datos(c)}${x.estado ? ' · ' + x.estado : ''}</small></h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>
    <form><div class="campos"><label>Cantidad (tienes ${x.n})<input name="n" type="number" inputmode="numeric" min="1" max="${x.n}" step="1" required value="1"></label>
    <label>Precio por carta (${SIGNO})<input name="precio" inputmode="decimal" required value="${c.precio ? alCampo(c.precio) : ''}"></label></div>
    <p class="suave">Pon lo que recibes de verdad, ya quitadas comisiones y envío.${x.pagado == null ? ' No apuntaste lo que pagaste, así que no se podrá calcular la ganancia.' : ` Pagaste ${eur(x.pagado)} por carta.`}</p>
    <div class="acc"><button class="pri">Apuntar venta</button><button type="button" data-atras>Volver</button></div></form>`;
  const f = ficha.querySelector('form');
  ficha.onclick = e => { if (e.target.closest('[data-atras]')) return abrirCarta(c.id, k.id, x.estado); comunes(e); };
  f.onsubmit = e => {
    e.preventDefault(); const p = leerEuros(f.precio), n = Number(f.n.value); if (p === undefined) return;
    mis.ventas.push({ v: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), id: c.id, n, precio: p ?? 0, pagado: x.pagado, fecha: Date.now(), nombre: c.nombre, estado: x.estado, k: k.id });
    if (n >= x.n) k.cartas = k.cartas.filter(m => m !== x); else x.n -= n;
    ficha.close(); guardar(`Venta apuntada: ${c.nombre}`);
  };
  mostrar();
}
// Número escrito a la española: null si está vacío, undefined (y lo señala) si no vale
function leerEuros(campo) {
  // El último punto o coma es el de los decimales: vale 1.250,50 y también 1,250.50
  const t = campo.value.trim().replace(/[€$\s]|US/gi, ''), i = Math.max(t.lastIndexOf(','), t.lastIndexOf('.')), p = t ? Number(i < 0 ? t : t.slice(0, i).replace(/[.,]/g, '') + '.' + t.slice(i + 1)) : null;
  if (p === null) return p; if (p >= 0 && Number.isFinite(p)) return delCampo(p);
  campo.setCustomValidity('Escribe un precio, por ejemplo 3,50'); campo.reportValidity(); campo.oninput = () => campo.setCustomValidity('');
}

/* ---------- Repetidas y cambios ---------- */
const fuera = new Set(); // desmarcadas en esta visita
function sobrantes() { const m = new Map(); for (const x of mis.carteras.flatMap(c => c.cartas)) m.set(x.id, (m.get(x.id) || 0) + x.n); return [...m].filter(([id, n]) => n > 1 && porId.has(id)).map(([id, n]) => [id, n - 1]); }
const aCompartir = () => ({ t: sobrantes().filter(([id]) => !fuera.has('t' + id)), b: mis.deseos.filter(id => porId.has(id) && !fuera.has('b' + id)).map(id => [id, 1]) });
const suValor = l => l.reduce((s, [id, n]) => s + (porId.get(id)?.precio || 0) * n, 0);
function pintarCambios() {
  const t = sobrantes(), b = mis.deseos.filter(id => porId.has(id)).map(id => [id, 1]), s = aCompartir();
  $('#etiqueta').textContent = 'Valor de tus repetidas'; $('#total').textContent = eur(suValor(t)); $('#resumen').textContent = 'Te quedas una de cada y el resto sale como repetida. Desmarca lo que no quieras enseñar.';
  const parte = (l, k) => l.map(([id, n]) => { const c = porId.get(id); return `<div class="con"><input type="checkbox" data-marca="${k + id}" ${fuera.has(k + id) ? '' : 'checked'} aria-label="${esc(`Compartir ${c.nombre}`)}">${fila(c, c.precio ? eur(c.precio) : 'Sin precio', n > 1 ? `<small>${n} repetidas</small>` : '')}</div>`; }).join('');
  $('#lista').innerHTML = `<div class="acc ancha"><button class="pri" data-compartir="enlace" ${s.t.length + s.b.length ? '' : 'disabled'}>Compartir enlace</button><button data-compartir="imagen" ${s.t.length + s.b.length ? '' : 'disabled'}>Compartir imagen</button></div>
    <h2 class="ancha">Me sobran</h2>${parte(t, 't') || '<p class="suave">No tienes cartas repetidas.</p>'}<h2 class="ancha">Busco</h2>${parte(b, 'b') || '<p class="suave">Se llena con tu lista de deseos.</p>'}`;
}
const enlaceLista = ({ t, b }) => `${location.origin}${location.pathname}#lista=${[t, b].map(l => l.slice(0, 300).map(([id, n]) => `${id}.${n}`).join('_')).join('~')}`;
const leerLista = h => h.slice(7).split('~').slice(0, 2).map(p => p.split('_').map(x => x.match(/^(-?\d{1,9})\.(\d{1,4})$/)).filter(Boolean).map(m => [Number(m[1]), Number(m[2])]).filter(([id]) => porId.has(id)).slice(0, 300));
async function compartir(como) {
  const s = aCompartir();
  try {
    if (como === 'enlace') {
      const url = enlaceLista(s);
      if (navigator.share) return await navigator.share({ title: 'Mis cartas para cambiar', text: 'Esto es lo que me sobra y lo que busco:', url });
      await navigator.clipboard.writeText(url); return avisar('Enlace copiado');
    }
    avisar('Preparando la imagen…'); const b = await imagenLista(s), f = new File([b], 'cartdex-cambios.png', { type: 'image/png' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); avisar('Imagen guardada');
  } catch (e) { if (e.name !== 'AbortError') avisar('No se ha podido compartir'); }
}
async function imagenLista({ t, b }) {
  const MAX = 20, COL = 5, W = 1080, M = 40, w = (W - M * 2 - 16 * (COL - 1)) / COL, h = w * 88 / 63, alto = h + 74, partes = [['Me sobran', t], ['Busco', b]].filter(p => p[1].length);
  const filas = l => Math.ceil(Math.min(l.length, MAX) / COL), z = document.createElement('canvas'), g = z.getContext('2d');
  z.width = W; z.height = 130 + partes.reduce((s, [, l]) => s + 80 + filas(l) * alto + (l.length > MAX ? 40 : 0), 0) + 60;
  g.fillStyle = '#0d1b2a'; g.fillRect(0, 0, W, z.height); g.textBaseline = 'top';
  const letra = (txt, x, y, f, c, max) => { g.font = `${f} system-ui,sans-serif`; g.fillStyle = c; if (max) while (g.measureText(txt).width > max && txt.length > 2) txt = txt.replace(/.…?$/u, '…'); g.fillText(txt, x, y); return g.measureText(txt).width; };
  const an = letra('Cart', M, 38, '700 52px', '#f4ead5'); letra('Dex', M + an, 38, '700 52px', '#f2b632');
  const carga = c => new Promise(r => { if (!c.img) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => { if (!repon(i)) r(null); }; setTimeout(() => r(null), 12000); i.src = foto(c, 400) + (c.jp ? '&c' : '?c'); });
  let y = 130;
  for (const [titulo, l] of partes) {
    letra(`${titulo} (${l.reduce((s, x) => s + x[1], 0)})`, M, y + 14, '700 36px', '#f2b632'); y += 80;
    const v = l.slice(0, MAX), fotos = await Promise.all(v.map(([id]) => carga(porId.get(id))));
    v.forEach(([id, n], i) => {
      const c = porId.get(id), x = M + i % COL * (w + 16), yy = y + Math.floor(i / COL) * alto;
      g.fillStyle = '#16283b'; g.fillRect(x, yy, w, h); if (fotos[i]) g.drawImage(fotos[i], x, yy, w, h); else letra(c.nombre, x + 10, yy + 20, '600 22px', '#f4ead5', w - 20);
      if (n > 1) { g.fillStyle = '#f2b632'; g.fillRect(x + w - 58, yy + h - 44, 50, 36); letra('×' + n, x + w - 50, yy + h - 40, '700 26px', '#1a1405', 40); }
      letra(c.num || c.nombre.replace('DON!! ', ''), x, yy + h + 6, '700 22px', '#f4ead5', w); letra([ACABADO[c.ac], c.precio && eur(c.precio)].filter(Boolean).join(' · '), x, yy + h + 34, '400 20px', '#a9b8c6', w);
    });
    y += filas(l) * alto; if (l.length > MAX) { letra(`…y ${l.length - MAX} cartas más`, M, y, '400 24px', '#a9b8c6'); y += 40; }
  }
  letra(`Precios de ${TIENDA} · ${location.host}`, M, z.height - 46, '400 22px', '#a9b8c6');
  return new Promise((r, x) => z.toBlob(o => o ? r(o) : x(new Error('imagen')), 'image/png'));
}
// Lista que alguien te ha pasado por enlace
function verLista() {
  if (!location.hash.startsWith('#lista=') || !porId.size) return false;
  const [t = [], b = []] = leerLista(location.hash); history.replaceState(null, '', location.pathname);
  if (!t.length && !b.length) { avisar('Esa lista está vacía o no se puede leer'); return true; }
  const quiero = new Set(mis.deseos), sobra = new Set(sobrantes().map(x => x[0])), casan = t.filter(x => quiero.has(x[0])).length + b.filter(x => sobra.has(x[0])).length;
  const parte = (l, si, txt) => l.map(([id, n]) => { const c = porId.get(id); return fila(c, c.precio ? eur(c.precio) : 'Sin precio', (n > 1 ? `<small>${n} disponibles</small>` : '') + (si.has(id) ? `<small class="sube">✓ ${txt}</small>` : '')); }).join('') || '<p class="suave">Nada por ahora.</p>';
  ficha.innerHTML = `<div class="cab"><h2>Lista para cambiar</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>${casan ? `<p class="sube">Coincidís en ${casan} ${casan === 1 ? 'carta' : 'cartas'}.</p>` : ''}<h3>Le sobran</h3>${parte(t, quiero, 'La buscas')}<h3>Busca</h3>${parte(b, sobra, 'Te sobra')}`;
  ficha.onclick = comunes; mostrar(); return true;
}
// Portafolio en un enlace: las cartas van dentro de la dirección, detrás de #, y no pasan por ningún servidor
async function compartirCartera() {
  const k = vista === 'todos' ? null : cartera(vista), suma = new Map(); for (const x of k ? k.cartas : mis.carteras.flatMap(c => c.cartas)) { const q = x.id + '|' + x.estado; suma.set(q, [x.id, (suma.get(q)?.[1] || 0) + x.n, x.estado]); }
  if (!suma.size) return avisar('Este portafolio está vacío');
  let url; try { url = `${location.origin}${location.pathname}#cartera=${await empaquetar(k ? k.nombre : 'Mi portafolio', [...suma.values()])}`; } catch { return avisar('Este navegador no permite crear el enlace'); }
  ficha.innerHTML = `<div class="cab"><h2>Compartir ${k ? `«${esc(k.nombre)}»` : 'tu portafolio'}</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div><p>Quien abra el enlace verá tus cartas, cuántas tienes, su estado y lo que valen ese día. No puede cambiar nada ni ve lo que pagaste.</p>
    <p class="suave">Es una foto de hoy: si añades cartas, crea otro enlace.${url.length > 4000 ? ' Tienes muchas cartas y el enlace es largo: algunas apps pueden cortarlo.' : ''}</p><div class="acc"><button class="pri" data-ir>${navigator.share ? 'Compartir enlace' : 'Copiar enlace'}</button><button data-postal>${ico('imagen')}Imagen para redes</button>${vistaP === 'carpeta' ? '<button data-cl>Enlace a la carpeta</button><button data-ci>Imagen de esta página</button>' : ''}</div>`;
  ficha.onclick = async e => { if (e.target.closest('[data-postal]')) return postalValor(k); const nom = k ? k.nombre : 'Mi portafolio'; if (e.target.closest('[data-cl]')) { ficha.close(); return colector.enlaceCarpeta(nom); } if (e.target.closest('[data-ci]')) { ficha.close(); return colector.imagenCarpeta(nom); } if (!e.target.closest('[data-ir]')) return comunes(e); try { if (navigator.share) await navigator.share({ title: 'Mi portafolio en CartDex', url }); else { await navigator.clipboard.writeText(url); avisar('Enlace copiado'); } ficha.close(); } catch (x) { if (x.name !== 'AbortError') prompt('Copia el enlace:', url); } };
  mostrar();
}
async function verCartera() {
  if (!location.hash.startsWith('#cartera=') || !porId.size) return false; const h = location.hash.slice(9); history.replaceState(null, '', location.pathname);
  let d; try { d = await desempaquetar(h); } catch { avisar('Ese enlace está cortado o no se puede leer'); return true; }
  const l = d.l.filter(x => porId.has(x[0])).map(([id, n, e]) => ({ c: porId.get(id), n, e: Object.hasOwn(ESTADOS, e) ? e : '' })).sort((a, b) => (b.c.precio || 0) * b.n - (a.c.precio || 0) * a.n), total = l.reduce((s, x) => s + (x.c.precio || 0) * x.n, 0), n = l.reduce((s, x) => s + x.n, 0), VER = 200;
  if (!l.length) { avisar('Ese portafolio está vacío'); return true; }
  const quiero = new Set(mis.deseos), filas = q => q.map(x => fila(x.c, x.c.precio ? eur(x.c.precio * x.n) : 'Sin precio', `<small>${[x.n > 1 && `${x.n} copias`, x.e].filter(Boolean).join(' · ')}</small>${quiero.has(x.c.id) ? '<small class="sube">✓ La buscas</small>' : ''}`)).join('');
  ficha.innerHTML = `<div class="cab"><h2>${esc(d.nombre || 'Portafolio')}<small class="suave">Portafolio compartido · solo lectura</small></h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>
    <div class="panel"><p class="datos"><span><b>${eur(total)}</b>valor hoy</span><span><b>${n}</b>cartas</span><span><b>${l.length}</b>distintas</span></p></div><p class="suave">${d.f ? `Cartas del ${new Date(d.f + 'T12:00').toLocaleDateString('es-ES', { dateStyle: 'long' })}. ` : ''}Precios de Cardmarket de hoy.</p>
    <div class="filtro" hidden></div><p class="suave f-nota" role="status" hidden></p><div data-lista></div><div class="acc" hidden><button data-resto>Ver más cartas</button></div>`;
  let tope = VER; const caja = ficha.querySelector('.filtro'), ver = () => { if (!caja.isConnected) return; F.pon(l.map(x => x.c)); const q = l.filter(x => F.pasa(x.c)), nt = ficha.querySelector('.f-nota'); nt.hidden = !F.activo(); nt.textContent = q.length ? `${q.length} de ${l.length} cartas · ${eur(q.reduce((s, x) => s + (x.c.precio || 0) * x.n, 0))}` : 'Ninguna de sus cartas coincide. Prueba a quitar filtros.'; ficha.querySelector('[data-lista]').innerHTML = filas(q.slice(0, tope)); ficha.querySelector('[data-resto]').parentElement.hidden = q.length <= tope; }, F = crearFiltro(caja, usoFiltro(), ver);
  ver(); if (!datosM) mazos.datos().then(d => { if (d) { datosM = d; ver(); } }).catch(() => {});
  ficha.onclick = e => { const r = e.target.closest('[data-resto]'); if (r) { tope = 1e5; return ver(); } if (caja.contains(e.target)) return; comunes(e); }; mostrar(); return true;
}
addEventListener('hashchange', verLista); addEventListener('hashchange', verCartera); addEventListener('hashchange', () => { if (porId.size) colector.verArchivador(); });
function formCartera(c) {
  ficha.innerHTML = `<div class="cab"><h2>${c ? 'Editar portafolio' : 'Nuevo portafolio'}</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>
    <form><div class="campos una"><label>Nombre<input name="nombre" maxlength="40" required autocomplete="off" placeholder="Por ejemplo: Para vender" value="${esc(c?.nombre || '')}"></label></div>
    <div class="acc"><button class="pri">${c ? 'Guardar nombre' : 'Crear portafolio'}</button>${c && mis.carteras.length > 1 ? '<button type="button" data-borrar>Eliminar</button>' : ''}</div></form>`;
  ficha.onclick = e => {
    if (e.target.closest('[data-borrar]')) {
      if (confirm(`¿Eliminar «${c.nombre}» y sus ${c.cartas.length} cartas distintas?`)) { mis.carteras = mis.carteras.filter(x => x !== c); mis.archivos = mis.archivos.filter(y => y.a !== c.id); vista = 'todos'; ficha.close(); guardar(`«${c.nombre}» eliminado`); }
      return;
    }
    comunes(e);
  };
  ficha.querySelector('form').onsubmit = e => {
    e.preventDefault(); const n = e.target.nombre.value.trim(); if (!n) return;
    if (c) c.nombre = n; else { const x = nuevaCartera(n); mis.carteras.push(x); vista = ultima = x.id; }
    guardar(); ficha.close();
  };
  mostrar(); ficha.querySelector('input').focus();
}

/* ---------- Colección (álbum) ---------- */
let altura = 0; // dónde estabas en la lista antes de abrir una colección
let abierta = null, filtro = 'todas', parte = 'base', modo = 'sets', tipoVisto = '', acab = '';
const TIPOS = { super: 'Super Alt Art', manga: 'Manga', oro: 'Gold y Silver', sp: 'SP', tr: 'Treasure Rare', wanted: 'Wanted', lider: 'Líderes Alt Art', alt: 'Alt Art', foil: 'Foil', otras: 'Otras versiones' };
const clase = n => /^OP\d/.test(n) ? 0 : /^(EB|PRB)\d/.test(n) ? 1 : /^(ST|SD|LT)\d/.test(n) ? 2 : 3;
const esEvento = n => /Release Event|Pre-?Release/i.test(n);
function albumes(idioma) {
  const m = new Map();
  // Las promos no dicen de qué colección o idioma son: se agrupan por su código y salen en los dos idiomas
  const donde = c => c.ev ? 'ev-' + c.ev.ev : c.set !== 'Promos y especiales' ? c.set : c.num.startsWith('P-') ? 'Promos P (P-001, P-002…)' : 'Promos sin pack confirmado';
  for (const c of cartas) if ((c.idioma === idioma || !c.idioma) && c.num) { const s = donde(c); if (!m.has(s)) m.set(s, []); m.get(s).push(c); }
  return [...m].map(([nombre, l]) => nombre.startsWith('ev-') ? deEvento(nombre, l) : separar({ nombre, titulo: nomSet(nombre, idioma), l, k: nombre.startsWith('Promos') ? 4 : esEvento(nombre) ? 3 : clase(nombre) })).sort((a, b) => a.k - b.k || a.k === 3 && puesto(a.nombre) - puesto(b.nombre) || b.nombre.localeCompare(a.nombre, 'es', { numeric: true }));
}
// Un evento junta las cartas con su sello aunque sean de varias colecciones; cada una es un hueco, y dentro van por pack
const puesto = n => { const i = Object.keys(EVENTOS).indexOf(n.slice(3)); return i < 0 ? -1 : i; };
function deEvento(nombre, l) {
  const packs = new Map(), nueva = q => Math.max(...q.map(c => Math.abs(c.id)));
  for (const c of l) packs.set(c.ev.pack, [...(packs.get(c.ev.pack) || []), c]);
  const p = [...packs].sort((a, b) => !a[0] - !b[0] || nueva(b[1]) - nueva(a[1])).map(([t, q]) => [t || 'Pack sin confirmar', q.sort((x, y) => x.num.localeCompare(y.num) || Math.abs(x.id) - Math.abs(y.id)).map(c => [c])]);
  return { nombre, titulo: nombreEvento(nombre.slice(3)), l, k: 3, esp: [], packs: p, base: p.flatMap(x => x[1]) };
}
// base = un hueco por número (vale cualquier versión); esp = cada carta especial es un hueco propio
function separar(a) {
  const m = new Map(), cuenta = {}; a.esp = [];
  for (const c of a.l) { const p = c.num.split('-')[0]; cuenta[p] = (cuenta[p] || 0) + 1; }
  for (const c of [...a.l].sort((x, y) => Math.abs(x.id) - Math.abs(y.id) || y.id - x.id)) {
    // En los sobres, las cartas con código de otro set son reimpresiones especiales (los PRB lo son enteros)
    if (a.k > 1 || a.nombre.startsWith('PRB') || cuenta[c.num.split('-')[0]] / a.l.length > .15) m.set(c.num, [...(m.get(c.num) || []), c]); else a.esp.push([c]);
  }
  a.base = [...m].sort(([x], [y]) => x.localeCompare(y)).map(([, l]) => {
    const normal = l.find(c => !c.tipo) || l[0]; a.esp.push(...l.filter(c => c !== normal).map(c => [c])); return [normal, ...l.filter(c => c !== normal)];
  });
  a.esp.sort(([x], [y]) => x.num.localeCompare(y.num) || x.id - y.id);
  return a;
}
const tipoDe = c => c.tipo || 'otras';
const progreso = (h, tengo) => h.filter(l => l.some(c => tengo.has(c.id))).length;
const van = (h, tengo, sep) => libre() ? `${progreso(h, tengo)}${sep}${h.length}` : String(h.length);
const barra = (n, t) => `<span class="barra"><i style="width:${t ? n / t * 100 : 0}%"></i></span>`;
const pulsa = (attr, l, act) => `<div class="idioma">${l.map(([v, t]) => `<button data-${attr}="${v}" aria-pressed="${act === v}">${t}</button>`).join('')}</div>`;
// «OP18: The Dominance of God» -> código grande y nombre
const partir = t => t.match(/^([A-Z]{2,4}\d*(?:-[A-Z]{2,3}\d+)?):\s*(.+)/)?.slice(1) || ['', t];
const rotulo = (t, e) => { const [cod, n] = partir(t); return `${cod ? `<em>${esc(cod)}</em>` : ''}<${e}>${esc(n)}</${e}>`; };
// Portada: la carta más valiosa que tenga imagen segura
const portada = l => { const c = l.reduce((m, x) => x.img && (!m || x.seguro - m.seguro || x.precio - m.precio) > 0 ? x : m, null); return c ? img(c, 400).replace('<img', '<img class="arte"') : ''; };
// El sobre (o la caja, en los ST) de cada colección
const sobreDe = n => { const s = codigoSet(n); if (!s || clase(n) > 2 || esEvento(n)) return ''; const u = fotoSobre(s) || (/^PRB/.test(s) ? deTienda(FOTO_SET[s + ' s'], 400) : /^ST/.test(s) && colector.cajaST(s) ? deTienda(colector.cajaST(s), 200) : ''); return u ? `<img class="sobre-c${/^ST/.test(s) ? ' caja-c' : ''}" src="${u}" alt="" loading="lazy" onerror="this.remove()">` : ''; };
const lineaSet = (attr, v, t, h, tengo, extra = '', cartasSet = h.flat()) => { const n = progreso(h, tengo); return `<button class="set" data-${attr}="${esc(v)}">${portada(cartasSet)}${attr === 'set' ? sobreDe(v) : ''}<span class="n">${rotulo(t, 'b')}</span><span><span class="pie"><span class="${n === h.length ? 'hecha' : ''}">${n} / ${h.length}${n === h.length ? ' · ¡Completa!' : ''}</span><span>${extra}</span></span>${barra(n, h.length)}</span></button>`; };
// El sello de la carta de verdad es muy pequeño: se repite encima de la foto para distinguirla de la normal
const sello = c => c.ev ? `<i class="sello-ev">${esc(c.ev.sello)}</i>` : '';
function cromo(l, tengo, especial) {
  const mia = l.find(c => tengo.has(c.id)), c = mia || l[0], u = l.reduce((s, x) => s + enCartera(x.id), 0);
  return `<button data-id="${c.id}" class="${mia ? '' : 'falta'}" aria-label="${esc(`${c.num} ${c.nombre} ${etiqueta(c)}, ${mia ? 'la tienes' : 'te falta'}`)}"><span class="cromo">${c.img ? img(c, 200) : `<span class="vacia">${esc(c.nombre)}</span>`}${sello(c)}${u > 1 ? `<em>×${u}</em>` : ''}${'FG'.includes(c.ac || '-') ? `<u>${ACABADO[c.ac]}</u>` : ''}</span><b>${c.precio ? eur(c.precio) : 'Sin precio'}</b><small>${esc(c.num || c.nombre.replace('DON!! ', ''))}</small>${especial ? `<small>${esc(etiqueta(c) || (c.tipo === 'don' ? 'Sin confirmar' : 'Especial'))}</small>` : ''}</button>`;
}
const estrella = nombre => { const si = mis.favs.includes(nombre); return `<button class="fav" data-privado data-fav="${esc(nombre)}" aria-pressed="${si}" aria-label="${esc(si ? `Quitar ${nombre} de favoritas` : `Añadir ${nombre} a favoritas`)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1 6.4 20.2l1.2-6.3L3 9.6l6.3-.8z"/></svg></button>`; };
// Categorías plegadas (se recuerdan en este dispositivo)
const PLEGADAS = 'op-plegadas', plegadas = new Set((() => { try { return JSON.parse(localStorage.getItem(PLEGADAS)) || []; } catch { return []; } })());
const titular = (e, clave, t, nota) => `<${e} class="plegable"><button data-plegar="${esc(clave)}" aria-expanded="${!plegadas.has(clave)}"><span>${esc(t)} <small>${nota}</small></span>${ico('abajo')}</button></${e}>`;
const plegarTodo = claves => claves.length > 1 ? `<button class="llano todas" data-plegar-todas="${esc(JSON.stringify(claves))}">${claves.every(c => plegadas.has(c)) ? 'Desplegar todo' : 'Plegar todo'}</button>` : '';
const GRUPOS = ['Sobres', 'Extra y Premium', 'Mazos', 'Eventos', 'Promos sin evento confirmado'];
// «op 18», «OP-18» y «op18» encuentran lo mismo; también vale el grupo («mazos»)
function coincide(a, texto) {
  const p = sinTildes(texto), junto = s => s.replace(/ /g, ''), n = sinTildes(a.nombre), todo = `${n} ${sinTildes(a.titulo)} ${sinTildes(GRUPOS[a.k])} ${a.packs ? sinTildes(a.packs.map(x => x[0]).join(' ')) : ''}`;
  return p.split(' ').every(x => todo.includes(x)) || junto(n).includes(junto(p));
}
const categorias = (l, act) => `<div class="tipos">${l.map(([v, t, h, tengo]) => `<button data-tipo="${esc(v)}" aria-pressed="${act === v}">${esc(t)} <small>${van(h, tengo, '/')}</small></button>`).join('')}</div>`;
let faltanCM = [[], false];
// Pantalla de detalle: grupos = [[título, huecos], ...]
// Imágenes para redes: lo que vale la colección o lo que se lleva de un set, con las cartas más valiosas que se tienen
// Una carta con su precio de hoy, para mandarla por WhatsApp o ponerla en una historia
function postalCarta(c) {
  const dia = new Date(fecha.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
  postal.abrir({ antes: c.nombre, grande: c.precio ? eur(c.precio) : c.num || 'Sin precio', debajo: [c.precio && c.num, etiqueta(c), c.precio && `${TIENDA}, ${dia}`].filter(Boolean).join(' · '), cartas: [c], ...(c.num && { enlace: `${location.origin}${location.pathname}#carta=${c.num}` }) });
}
function postalValor(k) {
  const l = k ? k.cartas : mis.carteras.flatMap(c => c.cartas), n = l.reduce((s, y) => s + y.n, 0), top = [...new Set(l.map(y => y.id))].map(i => porId.get(i)).filter(c => c?.img).sort((a, b) => (b.precio || 0) - (a.precio || 0));
  postal.abrir({ antes: k ? k.nombre : 'Mi colección vale', grande: eur(valorDe(l) + (k ? 0 : colector.total())), debajo: `${n} ${n === 1 ? 'carta' : 'cartas'} de One Piece`, cartas: top, aviso: 'Quien vea la imagen sabrá cuánto vale tu colección. Piénsalo antes de publicarla en abierto.' });
}
function postalSet(nombre) {
  const a = albumes(idiomaPref).find(y => y.nombre === nombre); if (!a) return; const t = poseidas(), n = progreso(a.base, t), [cod, nom] = partir(a.titulo), top = a.l.filter(c => t.has(c.id) && c.img).sort((p, q) => (q.precio || 0) - (p.precio || 0));
  postal.abrir({ antes: n === a.base.length ? 'He completado' : 'Voy a por', grande: cod || nom, debajo: cod ? `${nom} · ${n} de ${a.base.length}` : `${n} de ${a.base.length} cartas`, parte: n / a.base.length, cartas: top });
}
let masCol = false; document.addEventListener('toggle', e => { if (e.target.matches?.('.mas-c')) masCol = e.target.open; }, true);
function detalle(titulo, grupos, tengo, especial, cabecera = '', extra = '', arte = null, meta = '') {
  // Acabados que hay en lo que se está viendo; se puede ver solo uno
  const hay = [['N', 'Normal'], ['F', 'Foil'], ['G', 'Gold'], ['', 'Sin confirmar']].map(([a, t]) => [a || '?', t, grupos.flatMap(g => g[1]).filter(l => l[0].ac === a)]).filter(x => x[2].length);
  const act = hay.some(x => x[0] === acab) ? acab : '';
  const acabados = hay.length < 2 ? '' : `<div class="tipos">${[['', 'Todos los acabados', grupos.flatMap(g => g[1])], ...hay].map(([v, t, l]) => `<button data-acab="${v}" aria-pressed="${act === v}">${t} <small>${l.length}</small></button>`).join('')}</div>`;
  if (act) grupos = grupos.map(([t, l]) => [t, l.filter(x => (x[0].ac || '?') === act)]);
  if (!libre()) filtro = 'todas';
  const h = grupos.flatMap(g => g[1]), tiene = l => l.some(c => tengo.has(c.id)), n = h.filter(tiene).length;
  faltanCM = [h.filter(l => !tiene(l)).map(l => [1, l[0].id]), !!especial];
  const coste = h.filter(l => !tiene(l)).reduce((s, l) => { const p = l.map(c => c.precio).filter(Boolean); return s + (p.length ? Math.min(...p) : 0); }, 0);
  const ver = grupos.map(([t, l]) => [t, l, l.filter(x => filtro === 'todas' || tiene(x) === (filtro === 'tengo'))]).filter(g => g[2].length);
  // Lo que se usa de vez en cuando va plegado, para que las cartas queden cerca
  const opc = [libre() && n < h.length && `<button data-cm>${ico('compartir')}Lo que me falta, para ${TIENDA}</button>`, libre() && n < h.length && meta && `<button data-meta="${esc(meta)}">${ico('ok')}${metas.es(meta) ? 'Ver mi objetivo' : 'Ponerla como objetivo'}</button>`,
    libre() && meta && n && `<button data-postal-set="${esc(meta)}">${ico('imagen')}Imagen para compartir</button>`, meta && `<button data-enlace>${ico('compartir')}Enviar enlace de esta colección</button>`].filter(Boolean).join('');
  const dentroMas = acabados + (opc ? `<div class="acc varias">${opc}</div>` : '');
  return `<div class="portada${arte === null ? ' lisa' : ''}">${arte === null ? '' : `${arte}<div class="sup"><button class="redondo" data-volver aria-label="Volver">${ico('volver')}</button>${pulsa('idioma', [['EN', 'Inglés'], ['JP', 'Japonés']], idiomaPref)}${extra || '<span class="redondo"></span>'}</div>${meta ? sobreDe(meta) : ''}`}${rotulo(titulo, 'h2')}
    <p class="cuenta"><span><b>${n}</b> / ${h.length}</span><span>${n < h.length ? `Te faltan ${h.length - n} · unos ${eur(coste)}` : h.length ? '¡Completa!' : ''}</span></p>${barra(n, h.length)}</div>${cabecera}
    ${!libre() ? '' : pulsa('filtro', [['todas', 'Ambas'], ['faltan', 'Me faltan'], ['tengo', 'Tengo']], filtro)}
    ${dentroMas ? `<details class="mas-c"${masCol ? ' open' : ''}><summary>Más opciones${act ? `<small>${hay.find(x => x[0] === act)[1]}</small>` : ''}</summary>${dentroMas}</details>` : ''}${plegarTodo(ver.filter(g => g[0]).map(g => 'g:' + g[0]))}${ver.map(([t, todas, l]) => `${t ? titular('h3', 'g:' + t, t, `${van(todas, tengo, ' / ')}`) : ''}${t && plegadas.has('g:' + t) ? '' : `${t && meta.startsWith('ev-') ? tiraProducto(elPack(t)) : ''}<div class="rejilla">${l.map(x => cromo(x, tengo, especial)).join('')}</div>`}`).join('')
      || `<p class="suave">${!h.length ? 'No hay cartas que coincidan.' : filtro === 'faltan' ? 'No te falta ninguna.' : 'Todavía no tienes ninguna.'}</p>`}`;
}
function pintarColeccion() {
  const tengo = poseidas(), lista = albumes(idiomaPref);
  const caja = $('#buscar-set'), dentro = modo !== 'dones' && (modo === 'especiales' ? !!TIPOS[abierta] : lista.some(x => x.nombre === abierta));
  $('#col-modo').innerHTML = [['sets', 'Colecciones'], ['especiales', 'Especiales'], ['dones', 'DON!!']].map(([v, t]) => `<button data-modo="${v}" aria-pressed="${modo === v}">${t}</button>`).join('');
  $('#col-cab').hidden = $('#col-modo').hidden = dentro; $('#b-cal').hidden = dentro; $('#reto-tira').innerHTML = !dentro && modo === 'sets' && porId.size ? reto.tira() + sobres.tira() : ''; $('#caja-set').hidden = modo === 'especiales' || modo === 'sets' && lista.some(x => x.nombre === abierta);
  caja.placeholder = modo === 'dones' ? 'Buscar DON!!: Zoro, OP17, foil…' : 'Buscar colección: OP18, Zoro, mazos…';
  const porTipo = Object.keys(TIPOS).map(t => [t, lista.filter(a => a.k < 4).map(a => [a.nombre, a.esp.filter(([c]) => tipoDe(c) === t)]).filter(g => g[1].length)]).filter(x => x[1].length);
  $('#col-idioma').innerHTML = [['EN', 'Inglés'], ['JP', 'Japonés']].map(([i, t]) => `<button data-idioma="${i}" aria-pressed="${idiomaPref === i}">${t}</button>`).join('');
  if (modo === 'dones') {
    const p = sinTildes(caja.value).split(' '), m = new Map(), orden = n => /^PRB/.test(n) ? 0 : /^(OP|EB)/.test(n) ? 1 : n === 'Promos y especiales' ? 3 : 2;
    for (const c of cartas) if (c.tipo === 'don' && (c.idioma === idiomaPref || !c.idioma) && p.every(x => c.busca.includes(x))) m.set(c.set, [...(m.get(c.set) || []), [c]]);
    const g = [...m].map(([n, l]) => [n, l]).sort(([a], [b]) => orden(a) - orden(b) || b.localeCompare(a, 'es', { numeric: true }))
      .map(([n, l]) => [n === 'Promos y especiales' ? 'Promos, packs y premios' : nomSet(n, idiomaPref), l.sort(([a], [b]) => a.nombre.localeCompare(b.nombre) || 'NFG'.indexOf(a.ac) - 'NFG'.indexOf(b.ac))]);
    $('#album').innerHTML = detalle('Cartas DON!!', g, tengo, true); return;
  }
  if (modo === 'especiales') {
    const t = porTipo.find(x => x[0] === abierta);
    if (t) { $('#album').innerHTML = detalle(TIPOS[t[0]], t[1], tengo, true, categorias(porTipo.map(([v, g]) => [v, TIPOS[v], g.flatMap(x => x[1]), tengo]), t[0]), '', portada(t[1].flatMap(x => x[1].flat()))); return; }
  } else {
    const a = lista.find(x => x.nombre === abierta);
    if (a?.packs) {
      const act = a.packs.some(p => p[0] === tipoVisto) ? tipoVisto : '';
      $('#album').innerHTML = detalle(a.titulo, act ? [['', a.packs.find(p => p[0] === act)[1]]] : a.packs.length > 1 ? a.packs : [['', a.base]], tengo, true, a.packs.length > 1 ? categorias([['', 'Todas', a.base, tengo], ...a.packs.map(([t, q]) => [t, t, q, tengo])], act) + (act ? tiraProducto(elPack(act)) : '') : tiraProducto(elPack(a.packs[0][0])), estrella(a.nombre), portada(a.l), a.nombre);
      return;
    }
    if (a) {
      const tipos = Object.entries(TIPOS).map(([t, n]) => [t, n, a.esp.filter(([c]) => tipoDe(c) === t), tengo]).filter(g => g[2].length);
      const act = tipos.some(t => t[0] === tipoVisto) ? tipoVisto : '';
      const grupos = parte === 'base' ? [['', a.base]] : tipos.filter(t => !act || t[0] === act).map(t => [t[1], t[2]]);
      $('#album').innerHTML = detalle(a.titulo, grupos, tengo, parte === 'esp', pulsa('parte', [['base', `Base ${van(a.base, tengo, '/')}`], ['esp', `Especiales ${van(a.esp, tengo, '/')}`]], parte) + (parte === 'esp' && tipos.length ? categorias([['', 'Todas', a.esp, tengo], ...tipos], act) : ''), estrella(a.nombre), portada(a.l), a.nombre);
      return;
    }
  }
  const busca = caja.value.trim(); // al buscar se enseña todo, aunque esté plegado
  const vistas = lista.filter(a => coincide(a, $('#buscar-set').value)), esFav = a => mis.favs.includes(a.nombre);
  const linea = x => `<div class="conjunto">${lineaSet('set', x.nombre, x.titulo, x.base, tengo, x.esp.length ? `★ ${van(x.esp, tengo, ' / ')}` : '', x.l)}${estrella(x.nombre)}</div>`;
  const bloques = [['Favoritas', vistas.filter(esFav)], ...GRUPOS.map((g, i) => [g, vistas.filter(a => a.k === i && !esFav(a))])].filter(b => b[1].length);
  $('#album').innerHTML = (modo === 'especiales'
    ? porTipo.map(([t, g]) => lineaSet('set', t, TIPOS[t], g.flatMap(x => x[1]), tengo)).join('')
    : (busca ? '' : plegarTodo(bloques.map(b => 's:' + b[0]))) + bloques.map(([t, l]) => busca ? `<h2>${t}</h2>${l.map(linea).join('')}` : titular('h2', 's:' + t, t, l.length) + (plegadas.has('s:' + t) ? '' : l.map(linea).join(''))).join('') || (lista.length ? '<p class="suave">Ninguna colección coincide.</p>' : ''));
}
$('#buscar-set').oninput = pintarColeccion;
$('#v-coleccion').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; let subir = false;
  if ('meta' in d) return metas.poner(d.meta);
  if ('cm' in d) return colector.paraCardmarket(faltanCM[0], { versiones: faltanCM[1] });
  if (d.prod) return colector.verProducto(Number(d.prod));
  if (d.fav) { mis.favs = mis.favs.includes(d.fav) ? mis.favs.filter(x => x !== d.fav) : [...mis.favs, d.fav]; return guardar(); }
  if (d.plegar || d.plegarTodas) {
    const l = d.plegar ? [d.plegar] : JSON.parse(d.plegarTodas), abrir = l.every(c => plegadas.has(c));
    for (const c of l) abrir ? plegadas.delete(c) : plegadas.add(c);
    localStorage.setItem(PLEGADAS, JSON.stringify([...plegadas])); pintarColeccion();
    return d.plegar && $(`[data-plegar="${CSS.escape(d.plegar)}"]`)?.focus({ preventScroll: true });
  }
  if (d.idioma) {
    // Se sigue viendo la misma colección, en el otro idioma
    if (abierta && modo === 'sets') { const l = albumes(d.idioma), x = l.find(a => a.nombre === abierta) || l.find(a => codigoSet(a.nombre) && codigoSet(a.nombre) === codigoSet(abierta)); if (!x) return avisar(`Esta colección no está en ${d.idioma === 'JP' ? 'japonés' : 'inglés'}`); abierta = x.nombre; }
    ponerIdioma(d.idioma);
  }
  else if (d.set) { abierta = d.set; filtro = 'todas'; parte = 'base'; tipoVisto = acab = ''; altura = scrollY; subir = true; }
  else if ('tipo' in d) { if (modo === 'especiales') abierta = d.tipo; else tipoVisto = d.tipo; }
  else if (d.modo) { modo = d.modo; abierta = null; acab = ''; filtro = 'todas'; $('#buscar-set').value = ''; }
  else if ('acab' in d) acab = d.acab;
  else if (d.parte) { parte = d.parte; filtro = 'todas'; acab = ''; }
  else if ('volver' in d) { abierta = null; pintarColeccion(); return scrollTo(0, altura); }
  else if (d.filtro) filtro = d.filtro;
  else if (d.id) return abrirCarta(Number(d.id));
  pintarColeccion(); if (subir) scrollTo(0, 0);
};

/* ---------- Ficha ---------- */
function ponerIdioma(i) { idiomaPref = i; localStorage.setItem('op-idioma', i); segunIdioma(); pintarPortafolio(); pintarLote(); buscar(); idiomaMazos(); mazos.pintar(); }
// La misma carta y versión en el otro idioma
function gemela(c) {
  if (!c.num || !c.idioma || c.set === 'Promos y especiales') return null; const p = x => (x.img === c.img ? 8 : 0) + (x.set === c.set ? 4 : codigoSet(x.set) === codigoSet(c.set) ? 3 : 0) + (x.ac === c.ac ? 1 : 0);
  return porNum.get(c.num).filter(x => x.idioma && x.set !== 'Promos y especiales' && x.idioma !== c.idioma && (x.img === c.img || x.tipo === c.tipo && codigoSet(x.set) === codigoSet(c.set))).sort((a, b) => p(b) - p(a))[0];
}
// elegir: qué hacer con la versión pulsada (por defecto, abrir su ficha)
function abrirNumero(num, elegir) {
  const l = porNum.get(num); if (!l) return;
  const hay = i => l.some(c => c.idioma === i);
  if (!elegir && !hay(idiomaPref) && l.length === 1) return abrirCarta(l[0].id);
  const ver = i => {
    const orden = l.filter(c => c.idioma === i).concat(l.filter(c => !c.idioma)).sort((a, b) => (b.idioma !== '') - (a.idioma !== '') || (b.set.startsWith(num.slice(0, 4))) - (a.set.startsWith(num.slice(0, 4))) || a.precio - b.precio);
    ficha.innerHTML = `<div class="cab"><h2>${esc((orden[0] || l[0]).nombre)}<small class="suave">${num} · ¿Cuál es la tuya?</small></h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>
      <div class="idioma"><button data-idioma="EN" aria-pressed="${i === 'EN'}">Inglesa</button><button data-idioma="JP" aria-pressed="${i === 'JP'}">Japonesa</button></div>
      ${orden.map(c => fila(c, c.precio ? eur(c.precio) : 'Sin precio', c.seguro ? '' : '<small>Imagen orientativa</small>')).join('') || '<p class="suave">No hay versiones en este idioma.</p>'}`;
  };
  ver(hay(idiomaPref) || !hay('JP') ? idiomaPref : 'JP');
  ficha.onclick = e => {
    const b = e.target.closest('[data-idioma]'); if (b) { ponerIdioma(b.dataset.idioma); pintarColeccion(); return ver(idiomaPref); }
    const v = elegir && e.target.closest('[data-id]'); if (v) { elegir(Number(v.dataset.id)); return ficha.close(); }
    comunes(e);
  };
  mostrar();
}
// estado: qué lote se edita; null = uno nuevo
// Las cartas de la lista desde la que se abrió la ficha, para pasar de una a otra
let vecinas = [];
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-id]'); if (!b) return;
  const caja = b.closest('dialog .rejilla') || !b.closest('dialog') && (b.closest('#album,#lista,#resultados,.rejilla,.tira') || b.parentElement); if (!caja) { if (!b.closest('dialog')) vecinas = []; return; }
  vecinas = [...new Set([...caja.querySelectorAll('[data-id]')].map(x => Number(x.dataset.id)))].filter(i => porId.has(i));
}, true);
const pasar = n => { const b = ficha.open && ficha.querySelector(`[data-pasar="${n}"]`); if (b && !b.disabled) b.click(); };
addEventListener('keydown', e => { if (!/^Arrow(Left|Right)$/.test(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input,select,textarea')) return; pasar(e.key === 'ArrowLeft' ? -1 : 1); });
let desliza = null;
ficha.addEventListener('touchstart', e => { desliza = e.touches.length === 1 && e.target.closest('.det .foto,.pasa-c') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
ficha.addEventListener('touchend', e => { if (!desliza) return; const t = e.changedTouches[0], x = t.clientX - desliza[0], y = t.clientY - desliza[1]; desliza = null; if (Math.abs(x) > 50 && Math.abs(x) > 1.6 * Math.abs(y)) pasar(x > 0 ? -1 : 1); }, { passive: true });
// PriceCharting no deja usar sus precios: solo se abre su buscador con esta carta
const enPC = c => 'https://www.pricecharting.com/search-products?type=prices&q=' + encodeURIComponent(['one piece', c.idioma === 'JP' && 'japanese', c.num || c.nombre].filter(Boolean).join(' '));
function abrirCarta(id, idCartera, estado) {
  const c = porId.get(id); if (!c) return; uso.paso('l');
  const dentro = mis.carteras.find(k => k.cartas.some(x => x.id === id));
  const k = cartera(idCartera || (vista !== 'todos' && !LISTAS[vista] && !$('#v-portafolio').hidden ? vista : dentro?.id || ultima));
  const lotes = k.cartas.filter(m => m.id === id), x = estado === null ? undefined : lotes.find(m => m.estado === estado) || lotes[0], alerta = mis.alertas[id];
  const v = n => n ? eur(n) : '—', total = enCartera(id), album = mis.album.includes(id);
  const pos = vecinas.length > 1 ? vecinas.indexOf(id) : -1, cambia = n => { vecinas = vecinas.map(i => i === id ? n : i); };
  const otra = gemela(c), grad = mis.graduadas.filter(y => y.id === id);
  ficha.innerHTML = `<div class="cab"><h2>${esc(c.nombre)}<small class="suave">${[c.en !== c.nombre && c.en, c.num, etiqueta(c)].filter(Boolean).map(esc).join(' · ')}</small><small class="suave">${esc(nomSet(c.set, c.idioma))}</small></h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>${pos < 0 ? '' : `<div class="pasa-c"><button class="redondo" data-pasar="-1" aria-label="Carta anterior"${pos ? '' : ' disabled'}>${ico('volver')}</button><span>${pos + 1} de ${vecinas.length}</span><button class="redondo" data-pasar="1" aria-label="Carta siguiente"${pos < vecinas.length - 1 ? '' : ' disabled'}>${ico('volver')}</button></div>`}
    <div class="det">${c.img ? `<div class="foto">${img(c, 200).replace('<img', '<img class="halo"')}${img(c, 400).replace('<img', `<img style="background:center/cover url(${esc(foto(c, 200)).replace(/[()]/g, '')})"`)}${sello(c)}</div>` : '<span></span>'}<div>
    ${otra ? pulsa('gemela', [['EN', 'Inglés'], ['JP', 'Japonés']], c.idioma) : ''}<div class="linea-p"><div><p class="precio">${c.precio ? eur(c.precio) : 'Sin precio'}</p><small class="suave">${USD ? c.aprox ? 'Aproximado' : 'TCGplayer' : 'Tendencia'} ${pct(c) == null ? '' : `${signoPct(pct(c))} en 7 días`}</small></div><button data-deseo data-privado aria-pressed="${mis.deseos.includes(id)}">${ico('corazon')}La quiero</button></div>
    <p class="vale v${veredicto(c)[0]}"><b>${veredicto(c)[1]}</b> ${veredicto(c)[2]}</p>
    <dl><div><dt>Desde</dt><dd>${v(c.low)}</dd></div><div><dt>7 días</dt><dd>${v(c.m7)}</dd></div><div><dt>30 días</dt><dd>${v(c.m30)}</dd></div></dl>
    <p class="solo-mio tengo ${total || album || grad.length ? 'sube' : 'suave'}">${total || album || grad.length ? ico('ok') : ''}${grad.length && !total ? 'La tienes gradeada' : total ? `La tienes (${total} en portafolios)` : album ? 'Registrada en tu colección' : 'Te falta en la colección'}</p>
    ${hermanas(c).length > 1 ? `<div class="tipos" role="group" aria-label="Acabado">${hermanas(c).map(h => `<button data-hermana="${h.id}" aria-pressed="${h.id === id}">${esc(etiqueta(h))} <small>${h.precio ? eur(h.precio) : 'Sin precio'}</small></button>`).join('')}</div>` : ''}
    ${c.aprox && c.precio ? `<p class="aviso">${c.idioma === 'JP' ? 'TCGplayer no vende cartas japonesas.' : 'No tenemos el precio de esta versión en TCGplayer.'} Es el de Cardmarket pasado a dólares.</p>` : ''}
    ${c.junto ? '<p class="aviso">Cardmarket da un solo precio para la normal y la foil de esta carta: la foil suele valer más.</p>' : ''}
    ${c.idioma === 'JP' && c.img && !c.jp ? '<p class="aviso">Imagen de la versión inglesa: la japonesa aún no está identificada.</p>' : ''}
    ${c.ev ? `<p class="es-ev"><b>${esc(c.ev.sello)}</b> ${esc(nombreEvento(c.ev.ev))}${c.ev.pack ? ` · ${esc(c.ev.pack)}` : ''}${c.ev.igual ? '. Tiene el mismo dibujo que la normal, con el sello del evento.' : ''}</p>` : ''}
    ${c.img && !c.seguro ? `<p class="aviso">Imagen orientativa: comprueba la versión en ${TIENDA} antes de fiarte del precio.</p>` : ''}
    ${origen(c) ? `<div class="consigue"><h3>Cómo conseguirla</h3><p class="suave">${esc(origen(c).t)}</p>${tiraProducto(origen(c).p)}</div>` : ''}
    <div id="hist-carta" hidden></div>
    <div class="acc solo-inv"><button class="pri" data-acceso="${id}">${ico('portafolio')}Guardar en mi portafolio</button></div><p class="suave solo-inv">Te pedirá una cuenta gratis. No hace falta correo.</p>
    <div class="panel solo-mio">    ${lotes.length ? `<div class="tipos" role="group" aria-label="Tus cartas">${lotes.map(m => `<button data-lote="${m.estado}" aria-pressed="${m === x}">${ESTADOS[m.estado]} <small>×${m.n}</small></button>`).join('')}<button data-otro aria-pressed="${!x}">+ En otro estado</button></div>` : ''}<form><div class="campos"><label class="ancho">Portafolio<select name="cartera">${mis.carteras.map(m => `<option value="${m.id}"${m === k ? ' selected' : ''}>${esc(m.nombre)}</option>`).join('')}</select></label>
    <label class="ancho">Estado<select name="estado">${Object.entries(ESTADOS).map(([e, t]) => `<option value="${e}"${(x?.estado || '') === e ? ' selected' : ''}>${e ? `${t} (${e})` : t}</option>`).join('')}</select></label>
    <label>Cantidad<input name="n" type="number" inputmode="numeric" min="1" max="9999" step="1" required value="${x?.n || 1}"></label>
    <label>Pagado por carta (${SIGNO})<input name="pagado" inputmode="decimal" placeholder="Opcional" value="${alCampo(x?.pagado)}"></label></div>
    <div class="acc varias"><button class="pri">${x ? 'Guardar cambios' : 'Añadir al portafolio'}</button>${x ? '<button type="button" data-vender>Vender</button><button type="button" data-quitar>Quitar</button>' : ''}</div></form>${total ? '' : `<div class="acc"><button data-album class="llano">${album ? 'Quitar de la colección' : 'Registrar solo en la colección'}</button></div>`}${total || album ? `<div class="acc"><button data-a-vitrina class="llano">${ico('imagen')}${perfil.enVitrina(id) ? 'Quitar de mi vitrina' : 'Poner en mi vitrina'}</button></div>` : ''}<div class="acc">${grad.map(y => `<button data-graduada="${y.g}" class="llano">${colector.sello(y)} Ver</button>`).join('')}<button data-graduada="" class="llano">${ico('medalla')}Tengo una gradeada</button></div>${mercado ? `<div class="acc"><button data-anunciar class="llano">${ico('venta')}Anunciar en el mercado</button></div>` : ''}</div>
    <details class="solo-mio"${alerta ? ' open' : ''}><summary>${ico('campana')}Avisarme del precio</summary><form id="f-alerta"><div class="campos"><label>Cuando<select name="d"><option value="b">baje de</option><option value="s"${alerta?.d === 's' ? ' selected' : ''}>suba de</option></select></label><label>Precio (${SIGNO})<input name="p" inputmode="decimal" required value="${alerta ? String(alerta.p).replace('.', ',') : ''}"></label></div><div class="acc"><button>${alerta ? 'Cambiar aviso' : 'Crear aviso'}</button>${alerta ? '<button type="button" data-sin-alerta>Quitar aviso</button>' : ''}</div></form></details>
    <div class="acc">${c.tcg ? `<a class="btn" target="_blank" rel="noopener" href="https://www.tcgplayer.com/product/${c.tcg}">Ver en TCGplayer</a>` : `<a class="btn" target="_blank" rel="noopener" href="https://www.cardmarket.com/es/OnePiece/Products?idProduct=${Math.abs(c.id)}">Ver en Cardmarket</a>`}<a class="btn" target="_blank" rel="noopener" href="${enPC(c)}">Ver en PriceCharting</a></div><div class="acc">${c.img ? `<button data-manda-carta>${ico('compartir')}Compartir</button>` : ''}${porNum.get(c.num)?.length > 1 ? '<button data-otras>Otras versiones</button>' : ''}</div></div></div>`;
  const f = ficha.querySelector('.panel form');
  ficha.onclick = e => {
    const pa = e.target.closest('[data-pasar]'); if (pa) { const n = Number(pa.dataset.pasar); abrirCarta(vecinas[pos + n]); const b = ficha.querySelector(`[data-pasar="${n}"]`); return (b?.disabled ? ficha.querySelector('[data-cerrar]') : b)?.focus({ preventScroll: true }); }
    const g = e.target.closest('[data-gemela]'); if (g) { if (g.dataset.gemela !== c.idioma) { cambia(otra.id); ponerIdioma(otra.idioma); pintarColeccion(); abrirCarta(otra.id, f.cartera.value); } return; }
    const pr = e.target.closest('[data-prod]'); if (pr) return colector.verProducto(Number(pr.dataset.prod), () => abrirCarta(id, k.id, x ? x.estado : undefined));
    if (e.target.closest('[data-manda-carta]')) return postalCarta(c);
    const h = e.target.closest('[data-hermana]'); if (h) { cambia(Number(h.dataset.hermana)); return abrirCarta(Number(h.dataset.hermana), f.cartera.value); }
    if (e.target.closest('[data-deseo]')) { mis.deseos = mis.deseos.includes(id) ? mis.deseos.filter(i => i !== id) : [...mis.deseos, id]; guardar(); return abrirCarta(id, f.cartera.value, x ? x.estado : undefined); }
    const lote = e.target.closest('[data-lote]'); if (lote) return abrirCarta(id, k.id, lote.dataset.lote);
    if (e.target.closest('[data-otro]')) return abrirCarta(id, k.id, null);
    if (e.target.closest('[data-a-vitrina]')) { perfil.alternar(id); return abrirCarta(id, k.id, x ? x.estado : undefined); }
    const gr = e.target.closest('[data-graduada]'); if (gr) return colector.formGraduada(id, gr.dataset.graduada || undefined);
    if (e.target.closest('[data-vender]')) return formVenta(k, x, c);
    if (e.target.closest('[data-anunciar]')) { ficha.close(); return mercado.anunciar(id); }
    if (e.target.closest('[data-sin-alerta]')) { delete mis.alertas[id]; ficha.close(); return guardar(`Aviso de ${c.nombre} quitado`); }
    if (e.target.closest('[data-otras]')) return abrirNumero(c.num);
    if (e.target.closest('[data-album]')) {
      mis.album = album ? mis.album.filter(i => i !== id) : [...mis.album, id]; ficha.close(); guardar(album ? `${c.nombre} ya no está en tu colección` : `${c.nombre} registrada en tu colección`);
      $('#estado').textContent = 'Pon la siguiente carta.'; return;
    }
    if (e.target.closest('[data-quitar]')) { k.cartas = k.cartas.filter(m => m !== x); ficha.close(); return guardar(`${c.nombre} quitada de «${k.nombre}»`); }
    comunes(e);
  };
  f.cartera.onchange = () => abrirCarta(id, f.cartera.value);
  f.onsubmit = e => {
    e.preventDefault();
    const p = leerEuros(f.pagado); if (p === undefined) return;
    const y = { id, n: Number(f.n.value), pagado: p, alta: x?.alta || Date.now(), nombre: c.nombre, estado: f.estado.value }; ultima = k.id;
    if (x && x.estado === y.estado) Object.assign(x, y); else { if (x) k.cartas = k.cartas.filter(m => m !== x); meter(k, y); }
    ficha.close(); guardar(x ? `${c.nombre}: cambios guardados` : `${c.nombre} añadida a «${k.nombre}»`);
    $('#estado').textContent = 'Pon la siguiente carta.';
  };
  const a = ficha.querySelector('#f-alerta');
  a.onsubmit = e => {
    e.preventDefault(); const p = leerEuros(a.p); if (p === undefined) return; if (!p) { a.p.focus(); return; }
    mis.alertas[id] = { d: a.d.value, p }; ficha.close(); guardar(cumplida([id, mis.alertas[id]]) ? `Aviso creado: ${c.nombre} ya cumple ese precio` : `Aviso creado para ${c.nombre}`);
  };
  const h = ficha.querySelector('#hist-carta');
  historia(id).then(l => { if (h.isConnected) h.hidden = false, h.innerHTML = l.length > 1 ? curva(l, 'ac') : '<p class="suave">El historial de precio empieza hoy: mañana verás la línea.</p>'; }).catch(() => {});
  mostrar();
}
function comunes(e) {
  if ((e.target === ficha && e.clientY < ficha.getBoundingClientRect().top) || e.target.closest('[data-cerrar]')) return ficha.close();
  const f = e.target.closest('[data-id]'); if (f) abrirCarta(Number(f.dataset.id));
}
function mostrar() { if (!ficha.open) ficha.showModal(); ficha.scrollTop = 0; }

/* ---------- OCR ---------- */
let motor;
const lector = () => motor ??= (async () => {
  const base = new URL('lib/', location.href).href;
  const w = await Tesseract.createWorker('eng', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base, workerBlobURL: false });
  await w.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-' });
  return w;
})().catch(e => { motor = null; throw e; });

const lienzo = document.createElement('canvas'), ctx = lienzo.getContext('2d', { willReadFrequently: true });
const salida = document.createElement('canvas'), sctx = salida.getContext('2d');
async function codigoEn(g, w, h, tope = Infinity) {
  const t = await lector();
  for (const [v, vw, vh] of variantes(g, w, h)) { if (performance.now() > tope) break;
    const im = new ImageData(vw, vh); for (let i = 0; i < v.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v[i]; im.data[i * 4 + 3] = 255; }
    salida.width = vw; salida.height = vh; sctx.putImageData(im, 0, 0);
    const c = extraerCodigo((await t.recognize(salida)).data.text, n => porNum.has(n)); if (c) return c;
  }
  return null;
}
// Lee el código impreso de la carta que hay en q (esquinas de 0 a 1), aunque esté torcida
async function leerCodigo(lz, q, tope) {
  const xs = [0, 2, 4, 6].map(i => q[i] * lz.width), ys = [1, 3, 5, 7].map(i => q[i] * lz.height), x0 = Math.max(0, Math.floor(Math.min(...xs))), y0 = Math.max(0, Math.floor(Math.min(...ys)));
  const w = Math.min(lz.width, Math.ceil(Math.max(...xs))) - x0, h = Math.min(lz.height, Math.ceil(Math.max(...ys))) - y0; if (w < 40 || h < 40) return null;
  const im = lz.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, w, h), z = q.map((v, i) => i % 2 ? (v * lz.height - y0) / h : (v * lz.width - x0) / w), H = Math.round(600 * ZONA.h * 88 / (ZONA.w * 63));
  return Promise.race([codigoEn(endereza(im, z, ZONA.x, ZONA.y, ZONA.x + ZONA.w, ZONA.y + ZONA.h, 600, H), 600, H, tope), espera(6000).then(() => null)]); // si el lector de texto se atasca, se sigue sin él
}

/* ---------- Reconocer la carta en toda la imagen ---------- */
let yaHay, noHay; const catalogo = new Promise((a, b) => { yaHay = a; noHay = b; }); catalogo.catch(() => {});
let ojo = null;
const preparaOjo = () => ojo ??= (async () => {
  const baja = (u, k) => fetch(u).then(r => r.ok ? r[k]() : Promise.reject(new Error('sin conexión'))), [d, red] = await Promise.all([baja('datos/huellas.json', 'json'), baja('detector.bin', 'arrayBuffer'), catalogo]); for (const n in d) if (!porNum.has(n)) delete d[n];
  try {
    const w = new Worker('lector-w.js', { type: 'module' }), esp = new Map(); let id = 0;
    w.onmessage = ({ data }) => { const p = esp.get(data.id); esp.delete(data.id); data.error ? p?.[1](new Error(data.error)) : p?.[0](data.r); };
    w.onerror = e => { for (const p of esp.values()) p[1](new Error(e.message || 'worker')); esp.clear(); };
    const pide = m => new Promise((a, b) => { esp.set(++id, [a, b]); w.postMessage({ id, ...m }); });
    await pide({ huellas: d, red }); return (im, g, op) => pide({ im, g, op });
  } catch { // navegadores antiguos sin workers de este tipo
    const m = await import('./lector.js'), cat = m.catalogo(d, red); return async (im, g, op) => op?.cuenta ? m.cuantas(im, cat) : op?.varias ? m.buscarVarias(im, cat, g) : m.buscar(im, cat, g);
  }
})().catch(e => { ojo = null; throw e; });
const mini = document.createElement('canvas'), mctx = mini.getContext('2d', { willReadFrequently: true });
function reducida(lz, lado) { const k = lado / Math.min(lz.width, lz.height); mini.width = Math.round(lz.width * k); mini.height = Math.round(lz.height * k); mctx.imageSmoothingQuality = 'high'; mctx.drawImage(lz, 0, 0, mini.width, mini.height); const i = mctx.getImageData(0, 0, mini.width, mini.height); return { data: i.data, width: i.width, height: i.height }; }
const RADIO = Math.PI / 180, VUELTAS = [180, 90, -90, 35, -35].map(g => g * RADIO);
// Cuánto ocupa la carta de lo máximo que cabría: distingue la carta que enseñas de las de una página o las del fondo
const ocupa = (r, lz) => Math.hypot((r.q[6] - r.q[0]) * lz.width, (r.q[7] - r.q[1]) * lz.height) / Math.min(lz.height, lz.width * 88 / 63);
// Cuando varias cartas se parecen demasiado, se pregunta
function preguntar(l) { $('#dudas').innerHTML = l.map(n => { const c = porId.get(preferida(n)); return c ? `<button data-num="${n}">${img(c, 200)}<b>${n}</b></button>` : ''; }).join(''); $('#dudas').hidden = !l.length; }
$('#dudas').onclick = e => { const n = e.target.closest('[data-num]')?.dataset.num; if (!n) return; preguntar([]); if (dudosa) { carrete = carrete.filter(x => x.id !== dudosa); dudosa = 0; pintarCarrete(); } leida(n); };

/* ---------- Escaneo rápido ---------- */
const LOTE = 'op-lote', rapido = () => $('#rapido').checked;
let lote = (() => { try { return JSON.parse(localStorage.getItem(LOTE)).filter(x => Number.isInteger(x?.id) && x.n >= 1); } catch { return []; } })();
// La versión más probable: tu idioma, la colección del código y la normal
function preferida(num) {
  const p = c => (c.idioma === idiomaPref ? 8 : c.idioma ? 2 : 0) + (c.set.startsWith(num.split('-')[0]) && !esEvento(c.set) ? 4 : 0) + (c.tipo ? 0 : 1);
  if (!porNum.has(num)) return 0; return [...porNum.get(num)].sort((a, b) => p(b) - p(a) || Math.abs(a.id) - Math.abs(b.id) || b.id - a.id)[0].id;
}
// Cada foto es una copia: repetirla a propósito suma otra
// Para el contador: una foto y cuántas cartas se han reconocido en ella
const contada = n => { uso.dentro('f'); n ? uso.dentro('s', n) : uso.dentro('x'); }, deUna = num => { contada(1); leida(num); };
function leida(num) { uso.paso('l');
  if (!rapido()) { navigator.vibrate?.(60); $('#estado').textContent = `Leída: ${num}`; return abrirNumero(num); }
  navigator.vibrate?.(60);
  const id = preferida(num), i = lote.findIndex(x => porId.get(x.id)?.num === num), x = i < 0 ? { id, n: 0 } : lote.splice(i, 1)[0];
  x.n++; lote.unshift(x); pintarLote(); $('#estado').textContent = `✓ ${num} ${porId.get(x.id).nombre}${x.n > 1 ? ` ×${x.n}` : ''}. Siguiente foto.`;
}
function pintarLote() {
  try { localStorage.setItem(LOTE, JSON.stringify(lote)); } catch {}
  const l = lote.filter(x => porId.has(x.id)), n = l.reduce((s, x) => s + x.n, 0);
  $('#lote').hidden = !l.length; if (!l.length) { $('#lote').innerHTML = ''; return; }
  const elegida = $('#lote select')?.value || ultima;
  $('#lote').innerHTML = `<h2>${n} ${n === 1 ? 'carta' : 'cartas'} · ${eur(valorDe(l))}</h2>
    <div class="acc"><select aria-label="Portafolio">${mis.carteras.map(k => `<option value="${k.id}"${k.id === elegida ? ' selected' : ''}>${esc(k.nombre)}</option>`).join('')}</select><button class="pri" data-todas data-privado>Guardar todas</button></div>
    ${l.map(x => { const c = porId.get(x.id); return `<div class="enlote" data-de="${x.id}">${img(c, 200)}<div class="t"><b>${esc(c.nombre)}</b><small>${datos(c)}</small><span><button data-version>Cambiar versión</button></span></div><div class="p">${c.precio ? eur(c.precio) : 'Sin precio'}<span class="mas"><button data-mas="-1" aria-label="${x.n > 1 ? 'Quitar una' : 'Quitar de la lista'}">${x.n > 1 ? '−' : '✕'}</button><b>${x.n}</b><button data-mas="1" aria-label="Añadir otra">+</button></span></div></div>`; }).join('')}
    <button data-vaciar>Vaciar la lista</button>`;
}
$('#lote').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const x = lote.find(m => m.id === Number(b.closest('[data-de]')?.dataset.de));
  if ('todas' in b.dataset) {
    const k = cartera($('#lote select').value), l = lote.filter(m => porId.has(m.id)), n = l.reduce((s, m) => s + m.n, 0);
    for (const m of l) meter(k, { id: m.id, n: m.n, pagado: null, alta: Date.now(), nombre: porId.get(m.id).nombre, estado: '' });
    ultima = k.id; lote = []; pintarLote(); return guardar(`${n} ${n === 1 ? 'carta guardada' : 'cartas guardadas'} en «${k.nombre}»`);
  }
  if ('vaciar' in b.dataset) { const antes = lote; lote = []; pintarLote(); return avisar('Lista vaciada', 'Deshacer', () => { lote = [...lote, ...antes]; pintarLote(); }); }
  if (!x) return;
  if ('version' in b.dataset) return abrirNumero(porId.get(x.id).num, id => { const y = lote.find(m => m !== x && m.id === id); if (y) { y.n += x.n; lote = lote.filter(m => m !== x); } else x.id = id; pintarLote(); });
  x.n += Number(b.dataset.mas); if (x.n < 1) { lote = lote.filter(m => m !== x); } pintarLote();
};
$('#rapido').checked = localStorage.getItem('op-rapido') === '1';
$('#rapido').onchange = () => { localStorage.setItem('op-rapido', rapido() ? '1' : '0'); $('#estado').textContent = LISTA(); };

/* ---------- Cámara ---------- */
const video = $('#video'); let flujo = null, vuelta = 0, leyendo = false;
// Lo que se ve en pantalla, entero, en píxeles reales del vídeo (object-fit: cover)
const trozo = document.createElement('canvas'), recorte = (lz, k) => { trozo.width = Math.round(lz.width * k); trozo.height = Math.round(lz.height * k); trozo.getContext('2d', { willReadFrequently: true }).drawImage(lz, -lz.width * (1 - k) / 2, -lz.height * (1 - k) / 2); return trozo; };
const toma = document.createElement('canvas'), fctx = toma.getContext('2d', { willReadFrequently: true });
function fotograma() {
  const v = video.getBoundingClientRect(), k = Math.max(v.width / video.videoWidth, v.height / video.videoHeight), w = v.width / k, h = v.height / k;
  toma.width = Math.round(w); toma.height = Math.round(h); fctx.drawImage(video, (video.videoWidth - w) / 2, (video.videoHeight - h) / 2, w, h, 0, 0, toma.width, toma.height); return toma;
}
function marcar(q, ok) { const m = $('#marca'); m.classList.toggle('ok', !!ok); m.firstElementChild.setAttribute('points', q ? [0, 2, 4, 6].map(i => `${q[i] * 100},${q[i + 1] * 100}`).join(' ') : ''); }
const CAMARA = 'op-camara';
const listarCamaras = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId);
async function pedirCamara() {
  const pide = v => navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1080 }, ...v } });
  let pref = null; try { pref = JSON.parse(localStorage.getItem(CAMARA)); } catch {}
  if (!pref?.id) return pide({ facingMode: 'environment' });
  try { return await pide({ deviceId: { exact: pref.id } }); } catch (e) { if (e.name === 'NotAllowedError') throw e; }
  // Algunos móviles cambian el identificador en cada visita: se busca la misma cámara por su nombre
  const f = await pide({ facingMode: 'environment' }), d = (await listarCamaras()).find(x => x.label && x.label === pref.label);
  if (!d || d.deviceId === f.getVideoTracks()[0].getSettings().deviceId) return f;
  f.getTracks().forEach(t => t.stop());
  return pide({ deviceId: { exact: d.deviceId } });
}
async function pintarCamaras(f) {
  const l = await listarCamaras(), actual = f.getVideoTracks()[0].getSettings().deviceId;
  $('#camara').replaceChildren(...l.map((d, i) => new Option(d.label || `Cámara ${i + 1}`, d.deviceId, false, d.deviceId === actual)));
  $('#camaras').hidden = l.length < 2;
}
$('#camara').onchange = e => {
  const o = e.target.selectedOptions[0];
  localStorage.setItem(CAMARA, JSON.stringify({ id: o.value, label: o.text }));
  apagar(); encender();
};
// Linterna y zoom, si la cámara los tiene, y guardar lo que ve cuando no reconoce una carta
function ayudas(t) {
  const c = t.getCapabilities?.() || {}, luz = $('#b-luz'), z = $('#zoom'); $('#ayudas').hidden = $('#b-fallo').hidden = false; luz.hidden = !c.torch; luz.setAttribute('aria-pressed', 'false');
  luz.onclick = () => { const si = luz.getAttribute('aria-pressed') !== 'true'; t.applyConstraints({ advanced: [{ torch: si }] }).then(() => luz.setAttribute('aria-pressed', String(si))).catch(() => avisar('Esta cámara no deja encender la linterna')); };
  const hay = c.zoom?.max > c.zoom?.min; z.parentElement.hidden = !hay; if (hay) { z.min = c.zoom.min; z.max = Math.min(c.zoom.max, c.zoom.min * 5); z.step = c.zoom.step || .1; z.value = t.getSettings().zoom || c.zoom.min; z.oninput = () => t.applyConstraints({ advanced: [{ zoom: Number(z.value) }] }).catch(() => {}); }
}
$('#b-fallo').onclick = () => {
  if (!flujo || !video.videoWidth) return; fotograma().toBlob(async b => {
    const f = new File([b], `cartdex-no-lee-${Date.now()}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) return navigator.share({ files: [f] }).catch(() => {});
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); avisar('Foto guardada en tus descargas');
  }, 'image/jpeg', .9);
};
async function encender() {
  if (!navigator.mediaDevices?.getUserMedia) { $('#estado').textContent = 'La cámara en directo necesita una dirección https. Usa «Hacer o elegir foto».'; return; }
  const yo = ++vuelta;
  try {
    const f = await pedirCamara();
    if (yo !== vuelta) return f.getTracks().forEach(t => t.stop());
    flujo = f; video.srcObject = f; await video.play(); $('#inicio').hidden = true; $('#v-escanear').classList.add('viendo'); $('#estado').textContent = 'Preparando el lector…';
    await pintarCamaras(f).catch(() => {});
    f.getVideoTracks()[0].applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}); ayudas(f.getVideoTracks()[0]);
    $('#b-disparo').hidden = false; await preparaOjo(); if (yo !== vuelta) return; if (!pendientes()) $('#estado').textContent = LISTA(); lector().catch(() => {});
  } catch (e) { if (yo !== vuelta) return; apagar(); $('#estado').textContent = e.name === 'NotAllowedError' ? 'Has bloqueado la cámara. Permítela en los ajustes del navegador o usa una foto.' : `No se pudo abrir la cámara (${e.message}). Usa una foto.`; }
}
/* Cada disparo es una foto que solo vive en memoria: se lee y se tira. En modo rápido se disparan varias seguidas y se leen por detrás */
const LISTA = () => rapido() ? 'Haz fotos seguidas, con una o varias cartas en cada una. Se leen solas.' : 'Encuadra una carta, varias o una página entera y haz la foto.';
let carrete = [], disparo = 0, tirando = false; const pendientes = () => carrete.filter(x => x.e === 'lee').length;
const copia = (lz, k = 1) => { const c = document.createElement('canvas'); c.width = Math.round(lz.width * k); c.height = Math.round(lz.height * k); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(lz, 0, 0, c.width, c.height); return c; };
function nitidez({ data: d, width: w, height: h }) { let s = 0; for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4 + 1, v = 4 * d[i] - d[i - 4] - d[i + 4] - d[i - w * 4] - d[i + w * 4]; s += v * v; } return s; }
// Tres fotogramas seguidos y se queda con el menos movido
async function disparar() {
  if (!flujo || !video.videoWidth || leyendo || tirando || pendientes() > 11) return; tirando = true; const yo = vuelta;
  try {
    let lz = null, mejor = -1; for (let i = 0; i < 3; i++) { if (i) await espera(55); if (yo !== vuelta) return; const f = fotograma(), n = nitidez(reducida(f, 240)); if (n > mejor) { mejor = n; lz = copia(f); } }
    navigator.vibrate?.(30); const v = $('#visor'); v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash');
    if (rapido()) { carrete.push({ id: ++disparo, lz, mini: copia(lz, 96 / Math.max(lz.width, lz.height)).toDataURL('image/jpeg', .7), e: 'lee' }); pintarCarrete(); revelar(); return; }
    leyendo = true; $('#b-disparo').disabled = true; const q = $('#quieta'); q.width = lz.width; q.height = lz.height; q.getContext('2d').drawImage(lz, 0, 0); q.hidden = false; preguntar([]); $('#estado').textContent = 'Leyendo…';
    try { const r = await todasEn(lz); if (yo !== vuelta) return; if (r.v) { contada(r.v.filter(o => o.ok).length); marcar(null); return hojas.abrir(lz, r.v, meterHoja); } marcar(r.q, r.n); if (r.n) { await espera(180); deUna(r.n); } else { contada(0); sinLeer(r.l); } } finally { leyendo = false; $('#b-disparo').disabled = false; setTimeout(() => { if (!leyendo) { q.hidden = true; marcar(null); } }, 700); }
  } catch (e) { console.error(e); $('#estado').textContent = 'Fallo del lector: ' + e.message; } finally { tirando = false; }
}
function sinLeer(l) { preguntar(l); $('#estado').textContent = l.length ? 'No estoy seguro. ¿Es una de estas?' : 'No reconozco la carta. Acércala, evita los reflejos y repite la foto, o escribe el código abajo.'; }
// Todas las cartas de la foto: { v: [varias] }, o lo que diga identifica si solo hay una
async function todasEn(lz) {
  const ve = await preparaOjo(), hay = await ve(reducida(lz, 450), 0, { cuenta: true }); let l = null;
  if (hay > 1) { l = await mirarHoja(lz); if (l.length > 1) return { v: l }; }
  // Si la carta leída ocupa poco, puede que haya más alrededor
  const r = await identifica(lz); if (r.n && r.q && ocupa(r, lz) > .45) return r;
  l ||= await mirarHoja(lz); return l.filter(o => o.ok).length > 1 ? { v: l } : !r.n && l.length === 1 && l[0].ok ? { n: l[0].num || l[0].l[0][0], q: l[0].q } : r;
}
// La carta recortada de la foto, para enseñar cuál es la dudosa
function recorta(lz, q) { const xs = [0, 2, 4, 6].map(i => q[i] * lz.width), ys = [1, 3, 5, 7].map(i => q[i] * lz.height), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y, c = document.createElement('canvas'); c.width = 78; c.height = 105; c.getContext('2d').drawImage(lz, x, y, w, h, 0, 0, 78, 105); return c.toDataURL('image/jpeg', .75); }
// Una carta, una respuesta: { n: código } si está claro; si no, { l: [parecidas] }. De lo más rápido a lo más lento
async function identifica(lz) {
  const ve = await preparaOjo(), im = reducida(lz, 180); let mejor = null; const mira = r => { if (posible(r) && (!mejor || r.l[0][1] > mejor.l[0][1])) mejor = r; return segura(r); }, si = r => ({ n: r.l[0][0], q: r.q });
  let r = await ve(im, [0]); if (mira(r)) return si(r);
  if (!posible(r) || ocupa(r, lz) < .5) { const z = await ve(reducida(recorte(lz, .6), 180), [0]); if (z) z.q = z.q.map(v => .2 + v * .6); if (mira(z)) return si(z); }
  if (!mejor || mejor.l[0][1] < .55) for (const g of VUELTAS) { r = await ve(im, [g]); if (mira(r)) return si(r); }
  // Varias miradas distintas que coinciden valen tanto como una muy clara
  if (mejor) { const c = mejor.l[0][0], m = [mejor]; for (const [k, g] of [[.9, 0], [.8, 0], [1, .07], [1, -.07], [.9, .12]]) { r = await ve(k < 1 ? reducida(recorte(lz, k), 180) : im, [g]); if (!r) continue; if (k < 1) r.q = r.q.map(v => (1 - k) / 2 + v * k); if (segura(r)) return si(r); if (r.l[0][0] === c) m.push(r); }
    const media = f => m.reduce((t, x) => t + f(x.l), 0) / m.length; if (m.length >= 4 && media(l => l[0][1]) >= .52 && media(l => l[0][1] - (l[1]?.[1] ?? 0)) >= .14) return si(mejor); }
  // Lo último, porque es lo lento: leer el código impreso
  const tope = performance.now() + 3000; if (mejor) { const c = await leerCodigo(lz, mejor.q, tope); if (c && (mejor.l.some(x => x[0] === c) || mejor.l[0][1] < .5)) return { n: c, q: mejor.q }; }
  const votos = {}; if (!mejor) for (const k of [.95, .85, .75]) { if (performance.now() > tope) break; const c = await leerCodigo(lz, centrada(lz, k), tope); if (c && (votos[c] = (votos[c] || 0) + 1) >= 2) return { n: c }; }
  return { q: mejor?.q, l: [...new Set([...Object.keys(votos), ...(mejor && mejor.l[0][1] >= .45 ? mejor.l.slice(0, 4).map(x => x[0]) : [])])].slice(0, 4) };
}
let revelando = false;
async function revelar() {
  if (revelando) return; revelando = true;
  try {
    for (let x; x = carrete.find(y => y.e === 'lee');) {
      try { const r = await todasEn(x.lz); if (r.v) { const si = r.v.filter(o => o.ok); contada(si.length); si.forEach(o => leida(o.num || o.l[0][0])); x.e = 'ok'; x.k = si.length; x.n = `${si.length} cartas`; for (const o of r.v) if (!o.ok) carrete.push({ id: ++disparo, mini: recorta(x.lz, o.q), e: 'duda', l: o.l.slice(0, 4).map(y => y[0]) }); $('#estado').textContent = `✓ Cartas añadidas: ${si.length}. Siguiente foto.`; } else if (r.n) { x.e = 'ok'; x.n = r.n; deUna(r.n); } else { contada(0); x.e = 'duda'; x.l = r.l; } } catch (e) { console.error(e); x.e = 'duda'; x.l = []; }
      x.lz = null; pintarCarrete();
    }
    const d = carrete.filter(x => x.e === 'duda').length; if (d) $('#estado').textContent = d === 1 ? 'Hay 1 foto sin reconocer. Tócala para decir cuál es.' : `Hay ${d} fotos sin reconocer. Tócalas para decir cuáles son.`;
  } finally { revelando = false; }
}
function pintarCarrete() {
  const ok = carrete.filter(x => x.e === 'ok'); if (ok.length > 8) carrete = carrete.filter(x => x.e !== 'ok' || ok.indexOf(x) >= ok.length - 8);
  const c = $('#carrete'); c.hidden = !carrete.length; c.innerHTML = [...carrete].reverse().map(x => `<button class="${x.e}" data-foto="${x.id}"${x.e === 'duda' ? '' : ' disabled'} aria-label="${x.e === 'lee' ? 'Leyendo la foto' : x.e === 'ok' ? x.n : 'Sin reconocer: di cuál es'}"><img src="${x.mini}" alt=""><i>${x.e === 'ok' ? x.k || '✓' : x.e === 'duda' ? '?' : ''}</i></button>`).join('');
}
let dudosa = 0;
$('#carrete').onclick = e => { const x = carrete.find(y => y.id === Number(e.target.closest('[data-foto]')?.dataset.foto)); if (x?.e !== 'duda') return; dudosa = x.id; sinLeer(x.l); if (!x.l.length) { $('#estado').textContent = 'No se parece a ninguna. Repite la foto o escribe el código abajo.'; carrete = carrete.filter(y => y !== x); dudosa = 0; pintarCarrete(); } };
$('#b-disparo').onclick = disparar; video.onclick = disparar;
// Carta recta en el centro que ocupa k de la imagen, para las pocas que no tienen ilustración en el catálogo
function centrada(lz, k) { const h = Math.min(lz.height, lz.width * 88 / 63) * k, w = h * 63 / 88, a = (1 - w / lz.width) / 2, b = (1 - h / lz.height) / 2; return [a, b, 1 - a, b, 1 - a, 1 - b, a, 1 - b]; }
function apagar() { vuelta++; $('#quieta').hidden = true; $('#b-disparo').hidden = $('#ayudas').hidden = $('#b-fallo').hidden = true; $('#v-escanear').classList.remove('viendo'); flujo?.getTracks().forEach(t => t.stop()); flujo = null; video.srcObject = null; $('#inicio').hidden = false; marcar(null); }

/* ---------- Página de archivador o varias cartas ---------- */
const hojas = iniciarVarias({ $, esc, ico, img, eur, carta: id => porId.get(id), preferida, existe: n => porNum.has(n), ficha, comunes, avisar, reducida, leerCodigo, ve: async (...a) => (await preparaOjo())(...a), deArchivo: f => deFoto(f, true) });
// Lo encontrado pasa a la lista de abajo, donde se cambia la versión y se guarda todo junto
function meterHoja(l) {
  for (const n of l) { const id = preferida(n), i = lote.findIndex(x => x.id === id), x = i < 0 ? { id, n: 0 } : lote.splice(i, 1)[0]; x.n++; lote.unshift(x); }
  pintarLote(); $('#estado').textContent = 'Añadidas a la lista. Haz otra foto o guárdalas todas.'; avisar(`${l.length} ${l.length === 1 ? 'carta añadida' : 'cartas añadidas'} a la lista`); $('#lote').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function lienzoDe(f) { const b = await createImageBitmap(f), e = Math.min(1, 2800 / Math.max(b.width, b.height)), lz = document.createElement('canvas'); lz.width = Math.round(b.width * e); lz.height = Math.round(b.height * e); lz.getContext('2d', { willReadFrequently: true }).drawImage(b, 0, 0, lz.width, lz.height); return lz; }
async function mirarHoja(lz) { return hojas.mirar(lz, t => { $('#estado').textContent = t; }); }
const NO_HOJA = 'No encuentro varias cartas. Haz la foto de frente, con la página entera, buena luz y sin flash.';
$('#foto-hoja').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) deFoto(f, true); };
$('#foto').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) deFoto(f); };
async function deFoto(f, hoja) {
  $('#estado').textContent = 'Leyendo la foto…';
  try {
    const lz = await lienzoDe(f); preguntar([]);
    if (hoja) { $('#estado').textContent = 'Buscando todas las cartas…'; const l = await mirarHoja(lz); if (l.length > 1) { contada(l.filter(o => o.ok).length); $('#estado').textContent = 'Foto leída'; return hojas.abrir(lz, l, meterHoja); } if (!l.length) { contada(0); $('#estado').textContent = NO_HOJA; return; } }
    const ve = await preparaOjo(), r = await ve(reducida(lz, 180), [0, ...VUELTAS]); if (segura(r) && ocupa(r, lz) > .5) return deUna(r.l[0][0]);
    // Por trozos: varias cartas, o una pequeña
    const l1 = hoja ? [] : await mirarHoja(lz); if (l1.filter(o => o.ok).length > 1) { contada(l1.filter(o => o.ok).length); $('#estado').textContent = 'Foto leída'; return hojas.abrir(lz, l1, meterHoja); }
    if (segura(r)) return deUna(r.l[0][0]); const una = l1.find(o => o.ok); if (una) return deUna(una.l[0][0]);
    const mejor = [r, ...l1].filter(posible).sort((a, b) => b.l[0][1] - a.l[0][1])[0]; if (mejor) { const c = await leerCodigo(lz, mejor.q); if (c && mejor.l.some(x => x[0] === c)) return deUna(c); }
    const votos = {}; for (const k of [1, .92, .85, .77, .7]) { const c = await leerCodigo(lz, centrada(lz, k)); if (c && (votos[c] = (votos[c] || 0) + 1) >= 2) return deUna(c); }
    const l = [...new Set([...Object.keys(votos), ...(mejor && mejor.l[0][1] >= .45 ? mejor.l.slice(0, 4).map(x => x[0]) : [])])].slice(0, 4);
    contada(0); if (l.length) { preguntar(l); $('#estado').textContent = 'No estoy seguro. ¿Es una de estas?'; }
    else $('#estado').textContent = 'No encuentro la carta en la foto. Prueba con más luz y sin reflejos, o escribe el código abajo.';
  } catch (err) { $('#estado').textContent = 'No se pudo leer la foto: ' + err.message; }
}
$('#b-camara').onclick = encender;
$('#manual').onsubmit = e => {
  e.preventDefault(); const t = $('#codigo').value.toUpperCase().replace(/[^A-Z0-9]/g, ''), c = t.replace(/(\d{3})$/, '-$1');
  if (porNum.has(c)) { $('#codigo').blur(); uso.dentro('k'); leida(c); if (rapido()) $('#codigo').value = ''; } else $('#estado').textContent = `No encuentro «${$('#codigo').value}». Ejemplo de código: OP05-119.`;
};
document.addEventListener('visibilitychange', () => { if (document.hidden && flujo) apagar(); });

/* ---------- Resto de pantallas ---------- */
function irA(v) {
  uso.abre(v === 'otra' ? paginaOtra : v);
  for (const b of document.querySelectorAll('nav [data-v]')) { const si = b.dataset.v === v; si ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); $('#v-' + b.dataset.v).hidden = !si; }
  $('#v-perfil').hidden = v !== 'perfil'; v === 'perfil' ? $('#b-yo').setAttribute('aria-current', 'page') : $('#b-yo').removeAttribute('aria-current');
  if ((v === 'perfil' || v === 'otra') && !matchMedia('(min-width:900px)').matches) document.querySelector('nav [data-v=portafolio]').setAttribute('aria-current', 'page');
  $('#v-empezar').hidden = v !== 'empezar'; $('#v-otra').hidden = v !== 'otra'; if (v !== 'escanear' && flujo) apagar();
  scrollTo(0, 0); if (v === 'inicio') panel.pintar(); if (v === 'mazos') mazos.pintar(); if (v === 'portafolio' && !datosM && mis.carteras.some(c => c.cartas.length)) pideDatos(() => pintarPortafolio()); if (v === 'sellado') colector.tienda(); if (v === 'buscar') { buscar(); if (matchMedia('(hover:hover)').matches) $('#q').focus(); }
}
document.querySelector('nav').onclick = e => {
  const v = e.target.closest('[data-v]')?.dataset.v; if (!v) return;
  if (v === 'coleccion' && !$('#v-coleccion').hidden) { abierta = null; pintarColeccion(); }
  const repite = v === 'mazos' && !$('#v-mazos').hidden;
  irA(v); if (repite) mazos.inicio();
};
for (const b of document.querySelectorAll('[data-ir]')) b.onclick = () => { irA(b.dataset.ir); $('#q').focus(); };
$('#carteras').onclick = $('#listas').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('nueva' in b.dataset) return formCartera(); vista = b.dataset.cartera; if (vista !== 'todos' && !LISTAS[vista]) ultima = vista; pintarPortafolio(); if (LISTAS[vista] && !matchMedia('(min-width:900px)').matches) $('#lista').scrollIntoView({ behavior: 'smooth' }); };
$('#compartir').onclick = () => compartirCartera();
$('#editar').onclick = () => formCartera(cartera(vista));
$('#es-don').onclick = () => { modo = 'dones'; abierta = null; acab = ''; filtro = 'todas'; $('#buscar-set').value = ''; pintarColeccion(); irA('coleccion'); };
$('#anadir').onclick = () => irA('buscar');
$('#vista-p').onclick = e => { const b = e.target.closest('button'); if (!b) return; vistaP = b.dataset.vp; localStorage.setItem('op-vista', vistaP); pintarPortafolio(); };
matchMedia('(min-width:900px)').addEventListener('change', () => { if (vistaP === 'carpeta') pintarPortafolio(); });
for (const s of ['#lista', '#resultados']) $(s).onclick = e => {
  if (colector.tocarCarpeta(e)) return;
  const c = e.target.closest('[data-compartir]'); if (c) return compartir(c.dataset.compartir);
  const a = e.target.closest('[data-anular]'); if (a) {
    const v = mis.ventas.find(x => x.v === a.dataset.anular), k = cartera(v.k); mis.ventas = mis.ventas.filter(x => x !== v);
    meter(k, { id: v.id, n: v.n, pagado: v.pagado, alta: Date.now(), nombre: v.nombre, estado: v.estado }); return guardar(`Venta anulada: ${v.nombre} vuelve a «${k.nombre}»`);
  }
  const b = e.target.closest('[data-id]'); if (b) abrirCarta(Number(b.dataset.id));
};
$('#lista').onchange = e => { if ('notis' in e.target.dataset) return ponerNotis(e.target.checked); const m = e.target.dataset.marca; if (!m) return; e.target.checked ? fuera.delete(m) : fuera.add(m); const s = aCompartir(); for (const b of document.querySelectorAll('[data-compartir]')) b.disabled = !(s.t.length + s.b.length); };
const ajustes = $('#ajustes');
/* ---------- Mazos ---------- */
const mazos = iniciarMazos({ jugarCon: id => { if (flujo) apagar(); combate.jugarCon(id); }, $, eur, esc, ico, img, pulsa, barra, avisar, guardar, abrirCarta, preferida, paraCardmarket: (l, o) => colector.paraCardmarket(l, o), ficha, mostrar, comunes, irA, libre, muro: () => muro('mazos'), pedirCuenta: () => pedirCuenta(), lector, porNum: () => porNum, mis: () => mis, carta: id => porId.get(id), versiones: n => porNum.get(n), idioma: () => idiomaPref, sellados: () => [...productos.values()], nombreSet: s => corto(exps.find(e => e[0].startsWith(s + ':') && e[1] === 'EN')?.[0] || s),
  meter: (k, id, n) => meter(k, { id, n, pagado: null, alta: Date.now(), nombre: porId.get(id).nombre, estado: '' }),
  // La carta tal como sale en ese mazo de inicio; si Cardmarket no la separa, la más barata
  deSet: (s, n) => { const l = (porNum.get(n) || []).filter(c => c.idioma === 'EN'), p = l.filter(c => c.set.startsWith(s + ':')); return [...(p.length ? p : l.filter(c => c.precio > 0))].sort((x, y) => !!x.tipo - !!y.tipo || (x.precio || 1e9) - (y.precio || 1e9))[0]?.id ?? (porNum.has(n) ? preferida(n) : null); },
  masBarata: n => { const l = (porNum.get(n) || []).filter(c => c.precio > 0), m = l.filter(c => c.idioma === idiomaPref), x = (m.length ? m : l).sort((a, b) => a.precio - b.precio)[0]; return x ? x.id : porNum.has(n) ? preferida(n) : null; } });
/* ---------- Combate ---------- */
const combate = iniciarCombate({ usa: k => uso.abre(k), dentro: k => uso.dentro(k), fallo: () => avisarFallo(), $, esc, ico, avisar, foto, libre, datos: () => mazos.datos(), mis: () => mis, cuenta: () => cuenta, carta: (n, id) => { const c = id && porId.get(id); return c?.num === n && c.img ? c : porNum.has(n) ? porId.get(preferida(n)) : null; },
  // Diseño de la mesa: en la cuenta si la hay y, si no, en este dispositivo
  mesa: { leer: () => { let l = null; if (libre() && mis.perfil.mesa) return mis.perfil.mesa; try { l = leerMesa(JSON.parse(localStorage.getItem('op-mesa'))); } catch { /* nada guardado */ } return l; }, poner: m => { if (libre()) { localStorage.removeItem('op-mesa'); mis.perfil.mesa = m; guardar(); } else try { m ? localStorage.setItem('op-mesa', JSON.stringify(m)) : localStorage.removeItem('op-mesa'); } catch { avisar('El navegador no deja guardar el diseño'); } } },
  fotoDe: (id, t) => { const c = porId.get(id); return !c?.img ? '' : t > 400 ? c.jp ? foto(c, 400) : fotoEn(c, 1000) : foto(c, t); },
  artesOficiales: (q, t) => { const p = sinTildes(t).split(/\s+/).filter(Boolean), ya = new Set(); if (q !== 'don' && t.trim().length < 2) return []; return cartas.filter(c => c.img && c.id > 0 && (q === 'don' ? c.tipo === 'don' : c.tipo !== 'don') && p.every(x => c.busca.includes(x)) && !ya.has(c.img) && ya.add(c.img)).slice(0, 700).map(c => ({ id: c.id, nombre: q === 'don' ? c.nombre.replace(/^DON!! /, '') : `${c.num} ${c.nombre}` })); },
  // Las ilustraciones distintas de una carta: primero la normal. Todas hacen lo mismo
  artes: n => { const v = c => c.idioma === idiomaPref ? 0 : c.idioma ? 2 : 1, ya = new Set(), rara = ['', 'foil', 'otras', 'alt', 'lider', 'sp', 'tr', 'wanted', 'oro', 'manga', 'super'], l = (porNum.get(n) || []).filter(c => c.img && c.id > 0).sort((x, y) => v(x) - v(y)).filter(c => !ya.has(c.img) && ya.add(c.img)); return l.map(c => ({ id: c.id, tipo: c.tipo, nombre: c.tipo && c.version ? c.version : !c.idioma ? 'Promo' : /^V\.\d|^$/.test(c.version) ? 'Normal' : c.version, set: codigoSet(c.set) || 'Promo' })).sort((x, y) => (x.nombre === 'Promo') - (y.nombre === 'Promo') || rara.indexOf(x.tipo) - rara.indexOf(y.tipo)); },
  guardarMazo: z => { let g = z.m && mis.mazos.find(m => m.m === z.m); if (!g) { let n = z.nombre.slice(0, 40), i = 2; while (mis.mazos.some(m => m.nombre === n)) n = `${z.nombre.slice(0, 36)} ${i++}`; g = { m: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), nombre: n }; mis.mazos.push(g); } else g.nombre = z.nombre.slice(0, 40); Object.assign(g, { l: z.l, c: z.c, x: z.x || {}, f: Date.now() }); guardar('Mazo guardado'); return g.m; },
  // Partida del combate al diario. Devuelve si se ha podido apuntar
  apuntar: p => { if (!libre()) return false; const m = mis.mazos.find(z => z.m === p.m); mis.partidas.push({ v: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), m: m ? m.m : 'l' + p.l.toLowerCase().replace(/\W/g, ''), l: p.l, nombre: String(p.nombre || '').slice(0, 40), r: p.r, p: p.p, g: p.g, f: Date.now(), nota: '', o: p.o, ...(p.u && p.a && { u: p.u, a: p.a }) }); guardar(); return true; }, alias: () => libre() && mis.perfil.liga ? mis.perfil.alias : '',
  borrarMazo: id => { mis.mazos = mis.mazos.filter(m => m.m !== id); guardar('Mazo borrado'); }, apodo: () => cuenta?.quien ? cuenta.quien.usuario || cuenta.quien.nombre.split(' ')[0] : '', pedirCuenta: (crear, luego) => pedirCuenta(luego, crear) });
$('#b-mas-p').onclick = e => { const b = e.currentTarget, si = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', si); $('#mas-p').classList.toggle('todo', si); b.querySelector('b').textContent = si ? 'Menos' : 'Más'; b.querySelector('use').setAttribute('href', si ? '#i-menos' : '#i-mas'); };
$('#b-combate2').onclick = $('#b-combate').onclick = () => { uso.abre('combate'); if (flujo) apagar(); combate.abrir(); };
/* ---------- Simulador de sobres: otra zona aparte ---------- */
const sobres = iniciarSobres({ dentro: k => uso.dentro(k), $, esc, ico, eur, fotoEn, repon, avisar, ficha, mostrar: () => mostrar(), comunes: e => comunes(e), cartas: () => cartas, carta: id => porId.get(id), productos: () => [...productos.values()], datos: () => mazos.datos(), mis: () => mis, guardar: () => guardar(), quien: libre, conCuenta: !!cuenta, esAdmin: () => cuenta?.quien ? cuenta.esAdmin() : Promise.resolve(false), reto: f => { let v = 0; try { v = leerRetos(JSON.parse(localStorage.getItem('op-retos')))[f] || 0; } catch { /* sin datos */ } return Math.max(v, libre() && mis.retos[f] || 0); },
  traer: x => social.traer(x), postal: d => postal.abrir(d), pedirCuenta: luego => pedirCuenta(luego), desea: id => { if (!libre()) return pedirCuenta(); if (mis.deseos.includes(id)) return avisar('Ya la tienes en Deseos'); mis.deseos.push(id); guardar('Añadida a tus deseos'); } });
if (location.hash === '#sobres-prueba') { history.replaceState(null, '', location.pathname + '#sobres'); }
$('#b-sobres').hidden = false;
const panel = iniciarPanel({ valores, $, esc, ico, eur, img, foto, curva, pct, signoPct, irA: v => { if (v !== 'reto') return irA(v); irA('coleccion'); abrirOtra('reto'); }, dentro: () => !!cuenta?.quien || !cuenta, mis: () => mis, cartas: () => cartas, carta: id => porId.get(id), lider: n => porId.get(preferida(n)), total: () => valorDe(mis.carteras.flatMap(c => c.cartas)) + colector.total(), meta: () => mazos.datos(), abrir: id => abrirCarta(id), viejos: () => preciosViejos(), sinRescate: () => sinRescate(), rescate: si => { if (si) return formCodigo(); localStorage.setItem('op-codigo-luego', diaN() + 14); panel.pintar(); }, zona: z => z === 'sobres' ? abreSobres() : $('#b-combate').click() });
// Día de los precios si llevan más de dos sin actualizarse; vacío si están al día
const fechaP = () => new Date(fecha.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')), preciosViejos = () => { const d = fecha && fechaP(); return d && Date.now() - d > 60 * 36e5 ? d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }) : ''; };
const abreSobres = () => { uso.abre('sobres'); if (flujo) apagar(); sobres.abrir(); };
$('#b-sobres').onclick = abreSobres; $('#reto-tira').addEventListener('click', e => { if (e.target.closest('[data-sobres]')) abreSobres(); });
/* ---------- Guía para empezar ---------- */
const empezar = iniciarEmpezar({ $, esc, ico, img, eur, irA, abrirCarta, avisar, sinTildes, hay: () => porId.size > 0, carta: n => { const l = porNum.get(n) || [], p = l.filter(c => c.idioma === 'EN' && c.img && c.precio > 0).sort((a, b) => a.precio - b.precio)[0]; return p || porId.get(preferida(n)); }, sellado: id => sellados[id] || 0, tcg: id => productos.get(id)?.tcg,
  trae: cod => copiasDe(cod) || new Set(cartas.filter(c => c.idioma === 'EN' && c.set.startsWith(cod + ':') && c.num).map(c => c.num)), tengo: () => { const m = new Map(); if (libre()) for (const k of mis.carteras) for (const y of k.cartas) { const n = porId.get(y.id)?.num; if (n) m.set(n, (m.get(n) || 0) + y.n); } return m; },
  barata: n => { const l = (porNum.get(n) || []).filter(c => c.precio > 0), e = l.filter(c => c.idioma === 'EN'); return Math.min(...(e.length ? e : l).map(c => c.precio), Infinity) === Infinity ? 0 : Math.min(...(e.length ? e : l).map(c => c.precio)); },
  mazos: () => mazos.datos(), verMeta: l => mazos.verMeta(l), alCambiar: () => { if (vista === 'avisos' || vista === 'ventas') vista = 'todos'; pintarPortafolio(); mazos.pintar(); } });
$('#b-empezar').onclick = $('#b-empezar2').onclick = () => empezar.abrir(); $('#b-guia').onclick = () => { $('#ajustes').close(); empezar.abrir(); };
for (const c of document.querySelectorAll('#ajustes [data-sencillo]')) { c.checked = document.documentElement.classList.contains('sencillo'); c.onchange = () => empezar.sencillo(c.checked); }
/* ---------- Perfil ---------- */
const perfil = iniciarPerfil({ $, repon, esc, ico, img, foto, eur, etiqueta, avisar, guardar, ficha, mostrar, comunes, irA, abrirCarta, albumes, progreso, poseidas, sinTildes, codigoSet, mis: () => mis, carta: id => porId.get(id), cartas: () => cartas, versiones: n => porNum.get(n), idioma: () => idiomaPref, quien: () => cuenta?.quien, vincular: () => vincular(), apodo: () => cuenta?.quien ? cuenta.quien.usuario || cuenta.quien.nombre.split(' ')[0] : '' });
/* ---------- Amigos, resumen semanal y calendario ---------- */
let paginaOtra = '', volverA = 'portafolio';
// Las otras webs de CartDex que ya usa esta cuenta, para cambiar con un toque. Salen de su ficha común; quien solo usa esta no ve nada
const WEB = '/', nomWeb = w => w === '/' ? 'One Piece' : w.slice(7).toUpperCase();
function pintaWebs() {
  const n = $('#webs'); let l = []; try { l = JSON.parse(localStorage.getItem('op-comun-' + cuenta?.quien?.uid))?.d?.j || []; } catch { /* sin ficha */ }
  l = [...new Set(['/', WEB, ...l])].filter(w => w === '/' || /^juegos\/[a-z]{2,8}$/.test(w)).sort(); n.hidden = l.length < 2 || !cuenta?.quien;
  n.innerHTML = n.hidden ? '' : l.map(w => w === WEB ? `<span aria-current="true">${nomWeb(w)}</span>` : `<a href="${w === '/' ? 'https://cartdex.github.io/' : `https://cartdex-${w.slice(7)}-beta.cartdex.workers.dev/`}">${nomWeb(w)}</a>`).join('');
}
const social = cuenta ? iniciarSocial({ webs: () => pintaWebs(), pedir: (f, crear) => pedirCuenta(f, crear), alDia: () => sincronizar(), abrir: () => abrirOtra('amigos'), $, esc, ico, eur, avisar, guardar, fila, ficha, mostrar, comunes, cuenta, perfil, mis: () => mis, carta: id => porId.get(id), quien: () => cuenta.quien, sobre: () => sobres.publico(), alJuntar: () => mercado.refresca(), ajustes: {
    leer: () => ({ tema: localStorage.getItem('op-tema'), moneda: localStorage.getItem('op-moneda'), lengua: localStorage.getItem('op-lengua'), nuevo: localStorage.getItem('op-nuevo') }),
    poner: d => { let otra = false; for (const [k, v] of Object.entries(d)) { if (!v || localStorage.getItem('op-' + k) === v) continue; localStorage.setItem('op-' + k, v); if (k === 'moneda' ? (v === 'USD') !== USD : k === 'lengua' && v !== (document.documentElement.lang || 'es')) otra = true; } ponerTema(); if (otra && !document.querySelector('dialog[open]') && !enCombate()) setTimeout(() => location.reload(), 300); } }, alQuitar: a => mercado.dejar(a).catch(e => avisar(`@${a} ya no está en tus amigos, pero el mercado no se ha podido actualizar: ${e.message}`)), hay: () => porId.size > 0, muro: () => muro('portafolio'),
  mias: () => { const m = new Map(mis.album.map(i => [i, 1])), n = new Map(); for (const y of mis.carteras.flatMap(k => k.cartas)) n.set(y.id, (n.get(y.id) || 0) + y.n); for (const [i, k] of n) m.set(i, k); return m; } }) : null;
const push = iniciarPush({ config: config?.avisos, cuenta, en: document.documentElement.lang === 'en' });
const mercado = cuenta ? iniciarMercado({ $, push, esc, ico, eur, avisar, fila, ficha, mostrar, comunes, cuenta, leerEuros, estados: ESTADOS, contacto: config.contacto, mis: () => mis, carta: id => porId.get(id), cartas: () => cartas, quien: () => cuenta.quien, muro: () => muro('portafolio'), pagina: () => paginaOtra, abrir: (k = 'mercado') => abrirOtra(k), usoFiltro, pideDatos,
  mias: () => new Set(poseidas()), quitarAmigo: a => social.quitar(a), bloquear: (u, a) => social.bloquear(u, a), bloqueado: u => social.bloqueado(u), leido: () => social.juntar(), alDia: async () => { await sincronizar(); return !aviso && !!sinc?.hora && Date.now() - sinc.hora < 6e4; } }) : null;
const novedades = iniciarNovedades({ $, esc, ico, eur, signo, signoPct, fila, carta: id => porId.get(id), mis: () => mis, idioma: () => idiomaPref === 'JP' ? 'JP' : 'EN', quien: libre, muro: () => muro('portafolio'), pagina: () => paginaOtra, nombre: n => porId.get(preferida(n))?.nombre || n });
const metas = iniciarMetas({ $, esc, ico, eur, fila, barra, avisar, guardar, mis: () => mis, albumes: () => albumes(idiomaPref), poseidas, quien: libre, muro: () => muro('portafolio'), pedirCuenta: () => pedirCuenta(), pagina: () => paginaOtra, abrir: () => abrirOtra('objetivos'), paraCardmarket: colector.paraCardmarket });
let retoC = null, retoI = null; // el reto va siempre con los precios de Cardmarket: así es el mismo para todo el mundo
const paraReto = () => { if (!USD) return cartas; if (retoC?.de !== cartas) { retoC = cartas.map(c => ({ ...c, precio: c.enEur })); retoC.de = cartas; retoI = new Map(retoC.map(c => [c.id, c])); } return retoC; };
const reto = iniciarReto({ $, esc, ico, eur: enEuros, fotoEn, etiqueta, avisar, sinTildes, guardar: () => guardar(), mis: () => mis, quien: libre, conCuenta: !!cuenta, cartas: paraReto, carta: id => USD ? (paraReto(), retoI.get(id)) : porId.get(id), abrirCarta: id => abrirCarta(id), datos: () => mazos.datos() });
const postal = iniciarPostal({ esc, ico, foto, repon, ficha, mostrar, comunes, avisar });
const admin = cuenta ? iniciarAdmin({ uso, esc, ico, cuenta }) : null;
const OTRAS = { admin: ['Panel de administrador', c => admin.pagina(c)], mercado: ['Mercado', c => mercado.pagina(c)], chats: ['Chats', c => mercado.pagina(c, true)], reto: ['Reto diario', c => reto.pagina(c)], amigos: ['Amigos', c => { c.id = 'amigos'; social.pintar(); }], semana: ['Tu semana', c => novedades.resumen(c)], objetivos: ['Objetivos', () => metas.pintar()], calendario: ['Calendario', c => novedades.calendario(c)], archivador: ['Archivador', () => colector.pintarArchivador()], centrado: ['Medir centrado', c => pantallaCentrado(c, { esc, ico, avisar, detectar: detectarCarta })] };
// Esquinas de la carta en una foto (de 0 a 1), si se reconoce
async function detectarCarta(lz) { const r = await (await preparaOjo())(reducida(lz, 180), [0, ...VUELTAS]); return posible(r) ? r.q : null; }
function abrirOtra(k) { const v = document.querySelector('main>section:not([hidden])')?.id.slice(2); if (v !== 'otra') volverA = v || 'portafolio'; paginaOtra = k; irA('otra'); $('#otra-t').textContent = OTRAS[k][0]; $('#otra').innerHTML = '<div><p class="suave">Cargando…</p></div>'; OTRAS[k][1]($('#otra').firstElementChild); if (['amigos', 'chats', 'mercado'].includes(k) && sinc?.hora && !pendiente()) social?.juntar(true); }
// Chats a la vista: un botón en la cabecera de cada pantalla (móvil) y otro en la barra (ordenador). El contador lo pone mercado.js
if (mercado) { const boton = '<button class="redondo b-chats" data-otra="chats" aria-label="Chats"><svg class="i" aria-hidden="true"><use href="#i-mensaje"/></svg></button>'; for (const b of document.querySelectorAll('.cabeza .b-lupa')) b.insertAdjacentHTML('beforebegin', boton); $('#b-ajustes2').insertAdjacentHTML('beforebegin', boton); }
if (!social) for (const b of document.querySelectorAll('[data-otra=amigos],[data-otra=mercado],[data-otra=chats]')) b.hidden = true;
// Donaciones: solo salen si hay un enlace en firebase-config.js. Se hacen fuera de CartDex
const apoyo = /^https:\/\//.test(config?.apoyo || '') ? config.apoyo : ''; $('#b-apoyo').hidden = !apoyo;
$('#b-apoyo').onclick = () => { ajustes.close(); ficha.innerHTML = `<div class="cab"><h2>Apoyar el proyecto</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div><p>CartDex lo hace una sola persona en su tiempo libre. Es gratis y sin publicidad.</p><p>Si te gusta, puedes ayudar con la cantidad que quieras. <b>Es voluntario:</b> no desbloquea nada ni da ventajas.</p><div class="acc"><a class="btn pri" target="_blank" rel="noopener" href="${esc(apoyo)}">${ico('corazon')}Hacer una donación</a></div><p class="suave">Se abre ${esc(new URL(apoyo).hostname)}. CartDex no ve ni guarda tus datos de pago.</p>`; ficha.onclick = comunes; mostrar(); };
// Carta sin imagen todavía: hueco liso en vez del icono de imagen rota
document.addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && !i.getAttribute('onerror')) i.classList.add('rota'); }, true);
// Si luego entra la foto de repuesto, vuelve a verse
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.classList.remove('rota'); }, true);
document.addEventListener('click', e => { const s = e.target.closest?.('[data-postal-set]'); if (s) return postalSet(s.dataset.postalSet); const b = e.target.closest?.('[data-otra]'); if (b) { metas.inicio(); return abrirOtra(b.dataset.otra); } if (e.target.closest?.('#v-otra [data-volver]')) return irA(volverA); const c = e.target.closest?.('#v-otra .carta[data-id]'); if (c) abrirCarta(Number(c.dataset.id)); });
navigator.serviceWorker?.addEventListener('message', e => { if (e.data === 'mensajes') return mercado?.verChats(); if (e.data === 'avisos') { vista = 'avisos'; pintarPortafolio(); irA('portafolio'); } });
const idiomaMazos = () => { $('#maz-idioma').innerHTML = [['EN', 'Inglés'], ['JP', 'Japonés']].map(([i, t]) => `<button data-idioma="${i}" aria-pressed="${idiomaPref === i}">${t}</button>`).join(''); };
$('#maz-idioma').onclick = e => { const i = e.target.dataset.idioma; if (i) { ponerIdioma(i); pintarColeccion(); } };
idiomaMazos();
// Aspecto: oscuro (de fábrica), claro o el del móvil
const noche = matchMedia('(prefers-color-scheme:dark)');
function ponerTema() {
  const t = localStorage.getItem('op-tema') || 'oscuro', real = t === 'auto' ? noche.matches ? 'oscuro' : 'claro' : t;
  document.documentElement.dataset.tema = real; document.querySelector('meta[name=theme-color]').content = real === 'oscuro' ? '#0b0a0c' : '#ffe9d2';
  for (const b of document.querySelectorAll('#tema button')) b.setAttribute('aria-pressed', b.dataset.tema === t);
}
$('#tema').onclick = e => { const t = e.target.dataset.tema; if (t) { localStorage.setItem('op-tema', t); ponerTema(); social?.juntar(); } };
noche.addEventListener('change', ponerTema); ponerTema();
$('#b-tema').onclick = () => { localStorage.setItem('op-tema', document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro'); ponerTema(); social?.juntar(); };
// La barra de búsqueda de arriba (ordenador) lleva a Buscar con lo que se escribe
{ const g = $('#busca-g'), i = g.querySelector('input'), va = () => { if (!i.value.trim()) return; const t = i.value; i.value = ''; irA('buscar'); $('#q').value = t; $('#q').focus(); buscar(); }; i.oninput = va; g.onsubmit = e => { e.preventDefault(); va(); }; }
$('#b-ajustes').onclick = () => { ajustes.showModal(); $('#b-contar').checked = uso.activo(); const q = cuenta?.quien?.uid; if (q) cuenta.esAdmin().then(si => { $('#b-admin').hidden = !si || cuenta.quien?.uid !== q; if (si) admin.pendientes().then(n => { $('#admin-n').textContent = n ? n === 1 ? '1 mensaje en el buzón' : `${n} mensajes en el buzón` : ''; }, () => {}); }, () => {}); };
$('#b-contar').onchange = e => uso.poner(e.target.checked);
$('#b-admin').onclick = () => { ajustes.close(); abrirOtra('admin'); };
ajustes.onclick = e => { if (e.target === ajustes || e.target.closest('[data-cerrar]')) ajustes.close(); };
const SECCION = { inicio: 'Inicio', escanear: 'Escanear', coleccion: 'Colección', portafolio: 'Portafolio', sellado: 'Sellado', mazos: 'Mazos', buscar: 'Buscar', perfil: 'Perfil', empezar: 'Empezar' };
let version = '?'; if (self.caches) caches.keys().then(k => { version = k.filter(x => /^op-\d+$/.test(x)).sort((a, b) => a.slice(3) - b.slice(3)).at(-1) || '?'; }).catch(() => {});
const avisarFallo = iniciarFallo({ $, esc, avisar, config, contacto: config?.contacto, puede: uso.puede, version: () => version, ficha, mostrar, comunes, donde: () => { if (!$('#combate').hidden) return 'Combate'; const v = document.querySelector('main>section:not([hidden])')?.id.slice(2); return v === 'otra' ? $('#otra-t').textContent : SECCION[v] || v; } });
iniciarInstalar({ $, ico, avisar });
$('#b-avisar').onclick = () => { ajustes.close(); avisarFallo('i'); };
const nuevo = iniciarNuevo({ esc, ico, ficha, mostrar, comunes, hay: k => k === 'codigo' ? !!config?.codigo : k === 'avisos' && !!config?.avisos?.url, ir: k => k === 'amigos' ? social?.invitar() : k === 'buzon' ? avisarFallo('i') : k === 'combate' ? combate.abrir() : k === 'sobres' ? abreSobres() : k === 'instalar' ? document.querySelector('#ajustes [data-instalar]').click() : k === 'mercado' ? abrirOtra(k) : k === 'inicios' ? (irA('sellado'), colector.verST()) : k === 'prohibidas' ? mazos.ver('ban') : irA(k) });
$('#b-nuevo').onclick = () => { ajustes.close(); nuevo.abrir(); };
// Idioma de la app: se guarda en el dispositivo y se vuelve a cargar
const marcarLengua = () => document.querySelectorAll('[data-lengua]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lengua === document.documentElement.lang));
if (document.documentElement.lang === 'en') localStorage.setItem('op-lengua', 'en'); // elegido solo por el idioma del móvil: se mantiene en la siguiente visita
// En el móvil, un botón en las pantallas donde se miran precios: enseña la moneda y, al tocarlo, pasa a la otra
for (const s of ['inicio', 'portafolio', 'sellado']) $(`#v-${s} .cabeza .b-lupa`).insertAdjacentHTML('beforebegin', `<button class="redondo mon-m" data-moneda="${USD ? 'EUR' : 'USD'}" aria-label="${USD ? 'Precios en dólares. Cambiar a euros' : 'Precios en euros. Cambiar a dólares'}"><b>${SIGNO}</b></button>`);
// La app se recarga al cambiar: se vuelve a la misma pantalla
const cambiaMoneda = m => { const v = document.querySelector('main>section:not([hidden])')?.id.slice(2); if (!location.hash && ['coleccion', 'portafolio', 'sellado', 'mazos', 'buscar', 'escanear'].includes(v)) history.replaceState(history.state, '', '#' + v); eligeMoneda(m); };
for (const b of document.querySelectorAll('[data-moneda]')) { if (!b.matches('.mon-m')) b.setAttribute('aria-pressed', b.dataset.moneda === 'USD' === USD); b.onclick = () => { if (b.dataset.moneda === 'USD' !== USD) cambiaMoneda(b.dataset.moneda); }; }
marcarLengua(); document.addEventListener('click', e => { const l = e.target.closest?.('[data-lengua]')?.dataset.lengua; if (!l || l === document.documentElement.lang) return; localStorage.setItem('op-lengua', l); location.reload(); });
$('#ayuda').onclick = () => { ajustes.close(); bienvenida(); };
// Portada: lo primero que ve quien entra por primera vez. El texto está en la página; aquí se ponen las cartas y los precios de hoy
function bienvenida() { document.documentElement.classList.add('en-portada'); scrollTo(0, 0); portadaDemo(); }
function portadaDemo() {
  if (!cartas.length) return; const top = cartas.filter(c => c.idioma === 'EN' && c.id > 0 && c.img && c.seguro && !c.tipo && c.num && c.precio), nueva = [...new Set(top.map(c => codigoSet(c.set)).filter(s => /^OP/.test(s)))].sort().at(-1), l = top.filter(c => codigoSet(c.set) === nueva && c.num.startsWith(nueva)).sort((a, b) => b.precio - a.precio), c = l[0]; if (!c) return;
  const pie = y => `<p><span><b>${esc(y.nombre)}</b><small>${y.num} · ${esc(etiqueta(y))}</small></span><strong>${eur(y.precio)}</strong></p>`, ya = porId.get(Number($('#por-carta .por-foco')?.dataset.n));
  // La página publicada ya trae la carta puesta: solo falta su precio
  if (ya) $('#por-carta p').outerHTML = pie(ya); else $('#por-carta').innerHTML = `<div class="por-foco"><img src="${esc(fotoEn(c, 400))}" alt="" fetchpriority="high"><i></i></div>${pie(c)}`;
  // Solo cartas cuya imagen ya existe: las recién salidas a veces no la tienen
  const conFoto = (t, n) => Promise.all(t.map(y => new Promise(r => { const i = new Image(); i.onload = () => r(y); i.onerror = () => r(null); i.src = fotoEn(y, 200); }))).then(v => v.filter(Boolean).slice(0, n));
  conFoto(top.filter(y => /^OP(0[5-9]|1\d)/.test(y.num) && y !== c).sort((a, b) => b.precio - a.precio).slice(0, 14), 9).then(v => { $('#por-nueve').innerHTML = v.map(y => `<span><img src="${esc(fotoEn(y, 200))}" alt=""></span>`).join(''); });
  const mueve = top.filter(y => y.precio >= 3 && pct(y) != null && Math.abs(pct(y)) < 60), sube = [...mueve].sort((a, b) => pct(b) - pct(a)), baja = [...sube].reverse();
  Promise.all([conFoto(sube.slice(0, 6), 2), conFoto(baja.slice(0, 6), 1)]).then(v => { $('#por-curva').innerHTML = v.flat().map(y => `<p><img src="${esc(fotoEn(y, 200))}" alt=""><span><b>${esc(y.nombre)}</b><small>${y.num}</small></span><span><b>${eur(y.precio)}</b><small>${signoPct(pct(y))}</small></span></p>`).join(''); });
  mazos.datos().then(d => { const m = d?.meta?.mazos.slice(0, 3).map(y => porId.get(preferida(y.l))).filter(y => y?.img); if (m?.length) $('#por-mazo').innerHTML = m.map(y => `<img src="${esc(fotoEn(y, 200))}" alt="" loading="lazy">`).join(''); }).catch(() => {});
}
$('#portada').onclick = e => { const v = e.target.closest('[data-por]')?.dataset.por; if (v) dePortada(v); };
// En el móvil, «Escanear» abre ya la cámara
function dePortada(v) { window.opPulsa = null; localStorage.setItem('op-visto', '1'); document.documentElement.classList.remove('en-portada'); if (v === 'nuevo') { empezar.sencillo(true); return empezar.abrir(); } irA(v); if (v === 'escanear' && matchMedia('(pointer:coarse)').matches && !flujo) encender();
}
$('#orden').onchange = pintarPortafolio;
// Con el buscador vacío: las más valiosas en tu idioma
const valiosas = () => { const t = poseidas(); return `<h2 class="sub">Las más valiosas</h2><div class="rejilla top">${cartas.filter(c => c.idioma === idiomaPref && c.img && c.seguro).sort((a, b) => b.precio - a.precio).slice(0, 24).map(c => cromo([c], t, true).replace('class="falta"', '')).join('')}</div>`; };
function buscar() {
  $('#q-idioma').innerHTML = [['EN', 'Inglés'], ['JP', 'Japonés']].map(([i, t]) => `<button data-idioma="${i}" aria-pressed="${idiomaPref === i}">${t}</button>`).join('');
  const p = sinTildes($('#q').value).split(' ').filter(Boolean);
  let r = p.join('').length < 2 ? [] : cartas.filter(c => p.every(x => c.busca.includes(x))).sort((a, b) => (b.idioma === idiomaPref) - (a.idioma === idiomaPref) || b.precio - a.precio);
  if (r.some(c => c.idioma === idiomaPref)) r = r.filter(c => c.idioma === idiomaPref || !c.idioma);
  $('#resultados').innerHTML = p.join('').length < 2 ? valiosas() : r.slice(0, 60).map(c => fila(c, c.precio ? eur(c.precio) : 'Sin precio')).join('') + (r.length > 60 ? `<p class="suave">Mostrando 60 de ${r.length}. Escribe algo más para afinar.</p>` : !r.length && p.join('').length > 1 ? '<p class="suave">Ninguna carta coincide.</p>' : '');
}
let pausa; $('#q').oninput = () => { clearTimeout(pausa); pausa = setTimeout(buscar, 150); };
$('#q-idioma').onclick = e => { const i = e.target.dataset.idioma; if (i) { ponerIdioma(i); pintarColeccion(); } };
$('#exportar').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(mis)], { type: 'application/json' }));
  a.download = `cartdex-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('#importar').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()), l = leerDatos(d), n = l.carteras.reduce((s, c) => s + c.cartas.length, 0) + l.album.length;
    if (!n && !l.favs.length && !l.deseos.length && !l.ventas.length && !l.mazos.length && !l.partidas.length && !l.sellado.length && !l.graduadas.length && !l.archivos.length && !l.metas.length) throw 0;
    for (const c of ['favs', 'deseos', 'ventas', 'alertas', 'hist', 'mazos', 'partidas', 'amigos', 'sellado', 'graduadas', 'archivos', 'metas', 'retos', 'perfil', 'sim', 'semanas']) if (!Array.isArray(d) && !d[c] || Array.isArray(d)) l[c] = mis[c]; // copias anteriores a esa función
    ajustes.close();
    if (!poseidas().size && !mis.favs.length || confirm(`Se sustituirán todos tus portafolios y tu colección por los de la copia (${n} cartas distintas)${sinc ? ', también en tus otros dispositivos' : ''}. ¿Seguir?`)) { await copiaHoy(previo, true); mis = l; vista = 'todos'; ultima = mis.carteras[0].id; guardar('Copia restaurada'); }
  } catch { alert('Ese archivo no es una copia válida del portafolio.'); }
};

$('#b-copias').onclick = () => { ajustes.close(); if (!libre()) return pedirCuenta(); formCopias(); };
$('#a-csv').onclick = () => { if (!libre()) { ajustes.close(); return pedirCuenta(); } colector.exportar(); };
$('#de-csv').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; ajustes.close(); if (!libre()) return pedirCuenta(); colector.importar(f); };

/* ---------- Sincronización ---------- */
let SINC = cuenta ? 'op-nube-' + (cuenta.quien?.uid || '') : 'op-sync';
const vueltaNube = cuenta ? cuenta.vuelta : vueltaGist;
let sinc = null, ocupado = false, otra = false, espera3, aviso = '';
const leerSinc = () => { try { const s = JSON.parse(localStorage.getItem(SINC)); if (cuenta) return cuenta.quien ? s?.uid ? s : { uid: cuenta.quien.uid, v: 0, base: null } : null; return s?.clave ? s : null; } catch { return null; } };
const releer = () => { try { const d = localStorage.getItem(CLAVE); if (d && d !== JSON.stringify(mis)) { mis = leerDatos(JSON.parse(d)); previo = JSON.stringify(mis); return true; } } catch {} return false; };
function pintarSinc() {
  if (cuenta) {
    const q = cuenta.quien; if (!q) { $('#b-admin').hidden = true; if (paginaOtra === 'admin' && !$('#v-otra').hidden) irA('coleccion'); } $('#sinc').textContent = q ? q.usuario || q.correo || q.nombre || 'Mi cuenta' : 'Entrar'; $('#salir').hidden = $('#borrar-cuenta').hidden = $('#b-usuario').hidden = !q; $('#b-vincular').hidden = !q; $('#b-codigo').hidden = !q?.usuario || !config.codigo; $('#vincular-t').textContent = q?.google ? 'Correo vinculado' : 'Vincular correo electrónico'; $('#vincular-c').textContent = q?.google ? q.correo : 'Para no perder la cuenta si olvidas la contraseña'; $('#usuario-t').textContent = q?.usuario ? 'Cambiar contraseña' : 'Crear usuario y contraseña';
    $('#exportar').hidden = $('#importar').parentElement.hidden = !q; $('#sinc-estado').textContent = !q ? 'Para guardar tus cartas y tenerlas en todos tus dispositivos.' : aviso || (sinc?.hora ? `Guardado en la nube: ${new Date(sinc.hora).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}` : 'Guardando en la nube…'); return;
  }
  $('#sinc').textContent = sinc ? 'Sincronización activada' : 'Sincronizar móvil y ordenador';
  $('#sinc-estado').textContent = !sinc ? '' : aviso || (sinc.hora ? `Última vez: ${new Date(sinc.hora).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}` : 'Sincronizando…');
}
// Con cuenta, cada consulta gasta del límite diario gratis. Sin cambios aquí y recién mirado, no hace falta preguntar otra vez a la nube
const pendiente = () => { const s = leerSinc(); return !s?.base || !iguales(leerDatos(s.base), mis); };
function quiza(rato = 6e4) { if (!sinc || cuenta && Date.now() < sinPase) return; if (cuenta && Date.now() - (leerSinc()?.hora || 0) < rato && !pendiente()) return; return sincronizar(); }
let sinPase = 0; // si se agota el límite gratis, se espera antes de volver a probar
function programar(ms = cuenta ? 5000 : 2500) { if (!sinc) return; clearTimeout(espera3); espera3 = setTimeout(() => quiza(12e4), ms); }
async function sincronizar() {
  if (!sinc) return; if (ocupado) { otra = true; return; }
  if (ficha.open) return; // al cerrar la ficha se vuelve a intentar
  ocupado = true;
  const trabajo = async () => {
    sinc = leerSinc(); if (!sinc) return; // otra pestaña puede haberla cambiado
    const bien = await vueltaNube(sinc, {
      leer: () => { if (ficha.open || !leerSinc()) return null; releer(); return mis; },
      poner: d => { copiaHoy(); mis = d; escribir(); pintar(); }, limpiar: leerDatos,
      guardarEstado: (s, antes) => { if (leerSinc()) localStorage.setItem(SINC, JSON.stringify(antes ? s : { ...s, hora: Date.now() })); }
    });
    if (bien && leerSinc()) { sinc.hora = Date.now(); localStorage.setItem(SINC, JSON.stringify(sinc)); social?.juntar().then(() => social.publicar()); if (cuenta && colector.viejos().length) cuenta.esAdmin().then(si => { if (si) colector.borraViejos(); }).catch(() => {}); if (cuenta) { const n = localStorage.getItem('op-mer-' + cuenta.quien?.uid); cuenta.marcar({ u: cuenta.quien?.usuario || '', g: mis.perfil?.alias || '', p: mis.perfil?.alias ? 1 : 0, m: n === null ? 0 : 1, a: Math.min(200, Number(n) || 0) }); localStorage.removeItem(SUELTOS); localStorage.removeItem(VIEJA); } }
    aviso = ''; sinPase = 0;
  };
  try { await (navigator.locks ? navigator.locks.request('op-sync', trabajo) : trabajo()); }
  catch (e) { if (e.lleno) sinPase = Date.now() + 18e5; aviso = e.red ? 'Sin conexión: se sincronizará cuando vuelva.' : `No se ha podido sincronizar: ${e.message}.`; }
  ocupado = false; pintarSinc(); if (otra) { otra = false; programar(500); }
}
function formSinc() {
  ficha.innerHTML = `<div class="cab"><h2>Sincronizar móvil y ordenador</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>` + (sinc
    ? `<p>Este dispositivo está conectado. Los cambios se guardan solos en tu cuenta de GitHub y llegan a los demás.</p>
      <div class="acc"><button class="pri" data-ya>Sincronizar ahora</button><button data-fuera>Desconectar</button></div><p class="suave">Al desconectar, tus cartas se quedan aquí. Para anular la clave, bórrala en GitHub: Settings → Developer settings → Personal access tokens.</p>`
    : `<p>Usa tu cuenta gratis de GitHub para guardar el portafolio. Haz esto una vez en cada dispositivo:</p>
      <ol><li><a target="_blank" rel="noopener" href="https://github.com/settings/tokens/new?scopes=gist&description=Portafolio%20One%20Piece">Crea una clave en GitHub</a>. Deja marcado solo «gist» y elige cuánto dura.</li><li>Pulsa «Generate token» y copia la clave, que empieza por <b>ghp_</b>.</li><li>Pégala aquí.</li></ol>
      <form><div class="campos una"><label>Clave<input name="clave" type="password" required autocomplete="off" spellcheck="false" placeholder="ghp_…"></label></div><p class="baja" role="alert" hidden></p><div class="acc"><button class="pri">Conectar</button></div></form>
      <p class="suave">La clave es como una contraseña: se guarda solo en este dispositivo y da acceso a tus gists de GitHub. No la compartas. La copia va en un gist secreto: no sale en tu perfil, pero quien tuviera su enlace podría verla.</p>`);
  ficha.onclick = e => {
    if (e.target.closest('[data-ya]')) { ficha.close(); return sincronizar(); }
    if (e.target.closest('[data-fuera]')) { localStorage.removeItem(SINC); sinc = null; aviso = ''; pintarSinc(); return ficha.close(); }
    comunes(e);
  };
  const f = ficha.querySelector('form'); if (f) f.onsubmit = async e => {
    e.preventDefault(); const b = f.querySelector('button'), p = f.querySelector('[role=alert]'); b.disabled = true; b.textContent = 'Conectando…'; p.hidden = true;
    try { const s = await conectar(f.clave.value.trim()); localStorage.setItem(SINC, JSON.stringify(s)); sinc = s; aviso = ''; pintarSinc(); ficha.close(); }
    catch (x) { p.textContent = x.message + '.'; p.hidden = false; b.disabled = false; b.textContent = 'Conectar'; }
  };
  mostrar();
}
$('#b-sinc').onclick = () => { ajustes.close(); if (!cuenta) return formSinc(); if (!cuenta.quien) return pedirCuenta(); aviso = ''; sincronizar().then(() => avisar(aviso || 'Todo guardado en la nube')); };
ficha.addEventListener('close', () => programar(cuenta ? 5000 : 300));
addEventListener('online', () => quiza());
// Al irse se guarda lo que falte; al volver se mira si hay algo nuevo de otro dispositivo
document.addEventListener('visibilitychange', () => quiza(document.hidden ? Infinity : 15e3));
setInterval(() => { if (!document.hidden && (!cuenta || Date.now() - (sinc?.hora || 0) > 6e5)) quiza(6e5); }, 60000);
// Cambios hechos en otra pestaña de este mismo dispositivo
addEventListener('storage', e => {
  if (e.key === SINC) { sinc = leerSinc(); pintarSinc(); }
  if (e.key === CLAVE && !ficha.open && releer()) pintar();
});

/* ---------- Cuenta con Google ---------- */
const acceso = $('#acceso'), GOOGLE = '<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 010-9.200l-8-6.200a24 24 0 000 21.600l8-6.200z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';
let luego = null;
const PORQUE = { portafolio: ['Tu portafolio', 'Guarda tus cartas, mira cuánto valen y tenlas en el móvil y en el ordenador.'], mazos: ['Tus mazos', 'Crea o importa mazos, recibe consejos para mejorarlos, mira qué comprar y lleva un diario de partidas.'] };
const muro = k => `<div class="muro panel">${ico(k)}<h2>${PORQUE[k][0]}</h2><p>${PORQUE[k][1]}</p><div class="acc"><button class="pri" data-acceso="crear">Crear cuenta</button><button data-acceso>Iniciar sesión</button></div><p class="suave">Es gratis. Sin cuenta puedes seguir viendo las colecciones, los precios y los mazos de torneo.</p></div>`;
// Lista de requisitos que se va marcando mientras se escribe la contraseña
function reglas(f) {
  const u = f.querySelector('.reglas'); u.innerHTML = REGLAS.map(r => `<li>${r[0]}<span class="oculto"></span></li>`).join('');
  const ver = () => REGLAS.forEach((r, i) => { const si = r[1](f.clave.value), li = u.children[i]; li.classList.toggle('si', si); li.lastChild.textContent = si ? ': cumplido' : ': falta'; });
  f.clave.oninput = ver; f.onreset = () => setTimeout(ver); ver();
}
function modoAcceso(crear) {
  $('#olvido-codigo').hidden = !config.codigo; $('#f-usuario').hidden = $('#acceso-olvido').hidden = crear; $('#f-registro').hidden = !crear; $('#acceso-error').hidden = true; acceso.querySelector('h2').textContent = crear ? 'Crea tu cuenta' : 'Entra en CartDex';
  for (const b of $('#acceso-modo').children) b.setAttribute('aria-pressed', (b.dataset.modo === 'crear') === crear);
}
// Solo se recuerda el nombre de usuario, nunca la contraseña
const K_USUARIO = 'op-usuario-recordado', recordar = u => u ? localStorage.setItem(K_USUARIO, u.trim()) : localStorage.removeItem(K_USUARIO);
const errorAcceso = e => { if (e.nada) return; const p = $('#acceso-error'); p.textContent = (e.red ? 'No hay conexión. Prueba más tarde' : e.message) + '.'; p.hidden = false; if (e.fuera) p.insertAdjacentHTML('beforeend', ` Estás en ${esc(location.host)}. <a href="https://cartdex.github.io/">Abre cartdex.github.io</a> y entra desde ahí.`); };
function pedirCuenta(despues = null, crear = false) { uso.paso('v');
  luego = despues; const b = $('#b-google'), r = $('#f-registro .pri'); modoAcceso(crear); $('#f-usuario').clave.value = $('#f-registro').clave.value = ''; reglas($('#f-registro')); $('#f-recupera').reset(); reglas($('#f-recupera')); $('#acceso-olvido').open = false; b.disabled = r.disabled = true; b.innerHTML = 'Preparando…'; { const f = $('#f-usuario'), u = localStorage.getItem(K_USUARIO); f.recordar.checked = localStorage.getItem('op-no-recordar') !== '1'; if (u) f.usuario.value = u; } if (!acceso.open) acceso.showModal(); if (!crear && $('#f-usuario').usuario.value) $('#f-usuario').clave.focus();
  // Se prepara antes de pulsar: si no, el navegador bloquearía la ventana de Google
  cuenta.preparar().then(() => { b.disabled = r.disabled = false; b.innerHTML = `${GOOGLE}Continuar con Google`; }, e => { errorAcceso(e); b.innerHTML = 'Continuar con Google'; });
}
function alCambiarCuenta(q) {
  CLAVE = q ? 'op-datos-' + q.uid : SUELTOS; SINC = 'op-nube-' + (q?.uid || ''); aviso = ''; mis = deAqui(); previo = JSON.stringify(mis); vista = 'todos'; ultima = mis.carteras[0].id; sinc = leerSinc();
  if (q) { localStorage.setItem('op-visto', '1'); document.documentElement.classList.remove('en-portada'); uso.paso('c'); anotar(); escribir(); } else if (!$('#v-perfil').hidden) irA('portafolio');
  ponerCuenta(); mercado.cambiaCuenta(); mazos.cambiaCuenta(); combate.cambiaCuenta(); pintar(); pintarLote(); pintarSinc();
  if (q) { if (acceso.open) acceso.close(); avisar(`Hola${q.nombre || q.usuario ? ', ' + (q.nombre.split(' ')[0] || q.usuario) : ''}. Tus cartas se guardan en tu cuenta`); const f = luego; luego = null; f ? f() : (!$('#v-escanear').hidden || !$('#v-coleccion').hidden) && !flujo && irA('portafolio'); sincronizar().finally(() => { if (!f && cuenta.quien?.uid === q.uid && !cuenta.quien.usuario && !localStorage.getItem('op-usuario-visto') && !document.querySelector('dialog[open]')) formUsuario(true); }); }
}
// Usuario y contraseña de esta cuenta, para entrar sin pasar por Google
async function vincular() { try { await cuenta.vincular(); pintarSinc(); pintar(); if (ficha.open && ficha.querySelector('[data-enlaza]')) ficha.close(); avisar(`Correo vinculado: ${cuenta.quien.correo}`); } catch (e) { if (!e.nada) avisar(e.message); } }
// Correo de la cuenta: verlo, vincularlo o quitarlo. Pasa por Google, que comprueba que es de esa persona
function formCorreo() {
  const q = cuenta.quien; if (!q) return;
  ficha.innerHTML = `<div class="cab"><h2>Correo electrónico</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>` + (q.google
    ? `<p>Tu correo vinculado es <b class="correo">${esc(q.correo)}</b>.</p><p class="suave">Con él puedes pulsar «Entrar con Google» y, si olvidas la contraseña, poner otra en Ajustes.</p>` + (q.usuario
      ? `<form><h3>Cambiar o quitar el correo</h3><p class="suave">Para usar otro, primero quita este y después vincula el nuevo. No se pierde ninguna carta.</p><div class="campos una"><label>Contraseña de CartDex<input name="actual" type="password" maxlength="100" required autocomplete="current-password"></label></div><p class="baja" role="alert" hidden></p><div class="acc"><button>Quitar este correo</button></div></form>`
      : '<p class="suave">Ahora solo puedes entrar con este correo. Para poder cambiarlo, crea antes tu usuario y contraseña.</p><div class="acc"><button class="pri" data-crea>Crear usuario y contraseña</button></div>')
    : `<p>Es opcional. Si olvidas la contraseña, podrás entrar con tu correo y poner otra. Tu usuario y tus cartas siguen igual.</p><div class="acc"><button class="pri" data-enlaza>Vincular con Google</button></div><p class="suave">Se abre una ventana de Google para comprobar que el correo es tuyo. Sirve Gmail o cualquier correo que uses como cuenta de Google.</p>`);
  ficha.onclick = e => { if (e.target.closest('[data-enlaza]')) return vincular(); if (e.target.closest('[data-crea]')) return formUsuario(); comunes(e); };
  const f = ficha.querySelector('form'); if (f) f.onsubmit = async e => {
    e.preventDefault(); const p = f.querySelector('[role=alert]'), b = f.querySelector('button'); p.hidden = true; b.disabled = true;
    try { await cuenta.desvincular(f.actual.value); pintarSinc(); pintar(); formCorreo(); avisar('Correo quitado. Ahora entras con tu usuario y contraseña'); } catch (e) { if (!e.nada) { p.textContent = e.message + '.'; p.hidden = false; } } finally { b.disabled = false; }
  };
  if (!ficha.open) ficha.showModal();
}
function formUsuario(nuevo = false) {
  const q = cuenta.quien, ya = q.usuario, pide = ya && q.google === false; localStorage.setItem('op-usuario-visto', '1');
  ficha.innerHTML = `<div class="cab"><h2>${ya ? 'Cambiar contraseña' : 'Crea tu usuario'}</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>
    <p>${ya ? `Tu usuario es <b>${esc(ya)}</b>.` : 'Así podrás entrar con usuario y contraseña, sin pasar por Google. Es la misma cuenta, con las mismas cartas.'}</p>
    <form><div class="campos una"><label${ya ? ' hidden' : ''}>Usuario<input name="usuario" maxlength="20" required autocapitalize="none" spellcheck="false" autocomplete="username" placeholder="Por ejemplo: zoro92" value="${esc(ya || '')}"></label>
      ${pide ? '<label>Contraseña actual<input name="actual" type="password" maxlength="100" required autocomplete="current-password"></label>' : ''}<label>Contraseña nueva<input name="clave" type="password" maxlength="100" required autocomplete="new-password"></label></div><ul class="reglas"></ul>
    <label class="ver"><input type="checkbox" data-ver> Ver contraseña</label><p class="baja" role="alert" hidden></p>
    <div class="acc"><button class="pri">${ya ? 'Cambiar contraseña' : 'Crear usuario'}</button>${nuevo ? '<button type="button" data-cerrar>Ahora no</button>' : ''}</div></form>
    <p class="suave">${ya ? '' : 'El usuario no se puede cambiar después. '}No uses la contraseña de tu correo. ${pide ? 'Después te damos un código de recuperación nuevo: el anterior deja de valer.' : 'Si la olvidas, entra con Google y pon otra aquí.'}</p>`;
  ficha.onclick = comunes; const f = ficha.querySelector('form'), p = f.querySelector('[role=alert]'), b = f.querySelector('.pri');
  f.querySelector('[data-ver]').onchange = e => { f.clave.type = e.target.checked ? 'text' : 'password'; };
  f.onsubmit = async e => {
    e.preventDefault(); p.hidden = true; b.disabled = true;
    try { await cuenta.ponerClave(f.usuario.value, f.clave.value, f.actual?.value); pintarSinc(); ficha.close(); avisar(ya ? 'Contraseña cambiada' : `Usuario creado: ${cuenta.quien.usuario}`); if (pide) formCodigo(f.clave.value); else sinCodigo(); }
    catch (e) { if (!e.nada) { p.textContent = e.message + '.'; p.hidden = false; } } finally { b.disabled = false; }
  };
  reglas(f);
  if (!ficha.open) ficha.showModal();
}
// Código de recuperación. Si se acaba de escribir la contraseña, sale directamente; si no, se pide
const K_COD = () => 'op-codigo-' + cuenta.quien?.uid, diaN = () => Math.floor(Date.now() / 864e5), sinCodigo = (si = 0) => localStorage.setItem(K_COD(), `${si}|${diaN()}`);
function ensenaCodigo(codigo) {
  const q = cuenta.quien; sinCodigo(1);
  ficha.innerHTML = `<div class="cab"><h2>Tu código de recuperación</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div><p>Si olvidas la contraseña, con este código podrás poner otra. <b>Guárdalo ahora: no se puede volver a ver.</b></p><p class="codigo-r">${codigo}</p><div class="acc varias"><button class="pri" data-copia>Copiar</button><button data-baja>Guardar en un archivo</button></div><p class="suave">No lo compartas: quien lo tenga puede entrar en tu cuenta. Si lo pierdes, saca otro en Ajustes.</p><div class="acc"><button data-cerrar>Ya lo he guardado</button></div>`;
  ficha.onclick = async e => {
    if (e.target.closest('[data-copia]')) { try { await navigator.clipboard.writeText(codigo); avisar('Código copiado'); } catch { getSelection().selectAllChildren(ficha.querySelector('.codigo-r')); avisar('Cópialo a mano: está seleccionado'); } return; }
    if (e.target.closest('[data-baja]')) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`CartDex TCG - https://cartdex.github.io\r\nUsuario: ${q?.usuario || ''}\r\nCódigo de recuperación: ${codigo}\r\n`], { type: 'text/plain' })); a.download = 'cartdex-codigo-de-recuperacion.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return; }
    if (e.target.closest('[data-cerrar]')) ficha.close(); // tocar fuera no lo cierra: aún no se ha guardado
  };
  mostrar();
}
async function formCodigo(clave, solo) {
  if (!config.codigo) return; // hasta que las reglas de la base de datos lo admitan
  if (clave) try { ensenaCodigo(await cuenta.crearCodigo(clave)); return pintar(); } catch (e) { console.warn('código', e.message); if (solo) return; /* recién registrado: no se molesta, Inicio lo recuerda más adelante */ }
  ficha.innerHTML = `<div class="cab"><h2>Código de recuperación</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div><p>Sirve para poner otra contraseña si olvidas la tuya, sin necesidad de correo.</p><form><div class="campos una"><label>Tu contraseña<input name="clave" type="password" required maxlength="100" autocomplete="current-password"></label></div><p class="baja" role="alert" hidden></p><div class="acc"><button class="pri">Sacar mi código</button></div></form><p class="suave">Si ya tenías uno, el anterior deja de valer. ${cuenta.quien?.google ? 'También puedes entrar siempre con tu correo.' : ''}</p>`;
  ficha.onclick = comunes; const f = ficha.querySelector('form'), p = f.querySelector('[role=alert]'), b = f.querySelector('button');
  f.onsubmit = async e => { e.preventDefault(); p.hidden = true; b.disabled = true; try { ensenaCodigo(await cuenta.crearCodigo(f.clave.value)); pintar(); } catch (e) { p.textContent = e.message + '.'; p.hidden = false; } finally { b.disabled = false; } };
  mostrar();
}
// ¿Podría quedarse sin cuenta? Solo tiene contraseña, ni correo ni código. Se pregunta a la nube de vez en cuando
let mirando = false;
function sinRescate() {
  if (!config?.codigo) return false;
  const q = cuenta?.quien; if (!q?.usuario || q.google || localStorage.getItem('op-codigo-luego') > diaN()) return false;
  const [s, d] = (localStorage.getItem(K_COD()) || '').split('|'); if (s === undefined || s === '' || diaN() - d > (s === '1' ? 7 : 1)) { if (!mirando) { mirando = true; cuenta.tieneCodigo().then(si => { if (cuenta.quien?.uid === q.uid) { sinCodigo(si ? 1 : 0); panel.pintar(); } }, () => {}).finally(() => { mirando = false; }); } return false; }
  return s === '0';
}
// Lo que se quería guardar antes de tener cuenta, después de traer lo que ya hubiera en la nube
async function alEntrar(f) { if (ficha.open) ficha.close(); sincronizar(); for (let i = 0; i < 60 && ocupado; i++) await espera(100); f(); }
function guardaEsta(id) {
  const c = porId.get(id); if (!c || !libre()) return; if (enCartera(id)) { avisar('Esta carta ya la tenías guardada'); return abrirCarta(id); }
  const k = cartera(ultima) || mis.carteras[0]; meter(k, { id, n: 1, pagado: null, alta: Date.now(), nombre: c.nombre, estado: '' }); ultima = k.id; guardar(`${c.nombre}: guardada en «${k.nombre}»`); abrirCarta(id);
}
const ponerCuenta = () => { document.documentElement.classList.toggle('invitado', !libre()); pintaWebs(); };
if (cuenta) {
  $('#muro-portafolio').innerHTML = muro('portafolio');
  // Sin cuenta, los botones que guardan algo piden entrar
  document.addEventListener('click', e => {
    const a = e.target.closest?.('[data-acceso]'); if (a) { e.stopPropagation(); const id = Number(a.dataset.acceso); return pedirCuenta(id ? () => alEntrar(() => guardaEsta(id)) : null, a.dataset.acceso === 'crear' || !!id && !localStorage.getItem(K_USUARIO)); }
    if (!libre() && e.target.closest?.('[data-privado]')) { e.preventDefault(); e.stopPropagation(); const todas = e.target.closest('[data-todas]'); pedirCuenta(todas ? () => alEntrar(() => $('#lote [data-todas]')?.click()) : null, !!todas && !localStorage.getItem(K_USUARIO)); }
  }, true);
  document.addEventListener('submit', e => { if (!libre() && ficha.contains(e.target)) { e.preventDefault(); e.stopPropagation(); pedirCuenta(); } }, true);
  acceso.onclick = e => { if (e.target === acceso || e.target.closest('[data-cerrar]')) { luego = null; acceso.close(); } };
  $('#acceso-modo').onclick = e => { const b = e.target.closest('[data-modo]'); if (b) modoAcceso(b.dataset.modo === 'crear'); };
  $('#b-google').onclick = async () => { $('#acceso-error').hidden = true; try { await cuenta.entrar(); } catch (e) { errorAcceso(e); } };
  $('#f-registro [data-ver]').onchange = e => { $('#f-registro').clave.type = e.target.checked ? 'text' : 'password'; };
  $('#f-registro').onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('.pri'); $('#acceso-error').hidden = true; b.disabled = true; const clave = f.clave.value, sigue = !!luego;
    try { await cuenta.registrar(f.usuario.value, clave); sinCodigo(); f.reset(); if (!sigue) (async () => { await espera(400); for (let i = 0; i < 60 && ocupado; i++) await espera(100); if (!document.querySelector('dialog[open]')) formCodigo(clave, true); })(); f.clave.type = 'password'; avisar(`Cuenta creada. Tu usuario es ${cuenta.quien.usuario}`); if (localStorage.getItem('op-no-recordar') !== '1') recordar(cuenta.quien.usuario); } catch (e) { errorAcceso(e); } finally { b.disabled = false; }
  };
  $('#b-codigo').onclick = () => { ajustes.close(); formCodigo(); };
  $('#f-recupera').onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('.pri'); $('#acceso-error').hidden = true; b.disabled = true;
    try { const otro = await cuenta.recuperar(f.codigo.value, f.clave.value); f.reset(); recordar(cuenta.quien.usuario); if (acceso.open) acceso.close(); for (let i = 0; i < 60 && ocupado; i++) await espera(100); if (otro) ensenaCodigo(otro); avisar('Contraseña cambiada'); } catch (e) { errorAcceso(e); $('#acceso-error').scrollIntoView({ block: 'nearest' }); } finally { b.disabled = false; }
  };
  $('#b-vincular').onclick = () => { ajustes.close(); formCorreo(); };
  $('#f-usuario').onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); $('#acceso-error').hidden = true; b.disabled = true;
    try { const u = f.usuario.value, si = f.recordar.checked; await cuenta.entrarUsuario(u, f.clave.value); recordar(si && u); si ? localStorage.removeItem('op-no-recordar') : localStorage.setItem('op-no-recordar', '1'); f.reset(); } catch (e) { errorAcceso(e); } finally { b.disabled = false; }
  };
  $('#b-usuario').onclick = () => { ajustes.close(); formUsuario(); };
  $('#salir').onclick = async () => {
    ajustes.close(); await sincronizar(); const q = cuenta.quien, s = leerSinc(), listo = !aviso && s?.base && iguales(leerDatos(s.base), mis);
    if (!listo && !confirm('Hay cambios que aún no están en la nube. Se quedarán en este dispositivo hasta que vuelvas a entrar. ¿Salir igualmente?')) return;
    try { await push.quitar().catch(() => {}); await cuenta.salir(); if (listo) { localStorage.removeItem('op-datos-' + q.uid); localStorage.removeItem('op-nube-' + q.uid); await copias.borra('op-datos-' + q.uid); lote = []; pintarLote(); } avisar('Has salido de tu cuenta'); } catch (e) { avisar(e.message); }
  };
  $('#borrar-cuenta').onclick = () => {
    if (!confirm('¿Borrar tu cuenta? Se eliminan para siempre tus portafolios, tu colección, tus mazos y tu diario, aquí y en la nube. No se puede deshacer. Si quieres conservarlos, pulsa antes «Guardar copia».')) return;
    const q = cuenta.quien, borrar = async actual => { await cuenta.borrar(actual, mis.perfil.alias); push.quitar().catch(() => {}); recordar(null); for (const k of ['op-comun-' + q.uid, 'op-bloq-' + q.uid, 'op-codigo-' + q.uid, 'op-datos-' + q.uid, 'op-nube-' + q.uid, 'op-pub-' + q.uid, 'op-mer-' + q.uid, 'op-mer-visto-' + q.uid]) localStorage.removeItem(k); await copias.borra('op-datos-' + q.uid); ajustes.close(); avisar('Cuenta borrada'); };
    if (q.google !== false) return borrar().catch(e => { if (!e.nada) alert(`No se ha podido borrar: ${e.message}.`); });
    ajustes.close();
    ficha.innerHTML = `<div class="cab"><h2>Borrar mi cuenta</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div><p>Escribe tu contraseña para confirmar que eres tú. Después no se puede deshacer.</p><form><div class="campos una"><label>Contraseña<input name="clave" type="password" required maxlength="100" autocomplete="current-password"></label></div><p class="baja" role="alert" hidden></p><div class="acc"><button class="baja">Borrar para siempre</button><button type="button" data-cerrar>Cancelar</button></div></form>`;
    ficha.onclick = comunes; const f = ficha.querySelector('form'), p = f.querySelector('[role=alert]'), b = f.querySelector('button');
    f.onsubmit = async e => { e.preventDefault(); p.hidden = true; b.disabled = true; try { await borrar(f.clave.value); ficha.close(); } catch (e) { p.textContent = e.message + '.'; p.hidden = false; } finally { b.disabled = false; } };
    ficha.showModal();
  };
  if (cuenta.quien) cuenta.preparar().then(() => { pintarSinc(); pintar(); }, () => {});
}
$('#b-ajustes2').onclick = () => $('#b-ajustes').click();
// Las cartas recién salidas a veces no tienen aún imagen: en la carpeta y en el simulador se ve su nombre
document.addEventListener('error', e => { const i = e.target; if (i.tagName !== 'IMG' || repon(i) || !i.closest('.bolsillo,.so-carta')) return; const s = document.createElement('span'); s.className = 'vacia'; s.textContent = i.alt || i.closest('[aria-label]')?.getAttribute('aria-label') || ''; i.replaceWith(s); }, true);
$('#privacidad').hidden = !cuenta; ponerCuenta();

// Con la sesión abierta, lo primero que se ve es tu portafolio
if (cuenta?.quien && (!location.hash || location.hash === '#')) irA('inicio');
try {
  const [r, ru] = await Promise.all([fetch('datos/cartas.json'), USD && fetch('datos/usd.json')]); if (!r.ok || USD && !ru.ok) throw new Error('error ' + (r.ok ? ru : r).status); cargar(await r.json(), USD ? await ru.json() : null);
  yaHay(); $('#fecha').textContent = `Precios de ${TIENDA} del ${fechaP().toLocaleDateString('es-ES', { dateStyle: 'long' })}.${preciosViejos() ? ' Van con retraso: se pondrán al día solos.' : ''}`; $('#fecha').classList.toggle('vieja', !!preciosViejos());
} catch (e) { noHay(e); $('#estado').textContent = 'No se pudieron cargar los precios: ' + e.message; }
// Cartas traídas del enlace antiguo: llegan en la parte # de la dirección, que no se envía a ningún servidor
if (location.hash.startsWith('#cartas=') && libre()) {
  try {
    const l = leerDatos(JSON.parse(decodeURIComponent(location.hash.slice(8)))), n = l.carteras.reduce((s, c) => s + c.cartas.length, 0) + l.album.length;
    history.replaceState(null, '', location.pathname);
    if (confirm(`¿Traer aquí tus cartas del enlace antiguo (${n} cartas distintas)? Se suman a las que ya tengas.`)) { mis = leerDatos(mezclar(null, mis, l)); vista = 'todos'; ultima = mis.carteras[0].id; escribir(); irA('portafolio'); }
  } catch { history.replaceState(null, '', location.pathname); alert('No se han podido traer las cartas. Usa «Guardar copia» en el enlace antiguo y «Restaurar» aquí.'); }
}
sinc = leerSinc(); if (anotar()) escribir();
pintar(); pintarSinc(); pintarLote(); sincronizar();
if (location.hash.startsWith('#mazo=') && porId.size) mazos.desdeEnlace();
else if (location.hash.startsWith('#cartera=')) verCartera();
else if (location.hash.startsWith('#archivador=') && porId.size) colector.verArchivador();
else if (location.hash.startsWith('#perfil=')) perfil.desdeEnlace();
else if (location.hash.startsWith('#torneo=')) { const x = location.hash.slice(8); history.replaceState(null, '', location.pathname); combate.abrir('', x); }
else if (location.hash.startsWith('#sala=')) { const x = location.hash.slice(6); history.replaceState(null, '', location.pathname); combate.abrir(x); }
else if (location.hash === '#combate') { history.replaceState(null, '', location.pathname); combate.abrir(); }
else if (location.hash === '#sobres') { history.replaceState(null, '', location.pathname); abreSobres(); }
else if (/^#(coleccion|dones|especiales|prohibidas|meta|mazos|sellado|st|buscar|portafolio|escanear)\b/.test(location.hash)) { const d = location.hash; queueMicrotask(() => { if (!abrirDireccion()) return; history.replaceState(null, '', location.pathname); cuadrar(); history.replaceState(history.state, '', location.pathname + d); }); }
else if (location.hash === '#reto') { history.replaceState(null, '', location.pathname); irA('coleccion'); abrirOtra('reto'); }
else if (/^#carta=[A-Z0-9-]+$/.test(location.hash) && porId.size) { const n = location.hash.slice(7); history.replaceState(null, '', location.pathname); localStorage.setItem('op-visto', '1'); irA('coleccion'); porNum.has(n) ? abrirNumero(n) : avisar('No encuentro esa carta'); }
else if (location.hash === '#empezar') { history.replaceState(null, '', location.pathname); empezar.abrir(); }
else if (location.hash === '#mensajes') { history.replaceState(null, '', location.pathname); mercado?.verChats(); }
else if (location.hash === '#avisos') { history.replaceState(null, '', location.pathname); vista = 'avisos'; pintarPortafolio(); irA('portafolio'); }
else if (!social?.desdeEnlace() && !verLista()) {
  const n = Object.entries(mis.alertas).filter(cumplida).length;
  if (!poseidas().size && !localStorage.getItem('op-visto') && !ficha.open) { portadaDemo(); nuevo.visto(); }
  else if (n) avisar(n === 1 ? 'Se ha cumplido un aviso de precio' : `Se han cumplido ${n} avisos de precio`, 'Ver', () => { vista = 'avisos'; pintarPortafolio(); irA('portafolio'); });
  // Si hay una recompensa a la vista, las novedades esperan a que se cierre
  else if (nuevo.toca() && !ficha.open) setTimeout(function avisa(n) { const p = $('#premio'); if (p && !p.hidden || !$('#toast').hidden) return n && setTimeout(avisa, 2000, n - 1); if (!document.querySelector('dialog[open]') && !enCombate()) avisar('Hay novedades en CartDex', 'Ver', nuevo.abrir); }, 1500, 10);
  else if (libre() && poseidas().size && novedades.toca()) { novedades.visto(); avisar('Tu resumen de la semana está listo', 'Ver', () => abrirOtra('semana')); }
}
setTimeout(() => { mercado?.mirar(); push.repasa(); }, 4000); setTimeout(() => social?.mirarInvitaciones(true, true), 9000);
// La primera vez, guardar la app para usarla sin conexión espera a que se haya abierto todo
const otraVez = !!navigator.serviceWorker?.controller, luegoSw = f => otraVez ? f() : setTimeout(f, 9000);
luegoSw(() => navigator.serviceWorker?.register('sw.js').catch(() => {}));
// Si se publica una versión nueva con la app abierta, se ofrece recargar, una sola vez por versión. Cuenta el número de sw.js y no la fecha de los archivos, que cambia cada día con los precios
const publicada = () => fetch('sw.js', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => Number(t.match(/'op-(\d+)'/)?.[1]) || 0), AVISADA = 'op-version-avisada', abiertaDesde = Date.now();
let enUso = 0, mirado = Date.now(), precios = false; luegoSw(() => publicada().then(v => { enUso = v; }, () => {}));
async function hayNueva() {
  if (document.hidden || Date.now() - mirado < 12e4) return; mirado = Date.now();
  try {
    const v = await publicada(); if (!enUso) enUso = v;
    if (v > enUso && v > (Number(localStorage.getItem(AVISADA)) || 0)) { localStorage.setItem(AVISADA, v); return avisar('Hay una versión nueva', 'Actualizar', () => location.reload()); }
    if (!precios && Date.now() - abiertaDesde > 72e6) { precios = true; avisar('Llevas un día con la app abierta: hay precios nuevos', 'Actualizar', () => location.reload()); }
  } catch { /* sin conexión */ }
}
document.addEventListener('visibilitychange', hayNueva); setInterval(hayNueva, 3e5);

/* ---------- Botón «atrás» del móvil ---------- */
// Cada paso hacia dentro (otra sección, una pantalla con «Volver») deja una entrada en el historial, para que «atrás» deshaga un paso y no cierre la app
const casa = () => 'inicio', seccion = () => document.querySelector('main>section:not([hidden])'), enCombate = () => !$('#combate').hidden || !$('#sobres').hidden;
const volverDe = () => [...seccion().querySelectorAll('[data-volver]')].find(b => b.offsetParent), hondo = () => (seccion().id !== 'v-' + casa() ? 1 : 0) + (volverDe() ? 1 : 0), paso = () => history.state?.p || 0;
// Cada sección tiene su dirección (#sellado, #coleccion=OP13…): se puede copiar, guardar en favoritos o recargar
const nombreEnlace = n => { const s = codigoSet(n); return s && albumes(idiomaPref).find(a => codigoSet(a.nombre) === s)?.nombre === n ? s : encodeURIComponent(n); };
function direccion() {
  const v = seccion().id.slice(2);
  if (v === 'coleccion') return modo === 'dones' ? '#dones' : modo === 'especiales' ? '#especiales' + (TIPOS[abierta] ? '=' + abierta : '') : abierta ? `#coleccion=${nombreEnlace(abierta)}${idiomaPref === 'JP' ? '&jp' : ''}` : '#coleccion';
  if (v === 'mazos') return { ban: '#prohibidas', meta: '#meta' }[mazos.modo()] || '#mazos';
  if (v === 'sellado') return colector.enST() ? '#st' : '#sellado';
  return ['portafolio', 'escanear', 'buscar'].includes(v) ? '#' + v : '';
}
function abrirDireccion() {
  const [, v, x = '', jp] = location.hash.match(/^#([a-z]+)(?:=([^&]*))?(&jp)?$/) || []; if (!v || !porId.size) return false;
  if (v === 'coleccion' || v === 'dones' || v === 'especiales') {
    modo = v === 'coleccion' ? 'sets' : v; abierta = null; filtro = 'todas'; parte = 'base'; tipoVisto = acab = ''; $('#buscar-set').value = '';
    if (v === 'especiales' && TIPOS[x]) abierta = x;
    if (v === 'coleccion' && x) { let i = jp ? 'JP' : 'EN', n = x; try { n = decodeURIComponent(x); } catch {} const es = y => y.nombre === n || codigoSet(y.nombre) === n.toUpperCase(); let a = albumes(i).find(es); if (!a) a = albumes(i = jp ? 'EN' : 'JP').find(es); if (a) { if (idiomaPref !== i) ponerIdioma(i); abierta = a.nombre; } else avisar('No encuentro esa colección'); }
    pintarColeccion(); irA('coleccion'); return true;
  }
  if (v === 'prohibidas' || v === 'meta') { mazos.ver(v === 'meta' ? 'meta' : 'ban'); return true; }
  if (v === 'st') { irA('sellado'); colector.verST(); return true; }
  if (['sellado', 'mazos', 'buscar', 'portafolio', 'escanear'].includes(v) && !x) { irA(v); return true; }
  return false;
}
const ponerDireccion = () => { if (enCombate() || history.state?.combate || history.state?.sobres || !porId.size) return; const d = direccion(); if (location.hash !== d) history.replaceState(history.state, '', location.pathname + d); };
addEventListener('hashchange', () => { if (!enCombate() && !history.state?.combate && !history.state?.sobres && location.hash && location.hash !== direccion() && abrirDireccion()) cuadrar(); });
document.addEventListener('click', async e => {
  if (!e.target.closest('[data-enlace]')) return; const url = location.origin + location.pathname + direccion();
  if (navigator.share && matchMedia('(pointer:coarse)').matches) return navigator.share({ title: 'CartDex TCG', url }).catch(() => {});
  try { await navigator.clipboard.writeText(url); avisar('Enlace copiado'); } catch { prompt('Copia el enlace:', url); }
});
let callado = 0, revisa = 0;
function cuadrar() { if (enCombate() || history.state?.combate || history.state?.sobres || callado) return; const h = hondo(), p = paso(); if (h < p) { callado = 1; history.go(h - p); setTimeout(() => { callado = 0; }, 400); } else for (let i = p + 1; i <= h; i++) history.pushState({ p: i }, ''); }
document.addEventListener('click', () => { clearTimeout(revisa); revisa = setTimeout(() => { cuadrar(); if (!callado) ponerDireccion(); }, 60); });
addEventListener('popstate', () => {
  if (callado) { callado = 0; return ponerDireccion(); } if (enCombate() || history.state?.combate || history.state?.sobres) return; const p = paso();
  if (!history.state && location.hash && location.hash !== direccion()) return; // enlace pegado con la app abierta: lo atiende hashchange
  const d = document.querySelector('dialog[open]'); if (d) { d.close(); if (hondo() > p) history.pushState({ p: p + 1 }, ''); return ponerDireccion(); }
  for (let i = 0; i < 3 && hondo() > p; i++) { const b = volverDe(); b ? b.click() : irA(casa()); }
  ponerDireccion();
});

/* ---------- Las fichas se cierran arrastrándolas hacia abajo ---------- */
let tira = null;
document.addEventListener('touchstart', e => { const c = e.target.closest?.('dialog .cab'); tira = c && !e.target.closest('button') && !matchMedia('(min-width:900px)').matches ? { d: c.closest('dialog'), y: e.touches[0].clientY, m: 0 } : null; }, { passive: true });
document.addEventListener('touchmove', e => { if (!tira) return; tira.m = Math.max(0, e.touches[0].clientY - tira.y); tira.d.style.transform = `translateY(${tira.m}px)`; }, { passive: true });
for (const n of ['touchend', 'touchcancel']) document.addEventListener(n, () => { if (!tira) return; const { d, m } = tira; tira = null; d.style.transform = ''; if (n === 'touchend' && m > 110) d.close(); });
if (!location.hash) setTimeout(ponerDireccion, 200);
// Lo que se tocó en la portada antes de que la app estuviera lista
if (window.opPulsa) dePortada(window.opPulsa); else if (window.opNav) irA(window.opNav); window.opPulsa = window.opNav = null;
