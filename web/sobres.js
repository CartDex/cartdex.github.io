// Simulador de sobres: una zona aparte, como Combate. Nada de lo que sale aquí toca la colección real
import { suena, despierta, conSonido, cambiaSonido } from './sonido.js';
import { diaDe } from './reto.js';
import { TIENDA } from './moneda.js';

/* ---------- Datos: todo son números, para poder unir dos dispositivos sumando ---------- */
// c<id> copias · p:<colección> puntos · n sobres · g gastado · v valor · t reloj de sobres · x extras · xd/xn extras cobrados hoy · b semana de la última caja
// mp mejor sobre · mc mejor carta · r/pr racha sin especial y la peor · u0…u11 último sobre bueno, ud su día · k día de la última elección a ciegas
export const leerSim = d => Object.fromEntries(Object.entries(d && typeof d === 'object' && !Array.isArray(d) ? d : {}).filter(([k, v]) => /^(c\d{1,9}|p:[A-Z0-9-]{2,12}|u\d\d?|[a-z]{1,2})$/.test(k) && Number.isFinite(v) && v >= 0).slice(0, 20000));
const HORAS = 12 * 36e5, TOPE = 2, CARTAS = 12, SUELTAS = 5;
export const quedan = (s, ahora) => Math.max(0, Math.min(TOPE, Math.floor((ahora - (s.t || 0)) / HORAS)));
const gasta = (s, ahora) => { if (quedan(s, ahora)) s.t = quedan(s, ahora) === TOPE ? ahora - HORAS * (TOPE - 1) : s.t + HORAS; else s.x--; };
const numDia = f => Math.round(Date.parse(f + 'T12:00Z') / 864e5), semana = d => Math.floor((d + 3) / 7); // las semanas empiezan en lunes

/* ---------- Reparto ---------- */
// Probabilidad del último hueco del sobre. Son aproximadas: Bandai no publica las de los sobres en inglés
export const SUERTE = [['M', .0008], ['G', .0004], ['S', .009], ['A', .075], ['SEC', .05], ['SR', .27], ['L', .25], ['R', 0]];
const TIPO = { alt: 'A', lider: 'A', sp: 'S', tr: 'S', wanted: 'S', super: 'G', oro: 'G', manga: 'M' };
const NIVEL = { C: 0, UC: 0, R: 1, L: 1, SR: 2, SEC: 3, A: 4, S: 5, G: 6, M: 6 };
export const COSTE = { C: 15, UC: 15, R: 30, L: 30, SR: 80, SEC: 200, A: 300, S: 600, G: 1000, M: 1500 };
export function bolsas(cartas, rar, cod) {
  const b = { C: [], UC: [], R: [], L: [], SR: [], SEC: [], A: [], S: [], G: [], M: [] }, base = new Map();
  for (const c of cartas) {
    if (c.idioma !== 'EN' || c.id < 0 || !c.img || !c.num || c.set.split(':')[0] !== cod) continue;
    if (TIPO[c.tipo]) b[TIPO[c.tipo]].push(c);
    // De la carta normal hay a veces una versión de presentación, más cara: se queda la corriente
    else if (!c.tipo && cod.includes(c.num.split('-')[0]) && b[rar[c.num]]) { const a = base.get(c.num), ev = y => / Release Event /.test(y.set) ? 1 : 0; if (!a || ev(c) < ev(a) || ev(c) === ev(a) && (c.precio || 1e9) < (a.precio || 1e9)) base.set(c.num, c); }
  }
  for (const c of base.values()) b[rar[c.num]].push(c);
  return b;
}
export function reparte(b, azar = Math.random, fijo = '') {
  const saca = (k, n) => { const l = [...b[k]], r = []; while (r.length < n && l.length) r.push(l.splice(Math.floor(azar() * l.length), 1)[0]); return r; };
  let x = azar(), k = 'R'; for (const [q, p] of SUERTE) { if (x < p) { k = b[q].length ? q : 'R'; break; } x -= p; } if (fijo) k = b[fijo].length ? fijo : 'R';
  const r = saca('R', 2); return [...(b.UC.length ? [...saca('C', 7), ...saca('UC', 3)] : saca('C', 10)), r[0], k === 'R' ? r[1] : saca(k, 1)[0]].filter(Boolean);
}

// Una caja está más repartida que 24 sobres sueltos: 2 Alt Art, 1 secreta y 7 super raras, y a veces una de las Alt Art es algo mejor
export function reparteCaja(b, azar = Math.random) {
  const x = azar(), l = [x < .02 ? 'M' : x < .03 ? 'G' : x < .24 ? 'S' : 'A', 'A', 'SEC', ...Array(7).fill('SR'), ...Array(6).fill('L'), ...Array(8).fill('R')]; if (!b[l[0]].length) l[0] = 'A';
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l.map(k => reparte(b, azar, k));
}

// Sobres oficiales, en web/sobre. Si sale una colección y aún no está el suyo, se dibuja uno con su mejor carta
const CON_FOTO = new Set('EB01 EB02 EB03 EB05 EB06 OP01 OP02 OP03 OP04 OP05 OP06 OP07 OP08 OP09 OP10 OP11 OP12 OP13 OP14 OP15 OP16 OP17 OP18 OP19'.split(' '));
const CON_CAJA = new Set('EB01 EB05 OP02 OP03 OP04 OP05 OP06 OP07 OP08 OP09 OP10 OP11 OP12 OP13 OP14 OP15 OP16 OP17 OP18'.split(' ')); // cajas oficiales, sobre/caja-*
export const foto = c => CON_FOTO.has(c.split('-')[0]) ? `sobre/${c.split('-')[0]}.webp` : '';

