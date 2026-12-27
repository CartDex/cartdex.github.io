import { ZONA, variantes, extraerCodigo } from './ocr.js';

const $ = s => document.querySelector(s);
const eur = n => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const espera = ms => new Promise(r => setTimeout(r, ms));
let porId = new Map(), porNum = new Map(), exps = [], cartas = [], fecha = '';

/* ---------- Datos ---------- */
function cargar(d) {
  exps = d.exps; fecha = d.fecha;
  cartas = d.cartas.map(([id, num, nombre, e, trend, low, m7, m30, img, seguro, version]) => ({ id, num, nombre, set: exps[e][0], idioma: exps[e][1], trend, low, m7, m30, img, seguro, version, precio: trend || m30 || low, busca: sinTildes(`${nombre} ${num}`) }));
  porId = new Map(cartas.map(c => [c.id, c])); porNum = new Map();
  for (const c of cartas) if (c.num) porNum.set(c.num, [...(porNum.get(c.num) || []), c]);
}
const sinTildes = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/* ---------- Portafolio (solo en este móvil) ---------- */
const CLAVE = 'op-portafolio';
const limpiar = l => (Array.isArray(l) ? l : []).filter(x => Number.isInteger(x?.id) && x.n > 0).map(x => ({ id: x.id, n: Math.min(9999, Math.floor(x.n)), pagado: Number.isFinite(x.pagado) && x.pagado >= 0 ? x.pagado : null, alta: Number(x.alta) || 0, nombre: String(x.nombre || '') }));
let mias = (() => { try { return limpiar(JSON.parse(localStorage.getItem(CLAVE))); } catch { return []; } })();
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(mias)); } catch { alert('El móvil no deja guardar datos. ¿Estás en modo incógnito?'); }
  pintarPortafolio();
}

const img = (c, t) => c?.img ? `<img src="https://tcgplayer-cdn.tcgplayer.com/product/${c.img}_in_${t}x${t}.jpg" alt="" loading="lazy">` : '<span class="sin"></span>';
const datos = c => [c.num, c.idioma, c.version, c.set].filter(Boolean).map(esc).join(' · ');
const fila = (c, der, extra = '') => `<button class="carta" data-id="${c.id}">${img(c, 200)}<span class="t"><b>${esc(c.nombre)}</b><small>${datos(c)}</small>${extra}</span><span class="p">${der}</span></button>`;
const signo = n => `<span class="${n < 0 ? 'baja' : 'sube'}">${n < 0 ? '' : '+'}${eur(n)}</span>`;

function pintarPortafolio() {
  const l = mias.map(x => { const c = porId.get(x.id), v = (c?.precio || 0) * x.n; return { x, c, v, g: x.pagado == null ? null : v - x.pagado * x.n }; });
  const con = l.filter(i => i.g != null), total = l.reduce((s, i) => s + i.v, 0), g = con.reduce((s, i) => s + i.g, 0);
  $('#total').textContent = eur(total);
  const n = l.reduce((s, i) => s + i.x.n, 0);
  $('#resumen').innerHTML = `${n} ${n === 1 ? 'carta' : 'cartas'}` + (con.length ? ` · ${signo(g)} sobre lo pagado` : '');
  const o = $('#orden').value;
  l.sort((a, b) => o === 'nombre' ? (a.c?.nombre || '').localeCompare(b.c?.nombre || '') : o === 'reciente' ? b.x.alta - a.x.alta : o === 'ganancia' ? (b.g ?? -Infinity) - (a.g ?? -Infinity) || 0 : b.v - a.v);
  $('#lista').innerHTML = l.map(({ x, c, v, g }) => c
    ? fila(c, `${c.precio ? eur(v) : 'Sin precio'}${g == null ? '' : `<br><small>${signo(g)}</small>`}`, x.n > 1 ? `<small>${x.n} × ${eur(c.precio)}</small>` : '')
    : `<div class="carta"><span class="sin"></span><span class="t"><b>${esc(x.nombre || x.id)}</b><small>Ya no aparece en Cardmarket</small></span></div>`).join('') || '<p class="suave">Aún no hay cartas. Escanea la primera y pulsa «Añadir».</p>';
}

