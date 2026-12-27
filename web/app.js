import { ZONA, variantes, extraerCodigo } from './ocr.js';
import { conectar, vuelta as vueltaNube, mezclar } from './sync.js';

const $ = s => document.querySelector(s);
const eur = n => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const espera = ms => new Promise(r => setTimeout(r, ms));
let porId = new Map(), porNum = new Map(), exps = [], cartas = [], fecha = '';

/* ---------- Datos ---------- */
const ACABADO = { N: 'Normal', F: 'Foil', G: 'Gold' };
// «Alt Art · Foil», «Jolly Roger Foil», «Normal»…
const etiqueta = c => [c.version, c.version.includes(ACABADO[c.ac]) ? '' : ACABADO[c.ac]].filter(Boolean).join(' · ');
// La misma carta de la misma colección en otro acabado
const hermanas = c => cartas.filter(x => x.set === c.set && x.idioma === c.idioma && x.set !== 'Promos y especiales' && (c.tipo === 'don' ? x.tipo === 'don' && x.nombre === c.nombre : c.num && x.num === c.num && ['', 'foil'].includes(x.tipo) && ['', 'foil'].includes(c.tipo)) && x.ac);
function cargar(d) {
  exps = d.exps; fecha = d.fecha;
  cartas = d.cartas.flatMap(([id, num, nombre, e, trend, low, m7, m30, img, seguro, version, tipo = '', ac = '']) => { const c = { id, num, nombre, set: exps[e][0], idioma: exps[e][1], trend, low, m7, m30, img, seguro, version, tipo, ac, precio: trend || m30 || low };
    // Normal y foil en un mismo producto de Cardmarket: se separan aquí; la foil lleva el id en negativo
    const l = ac === 'FN' ? [{ ...c, ac: 'N', junto: true }, { ...c, id: -id, ac: 'F', junto: true, tipo: tipo || 'foil' }] : [c];
    for (const x of l) x.busca = sinTildes(`${nombre} ${num} ${ACABADO[x.ac] || ''} ${tipo === 'don' ? x.set : ''}`);
    return l;
  });
  porId = new Map(cartas.map(c => [c.id, c])); porNum = new Map();
  for (const c of cartas) if (c.num) porNum.set(c.num, [...(porNum.get(c.num) || []), c]);
}
const sinTildes = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/* ---------- Tus datos (en este dispositivo y, si se conecta, en su GitHub) ---------- */
const CLAVE = 'op-datos', VIEJA = 'op-portafolio';
const limpiar = l => [...new Map((Array.isArray(l) ? l : []).filter(x => Number.isInteger(x?.id) && x.n >= 1).map(x => [x.id, { id: x.id, n: Math.min(9999, Math.floor(x.n)), pagado: Number.isFinite(x.pagado) && x.pagado >= 0 ? x.pagado : null, alta: Number(x.alta) || 0, nombre: String(x.nombre || '') }])).values()];
const nuevaCartera = (nombre, cartas = []) => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), nombre: String(nombre || 'Mi portafolio').slice(0, 40), cartas });
// Acepta tanto el formato actual como el antiguo (una lista única de cartas)
function leerDatos(d) {
  if (Array.isArray(d)) d = { carteras: [{ nombre: 'Mi portafolio', cartas: d }] };
  const usados = new Set(), lista = (x, vale) => [...new Set((Array.isArray(x) ? x : []).filter(vale))];
  const l = (Array.isArray(d?.carteras) ? d.carteras : []).map(c => {
    const k = nuevaCartera(c?.nombre, limpiar(c?.cartas)); if (/^[a-z0-9]{6,24}$/.test(c?.id) && !usados.has(c.id)) k.id = c.id; // el mismo id en todos los dispositivos
    usados.add(k.id); return k;
  });
  const hist = Object.fromEntries(Object.entries(d?.hist || {}).filter(([f, v]) => /^\d{4}-\d\d-\d\d$/.test(f) && Number.isFinite(v)).sort().slice(-1500));
  return { carteras: l.length ? l : [nuevaCartera()], album: lista(d?.album, Number.isInteger), favs: lista(d?.favs, x => typeof x === 'string'), deseos: lista(d?.deseos, Number.isInteger), hist };
}
let mis = (() => { try { return leerDatos(JSON.parse(localStorage.getItem(CLAVE) ?? localStorage.getItem(VIEJA))); } catch { return leerDatos(null); } })();
let vista = 'todos', ultima = mis.carteras[0].id;
const cartera = id => mis.carteras.find(c => c.id === id) || mis.carteras[0];
const enCartera = id => mis.carteras.reduce((s, c) => s + (c.cartas.find(x => x.id === id)?.n || 0), 0);
const poseidas = () => new Set([...mis.album, ...mis.carteras.flatMap(c => c.cartas.map(x => x.id))]);
function escribir() { try { localStorage.setItem(CLAVE, JSON.stringify(mis)); } catch { alert('El navegador no deja guardar datos. ¿Estás en modo incógnito?'); } }
const pintar = () => { pintarPortafolio(); pintarColeccion(); };
function guardar() { anotar(); escribir(); navigator.storage?.persist?.(); pintar(); programar(); }
// Apunta el valor total de hoy para la gráfica
function anotar() {
  const todas = mis.carteras.flatMap(c => c.cartas); if (!porId.size || !todas.length && !Object.keys(mis.hist).length) return false;
  const h = new Date(), f = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`, v = Math.round(valorDe(todas) * 100) / 100;
  if (mis.hist[f] === v) return false; mis.hist[f] = v; return true;
}

const img = (c, t) => c?.img ? `<img src="https://tcgplayer-cdn.tcgplayer.com/product/${c.img}_in_${t}x${t}.jpg" alt="" loading="lazy">` : '<span class="sin"></span>';
const datos = c => [c.num, c.idioma, etiqueta(c), c.set].filter(Boolean).map(esc).join(' · ');
const fila = (c, der, extra = '') => `<button class="carta" data-id="${c.id}">${img(c, 200)}<span class="t"><b>${esc(c.nombre)}</b><small>${datos(c)}</small>${extra}</span><span class="p">${der}</span></button>`;
const signo = n => `<span class="${n < 0 ? 'baja' : 'sube'}">${n < 0 ? '' : '+'}${eur(n)}</span>`;

const pct = c => c?.precio && c.m7 ? (c.precio / c.m7 - 1) * 100 : null; // frente a la media de 7 días
const signoPct = p => p == null ? '' : `<span class="${p < 0 ? 'baja' : 'sube'}">${p < 0 ? '▼' : '▲'} ${Math.abs(p).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %</span>`;
function grafica() {
  const l = Object.entries(mis.hist).sort(([a], [b]) => a < b ? -1 : 1).slice(-90); if (l.length < 2) return '<p class="suave">La gráfica de tu valor empieza hoy: verás la línea a partir de mañana.</p>';
  const t = l.map(x => Date.parse(x[0])), v = l.map(x => x[1]), min = Math.min(...v), max = Math.max(...v), alto = max - min || 1;
  const p = l.map((_, i) => `${((t[i] - t[0]) / (t.at(-1) - t[0]) * 600).toFixed(1)},${(130 - (v[i] - min) / alto * 120).toFixed(1)}`), d = f => new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  return `<svg viewBox="0 0 600 140" preserveAspectRatio="none" role="img" aria-label="${esc(`Valor de ${eur(v[0])} a ${eur(v.at(-1))}`)}"><polygon points="0,140 ${p.join(' ')} 600,140"/><polyline points="${p.join(' ')}"/></svg>
    ${mis.carteras.length > 1 ? '<p class="suave ejes">Todos tus portafolios juntos</p>' : ''}<p class="suave ejes"><span>${d(t[0])} · ${eur(v[0])}</span><span>máx. ${eur(max)}</span><span>${d(t.at(-1))} · ${eur(v.at(-1))}</span></p>`;
}
const valorDe = l => l.reduce((s, x) => s + (porId.get(x.id)?.precio || 0) * x.n, 0);
function pintarPortafolio() {
  const deseos = vista === 'deseos';
  if (vista !== 'todos' && !deseos && !mis.carteras.some(c => c.id === vista)) vista = 'todos';
  const todas = mis.carteras.flatMap(c => c.cartas), chip = (id, n, v) => `<button data-cartera="${id}" aria-pressed="${vista === id}">${esc(n)}<small>${eur(v)}</small></button>`;
  $('#carteras').innerHTML = (mis.carteras.length > 1 ? chip('todos', 'Todos', valorDe(todas)) : '') + mis.carteras.map(c => chip(c.id, c.nombre, valorDe(c.cartas))).join('') + chip('deseos', `♡ La quiero (${mis.deseos.length})`, mis.deseos.reduce((s, i) => s + (porId.get(i)?.precio || 0), 0)) + '<button data-nueva>+ Nuevo</button>';
  if (mis.carteras.length === 1 && !deseos) { vista = mis.carteras[0].id; $('#carteras').firstElementChild.setAttribute('aria-pressed', 'true'); }
  $('#editar').hidden = vista === 'todos' || deseos;
  $('#etiqueta').textContent = deseos ? 'Lo que costaría tu lista de deseos' : 'Valor según Cardmarket';
  $('#grafica').innerHTML = deseos ? '' : grafica(); $('#grafica').hidden = deseos;
  // En «Todos», la misma carta en varios portafolios sale una sola vez
  const suma = new Map();
  for (const x of deseos ? mis.deseos.map((id, i) => ({ id, n: 1, pagado: null, alta: i, nombre: '' })) : vista === 'todos' ? todas : cartera(vista).cartas) {
    const y = suma.get(x.id) || { id: x.id, nombre: x.nombre, n: 0, conPago: 0, coste: 0, alta: 0 };
    y.n += x.n; y.alta = Math.max(y.alta, x.alta); if (x.pagado != null) { y.conPago += x.n; y.coste += x.n * x.pagado; } suma.set(x.id, y);
  }
  const l = [...suma.values()].map(x => { const c = porId.get(x.id), p = c?.precio || 0; return { x, c, v: p * x.n, g: x.conPago ? p * x.conPago - x.coste : null }; });
  const con = l.filter(i => i.g != null), total = l.reduce((s, i) => s + i.v, 0), g = con.reduce((s, i) => s + i.g, 0), n = l.reduce((s, i) => s + i.x.n, 0);
  $('#total').textContent = eur(total);
  const s7 = l.filter(i => pct(i.c) != null).reduce((s, i) => s + (i.c.precio - i.c.m7) * i.x.n, 0);
  $('#resumen').innerHTML = `${n} ${n === 1 ? 'carta' : 'cartas'}` + (n ? ` · ${signo(s7)} frente a la media de 7 días` : '') + (con.length ? ` · ${signo(g)} sobre lo pagado` : '');
  const o = $('#orden').value;
  l.sort((a, b) => o === 'sube' ? (pct(b.c) ?? -1e9) - (pct(a.c) ?? -1e9) : o === 'baja' ? (pct(a.c) ?? 1e9) - (pct(b.c) ?? 1e9) : o === 'nombre' ? (a.c?.nombre || '').localeCompare(b.c?.nombre || '') : o === 'reciente' ? b.x.alta - a.x.alta : o === 'ganancia' ? (b.g ?? -1e12) - (a.g ?? -1e12) : b.v - a.v);
  $('#lista').innerHTML = l.map(({ x, c, v, g }) => c
    ? fila(c, `${c.precio ? eur(v) : 'Sin precio'}${pct(c) == null ? '' : `<br><small>${signoPct(pct(c))}</small>`}${g == null ? '' : `<br><small>${signo(g)}</small>`}`, x.n > 1 ? `<small>${x.n} × ${eur(c.precio)}</small>` : '')
    : `<div class="carta"><span class="sin"></span><span class="t"><b>${esc(x.nombre || x.id)}</b><small>Ya no aparece en Cardmarket</small></span></div>`).join('') || (deseos ? '<p class="suave">Abre cualquier carta y pulsa «♡ La quiero» para apuntarla aquí.</p>' : '<p class="suave">Aún no hay cartas aquí. Escanéalas o pulsa «Añadir carta» para buscarlas a mano.</p>');
}
function formCartera(c) {
  ficha.innerHTML = `<div class="cab"><h2>${c ? 'Editar portafolio' : 'Nuevo portafolio'}</h2><button data-cerrar aria-label="Cerrar">✕</button></div>
    <form><div class="campos una"><label>Nombre<input name="nombre" maxlength="40" required autocomplete="off" placeholder="Por ejemplo: Para vender" value="${esc(c?.nombre || '')}"></label></div>
    <div class="acc"><button class="pri">${c ? 'Guardar nombre' : 'Crear portafolio'}</button>${c && mis.carteras.length > 1 ? '<button type="button" data-borrar>Eliminar</button>' : ''}</div></form>`;
  ficha.onclick = e => {
    if (e.target.closest('[data-borrar]')) {
      if (confirm(`¿Eliminar «${c.nombre}» y sus ${c.cartas.length} cartas distintas? No se puede deshacer.`)) { mis.carteras = mis.carteras.filter(x => x !== c); vista = 'todos'; guardar(); ficha.close(); }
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
let abierta = null, filtro = 'todas', parte = 'base', modo = 'sets', tipoVisto = '', acab = '';
const TIPOS = { super: 'Super Alt Art', manga: 'Manga', oro: 'Gold y Silver', sp: 'SP', tr: 'Treasure Rare', wanted: 'Wanted', lider: 'Líderes Alt Art', alt: 'Alt Art', foil: 'Foil', otras: 'Otras versiones' };
const clase = n => /^OP\d/.test(n) ? 0 : /^(EB|PRB)\d/.test(n) ? 1 : /^(ST|SD|LT)\d/.test(n) ? 2 : 3;
const esEvento = n => /Release Event|Pre-?Release/i.test(n);
function albumes(idioma) {
  const m = new Map();
  for (const c of cartas) if (c.idioma === idioma && c.num) { if (!m.has(c.set)) m.set(c.set, []); m.get(c.set).push(c); }
  return [...m].map(([nombre, l]) => separar({ nombre, l, k: esEvento(nombre) ? 3 : clase(nombre) })).sort((a, b) => a.k - b.k || b.nombre.localeCompare(a.nombre, 'es', { numeric: true }));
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
const barra = (n, t) => `<span class="barra"><i style="width:${t ? n / t * 100 : 0}%"></i></span>`;
const pulsa = (attr, l, act) => `<div class="idioma">${l.map(([v, t]) => `<button data-${attr}="${v}" aria-pressed="${act === v}">${t}</button>`).join('')}</div>`;
const lineaSet = (attr, v, t, h, tengo, extra = '') => { const n = progreso(h, tengo); return `<button class="set" data-${attr}="${esc(v)}"><span><b>${esc(t)}</b><small>${n} / ${h.length}${n === h.length ? ' · ¡Completa!' : ''}${extra}</small></span>${barra(n, h.length)}</button>`; };
function cromo(l, tengo, especial) {
  const mia = l.find(c => tengo.has(c.id)), c = mia || l[0], u = l.reduce((s, x) => s + enCartera(x.id), 0);
  return `<button data-id="${c.id}" class="${mia ? '' : 'falta'}" aria-label="${esc(`${c.num} ${c.nombre} ${etiqueta(c)}, ${mia ? 'la tienes' : 'te falta'}`)}"><span class="cromo">${c.img ? img(c, 200) : `<span class="vacia">${esc(c.nombre)}</span>`}${u > 1 ? `<em>×${u}</em>` : ''}</span><b>${esc(c.num || c.nombre.replace('DON!! ', ''))}</b>${especial || c.ac ? `<small>${esc(etiqueta(c) || (c.tipo === 'don' ? 'Sin confirmar' : 'Especial'))}</small>` : ''}<small>${c.precio ? eur(c.precio) : 'Sin precio'}</small></button>`;
}
const estrella = nombre => { const si = mis.favs.includes(nombre); return `<button class="fav" data-fav="${esc(nombre)}" aria-pressed="${si}" aria-label="${esc(si ? `Quitar ${nombre} de favoritas` : `Añadir ${nombre} a favoritas`)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1 6.4 20.2l1.2-6.3L3 9.6l6.3-.8z"/></svg></button>`; };
const GRUPOS = ['Sobres', 'Extra y Premium', 'Mazos', 'Eventos y otros'];
// «op 18», «OP-18» y «op18» encuentran lo mismo; también vale el grupo («mazos»)
function coincide(a, texto) {
  const p = sinTildes(texto), junto = s => s.replace(/ /g, ''), n = sinTildes(a.nombre), todo = `${n} ${sinTildes(GRUPOS[a.k])}`;
  return p.split(' ').every(x => todo.includes(x)) || junto(n).includes(junto(p));
}
const categorias = (l, act) => `<div class="tipos">${l.map(([v, t, h, tengo]) => `<button data-tipo="${v}" aria-pressed="${act === v}">${t} <small>${progreso(h, tengo)}/${h.length}</small></button>`).join('')}</div>`;
// Pantalla de detalle: grupos = [[título, huecos], ...]
function detalle(titulo, grupos, tengo, especial, cabecera = '', extra = '', arriba = '<button data-volver>← Volver</button>') {
  // Acabados que hay en lo que se está viendo; se puede ver solo uno
  const hay = [['N', 'Normal'], ['F', 'Foil'], ['G', 'Gold'], ['', 'Sin confirmar']].map(([a, t]) => [a || '?', t, grupos.flatMap(g => g[1]).filter(l => l[0].ac === a)]).filter(x => x[2].length);
  const act = hay.some(x => x[0] === acab) ? acab : '';
  if (hay.length > 1) cabecera += `<div class="tipos">${[['', 'Todos los acabados', grupos.flatMap(g => g[1])], ...hay].map(([v, t, l]) => `<button data-acab="${v}" aria-pressed="${act === v}">${t} <small>${l.length}</small></button>`).join('')}</div>`;
  if (act) grupos = grupos.map(([t, l]) => [t, l.filter(x => (x[0].ac || '?') === act)]);
  const h = grupos.flatMap(g => g[1]), tiene = l => l.some(c => tengo.has(c.id)), n = h.filter(tiene).length;
  const coste = h.filter(l => !tiene(l)).reduce((s, l) => { const p = l.map(c => c.precio).filter(Boolean); return s + (p.length ? Math.min(...p) : 0); }, 0);
  const ver = grupos.map(([t, l]) => [t, l, l.filter(x => filtro === 'todas' || tiene(x) === (filtro === 'tengo'))]).filter(g => g[2].length);
  return `${arriba}<div class="titulo"><h2>${esc(titulo)}</h2>${extra}</div>${cabecera}
    <p class="cuenta"><b>${n} / ${h.length}</b> ${n < h.length ? `· te faltan ${h.length - n} (unos ${eur(coste)})` : h.length ? '· ¡Completa!' : ''}</p>${barra(n, h.length)}
    ${pulsa('filtro', [['todas', 'Ambas'], ['faltan', 'Me faltan'], ['tengo', 'Tengo']], filtro)}
    ${ver.map(([t, todas, l]) => `${t ? `<h3>${esc(t)} <small>${progreso(todas, tengo)} / ${todas.length}</small></h3>` : ''}<div class="rejilla">${l.map(x => cromo(x, tengo, especial)).join('')}</div>`).join('')
      || `<p class="suave">${!h.length ? 'No hay cartas que coincidan.' : filtro === 'faltan' ? 'No te falta ninguna.' : 'Todavía no tienes ninguna.'}</p>`}`;
}
function pintarColeccion() {
  const tengo = poseidas(), lista = albumes(idiomaPref);
  const caja = $('#buscar-set'), modos = pulsa('modo', [['sets', 'Colecciones'], ['especiales', '★ Especiales'], ['dones', 'DON!!']], modo);
  caja.hidden = modo === 'especiales' || modo === 'sets' && lista.some(x => x.nombre === abierta);
  caja.placeholder = modo === 'dones' ? 'Buscar DON!!: Zoro, OP17, foil…' : 'Buscar colección: OP18, Zoro, mazos…';
  const porTipo = Object.keys(TIPOS).map(t => [t, lista.map(a => [a.nombre, a.esp.filter(([c]) => tipoDe(c) === t)]).filter(g => g[1].length)]).filter(x => x[1].length);
  $('#col-idioma').innerHTML = [['EN', 'Inglesas'], ['JP', 'Japonesas']].map(([i, t]) => `<button data-idioma="${i}" aria-pressed="${idiomaPref === i}">${t}</button>`).join('');
  if (modo === 'dones') {
    const p = sinTildes(caja.value).split(' '), m = new Map(), orden = n => /^PRB/.test(n) ? 0 : /^(OP|EB)/.test(n) ? 1 : n === 'Promos y especiales' ? 3 : 2;
    for (const c of cartas) if (c.tipo === 'don' && (c.idioma === idiomaPref || !c.idioma) && p.every(x => c.busca.includes(x))) m.set(c.set, [...(m.get(c.set) || []), [c]]);
    const g = [...m].sort(([a], [b]) => orden(a) - orden(b) || b.localeCompare(a, 'es', { numeric: true }))
      .map(([n, l]) => [n === 'Promos y especiales' ? 'Promos, packs y premios' : n, l.sort(([a], [b]) => a.nombre.localeCompare(b.nombre) || 'NFG'.indexOf(a.ac) - 'NFG'.indexOf(b.ac))]);
    $('#album').innerHTML = detalle('Cartas DON!!', g, tengo, true, '', '', modos); return;
  }
  if (modo === 'especiales') {
    const t = porTipo.find(x => x[0] === abierta);
    if (t) { $('#album').innerHTML = detalle(TIPOS[t[0]], t[1], tengo, true, categorias(porTipo.map(([v, g]) => [v, TIPOS[v], g.flatMap(x => x[1]), tengo]), t[0])); return; }
  } else {
    const a = lista.find(x => x.nombre === abierta);
    if (a) {
      const tipos = Object.entries(TIPOS).map(([t, n]) => [t, n, a.esp.filter(([c]) => tipoDe(c) === t), tengo]).filter(g => g[2].length);
      const act = tipos.some(t => t[0] === tipoVisto) ? tipoVisto : '';
      const grupos = parte === 'base' ? [['', a.base]] : tipos.filter(t => !act || t[0] === act).map(t => [t[1], t[2]]);
      $('#album').innerHTML = detalle(a.nombre, grupos, tengo, parte === 'esp', pulsa('parte', [['base', `Base ${progreso(a.base, tengo)}/${a.base.length}`], ['esp', `★ Especiales ${progreso(a.esp, tengo)}/${a.esp.length}`]], parte) + (parte === 'esp' && tipos.length ? categorias([['', 'Todas', a.esp, tengo], ...tipos], act) : ''), estrella(a.nombre));
      return;
    }
  }
  const vistas = lista.filter(a => coincide(a, $('#buscar-set').value)), esFav = a => mis.favs.includes(a.nombre);
  const linea = x => `<div class="conjunto">${lineaSet('set', x.nombre, x.nombre, x.base, tengo, x.esp.length ? `<br>★ ${progreso(x.esp, tengo)} / ${x.esp.length}` : '')}${estrella(x.nombre)}</div>`;
  const bloques = [['Favoritas', vistas.filter(esFav)], ...GRUPOS.map((g, i) => [g, vistas.filter(a => a.k === i && !esFav(a))])].filter(b => b[1].length);
  $('#album').innerHTML = modos + (modo === 'especiales'
    ? porTipo.map(([t, g]) => lineaSet('set', t, TIPOS[t], g.flatMap(x => x[1]), tengo)).join('')
    : bloques.map(([t, l]) => `<h2>${t}</h2>${l.map(linea).join('')}`).join('') || (lista.length ? '<p class="suave">Ninguna colección coincide.</p>' : ''));
}
$('#buscar-set').oninput = pintarColeccion;
$('#v-coleccion').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.fav) { mis.favs = mis.favs.includes(d.fav) ? mis.favs.filter(x => x !== d.fav) : [...mis.favs, d.fav]; return guardar(); }
  if (d.idioma) { ponerIdioma(d.idioma); }
  else if (d.set) { abierta = d.set; filtro = 'todas'; parte = 'base'; tipoVisto = acab = ''; scrollTo(0, 0); }
  else if ('tipo' in d) { if (modo === 'especiales') abierta = d.tipo; else tipoVisto = d.tipo; }
  else if (d.modo) { modo = d.modo; abierta = null; acab = ''; filtro = 'todas'; $('#buscar-set').value = ''; }
  else if ('acab' in d) acab = d.acab;
  else if (d.parte) { parte = d.parte; filtro = 'todas'; acab = ''; }
  else if ('volver' in d) { abierta = null; scrollTo(0, 0); }
  else if (d.filtro) filtro = d.filtro;
  else if (d.id) return abrirCarta(Number(d.id));
  pintarColeccion();
};

/* ---------- Ficha ---------- */
let idiomaPref = localStorage.getItem('op-idioma') || 'EN';
const ficha = $('#ficha');
function ponerIdioma(i) { idiomaPref = i; localStorage.setItem('op-idioma', i); }
function abrirNumero(num) {
  const l = porNum.get(num); if (!l) return;
  const hay = i => l.some(c => c.idioma === i);
  if (!hay(idiomaPref) && l.length === 1) return abrirCarta(l[0].id);
  const ver = i => {
    const orden = l.filter(c => c.idioma === i).concat(l.filter(c => !c.idioma)).sort((a, b) => (b.idioma !== '') - (a.idioma !== '') || (b.set.startsWith(num.slice(0, 4))) - (a.set.startsWith(num.slice(0, 4))) || a.precio - b.precio);
    ficha.innerHTML = `<div class="cab"><h2>${esc(l[0].nombre)}<br><small class="suave">${num} · ¿Cuál es la tuya?</small></h2><button data-cerrar aria-label="Cerrar">✕</button></div>
      <div class="idioma"><button data-idioma="EN" aria-pressed="${i === 'EN'}">Inglesa</button><button data-idioma="JP" aria-pressed="${i === 'JP'}">Japonesa</button></div>
      ${orden.map(c => fila(c, c.precio ? eur(c.precio) : 'Sin precio', c.seguro ? '' : '<small>Imagen orientativa</small>')).join('') || '<p class="suave">No hay versiones en este idioma.</p>'}`;
  };
  ver(hay(idiomaPref) || !hay('JP') ? idiomaPref : 'JP');
  ficha.onclick = e => {
    const b = e.target.closest('[data-idioma]'); if (b) { ponerIdioma(b.dataset.idioma); pintarColeccion(); return ver(idiomaPref); }
    comunes(e);
  };
  mostrar();
}
function abrirCarta(id, idCartera) {
  const c = porId.get(id); if (!c) return;
  const dentro = mis.carteras.find(k => k.cartas.some(x => x.id === id));
  const k = cartera(idCartera || (vista !== 'todos' && vista !== 'deseos' && !$('#v-portafolio').hidden ? vista : dentro?.id || ultima));
  const x = k.cartas.find(m => m.id === id), v = n => n ? eur(n) : '—', total = enCartera(id), album = mis.album.includes(id);
  ficha.innerHTML = `<div class="cab"><h2>${esc(c.nombre)}<br><small class="suave">${datos(c)}</small></h2><button data-cerrar aria-label="Cerrar">✕</button></div>
    <div class="det">${img(c, 400)}<div><small class="suave">Tendencia Cardmarket</small><p class="precio">${c.precio ? eur(c.precio) : 'Sin precio'}</p>${pct(c) == null ? '' : `<small>${signoPct(pct(c))} <span class="suave">en 7 días</span></small>`}
    <dl><dt>Desde</dt><dd>${v(c.low)}</dd><dt>Media 7 días</dt><dd>${v(c.m7)}</dd><dt>Media 30 días</dt><dd>${v(c.m30)}</dd></dl>
    <p class="${total || album ? 'sube' : 'suave'}">${total ? `✓ La tienes (${total} en portafolios)` : album ? '✓ Registrada en tu colección' : 'Te falta en la colección'}</p></div></div>
    ${hermanas(c).length > 1 ? `<div class="tipos" role="group" aria-label="Acabado">${hermanas(c).map(h => `<button data-hermana="${h.id}" aria-pressed="${h.id === id}">${esc(etiqueta(h))} <small>${h.precio ? eur(h.precio) : 'Sin precio'}</small></button>`).join('')}</div>` : ''}
    ${c.junto ? '<p class="aviso">Cardmarket da un solo precio para la normal y la foil de esta carta: la foil suele valer más.</p>' : ''}
    ${c.img && !c.seguro ? '<p class="aviso">Imagen orientativa: comprueba la versión en Cardmarket antes de fiarte del precio.</p>' : ''}
    <div class="acc"><button data-deseo aria-pressed="${mis.deseos.includes(id)}">${mis.deseos.includes(id) ? '♥ Ya no la quiero' : '♡ La quiero'}</button>${total ? '' : `<button data-album>${album ? 'Quitar de la colección' : 'Registrar solo en la colección'}</button>`}</div>
    <form><div class="campos"><label class="ancho">Portafolio<select name="cartera">${mis.carteras.map(m => `<option value="${m.id}"${m === k ? ' selected' : ''}>${esc(m.nombre)}</option>`).join('')}</select></label>
    <label>Cantidad<input name="n" type="number" inputmode="numeric" min="1" max="9999" step="1" required value="${x?.n || 1}"></label>
    <label>Pagado por carta (€)<input name="pagado" inputmode="decimal" placeholder="Opcional" value="${x?.pagado != null ? String(x.pagado).replace('.', ',') : ''}"></label></div>
    <div class="acc"><button class="pri">${x ? 'Guardar cambios' : 'Añadir al portafolio'}</button>${x ? '<button type="button" data-quitar>Quitar</button>' : ''}</div></form>
    <div class="acc"><a class="btn" target="_blank" rel="noopener" href="https://www.cardmarket.com/es/OnePiece/Products?idProduct=${Math.abs(c.id)}">Ver en Cardmarket</a>${porNum.get(c.num)?.length > 1 ? '<button data-otras>Otras versiones</button>' : ''}</div>`;
  const f = ficha.querySelector('form');
  ficha.onclick = e => {
    const h = e.target.closest('[data-hermana]'); if (h) return abrirCarta(Number(h.dataset.hermana), f.cartera.value);
    if (e.target.closest('[data-deseo]')) { mis.deseos = mis.deseos.includes(id) ? mis.deseos.filter(i => i !== id) : [...mis.deseos, id]; guardar(); return abrirCarta(id, f.cartera.value); }
    if (e.target.closest('[data-otras]')) return abrirNumero(c.num);
    if (e.target.closest('[data-album]')) {
      mis.album = album ? mis.album.filter(i => i !== id) : [...mis.album, id]; guardar(); ficha.close();
      $('#estado').textContent = album ? `${c.nombre} ya no está en tu colección.` : `${c.nombre} registrada en tu colección. Pon la siguiente carta.`; return;
    }
    if (e.target.closest('[data-quitar]')) { if (confirm(`¿Quitar ${c.nombre} de «${k.nombre}»?`)) { k.cartas = k.cartas.filter(m => m.id !== id); guardar(); ficha.close(); } return; }
    comunes(e);
  };
  f.cartera.onchange = () => abrirCarta(id, f.cartera.value);
  f.onsubmit = e => {
    e.preventDefault();
    const txt = f.pagado.value.trim().replace(/[€\s]/g, ''), p = txt ? Number(txt.includes(',') ? txt.replace(/\./g, '').replace(',', '.') : txt) : null;
    if (p !== null && !(p >= 0 && Number.isFinite(p))) { f.pagado.setCustomValidity('Escribe un precio, por ejemplo 3,50'); f.pagado.reportValidity(); f.pagado.oninput = () => f.pagado.setCustomValidity(''); return; }
    const y = { id, n: Number(f.n.value), pagado: p, alta: x?.alta || Date.now(), nombre: c.nombre };
    k.cartas = x ? k.cartas.map(m => m.id === id ? y : m) : [...k.cartas, y]; ultima = k.id;
    guardar(); ficha.close();
    $('#estado').textContent = `${c.nombre} guardada en «${k.nombre}». Pon la siguiente carta.`;
  };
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
// r = rectángulo de la carta dentro de la imagen de origen
async function leer(origen, r) {
  const w = await lector();
  lienzo.width = 600; lienzo.height = Math.round(600 * (ZONA.h * r.h) / (ZONA.w * r.w));
  ctx.drawImage(origen, r.x + ZONA.x * r.w, r.y + ZONA.y * r.h, ZONA.w * r.w, ZONA.h * r.h, 0, 0, lienzo.width, lienzo.height);
  const px = ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, g = new Uint8ClampedArray(px.length / 4);
  for (let i = 0; i < g.length; i++) g[i] = px[i * 4] * .299 + px[i * 4 + 1] * .587 + px[i * 4 + 2] * .114;
  for (const [v, vw, vh] of variantes(g, lienzo.width, lienzo.height)) {
    const im = new ImageData(vw, vh); for (let i = 0; i < v.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v[i]; im.data[i * 4 + 3] = 255; }
    salida.width = vw; salida.height = vh; sctx.putImageData(im, 0, 0);
    const c = extraerCodigo((await w.recognize(salida)).data.text, n => porNum.has(n)); if (c) return c;
  }
  return null;
}

/* ---------- Cámara ---------- */
const video = $('#video'); let flujo = null, vuelta = 0;
function rectGuia() { // la guía en pantalla -> píxeles reales del vídeo (object-fit: cover)
  const v = video.getBoundingClientRect(), g = $('#guia').getBoundingClientRect(), k = Math.max(v.width / video.videoWidth, v.height / video.videoHeight);
  const ox = (video.videoWidth * k - v.width) / 2, oy = (video.videoHeight * k - v.height) / 2;
  return { x: (g.left - v.left + ox) / k, y: (g.top - v.top + oy) / k, w: g.width / k, h: g.height / k };
}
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
async function encender() {
  if (!navigator.mediaDevices?.getUserMedia) { $('#estado').textContent = 'La cámara en directo necesita una dirección https. Usa «Hacer o elegir foto».'; return; }
  const yo = ++vuelta;
  try {
    const f = await pedirCamara();
    if (yo !== vuelta) return f.getTracks().forEach(t => t.stop());
    flujo = f; video.srcObject = f; await video.play(); $('#inicio').hidden = true; $('#estado').textContent = 'Preparando el lector…';
    await pintarCamaras(f).catch(() => {});
    f.getVideoTracks()[0].applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    await lector(); $('#estado').textContent = 'Buscando el código…';
  } catch (e) { if (yo !== vuelta) return; apagar(); $('#estado').textContent = e.name === 'NotAllowedError' ? 'Has bloqueado la cámara. Permítela en los ajustes del navegador o usa una foto.' : `No se pudo abrir la cámara (${e.message}). Usa una foto.`; return; }
  // Nadie encaja la carta exacta: cada fotograma prueba un tamaño y altura algo distintos
  const TANTEOS = [[1, 0], [.94, 0], [1.04, 0], [.88, 0], [1, .02], [.94, -.02], [1, -.02], [.82, 0]];
  let ultimo = null, veces = 0, vacias = 0, intento = 0;
  while (yo === vuelta && flujo) {
    if (ficha.open || !video.videoWidth) { ultimo = null; await espera(250); continue; }
    try {
      const [k, dy] = TANTEOS[intento++ % TANTEOS.length], g = rectGuia();
      const c = await leer(video, { x: g.x + g.w * (1 - k) / 2, y: g.y + g.h * ((1 - k) / 2 + dy), w: g.w * k, h: g.h * k });
      if (c) intento--; // ese tamaño funciona: se repite para confirmar
      if (yo !== vuelta) return;
      if (c) { veces = c === ultimo ? veces + 1 : 1; ultimo = c; vacias = 0; $('#guia').classList.add('ok'); } // dos lecturas iguales = fiable
      else if (++vacias === 40) $('#estado').textContent = 'No leo el código. Acerca la carta hasta llenar el marco y evita reflejos.';
      if (c && veces >= 2 && !ficha.open) { navigator.vibrate?.(60); $('#estado').textContent = `Leída: ${c}`; abrirNumero(c); ultimo = null; }
    } catch (e) { console.error(e); $('#estado').textContent = 'Fallo del lector: ' + e.message; await espera(1000); }
    if (!ficha.open) $('#guia').classList.toggle('ok', !!ultimo);
    await espera(60);
  }
}
function apagar() { vuelta++; flujo?.getTracks().forEach(t => t.stop()); flujo = null; video.srcObject = null; $('#inicio').hidden = false; $('#guia').classList.remove('ok'); }

$('#foto').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  $('#estado').textContent = 'Leyendo la foto…';
  try {
    const b = await createImageBitmap(f), votos = {};
    // No se sabe cuánto ocupa la carta en la foto: se prueban varios tamaños y pequeños desplazamientos
    const base = Math.min(b.width, b.height * 63 / 88);
    for (const [dx, dy] of [[0, 0], [0, .03], [0, -.03], [.03, 0], [-.03, 0]]) for (const k of [1, .95, .9, .85, .8, .75, .7]) {
      const w = base * k, h = w * 88 / 63, c = await leer(b, { x: (b.width - w) / 2 + dx * w, y: (b.height - h) / 2 + dy * h, w, h });
      if (c && (votos[c] = (votos[c] || 0) + 1) >= 2) { $('#estado').textContent = `Leída: ${c}`; return abrirNumero(c); }
    }
    const uno = Object.keys(votos)[0];
    if (uno) { $('#codigo').value = uno; $('#estado').textContent = `Creo que es ${uno}. Compruébalo y pulsa «Ver».`; }
    else $('#estado').textContent = 'No he podido leer el código. Haz la foto recta, con la carta llenando la imagen, o escríbelo abajo.';
  } catch (err) { $('#estado').textContent = 'No se pudo leer la foto: ' + err.message; }
};
$('#b-camara').onclick = encender;
$('#manual').onsubmit = e => {
  e.preventDefault(); const t = $('#codigo').value.toUpperCase().replace(/[^A-Z0-9]/g, ''), c = t.replace(/(\d{3})$/, '-$1');
  if (porNum.has(c)) { $('#codigo').blur(); abrirNumero(c); } else $('#estado').textContent = `No encuentro «${$('#codigo').value}». Ejemplo de código: OP05-119.`;
};
document.addEventListener('visibilitychange', () => { if (document.hidden && flujo) apagar(); });

/* ---------- Resto de pantallas ---------- */
function irA(v) {
  for (const b of document.querySelectorAll('nav button')) { const si = b.dataset.v === v; si ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); $('#v-' + b.dataset.v).hidden = !si; }
  if (v !== 'escanear' && flujo) apagar();
  scrollTo(0, 0); if (v === 'buscar') $('#q').focus();
}
document.querySelector('nav').onclick = e => {
  const v = e.target.dataset.v; if (!v) return;
  if (v === 'coleccion' && !$('#v-coleccion').hidden) { abierta = null; pintarColeccion(); }
  irA(v);
};
$('#carteras').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('nueva' in b.dataset) return formCartera(); vista = b.dataset.cartera; if (vista !== 'todos' && vista !== 'deseos') ultima = vista; pintarPortafolio(); };
$('#editar').onclick = () => formCartera(cartera(vista));
$('#es-don').onclick = () => { modo = 'dones'; abierta = null; acab = ''; filtro = 'todas'; $('#buscar-set').value = ''; pintarColeccion(); irA('coleccion'); };
$('#anadir').onclick = () => irA('buscar');
for (const s of ['#lista', '#resultados']) $(s).onclick = e => { const b = e.target.closest('[data-id]'); if (b) abrirCarta(Number(b.dataset.id)); };
$('#orden').onchange = pintarPortafolio;
let pausa; $('#q').oninput = () => { clearTimeout(pausa); pausa = setTimeout(() => {
  const p = sinTildes($('#q').value).split(' ').filter(Boolean);
  const r = p.join('').length < 2 ? [] : cartas.filter(c => p.every(x => c.busca.includes(x))).sort((a, b) => (b.idioma === idiomaPref) - (a.idioma === idiomaPref) || b.precio - a.precio);
  $('#resultados').innerHTML = r.slice(0, 60).map(c => fila(c, c.precio ? eur(c.precio) : 'Sin precio')).join('') + (r.length > 60 ? `<p class="suave">Mostrando 60 de ${r.length}. Escribe algo más para afinar.</p>` : !r.length && p.join('').length > 1 ? '<p class="suave">Ninguna carta coincide.</p>' : '');
}, 150); };
$('#exportar').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(mis)], { type: 'application/json' }));
  a.download = `cartdex-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('#importar').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()), l = leerDatos(d), n = l.carteras.reduce((s, c) => s + c.cartas.length, 0) + l.album.length;
    if (!n && !l.favs.length) throw 0;
    if (!Array.isArray(d.favs)) l.favs = mis.favs; // copias anteriores a las favoritas
    if (!poseidas().size && !mis.favs.length || confirm(`Se sustituirán todos tus portafolios y tu colección por los de la copia (${n} cartas distintas)${sinc ? ', también en tus otros dispositivos' : ''}. ¿Seguir?`)) { mis = l; vista = 'todos'; ultima = mis.carteras[0].id; guardar(); }
  } catch { alert('Ese archivo no es una copia válida del portafolio.'); }
};

