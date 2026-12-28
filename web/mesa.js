// Diseño de la mesa de Combate: tapete, funda de las cartas, funda de los DON!! y dibujo de los DON!!.
// Cada pieza es una de estas cosas: {c:color, d:dibujo}, {id:carta oficial}, {l:1} arte del líder, {i,x,y,z} imagen propia. Sin pieza = lo oficial.
import { leerImagen, propia, vars, encuadrar, reducir, pedir } from './imagenes.js';
import { BANNERS } from './adornos.js';
export const PIEZAS = { tap: ['Tapete', 'mTap'], fun: ['Funda de las cartas', 'mFun'], fud: ['Funda de los DON!!', 'mFun'], don: ['Cartas DON!!', 'mFun'] };
const COLOR = /^#[0-9a-f]{6}$/, NEGRO = '#22262e';
const COLORES = [['Rojo', '#a52c2a'], ['Naranja', '#c2641b'], ['Oro', '#a9821f'], ['Verde', '#1d7a50'], ['Turquesa', '#14798a'], ['Azul', '#1f5fa8'], ['Morado', '#673a9b'], ['Rosa', '#b8437f'], ['Negro', NEGRO], ['Gris', '#69727f']];
export function leerMesa(m) {
  const r = {};
  for (const [k, [, hueco]] of Object.entries(PIEZAS)) {
    const v = m?.[k]; if (!v || typeof v !== 'object') continue;
    if (v.i !== undefined) { const i = leerImagen(v, hueco); if (i) r[k] = i; } else if (Number.isInteger(v.id) && v.id > 0) r[k] = { id: v.id }; else if (v.l && k === 'tap') r[k] = { l: 1 };
    else if (k !== 'don') { const c = COLOR.test(v.c) ? v.c : '', d = typeof v.d === 'string' && v.d && Object.hasOwn(BANNERS, v.d) ? v.d : ''; if (c || d && k === 'tap') r[k] = { c, d: k === 'tap' ? d : '' }; }
  }
  return Object.keys(r).length ? r : null;
}
// Lo que cabe en un mensaje corto: todo menos las imágenes propias
export const ligera = m => m && leerMesa(Object.fromEntries(Object.entries(m).filter(([, v]) => !v.i)));
export const conFotos = m => !!m && Object.values(m).some(v => v.i);

const hechas = new Map();
// Una carta es vertical y el tapete muy ancho: el arte va entero al centro, a su tamaño, y los lados se rellenan con sus colores desenfocados
const panos = new Map();
function panoramica(u) {
  if (!panos.has(u)) panos.set(u, (async () => {
    const i = new Image(); i.crossOrigin = 'anonymous'; await new Promise((si, no) => { i.onload = si; i.onerror = no; i.src = u; });
    const L = (w, h) => { const z = document.createElement('canvas'); z.width = w; z.height = h; const g = z.getContext('2d'); g.imageSmoothingQuality = 'high'; return [z, g]; }, W = 1400, H = 620, w = 720, h = w * i.naturalHeight / i.naturalWidth, [z, g] = L(W, H), [m, k] = L(18, 8), [a, b] = L(w, H);
    k.drawImage(i, 0, i.naturalHeight * .1, i.naturalWidth, i.naturalHeight * .42, 0, 0, 18, 8); g.drawImage(m, 0, 0, W, H); g.fillStyle = '#04101c66'; g.fillRect(0, 0, W, H);
    b.drawImage(i, 0, -h * .06, w, h); b.globalCompositeOperation = 'destination-in'; const d = b.createLinearGradient(0, 0, w, 0); d.addColorStop(0, '#0000'); d.addColorStop(.24, '#000'); d.addColorStop(.76, '#000'); d.addColorStop(1, '#0000'); b.fillStyle = d; b.fillRect(0, 0, w, H); g.drawImage(a, (W - w) / 2, 0);
    return URL.createObjectURL(await new Promise(r => z.toBlob(r, 'image/webp', .9)));
  })().catch(() => { panos.delete(u); return u; }));
  return panos.get(u);
}
function hornear(v, carta) { // la imagen ya recortada y como archivo en memoria, para no repetir sus letras en cada dibujo de la mesa
  const k = `${carta ? 1 : 0}|${v.x}|${v.y}|${v.z}|${v.i}`; if (hechas.has(k)) return hechas.get(k);
  const p = (async () => {
    const i = new Image(); await new Promise((si, no) => { i.onload = si; i.onerror = no; i.src = v.i; });
    const z = document.createElement('canvas'), W = carta ? 360 : Math.round(i.naturalWidth / v.z), H = carta ? 504 : Math.round(i.naturalHeight / v.z); z.width = W; z.height = H; const g = z.getContext('2d'); g.imageSmoothingQuality = 'high';
    if (carta) encuadrar(g, i, v, 0, 0, W, H); else g.drawImage(i, -(i.naturalWidth - W) * v.x / 100, -(i.naturalHeight - H) * v.y / 100);
    return URL.createObjectURL(await new Promise(r => z.toBlob(r, 'image/webp', .9)));
  })().catch(() => ''); hechas.set(k, p); if (hechas.size > 24) { const [a, b] = hechas.entries().next().value; hechas.delete(a); b.then(u => u && URL.revokeObjectURL(u)); } return p;
}
const plana = c => `linear-gradient(150deg,#ffffff38,#fff0 38%,#0000 62%,#00000040),radial-gradient(circle,#0000 0 24%,#ffffff57 24.6% 26.4%,#0000 27%),linear-gradient(${c},${c})`;
// Variables de CSS de un lado de la mesa. a.url(id, tamaño) da la imagen de una carta
export async function estilo(m, lider, url) {
  const s = []; m ||= {};
  for (const [k, n] of [['fun', 'dorso'], ['fud', 'dorsodon'], ['don', 'don']]) { const v = m[k]; if (!v) continue; if (v.c) { s.push(`--${n}:${plana(v.c)}`); continue; } const u = v.i ? await hornear(v, 1) : url(v.id, 400); if (u) s.push(`--${n}:url("${u}")`); }
  const t = m.tap; if (t) {
    if (t.i) { const u = await hornear(t, 0); if (u) s.push(`--tapi:url("${u}") ${t.x}% ${t.y}%/cover no-repeat`); } else if (t.id || t.l) { const u = url(t.id || lider, 1000); if (u) s.push(`--tapi:url("${await panoramica(u)}") 50% 24%/cover no-repeat`); }
    else if (t.d) { const b = BANNERS[t.d]; s.push(`--tapi:${b[1]} center/${b[2] || 'auto'}`); }
  }
  return s.join(';');
}