/* ---------- Ficha ---------- */
let idiomaPref = localStorage.getItem('op-idioma') || 'EN';
const ficha = $('#ficha');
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
    const b = e.target.closest('[data-idioma]'); if (b) { idiomaPref = b.dataset.idioma; localStorage.setItem('op-idioma', idiomaPref); return ver(idiomaPref); }
    comunes(e);
  };
  mostrar();
}
function abrirCarta(id) {
  const c = porId.get(id); if (!c) return;
  const x = mias.find(m => m.id === id), v = n => n ? eur(n) : '—';
  ficha.innerHTML = `<div class="cab"><h2>${esc(c.nombre)}<br><small class="suave">${datos(c)}</small></h2><button data-cerrar aria-label="Cerrar">✕</button></div>
    <div class="det">${img(c, 400)}<div><small class="suave">Tendencia Cardmarket</small><p class="precio">${c.precio ? eur(c.precio) : 'Sin precio'}</p>
    <dl><dt>Desde</dt><dd>${v(c.low)}</dd><dt>Media 7 días</dt><dd>${v(c.m7)}</dd><dt>Media 30 días</dt><dd>${v(c.m30)}</dd></dl></div></div>
    ${c.img && !c.seguro ? '<p class="aviso">Imagen orientativa: comprueba la versión en Cardmarket antes de fiarte del precio.</p>' : ''}
    <form><div class="campos"><label>Cantidad<input name="n" type="number" inputmode="numeric" min="1" max="9999" step="1" required value="${x?.n || 1}"></label>
    <label>Pagado por carta (€)<input name="pagado" inputmode="decimal" placeholder="Opcional" value="${x?.pagado != null ? String(x.pagado).replace('.', ',') : ''}"></label></div>
    <div class="acc"><button class="pri">${x ? 'Guardar cambios' : 'Añadir al portafolio'}</button>${x ? '<button type="button" data-quitar>Quitar</button>' : ''}</div></form>
    <div class="acc"><a class="btn" target="_blank" rel="noopener" href="https://www.cardmarket.com/es/OnePiece/Products?idProduct=${c.id}">Ver en Cardmarket</a>${porNum.get(c.num)?.length > 1 ? '<button data-otras>Otras versiones</button>' : ''}</div>`;
  ficha.onclick = e => {
    if (e.target.closest('[data-otras]')) return abrirNumero(c.num);
    if (e.target.closest('[data-quitar]')) { if (confirm(`¿Quitar ${c.nombre} del portafolio?`)) { mias = mias.filter(m => m.id !== id); guardar(); ficha.close(); } return; }
    comunes(e);
  };
  ficha.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const f = e.target, txt = f.pagado.value.trim().replace(/[€\s]/g, ''), p = txt ? Number(txt.includes(',') ? txt.replace(/\./g, '').replace(',', '.') : txt) : null;
    if (p !== null && !(p >= 0 && Number.isFinite(p))) { f.pagado.setCustomValidity('Escribe un precio, por ejemplo 3,50'); f.pagado.reportValidity(); f.pagado.oninput = () => f.pagado.setCustomValidity(''); return; }
    const y = { id, n: Number(f.n.value), pagado: p, alta: x?.alta || Date.now(), nombre: c.nombre };
    mias = x ? mias.map(m => m.id === id ? y : m) : [...mias, y];
    guardar(); navigator.storage?.persist?.(); ficha.close();
    $('#estado').textContent = `${c.nombre} guardada. Pon la siguiente carta.`;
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
document.querySelector('nav').onclick = e => {
  const v = e.target.dataset.v; if (!v) return;
  for (const b of document.querySelectorAll('nav button')) { const si = b.dataset.v === v; si ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); $('#v-' + b.dataset.v).hidden = !si; }
  if (v !== 'escanear' && flujo) apagar();
  scrollTo(0, 0); if (v === 'buscar') $('#q').focus();
};
for (const s of ['#lista', '#resultados']) $(s).onclick = e => { const b = e.target.closest('[data-id]'); if (b) abrirCarta(Number(b.dataset.id)); };
$('#orden').onchange = pintarPortafolio;
let pausa; $('#q').oninput = () => { clearTimeout(pausa); pausa = setTimeout(() => {
  const p = sinTildes($('#q').value).split(' ').filter(Boolean);
  const r = p.join('').length < 2 ? [] : cartas.filter(c => p.every(x => c.busca.includes(x))).sort((a, b) => (b.idioma === idiomaPref) - (a.idioma === idiomaPref) || b.precio - a.precio);
  $('#resultados').innerHTML = r.slice(0, 60).map(c => fila(c, c.precio ? eur(c.precio) : 'Sin precio')).join('') + (r.length > 60 ? `<p class="suave">Mostrando 60 de ${r.length}. Escribe algo más para afinar.</p>` : !r.length && p.join('').length > 1 ? '<p class="suave">Ninguna carta coincide.</p>' : '');
}, 150); };
$('#exportar').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(mias)], { type: 'application/json' }));
  a.download = `portafolio-onepiece-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('#importar').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const l = limpiar(JSON.parse(await f.text())); if (!l.length) throw 0;
    if (!mias.length || confirm(`Se sustituirá tu portafolio actual (${mias.length} cartas distintas) por la copia (${l.length}). ¿Seguir?`)) { mias = [...new Map(l.map(x => [x.id, x])).values()]; guardar(); }
  } catch { alert('Ese archivo no es una copia válida del portafolio.'); }
};

try {
  const r = await fetch('datos/cartas.json'); if (!r.ok) throw new Error('error ' + r.status); cargar(await r.json());
  $('#fecha').textContent = `Precios de Cardmarket del ${new Date(fecha.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')).toLocaleDateString('es-ES', { dateStyle: 'long' })}.`;
} catch (e) { $('#estado').textContent = 'No se pudieron cargar los precios: ' + e.message; }
pintarPortafolio();
navigator.serviceWorker?.register('sw.js').catch(() => {});