/* ---------- Sincronización ---------- */
const SINC = 'op-sync';
let sinc = null, ocupado = false, otra = false, espera3, aviso = '';
const leerSinc = () => { try { const s = JSON.parse(localStorage.getItem(SINC)); return s?.clave ? s : null; } catch { return null; } };
const releer = () => { try { const d = localStorage.getItem(CLAVE); if (d && d !== JSON.stringify(mis)) { mis = leerDatos(JSON.parse(d)); return true; } } catch {} return false; };
function pintarSinc() {
  $('#sinc').textContent = sinc ? '✓ Sincronización activada' : 'Sincronizar móvil y ordenador';
  $('#sinc-estado').textContent = !sinc ? '' : aviso || (sinc.hora ? `Última vez: ${new Date(sinc.hora).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}` : 'Sincronizando…');
}
function programar(ms = 2500) { if (!sinc) return; clearTimeout(espera3); espera3 = setTimeout(sincronizar, ms); }
async function sincronizar() {
  if (!sinc) return; if (ocupado) { otra = true; return; }
  if (ficha.open) return; // al cerrar la ficha se vuelve a intentar
  ocupado = true;
  const trabajo = async () => {
    sinc = leerSinc(); if (!sinc) return; // otra pestaña puede haberla cambiado
    const bien = await vueltaNube(sinc, {
      leer: () => { if (ficha.open || !leerSinc()) return null; releer(); return mis; },
      poner: d => { mis = d; escribir(); pintar(); }, limpiar: leerDatos,
      guardarEstado: s => { if (leerSinc()) localStorage.setItem(SINC, JSON.stringify({ ...s, hora: Date.now() })); }
    });
    if (bien && leerSinc()) { sinc.hora = Date.now(); localStorage.setItem(SINC, JSON.stringify(sinc)); }
    aviso = '';
  };
  try { await (navigator.locks ? navigator.locks.request('op-sync', trabajo) : trabajo()); }
  catch (e) { aviso = e.red ? 'Sin conexión: se sincronizará cuando vuelva.' : `No se ha podido sincronizar: ${e.message}.`; }
  ocupado = false; pintarSinc(); if (otra) { otra = false; programar(500); }
}
function formSinc() {
  ficha.innerHTML = `<div class="cab"><h2>Sincronizar móvil y ordenador</h2><button data-cerrar aria-label="Cerrar">✕</button></div>` + (sinc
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
$('#sinc').onclick = formSinc;
ficha.addEventListener('close', () => programar(300));
addEventListener('online', () => sincronizar());
document.addEventListener('visibilitychange', () => sincronizar());
setInterval(() => { if (!document.hidden) sincronizar(); }, 60000);
// Cambios hechos en otra pestaña de este mismo dispositivo
addEventListener('storage', e => {
  if (e.key === SINC) { sinc = leerSinc(); pintarSinc(); }
  if (e.key === CLAVE && !ficha.open && releer()) pintar();
});

try {
  const r = await fetch('datos/cartas.json'); if (!r.ok) throw new Error('error ' + r.status); cargar(await r.json());
  $('#fecha').textContent = `Precios de Cardmarket del ${new Date(fecha.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')).toLocaleDateString('es-ES', { dateStyle: 'long' })}.`;
} catch (e) { $('#estado').textContent = 'No se pudieron cargar los precios: ' + e.message; }
// Cartas traídas del enlace antiguo: llegan en la parte # de la dirección, que no se envía a ningún servidor
if (location.hash.startsWith('#cartas=')) {
  try {
    const l = leerDatos(JSON.parse(decodeURIComponent(location.hash.slice(8)))), n = l.carteras.reduce((s, c) => s + c.cartas.length, 0) + l.album.length;
    history.replaceState(null, '', location.pathname);
    if (confirm(`¿Traer aquí tus cartas del enlace antiguo (${n} cartas distintas)? Se suman a las que ya tengas.`)) { mis = leerDatos(mezclar(null, mis, l)); vista = 'todos'; ultima = mis.carteras[0].id; escribir(); irA('portafolio'); }
  } catch { history.replaceState(null, '', location.pathname); alert('No se han podido traer las cartas. Usa «Guardar copia» en el enlace antiguo y «Restaurar» aquí.'); }
}
sinc = leerSinc(); if (anotar()) escribir();
pintar(); pintarSinc(); sincronizar();
navigator.serviceWorker?.register('sw.js').catch(() => {});