/* ---------- Pantalla «Mi mesa» ---------- */
export function iniciarMesa({ a, caja, mazo, pintar, activa }) {
  const { esc, ico, avisar } = a, B = { p: 'tap', q: '', m: null, max: 48 }; let tardanza = 0, turno = 0;
  const url = (id, t) => a.fotoDe(id, t), lee = () => B.m ||= { ...a.mesa.leer() || {} };
  const guarda = () => { clearTimeout(tardanza); tardanza = 0; B.m = { ...leerMesa(B.m) || {} }; a.mesa.poner(leerMesa(B.m)); };
  const luego = () => { clearTimeout(tardanza); tardanza = setTimeout(guarda, 700); };
  async function muestra() { const n = ++turno, s = await estilo(leerMesa(lee()), a.lider(), url), e = caja.querySelector('.cm-previa'); if (n !== turno || !e) return; const c = B.m.tap?.c; e.style.cssText = `${s};--tap:${c || a.color()}`; }
  const pon = v => { lee(); v ? B.m[B.p] = v : delete B.m[B.p]; guarda(); pintar(true); };
  function html() {
    const m = lee(), v = m[B.p], [nom, hueco] = PIEZAS[B.p], es = f => f ? ' aria-pressed="true"' : ' aria-pressed="false"', tap = B.p === 'tap';
    const carta = '<i class="cz-dorso"></i>', colores = `<div class="cm-colores">${COLORES.map(([n, c]) => `<button data-m="color" data-c="${c}" style="--c:${c}" title="${n}" aria-label="${n}"${es(v?.c === c)}></button>`).join('')}<label class="cm-otro" title="Otro color"><input type="color" value="${v?.c || '#1f5fa8'}" aria-label="Otro color"></label></div>`;
    const l = tap ? [] : a.artesOficiales(B.p === 'don' ? 'don' : 'carta', B.q);
    return `<h1>Mi mesa</h1><div class="cm-previa" aria-hidden="true"><span class="cm-pila">${carta}</span><span class="cm-pila">${carta}</span><span class="cm-lider">${a.fotoLider()}</span><span class="cm-dones"><span class="cz-dmazo"><i></i></span>${'<span class="cz-don"><i></i></span>'.repeat(3)}</span></div>
      <div class="cm-pes" role="group" aria-label="Qué personalizar">${Object.entries(PIEZAS).map(([k, [t]]) => `<button data-m="pieza" data-k="${k}"${es(k === B.p)}>${t}</button>`).join('')}</div>
      <section class="cm-panel"><div class="cz-fila"><button data-m="quitar"${es(!v)}>${tap ? 'Color de mi líder' : 'Oficial'}</button>${tap ? `<button data-m="lider"${es(v?.l)}>Arte de mi líder</button>` : ''}<button data-m="subir" class="${v?.i ? '' : 'pri'}">${ico('imagen')} ${v?.i ? 'Cambiar mi imagen' : 'Subir una imagen'}</button></div>
      ${v?.i ? `<div class="cm-encuadre ${tap ? 'ancho' : ''}"><span class="cuadro" data-mueve>${propia(v, hueco)}</span><label>Zoom<input type="range" min="1" max="4" step="0.05" value="${v.z}" data-zoom></label></div><p class="cz-nota">Arrastra la imagen para encuadrarla.</p>` : ''}
      ${B.p === 'don' ? '' : `<h3>Color</h3>${colores}`}${tap ? `<h3>Dibujo</h3><div class="cm-dibujos">${Object.entries(BANNERS).map(([k, b]) => `<button data-m="dibujo" data-d="${k}" style="--c:${v?.c || a.color()}"${es(!!v && !v.i && !v.l && !v.id && (v.d || '') === k)}><i style="background:${k ? `${b[1]} center/${b[2]},` : ''}var(--c)"></i>${esc(b[0])}</button>`).join('')}</div>`
        : `<h3>${B.p === 'don' ? 'DON!! oficiales' : 'Ilustración de una carta'}</h3><input class="cm-busca" type="search" value="${esc(B.q)}" placeholder="${B.p === 'don' ? 'Buscar: Zoro, OP17, foil…' : 'Buscar carta: Luffy, OP05-119…'}" aria-label="Buscar"><div class="cm-lista">${lista(l, v)}</div>`}</section>
      ${a.libre() ? '<p class="cz-nota">Se guarda solo en tu cuenta. En las partidas privadas tu rival también ve tu diseño.</p>' : '<p class="cz-nota">Se guarda solo en este dispositivo. Con una cuenta lo tendrás en todos.</p>'}`;
  }
  const lista = (l, v) => l.length ? l.slice(0, B.max).map(c => `<button data-m="carta" data-id="${c.id}" aria-pressed="${v?.id === c.id}" title="${esc(c.nombre)}"><img src="${esc(url(c.id, 200))}" alt="" loading="lazy"><small>${esc(c.nombre)}</small></button>`).join('') + (l.length > B.max ? `<button data-m="mas" class="cm-mas">Ver más (${l.length - B.max})</button>` : '') : `<p class="cz-nota">${B.p === 'don' || B.q.trim().length > 1 ? 'No encuentro nada con eso.' : 'Escribe un nombre o un código para ver cartas.'}</p>`;
  const relista = () => { const e = caja.querySelector('.cm-lista'); if (e) e.innerHTML = lista(a.artesOficiales(B.p === 'don' ? 'don' : 'carta', B.q), lee()[B.p]); };
  caja.addEventListener('click', async e => {
    const b = activa() && e.target.closest('[data-m]'); if (!b) return; const d = b.dataset, v = lee()[B.p];
    switch (d.m) {
      case 'pieza': if (tardanza) guarda(); B.p = d.k; B.q = ''; B.max = 48; return pintar(true); case 'quitar': return pon(null); case 'lider': return pon({ l: 1 });
      case 'color': return pon({ c: d.c, d: v?.d || '' }); case 'dibujo': return pon(d.d || v?.c ? { c: v?.c || '', d: d.d } : null); case 'carta': return pon({ id: Number(d.id) }); case 'mas': B.max += 96; return relista();
      case 'subir': { const p = B.p, f = await pedir(); if (!f) return; try { avisar('Preparando la imagen…'); const i = await reducir(f, PIEZAS[p][1]); if (!activa()) return; B.p = p; pon(i); avisar('Imagen puesta. Arrástrala para encuadrarla'); } catch (x) { avisar(x.message); } }
    }
  });
  const mover = m => { const k = B.p, v = B.m[k] = leerImagen({ ...B.m[k], ...m }, PIEZAS[k][1]); for (const i of caja.querySelectorAll('.propia')) i.style = vars(v); };
  caja.addEventListener('pointerdown', e => {
    const q = activa() && e.target.closest('[data-mueve]'); if (!q) return; e.preventDefault(); const b = lee()[B.p], i = q.querySelector('img'), r = q.getBoundingClientRect(), s = Math.max(r.width / i.naturalWidth, r.height / i.naturalHeight) * b.z, sx = i.naturalWidth * s - r.width, sy = i.naturalHeight * s - r.height; try { q.setPointerCapture(e.pointerId); } catch { /* sigue sin captura */ }
    q.onpointermove = o => mover({ x: sx > 1 ? b.x - (o.clientX - e.clientX) / sx * 100 : b.x, y: sy > 1 ? b.y - (o.clientY - e.clientY) / sy * 100 : b.y }); q.onpointerup = q.onpointercancel = () => { q.onpointermove = null; muestra(); luego(); };
  });
  caja.addEventListener('input', e => { if (!activa()) return; const t = e.target; if ('zoom' in t.dataset) { mover({ z: Number(t.value) }); luego(); } else if (t.classList.contains('cm-busca')) { B.q = t.value; B.max = 48; relista(); } });
  caja.addEventListener('change', e => { if (!activa()) return; if (e.target.type === 'color') pon({ c: e.target.value, d: lee()[B.p]?.d || '' }); else if ('zoom' in e.target.dataset) muestra(); });
  return { html, muestra, cierra: () => { if (tardanza) guarda(); B.m = null; } };
}