export function iniciarSobres(a) {
  const { $, esc, ico, eur, fotoEn, avisar } = a, caja = $('#sobres'), LOCAL = 'op-sim';
  const CAT = { C: 'Común', UC: 'Poco común', R: 'Rara', L: 'Líder', SR: 'Super rara', SEC: 'Secreta', A: 'Alt Art', S: 'SP y Treasure', G: 'Super Alt y Gold', M: 'Manga' };
  let dentro = false, pagina = 'inicio', rar = null, sets = [], cod = localStorage.getItem('op-sim-set') || '', ap = null, amigos = null, vez = 0; const hechas = new Map();
  const hoy = () => numDia(diaDe()), red = n => Math.round(n * 100) / 100, cat = c => TIPO[c.tipo] || rar[c.num] || 'C', nivel = c => NIVEL[cat(c)], corto = s => esc(s.split(':').slice(1).join(':').trim() || s);
  const lee = () => { try { return leerSim(JSON.parse(localStorage.getItem(LOCAL))); } catch { return {}; } };
  let S = {};
  // Lo jugado sin cuenta pasa a la primera cuenta que entre
  function carga() { const l = lee(); if (!a.quien()) return S = l; S = a.mis().sim; if (!S.n && l.n) { Object.assign(S, l); localStorage.removeItem(LOCAL); a.guardar(); } return S; }
  function guarda() { if (a.quien()) { a.mis().sim = S; a.guardar(); } else try { localStorage.setItem(LOCAL, JSON.stringify(S)); } catch { /* sin sitio */ } }
  const bolsa = c => { if (!hechas.has(c)) hechas.set(c, bolsas(a.cartas(), rar, c)); return hechas.get(c); };
  const precio = (c, clase) => a.productos().find(p => p.idioma === 'EN' && p.set === c && p.clase === clase && (clase === 's' ? / Booster$/ : / Booster Box$/).test(p.nombre))?.precio || 0;
  // La cuenta de administrador abre sin límite y sin gastar los sobres guardados
  let admin = false; const sinTope = () => admin && !!a.quien();
  function miraAdmin() { admin = false; const v = a.esAdmin?.(); v?.then(si => { admin = !!si; if (admin && dentro && pagina === 'inicio' && caja.querySelector('.so-ini')) pintar(); }).catch(() => {}); }
  // Copias en el álbum. Los sobres viejos podían dar la versión de presentación de la misma carta: cuenta igual
  const gemelas = new Map(), otras = c => { if (!gemelas.has(c.id)) { const k = c.set.split(':')[0]; gemelas.set(c.id, c.tipo || c.id < 0 ? [c.id] : a.cartas().filter(y => y.num === c.num && !y.tipo && y.idioma === 'EN' && y.id > 0 && y.set.split(':')[0] === k).map(y => y.id)); } return gemelas.get(c.id); }, tengo = c => otras(c).reduce((s, i) => s + (S['c' + i] || 0), 0);
  const total = () => sinTope() ? 99 : quedan(S, Date.now()) + (S.x || 0), hayCaja = () => sinTope() || semana(hoy()) > (S.b || 0), suma = l => l.reduce((s, c) => s + (c.precio || 0), 0);
  // Un sobre extra por acabar el reto del día y otro por ganar una partida de Combate
  function recoge() {
    const d = hoy(), v = a.reto(diaDe()), n = (v >= 10 && v % 10 > 0 ? 1 : 0) + (a.mis().partidas.some(p => p.g && p.o && numDia(diaDe(new Date(p.f))) === d) ? 1 : 0), ya = S.xd === d ? S.xn || 0 : 0;
    if (n <= ya) return; S.x = Math.min(10, (S.x || 0) + n - ya); S.xd = d; S.xn = n; guarda(); avisar(n - ya === 1 ? '¡Has ganado un sobre extra!' : '¡Has ganado dos sobres extra!');
  }
  function apunta(l, c, coste) {
    a.dentro?.('so');
    const v = suma(l), m = l.reduce((x, y) => nivel(y) > nivel(x) ? y : x); for (const y of l) S['c' + y.id] = (S['c' + y.id] || 0) + 1;
    S.n = (S.n || 0) + 1; S['p:' + c] = (S['p:' + c] || 0) + 5; S.g = red((S.g || 0) + coste); S.v = red((S.v || 0) + v); S.mp = Math.max(S.mp || 0, red(v));
    const cara = l.reduce((x, y) => (y.precio || 0) > (x.precio || 0) ? y : x); if ((cara.precio || 0) > (a.carta(S.mc)?.precio || 0)) S.mc = cara.id;
    if (nivel(m) >= 4) S.r = 0; else { S.r = (S.r || 0) + 1; S.pr = Math.max(S.pr || 0, S.r); }
    if (nivel(m) >= 2 && l.length === CARTAS) { l.forEach((y, i) => { S['u' + i] = y.id; }); S.ud = hoy(); }
  }

  /* ---------- Trozos de pantalla ---------- */
  const arriba = () => `<div class="so-arriba"><button data-s="${pagina === 'inicio' ? 'salir' : 'inicio'}">${ico('volver')} ${pagina === 'inicio' ? 'Salir' : 'Volver'}</button><span class="so-marca">SIMULADOR</span><button data-s="sonido" aria-label="${conSonido() ? 'Quitar el sonido' : 'Poner el sonido'}">${ico(conSonido() ? 'sonido' : 'mudo')}</button></div>`;
  const arte = c => { const b = bolsa(c), l = b.A.length ? b.A : b.SR; return l.reduce((x, y) => !x || (y.precio || 0) > (x.precio || 0) ? y : x, null); };
  const sobre = c => { const f = foto(c); if (f) return `<span class="so-sobre" style="--im:url(${f})"><img src="${f}" alt="" draggable="false"></span>`; const x = arte(c); return `<span class="so-sobre dibujo"><i></i>${x ? `<img src="${esc(fotoEn(x, 400))}" alt="" draggable="false">` : ''}<b>${esc(c)}</b><i></i></span>`; };
  // El fondo de la sala coge los colores del sobre
  const fondo = () => `<div class="so-fondo" aria-hidden="true" style="${foto(cod) ? `--im:url(${foto(cod)})` : ''}"></div>`;
  const chispas = n => `<div class="so-chispas" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--a:${(i * 137.5 % 360).toFixed(0)}deg;--n:${(2 + i * 53 % 30 / 10).toFixed(1)}px;--t:${(i % 7) * .05}s"></i>`).join('')}</div>`;
  const brilla = c => c.ac === 'F' || nivel(c) >= 2 ? ` foil n${nivel(c)}` : ''; // de verdad brillan de la Rara para arriba, menos los líderes normales
  const carta = (c, t = 400) => `<span class="so-carta${brilla(c)}"><img src="${esc(fotoEn(c, t))}" alt="${esc(c.nombre)} ${c.num}" draggable="false"><em>SIM</em></span>`;
  const DORSO = '<span class="so-dorso"><img src="sobre/dorso.webp" alt="" draggable="false"></span>';
  const avance = c => { const l = Object.values(bolsa(c)).flat(); return [l.filter(tengo).length, l.length]; };
  const falta = () => { const ms = (S.t || 0) + HORAS * (quedan(S, Date.now()) + 1) - Date.now(), h = Math.ceil(ms / 36e5); return h > 1 ? `Otro dentro de ${h} horas` : 'Otro en menos de una hora'; };

  // En la caja: qué sobres quedan y cómo de buenos han sido los abiertos
  const tira = () => ap.caja ? `<div class="so-tira24"><b>Sobre ${ap.p + 1} de ${ap.sobres.length}</b><span aria-hidden="true">${ap.sobres.map((s, i) => `<i class="${i < ap.p ? `ya r${nivel(s.at(-1))}` : i === ap.p ? 'es' : ''}"></i>`).join('')}</span></div>` : '';
  const sello = c => nivel(c) >= 3 ? `<span class="so-sello r${nivel(c)}" aria-hidden="true">${CAT[cat(c)]}</span>` : '';
  const rotulo = c => `<b>${esc(c.nombre)}</b><small><span class="so-rar r${nivel(c)}">${CAT[cat(c)]}</span>${ap.nuevas.has(c.id) ? ' <span class="so-nueva">¡Nueva!</span>' : ''}</small>`;
  const elegida = () => { const [y, z] = avance(cod); return `<b class="so-cod">${esc(cod)}</b><h2>${corto(sets.find(x => x[0] === cod)[1])}</h2><span class="so-barra" style="--p:${(y / z * 100).toFixed(1)}%"></span><small>${y} de ${z} cartas en tu álbum del simulador</small>`; };

  /* ---------- Páginas ---------- */
  const P = {
    inicio() {
      const n = quedan(S, Date.now()), hay = total();
      return `<div class="so-pag so-ini"><header><h1>Simulador de sobres</h1><p class="so-nota">Es un juego: las cartas de aquí no son reales y no se añaden a tu colección.</p></header>
        <div class="so-fila" role="group" aria-label="Elige colección">${sets.map(([c]) => `<button data-set="${c}" aria-pressed="${c === cod}" aria-label="${c}">${sobre(c)}</button>`).join('')}</div>
        <div class="so-elegida">${elegida()}</div>
        <div class="so-acc"><button class="pri" data-s="anillo"${hay ? '' : ' disabled'}>Abrir un sobre</button><button data-s="caja"${hayCaja() ? '' : ' disabled'}>${sinTope() ? 'Abrir una caja' : hayCaja() ? 'Abrir la caja semanal' : 'Otra caja el lunes'}</button></div>
        <div class="so-quedan"><span class="so-minis" aria-hidden="true">${[0, 1].map(i => `<i class="${i < n ? 'si' : ''}"></i>`).join('')}${S.x ? `<b>+${S.x}</b>` : ''}</span><span><b>${sinTope() ? 'Sobres ilimitados' : hay === 1 ? 'Te queda 1 sobre' : hay ? `Te quedan ${hay} sobres` : 'No te quedan sobres'}</b><small>${sinTope() ? 'Solo en tu cuenta de administrador' : n < TOPE ? falta() : 'Tienes el máximo guardado'}</small></span></div>
        <div class="so-menu"><button data-s="album">${ico('archivador')}<b>Álbum del simulador</b><small data-pts>${S['p:' + cod] || 0} puntos de ${esc(cod)}</small></button><button data-s="amigos">${ico('amigos')}<b>A ciegas con amigos</b><small>${S.k === hoy() ? 'Hecho. Mañana hay otra' : 'Llévate una carta de su sobre'}</small></button><button data-s="records">${ico('medalla')}<b>Tus récords</b><small>${S.n || 0} sobres abiertos</small></button><button data-s="suerte">${ico('ayuda')}<b>Probabilidades</b><small>Qué puede salir en cada sobre</small></button></div>
        <p class="so-nota">Consigue un sobre extra al día con el reto diario y otro ganando una partida en Combate. Los sobres nunca se compran.</p></div>`;
    },
    anillo: () => `<div class="so-escena"><h2>Elige tu sobre</h2><p class="so-nota">Gíralos y toca el que quieras. Todos tienen la misma suerte.</p><div class="so-anillo"><div class="so-rueda">${Array.from({ length: 8 }, (_, i) => `<button data-sobre="${i}" aria-label="Sobre ${i + 1}" style="--n:${i}">${sobre(cod)}</button>`).join('')}</div></div><button class="pri" data-s="este">Me quedo este</button></div>`,
    caja24: () => `<div class="so-escena so-e24"><div class="so-rayos" aria-hidden="true"></div><h2>Tu caja de ${esc(ap.cod)}</h2><button class="so-caja" data-s="destapa" aria-label="Abrir la caja"><span class="so-dentro" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<span style="--n:${i - 3.5};--k:${i}">${sobre(ap.cod)}</span>`).join('')}</span>${CON_CAJA.has(ap.cod.split('-')[0]) ? `<img class="so-cajon" src="sobre/caja-${ap.cod.split('-')[0]}.webp" alt="" draggable="false">` : `<span class="so-frente" style="--im:${foto(ap.cod) ? `url(${foto(ap.cod)})` : 'none'}"><b>${esc(ap.cod)}</b><small>24 sobres</small></span><span class="so-tapon" style="--im:${foto(ap.cod) ? `url(${foto(ap.cod)})` : 'none'}"></span>`}</button><p class="so-nota">Toca la caja para destaparla</p></div>`,
    sobre() { const m = nivel(ap.l.at(-1)); return `<div class="so-escena so-tension${m >= 6 ? ' t3' : m >= 4 ? ' t2' : m >= 3 ? ' t1' : ''}"><div class="so-rayos" aria-hidden="true"></div>${tira()}<div class="so-abre"><i class="so-luz" aria-hidden="true"></i><div class="so-salen">${DORSO.repeat(4)}</div><div class="so-cuerpo">${sobre(ap.cod)}</div><div class="so-tapa">${sobre(ap.cod)}</div><i class="so-corte"></i></div><p class="so-nota">Desliza el dedo por el sobre para rasgarlo</p><button class="pri" data-s="rasga">Rasgar</button>${ap.caja ? '<button class="llano" data-s="todas">Saltar al resumen</button>' : ''}</div>`; },
    cartas() {
      const c = ap.l[ap.i], q = ap.l.length - ap.i - 1, ult = !q, m = nivel(c), tapada = ult && !ap.girada;
      return `<div class="so-escena so-toca${ult && ap.girada && m >= 5 ? ' gran' : ''}" data-s="sigue"><div class="so-rayos" aria-hidden="true"></div>${tira()}<div class="so-puntos" role="img" aria-label="${ap.i + 1} de ${ap.l.length}">${ap.l.map((x, i) => `<i class="${i < ap.i ? 'ya' : i === ap.i ? 'es' : ''}"></i>`).join('')}</div>
        <div class="so-monton">${'<span class="so-pila"></span>'.repeat(Math.min(3, q))}<button class="so-viva${ult ? ` ult n${m}${ap.girada ? ' girada' : ''}` : ''}" aria-label="${tapada ? 'Girar la última carta' : `${esc(c.nombre)}. Siguiente`}">${ult ? `<span class="so-gira">${DORSO}${carta(c, 1000)}</span>` : carta(c, 1000)}</button></div>
        <p class="so-nombre">${tapada ? '<b>La última…</b><small>Toca para girarla</small>' : rotulo(c)}</p>${ult && ap.girada && ap.caja ? `<button class="pri" data-s="otro">${ap.p === ap.sobres.length - 1 ? 'Ver el resumen' : 'Siguiente sobre'}</button>` : `<span class="so-saltos"><button class="llano" data-s="salta">Saltar</button><button class="llano" data-s="todas">${ap.caja ? 'Ver el resumen' : 'Ver todas'}</button></span>`}</div>`;
    },
    fin() {
      const { coste, caja: k } = ap, l = ap.todas || ap.l, v = suma(l), orden = [...l].sort((x, y) => nivel(y) - nivel(x) || (y.precio || 0) - (x.precio || 0)), ver = k ? orden.filter(c => nivel(c) >= 2) : orden;
      const top = orden[0], veces = c => l.reduce((n, x) => n + (x.id === c.id), 0);
      return `<div class="so-pag so-fin"><h1>${k ? 'Tu caja del simulador' : 'Tu sobre del simulador'}</h1><button class="so-estrella" data-carta="${top.id}"><span class="so-halo" aria-hidden="true"></span>${carta(top, 1000)}<span>${rotulo(top)}</span></button><div class="so-cuentas"><span><small>En la vida real valdrían</small><b data-cuenta="${v}">${eur(v)}</b></span><span><small>${k ? 'La caja cuesta' : 'El sobre cuesta'}</small><b>${coste ? eur(coste) : 'Sin precio'}</b></span></div>
        ${coste ? `<p class="so-nota">${v >= coste ? 'Esta vez habría salido a cuenta. No es lo normal.' : `Habrías perdido ${eur(coste - v)}. Es lo más habitual al abrir ${k ? 'cajas' : 'sobres'}.`}</p>` : ''}${k ? `<p class="so-nota">Las mejores de ${l.length} cartas. El resto también está en tu álbum.</p>` : ''}
        <div class="so-rej">${[...new Map(ver.map(c => [c.id, c])).values()].filter(c => c.id !== top.id).map((c, i) => `<button style="--n:${Math.min(i, 24)}" data-carta="${c.id}">${carta(c)}<small>${ap.nuevas.has(c.id) ? '<b>Nueva</b> ' : ''}${veces(c) > 1 ? `<span class="so-veces">×${veces(c)}</span> ` : ''}${c.precio ? eur(c.precio) : ''}</small></button>`).join('')}</div>
        <div class="so-acc">${!k && total() ? '<button class="pri" data-s="anillo">Abrir otro</button>' : k && hayCaja() ? '<button class="pri" data-s="caja">Abrir otra caja</button>' : ''}<button data-s="comparte">${ico('compartir')}Compartir la mejor</button><button data-s="inicio">Volver</button></div></div>`;
    },
    album() {
      const b = bolsa(cod), [y, z] = avance(cod), pts = S['p:' + cod] || 0;
      return `<div class="so-pag"><h1>Álbum del simulador</h1><label class="so-sel">Colección<select id="so-set">${sets.map(([c, n]) => `<option value="${c}"${c === cod ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
        <div class="so-cuentas"><span><small>Cartas conseguidas</small><b>${y} de ${z}</b></span><span><small>Puntos de ${esc(cod)}</small><b>${pts}</b></span></div><div class="so-barra" style="--p:${z ? 100 * y / z : 0}%"></div><p class="so-nota">Cada sobre da 5 puntos de su colección. Toca una carta que te falte para cambiarla por puntos.</p>
        ${['M', 'G', 'S', 'A', 'SEC', 'SR', 'L', 'R', 'UC', 'C'].filter(k => b[k].length).map(k => `<h2>${CAT[k]} <small>${b[k].filter(tengo).length} de ${b[k].length}</small></h2><div class="so-rej chica">${[...b[k]].sort((p, q) => p.num.localeCompare(q.num)).map(c => { const n = tengo(c); return `<button data-carta="${c.id}" class="${n ? '' : 'no'}" aria-label="${esc(c.nombre)} ${c.num}${n ? '' : ', te falta'}">${carta(c, 200)}<small>${n > 1 ? `×${n}` : n ? c.num : `${COSTE[k]} pts`}</small></button>`; }).join('')}</div>`).join('')}</div>`;
    },
    records() {
      const m = a.carta(S.mc), g = S.g || 0, v = S.v || 0, f = (t, x) => `<div><dt>${t}</dt><dd>${x}</dd></div>`;
      return `<div class="so-pag"><h1>Tus récords</h1>${S.n ? `<dl class="so-datos">${f('Sobres abiertos', S.n)}${f('Te habrías gastado', eur(g))}${f('Esas cartas valdrían', eur(v))}${f(v >= g ? 'Habrías ganado' : 'Habrías perdido', eur(Math.abs(v - g)))}${f('Tu mejor sobre', eur(S.mp || 0))}${f('Sin una carta especial, ahora', S.r === 1 ? '1 sobre' : `${S.r || 0} sobres`)}${f('Tu peor racha', S.pr === 1 ? '1 sobre' : `${S.pr || 0} sobres`)}</dl><p class="so-nota">Con los precios de ${TIENDA} del día en que abriste cada sobre. Especial es una Alt Art o mejor.</p>${m ? `<h2>Tu mejor carta</h2><button class="so-mejor" data-carta="${m.id}">${carta(m)}</button>` : ''}` : '<p class="so-nota">Abre tu primer sobre y aquí verás tu mejor carta, tu peor racha y cuánto te habrías gastado de verdad.</p>' + (total() ? '<div class="so-acc"><button class="pri" data-s="anillo">Abrir un sobre</button></div>' : '')}</div>`;
    },
    suerte: () => `<div class="so-pag"><h1>Probabilidades</h1><p class="so-nota">Son aproximadas: no hay cifras oficiales de los sobres en inglés. Las hemos calculado con lo que suele salir en las cajas.</p><p>Cada sobre trae 12 cartas: 7 comunes, 3 poco comunes, 1 rara y una última carta que puede ser:</p><dl class="so-datos">${SUERTE.map(([k, p]) => { const q = p || 1 - SUERTE.reduce((s, y) => s + y[1], 0); return `<div><dt>${CAT[k]}</dt><dd>${(q * 100).toLocaleString('es-ES', { maximumFractionDigits: 2 })} %<small>1 de cada ${Math.round(1 / q).toLocaleString('es-ES')}</small></dd></div>`; }).join('')}</dl><p>La caja semanal trae 24 sobres, con 7 super raras, 1 secreta y 2 Alt Art. A veces, una de las Alt Art es algo mejor.</p><p class="so-nota">Si una colección no tiene ese tipo de carta, sale una rara. Las EB no tienen poco comunes: traen 10 comunes. Elegir un sobre u otro no cambia la suerte.</p></div>`,
    amigos() {
      const ya = S.k === hoy();
      return `<div class="so-pag"><h1>A ciegas con amigos</h1><p class="so-nota">Eliges el último sobre bueno de un amigo, sus 5 mejores cartas se ponen boca abajo y te llevas una copia. Tu amigo no pierde nada. Una vez al día.</p>${!a.conCuenta || !a.quien() ? '<p>Para ver los sobres de tus amigos hace falta una cuenta gratis.</p><div class="so-acc"><button class="pri" data-s="entrar">Entrar o crear cuenta</button></div>' : `${ya ? '<p><b>Hoy ya has elegido.</b> Vuelve mañana.</p>' : ''}${!amigos ? '<p class="so-nota">Buscando los sobres de tus amigos…</p>' : amigos.length ? `<div class="so-amigos">${amigos.map((x, i) => `<button data-amigo="${i}"${ya ? ' disabled' : ''}>${sobre(x.cod)}<span><b>@${esc(x.a)}</b><small>Sobre de ${esc(x.cod)}</small></span></button>`).join('')}</div>` : '<p>Ninguno de tus amigos tiene todavía un sobre bueno. Añade amigos en Portafolio y diles que abran alguno.</p>'}<p class="so-nota">${a.mis().perfil.alias ? 'Tu último sobre bueno también lo pueden ver y elegir los demás en tu perfil público.' : 'Para que tus amigos puedan elegir en tus sobres, activa tu perfil público en Portafolio, Amigos.'}</p>`}</div>`;
    },
    ciegas: () => `<div class="so-escena"><h2>${ap.sale == null ? 'Elige una' : '¡Para tu álbum!'}</h2><p class="so-nota">Del sobre de @${esc(ap.de)}</p><div class="so-cinco">${ap.l.map((c, i) => `<button data-ciega="${i}" class="so-viva${ap.ver || ap.sale === i ? ' girada' : ''}${ap.sale === i ? ' mia' : ''}" aria-label="${ap.ver || ap.sale === i ? esc(c.nombre) : `Carta ${i + 1}`}"${ap.sale == null ? '' : ' disabled'}><span class="so-gira">${DORSO}${carta(c)}</span></button>`).join('')}</div>${ap.ver ? '<button class="pri" data-s="inicio">Volver</button>' : ''}</div>`
  };
  function pintar() { if (!dentro) return; const y = caja.dataset.p === pagina ? caja.scrollTop : 0; caja.dataset.p = pagina; caja.innerHTML = fondo() + arriba() + P[pagina](); caja.scrollTop = y; if (pagina === 'inicio') carrusel(); if (pagina === 'anillo') { gira(0); caja.querySelector('.so-rueda').classList.add('entra'); suena('robar', 4, .09); } if (pagina === 'sobre') rasgable(); if (pagina === 'fin') cuenta(); }
  // El valor sube contando
  // Como en Combate: aquí la animación es el juego, así que solo se quita desde sus ajustes
  const quieto = { get matches() { return localStorage.getItem('op-animaciones') === '0'; } };
  function cuenta() { const b = caja.querySelector('[data-cuenta]'), v = Number(b.dataset.cuenta), t0 = performance.now(); if (quieto.matches || ap.contado) return; ap.contado = true; const paso = t => { if (!b.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / 1100)); b.textContent = eur(v * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(paso); }; requestAnimationFrame(paso); }
  // Los sobres pasan en abanico: el del centro es el elegido
  const alCentro = (f, b) => b.offsetLeft - (f.clientWidth - b.offsetWidth) / 2;
  function carrusel() {
    const f = caja.querySelector('.so-fila'), l = [...f.children]; let toca = false;
    const coloca = () => { toca = false; if (!f.isConnected) return; const m = f.scrollLeft + f.clientWidth / 2; let cerca = null, d0 = 1e9; for (const b of l) { const d = (b.offsetLeft + b.offsetWidth / 2 - m) / b.offsetWidth, k = Math.max(-1, Math.min(1, d)), e = Math.abs(d); b.style.setProperty('--d', k.toFixed(3)); b.style.setProperty('--e', Math.min(1, e).toFixed(3)); b.style.zIndex = 20 - Math.round(Math.min(9, e) * 2); if (e < d0) { d0 = e; cerca = b; } }
      if (cerca && cerca.dataset.set !== cod) { cod = cerca.dataset.set; localStorage.setItem('op-sim-set', cod); l.forEach(b => b.setAttribute('aria-pressed', b === cerca)); caja.querySelector('.so-elegida').innerHTML = elegida(); caja.querySelector('[data-pts]').textContent = `${S['p:' + cod] || 0} puntos de ${cod}`; caja.querySelector('.so-fondo').style.setProperty('--im', foto(cod) ? `url(${foto(cod)})` : 'none'); } };
    f.onscroll = () => { if (!toca) { toca = true; requestAnimationFrame(coloca); } };
    f.style.scrollBehavior = 'auto'; f.scrollLeft = alCentro(f, f.querySelector('[aria-pressed=true]')); coloca(); f.style.scrollBehavior = '';
    // Con la fila ya desplazada, el navegador puede no pintar las fotos que llegan después: un empujón de 1 px las saca
    Promise.allSettled([...f.querySelectorAll('img')].map(i => i.decode())).then(() => requestAnimationFrame(() => { if (!f.isConnected) return; const x = f.scrollLeft; f.style.cssText = 'scroll-behavior:auto;scroll-snap-type:none'; f.scrollLeft = x + (x ? -1 : 1); requestAnimationFrame(() => { f.scrollLeft = x; f.style.cssText = ''; }); }));
  }
  const ve = p => { vez++; pagina = p; pintar(); };

  /* ---------- Elegir, rasgar y pasar cartas ---------- */
  let ang = 0, arrastre = null;
  const delante = () => ((Math.round(-ang / 45) % 8) + 8) % 8; let alFrente = -1;
  function gira(g) { ang = g; const r = caja.querySelector('.so-rueda'); if (!r) return; r.style.setProperty('--g', g + 'deg'); const n = delante(); [...r.children].forEach((b, i) => b.classList.toggle('frente', i === n)); if (arrastre && n !== alFrente) suena('tic'); alFrente = n; }
  // El sobre elegido se adelanta y los demás se apartan, antes de pasar a rasgarlo
  function toma() { const r = caja.querySelector('.so-rueda'), v = vez; if (!r || r.classList.contains('tomado')) return; if (!total()) return ve('inicio'); gira(-45 * Math.round(-ang / 45)); r.classList.add('tomado'); caja.querySelector('.so-escena').classList.add('ya'); suena('turno'); try { navigator.vibrate?.(25); } catch { /* no vibra */ } setTimeout(() => { if (v === vez && dentro) empieza(); }, quieto.matches ? 50 : 850); }
  caja.addEventListener('pointerdown', e => { if (pagina === 'anillo' && e.target.closest('.so-anillo')) arrastre = { x: e.clientX, g: ang, m: 0 }; });
  caja.addEventListener('pointermove', e => {
    if (arrastre) { arrastre.m = Math.max(arrastre.m, Math.abs(e.clientX - arrastre.x)); gira(arrastre.g + (e.clientX - arrastre.x) * .3); }
    const v = e.pointerType === 'mouse' && pagina === 'cartas' && caja.querySelector('.so-viva'); if (v) { const r = v.getBoundingClientRect(); inclina((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); }
  });
  const suelta = () => { if (!arrastre) return; const m = arrastre.m; arrastre = null; if (m > 8) { gira(Math.round(ang / 45) * 45); movido = Date.now(); } }; let movido = 0;
  addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta);
  function inclina(x, y) { const c = v => Math.max(-1, Math.min(1, v)), s = caja.style; s.setProperty('--ix', c(x).toFixed(3)); s.setProperty('--iy', c(y).toFixed(3)); }
  // Inclinar el móvil mueve el brillo. En iPhone el navegador pide permiso la primera vez
  let mira = false; const alInclinar = e => { if (dentro && e.gamma != null) inclina(e.gamma / 28, (e.beta - 45) / 28); };
  function sensor() { if (mira || !window.DeviceOrientationEvent) return; mira = true; const on = () => addEventListener('deviceorientation', alInclinar); DeviceOrientationEvent.requestPermission ? DeviceOrientationEvent.requestPermission().then(r => r === 'granted' && on()).catch(() => {}) : on(); }
  // carga() antes de cada cambio: la sincronización puede haber traído datos nuevos mientras tanto
  function empieza() {
    carga(); if (!total()) return ve('inicio'); const l = reparte(bolsa(cod)), nuevas = new Set(l.filter(c => !tengo(c)).map(c => c.id)), coste = precio(cod, 's');
    if (!sinTope()) gasta(S, Date.now()); apunta(l, cod, coste); guarda(); // se guarda antes de abrirlo: recargar no cambia lo que toca
    const lista = cargadas(l, 1000); ap = { l, cod, coste, nuevas, lista, i: 0, girada: false }; ve('sobre'); if (nivel(l.at(-1)) >= 4) suena('trigger');
  }
  function rasgable() { const s = caja.querySelector('.so-abre'); let x0 = null; s.onpointerdown = e => { x0 = e.clientX; try { s.setPointerCapture(e.pointerId); } catch { /* da igual */ } }; s.onpointermove = e => { if (x0 == null) return; const p = Math.min(1, Math.abs(e.clientX - x0) / (s.clientWidth * .55)); s.style.setProperty('--ras', p); if (p === 1) { x0 = null; rasga(); } }; s.onpointerup = s.onpointercancel = () => { x0 = null; s.style.setProperty('--ras', 0); }; }
  async function rasga() { const v = vez, s = caja.querySelector('.so-abre'); if (!s || s.classList.contains('roto')) return; sensor(); s.classList.add('roto'); suena('ataque'); try { navigator.vibrate?.(40); } catch { /* no vibra */ } s.insertAdjacentHTML('beforeend', chispas(nivel(ap.l.at(-1)) >= 4 ? 34 : 16)); caja.querySelector('.so-escena').classList.add('ya'); if (ap.caja && ap.p < ap.sobres.length - 1) ap.luego = cargadas(ap.sobres[ap.p + 1], 1000); await Promise.all([new Promise(r => setTimeout(r, 1250)), ap.lista]); if (v === vez && dentro) ve('cartas'); }
  function sigue() {
    const ult = ap.i === ap.l.length - 1; if (!ult) { const v = caja.querySelector('.so-viva'), z = v.getBoundingClientRect(), g = v.cloneNode(true); ap.i++; suena('carta'); pintar(); g.className = 'so-viva so-vuela'; g.style.cssText = `left:${z.left}px;top:${z.top}px;width:${z.width}px`; g.tabIndex = -1; caja.append(g); setTimeout(() => g.remove(), 380); return; } if (ap.girada) return ap.caja ? siguiente() : ve('fin');
    const m = nivel(ap.l[ap.i]), b = caja.querySelector('.so-viva'); if (b.classList.contains('girada')) return; b.classList.add('girada'); suena(m >= 5 ? 'gana' : m >= 3 ? 'trigger' : 'carta'); if (m >= 5) caja.querySelector('.so-escena').classList.add('gran'); if (m >= 4) try { navigator.vibrate?.(m >= 5 ? [60, 40, 60, 40, 200] : 80); } catch { /* no vibra */ }
    const v = vez; setTimeout(() => { if (v !== vez || !dentro || pagina !== 'cartas') return; ap.girada = true; const c = ap.l[ap.i]; caja.querySelector('.so-nombre').innerHTML = rotulo(c); const sal = caja.querySelector('.so-saltos'); if (ap.caja && sal) sal.outerHTML = `<button class="pri" data-s="otro">${ap.p === ap.sobres.length - 1 ? 'Ver el resumen' : 'Siguiente sobre'}</button>`; b.insertAdjacentHTML('beforeend', sello(c)); if (nivel(c) >= 3) b.insertAdjacentHTML('afterend', chispas(nivel(c) >= 5 ? 60 : nivel(c) >= 4 ? 34 : 18)); b.setAttribute('aria-label', `${c.nombre}. Continuar`); }, 650);
  }
  // La caja semanal: sale la caja, se destapa y los 24 sobres se abren uno a uno. Todo queda guardado desde el principio
  function abreCaja() {
    carga(); if (!hayCaja()) return; const coste = precio(cod, 'c'), nuevas = new Set(), sobres = reparteCaja(bolsa(cod)); if (!sinTope()) S.b = semana(hoy());
    for (const s of sobres) { for (const c of s) if (!tengo(c)) nuevas.add(c.id); apunta(s, cod, coste / 24); } guarda();
    ap = { l: sobres[0], sobres, todas: sobres.flat(), p: 0, cod, coste, nuevas, caja: true, i: 0, girada: false }; ap.lista = cargadas(ap.l, 1000); ve('caja24'); suena('robar');
  }
  function destapa() { const v = vez, c = caja.querySelector('.so-caja'); if (!c || c.classList.contains('abierta')) return; sensor(); c.classList.add('abierta'); caja.querySelector('.so-escena').classList.add('ya'); suena('ataque'); suena('robar', 8, .1, .45); setTimeout(() => { if (v === vez && dentro) ve('sobre'); }, quieto.matches ? 300 : 2300); }
  function siguiente() {
    if (ap.p >= ap.sobres.length - 1) return ve('fin'); ap.l = ap.sobres[++ap.p]; ap.i = 0; ap.girada = false; ap.lista = ap.luego || cargadas(ap.l, 1000); ap.luego = null; ve('sobre'); suena(nivel(ap.l.at(-1)) >= 4 ? 'trigger' : 'robar');
  }
  // Saltar: va directo a la última carta si es buena; si no, al sobre siguiente
  function salta() { if (ap.i < ap.l.length - 1 && nivel(ap.l.at(-1)) >= 2) { ap.i = ap.l.length - 1; ap.girada = false; suena('carta'); return ve('cartas'); } return ap.caja ? siguiente() : ve('fin'); }
  /* ---------- Carta suelta y amigos ---------- */
  function verCarta(id) {
    const c = a.carta(id), n = tengo(c), k = cat(c), cs = c.set.split(':')[0], pts = S['p:' + cs] || 0, F = a.ficha;
    F.innerHTML = `<div class="cab"><h2>${esc(c.nombre)}<small class="suave">Simulador</small></h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div><div class="so-ficha${n ? '' : ' no'}">${carta(c, 1000)}</div><p>${[c.num, CAT[k]].join(' · ')}. ${n ? `Tienes ${n === 1 ? '1 copia' : `${n} copias`} en el simulador.` : 'Te falta en el simulador.'}</p>${c.precio ? `<p class="suave">En la vida real vale ${eur(c.precio)}, según Cardmarket.</p>` : ''}
      <div class="acc varias">${n ? '' : `<button class="pri" data-puntos${pts < COSTE[k] ? ' disabled' : ''}>Conseguir por ${COSTE[k]} puntos</button>`}<button data-desea>${ico('corazon')}Añadir a mis deseos reales</button></div>${n || pts >= COSTE[k] ? '' : `<p class="suave">Tienes ${pts} puntos de ${esc(cs)}.</p>`}`;
    F.onclick = e => { if (e.target.closest('[data-desea]')) return a.desea(id); if (!e.target.closest('[data-puntos]')) return a.comunes(e); carga(); if ((S['p:' + cs] || 0) < COSTE[k]) return; S['p:' + cs] -= COSTE[k]; S['c' + id] = (S['c' + id] || 0) + 1; guarda(); suena('trigger'); F.close(); pintar(); avisar('Carta añadida a tu álbum del simulador'); };
    a.mostrar();
  }
  async function buscaAmigos() {
    if (!a.conCuenta || !a.quien()) return; amigos = null; const l = await Promise.all(a.mis().amigos.slice(0, 30).map(async x => { try { const d = await a.traer(x), s = d?.s?.map(a.carta).filter(c => c?.img && c.num && c.idioma === 'EN'); if (!s || s.length < SUELTAS) return null; const c = s[0].set.split(':')[0]; return sets.some(y => y[0] === c) ? { a: x, cod: c, l: s } : null; } catch { return null; } }));
    amigos = l.filter(Boolean); if (pagina === 'amigos') pintar();
  }
  // Se esperan las imágenes un momento, para que al girar no salga la carta en negro
  const cargadas = (l, t) => Promise.race([Promise.all(l.map(c => new Promise(r => { const i = new Image(); i.onload = r; i.onerror = () => { if (!a.repon(i)) r(); }; i.src = fotoEn(c, t); }))), new Promise(r => setTimeout(r, 4000))]);
  async function ciegas(i) { const x = amigos[i], v = vez; if (!x || S.k === hoy()) return; const l = [...x.l].sort((p, q) => nivel(q) - nivel(p) || (q.precio || 0) - (p.precio || 0)).slice(0, SUELTAS); for (let j = l.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [l[j], l[k]] = [l[k], l[j]]; } await cargadas(l, 400); if (v !== vez || !dentro) return; ap = { l, de: x.a, sale: null }; ve('ciegas'); }
  function elige(i) {
    carga(); if (ap.sale != null || S.k === hoy()) return; const c = ap.l[i]; ap.sale = i; S.k = hoy(); S['c' + c.id] = (S['c' + c.id] || 0) + 1; if ((c.precio || 0) > (a.carta(S.mc)?.precio || 0)) S.mc = c.id; guarda(); const b = caja.querySelectorAll('.so-cinco .so-viva'); b[i].classList.add('girada', 'mia'); b.forEach(x => { x.disabled = true; }); suena(nivel(c) >= 4 ? 'gana' : 'trigger');
    const v = vez; setTimeout(() => { if (v !== vez || !dentro) return; b.forEach(x => x.classList.add('girada')); setTimeout(() => { if (v === vez && dentro) { ap.ver = true; pintar(); } }, 700); }, 1300);
  }
  const comparte = () => { const c = (ap.todas || ap.l).reduce((x, y) => nivel(y) > nivel(x) || nivel(y) === nivel(x) && (y.precio || 0) > (x.precio || 0) ? y : x); a.postal({ antes: 'Me ha tocado en el simulador', grande: c.nombre, debajo: `${c.num} · ${CAT[cat(c)]} · No es una carta real`, cartas: [c], sim: true }); };

  caja.addEventListener('change', e => { if (e.target.id === 'so-set') { cod = e.target.value; localStorage.setItem('op-sim-set', cod); pintar(); } });
  caja.addEventListener('click', e => {
    const b = e.target.closest('button,[data-s]'); if (!b || b.disabled) return; despierta(); const d = b.dataset;
    if (d.set) { if (d.set === cod) return total() ? ve('anillo') : undefined; const f = caja.querySelector('.so-fila'); return f.scrollTo({ left: alCentro(f, b), behavior: 'smooth' }); } if (d.carta) return verCarta(Number(d.carta)); if (d.amigo) return ciegas(Number(d.amigo)); if (d.ciega) return elige(Number(d.ciega));
    if (d.sobre) { if (Date.now() - movido < 250) return; let dif = (-45 * d.sobre - ang) % 360; if (dif > 180) dif -= 360; if (dif < -180) dif += 360; return Number(d.sobre) === delante() ? toma() : gira(ang + dif); }
    const s = d.s || e.target.closest('[data-s]')?.dataset.s; if (!s) return;
    if (s === 'salir') return history.state?.sobres ? history.back() : cerrar(); if (s === 'sonido') { cambiaSonido(); b.outerHTML = `<button data-s="sonido" aria-label="${conSonido() ? 'Quitar el sonido' : 'Poner el sonido'}">${ico(conSonido() ? 'sonido' : 'mudo')}</button>`; return; }
    if (s === 'entrar') return a.pedirCuenta(() => { carga(); pintar(); miraAdmin(); buscaAmigos(); }); if (s === 'este') return toma(); if (s === 'destapa') return destapa(); if (s === 'otro') return siguiente(); if (s === 'salta') return salta(); if (s === 'rasga') return rasga(); if (s === 'sigue') return sigue(); if (s === 'todas') return ve('fin'); if (s === 'caja') return abreCaja(); if (s === 'comparte') return comparte();
    if (s === 'inicio' && ap?.caja && pagina !== 'fin' && ['caja24', 'sobre', 'cartas'].includes(pagina)) avisar('El resto de la caja ya está en tu álbum del simulador'); if (s === 'amigos') { ve('amigos'); return buscaAmigos(); } if (s === 'inicio') { carga(); recoge(); } if (s === 'anillo' && !total()) return ve('inicio'); ve(s);
  });
  caja.addEventListener('keydown', e => { if (pagina === 'anillo' && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); gira(ang + (e.key === 'ArrowLeft' ? 45 : -45)); } });

  /* ---------- Entrar y salir ---------- */
  async function abrir() {
    if (dentro) return; if (!a.quien()) return a.pedirCuenta(() => abrir()); // solo con cuenta
    dentro = true; document.documentElement.classList.toggle('anima', !quieto.matches); history.pushState({ sobres: 1 }, '', location.pathname + '#sobres'); caja.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('en-sobres')));
    pagina = 'inicio'; caja.innerHTML = `${arriba()}<p class="so-carga">Preparando los sobres…</p>`;
    try {
      rar = (await a.datos()).rar; if (!rar || !a.cartas().length) throw 0;
      if (!sets.length) { const m = new Map(); for (const c of a.cartas()) if (c.idioma === 'EN' && /^(OP|EB)\d\d[^:]*:/.test(c.set)) { const k = c.set.split(':')[0]; if (!m.has(k) || c.set.length < m.get(k).length) m.set(k, c.set); } const n = c => -Math.max(...a.cartas().filter(y => y.idioma === 'EN' && y.set.startsWith(c + ':')).slice(0, 9).map(y => y.id)); sets = [...m].filter(([c]) => { const b = bolsa(c); return b.C.length >= 7 && (b.UC.length >= 3 || b.C.length >= 10) && b.R.length >= 2; }).map(x => [n(x[0]), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]); }
      if (!sets.length) throw 0; if (!sets.some(x => x[0] === cod)) cod = sets[0][0];
    } catch { if (dentro) caja.innerHTML = `${arriba()}<p class="so-carga">No se han podido cargar los sobres. Comprueba la conexión y vuelve a entrar.</p>`; return; }
    if (!dentro) return; carga(); recoge(); pintar(); miraAdmin();
    if (!localStorage.getItem('op-sim-visto')) { a.ficha.innerHTML = `<div class="cab"><h2>Esto es un juego</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div><p>Las cartas que saques aquí <b>no son reales</b>, no se añaden a tu colección y no suman nada a lo que vale.</p><p>Tienes 2 sobres al día y una caja a la semana. Todo es gratis y nunca se podrá pagar por abrir más.</p><div class="acc"><button class="pri" data-cerrar>Entendido</button></div>`; a.ficha.onclick = a.comunes; a.mostrar(); localStorage.setItem('op-sim-visto', '1'); }
  }
  function cerrar() { dentro = false; vez++; removeEventListener('deviceorientation', alInclinar); mira = false; document.documentElement.classList.remove('en-sobres', 'anima'); setTimeout(() => { if (!dentro) { caja.hidden = true; caja.innerHTML = ''; } }, 420); }
  addEventListener('popstate', () => { if (dentro && !history.state?.sobres) cerrar(); });
  return {
    abrir,
    // Lo que se ve en el perfil público: el día y las cartas del último sobre bueno
    publico: () => { const s = a.mis().sim, l = Array.from({ length: CARTAS }, (_, i) => s['u' + i]).filter(Boolean); return l.length >= SUELTAS ? l : null; },
    tira() { const s = a.quien() ? a.mis().sim : lee(), n = quedan(s, Date.now()) + (s.x || 0); return `<button class="reto-tira so-tira" data-sobres>${ico('sobre')}<span><b>Simulador de sobres</b><small>${n === 1 ? 'Te queda 1 sobre' : n ? `Te quedan ${n} sobres` : 'Un juego aparte, con su propio álbum'}</small></span></button>`; }
  };
}
