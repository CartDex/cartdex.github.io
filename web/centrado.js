// Medidor de centrado: la persona marca las esquinas y el marco, y aquí se endereza la foto y se hacen las cuentas.
// Es una estimación: depende de la foto y de dónde se pongan las líneas.
export const ANCHO = 63, ALTO = 88, PX = 10; // milímetros de la carta y píxeles por milímetro

/* ---------- Cuentas (sin pantalla) ---------- */
// Transformación que lleva el rectángulo w×h a cuatro puntos cualesquiera (con perspectiva)
export function homografia(w, h, q) {
  const A = [], o = [[0, 0], [w, 0], [w, h], [0, h]]; o.forEach(([x, y], i) => { const [X, Y] = q[i]; A.push([x, y, 1, 0, 0, 0, -x * X, -y * X, X], [0, 0, 0, x, y, 1, -x * Y, -y * Y, Y]); });
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; if (Math.abs(A[c][c]) < 1e-9) return null;
    for (let r = 0; r < 8; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let j = c; j < 9; j++) A[r][j] -= k * A[c][j]; }
  }
  const H = A.map((f, i) => f[8] / f[i]); return (x, y) => { const d = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; };
}
export function enderezar(im, q) {
  const w = ANCHO * PX, h = ALTO * PX, f = homografia(w, h, q); if (!f) return null; const s = im.data, W = im.width, H = im.height, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let [X, Y] = f(x + .5, y + .5); X = Math.max(0, Math.min(W - 1.001, X - .5)); Y = Math.max(0, Math.min(H - 1.001, Y - .5)); const a = X | 0, b = Y | 0, u = X - a, v = Y - b, i = (b * W + a) * 4, j = W > 1 ? 4 : 0, k = H > 1 ? W * 4 : 0, o = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) d[o + c] = (s[i + c] * (1 - u) + s[i + j + c] * u) * (1 - v) + (s[i + k + c] * (1 - u) + s[i + k + j + c] * u) * v; d[o + 3] = 255;
  }
  return { data: d, width: w, height: h };
}
const luz = (im, x, y) => { x = Math.max(0, Math.min(im.width - 1, Math.round(x))); y = Math.max(0, Math.min(im.height - 1, Math.round(y))); const i = (y * im.width + x) * 4; return im.data[i] * .299 + im.data[i + 1] * .587 + im.data[i + 2] * .114; };
// Forma de carta: proporción 63 × 88 y lados opuestos parecidos
export function pareceCarta(im, a) {
  const lado = i => Math.hypot(a[(i + 1) % 4][0] - a[i][0], a[(i + 1) % 4][1] - a[i][1]), k = (lado(0) + lado(2)) / (lado(1) + lado(3)) / (ANCHO / ALTO);
  return a.every(([x, y]) => x > -9 && y > -9 && x < im.width + 9 && y < im.height + 9) && k > .86 && k < 1.16 && Math.abs(lado(0) / lado(2) - 1) < .2 && Math.abs(lado(1) / lado(3) - 1) < .2;
}
// La carta sobre un fondo liso: lo que no es del color de los bordes de la foto. null si no sale una carta
export function silueta(im) {
  const e = Math.max(1, Math.max(im.width, im.height) / 320), w = Math.floor(im.width / e), h = Math.floor(im.height / e), c = new Uint8Array(w * h * 3), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (Math.floor((y + .5) * e) * im.width + Math.floor((x + .5) * e)) * 4, o = (y * w + x) * 3; c[o] = d[i]; c[o + 1] = d[i + 1]; c[o + 2] = d[i + 2]; }
  const orilla = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < 4 || y < 4 || x >= w - 4 || y >= h - 4) orilla.push((y * w + x) * 3);
  const med = l => l.sort((a, b) => a - b)[l.length >> 1], f = [0, 1, 2].map(k => med(orilla.map(o => c[o + k]))), dist = o => Math.max(Math.abs(c[o] - f[0]), Math.abs(c[o + 1] - f[1]), Math.abs(c[o + 2] - f[2])), ruido = med(orilla.map(dist));
  for (const lim of [Math.max(16, ruido * 4), Math.max(30, ruido * 7)]) {
    const s = new Uint8Array(w * h), m = new Uint8Array(w * h); for (let i = 0; i < s.length; i++) s[i] = dist(i * 3) > lim ? 1 : 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let n = 0; for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) n += s[(y + j) * w + x + k]; m[y * w + x] = n > 5 ? 1 : 0; }
    let mejor = null; const pila = []; for (let i = 0; i < m.length; i++) if (m[i] === 1) { // la mancha más grande y sus cuatro puntas
      let n = 0; const q = [1e9, -1e9, -1e9, 1e9], p = [0, 0, 0, 0]; m[i] = 2; pila.push(i); while (pila.length) { const j = pila.pop(), x = j % w, y = j / w | 0; n++; if (x + y < q[0]) { q[0] = x + y; p[0] = j; } if (x - y > q[1]) { q[1] = x - y; p[1] = j; } if (x + y > q[2]) { q[2] = x + y; p[2] = j; } if (x - y < q[3]) { q[3] = x - y; p[3] = j; } for (const v of [j - 1, j + 1, j - w, j + w]) if (m[v] === 1) { m[v] = 2; pila.push(v); } }
      if (!mejor || n > mejor.n) mejor = { n, p };
    }
    if (!mejor || mejor.n < w * h * .06) continue; const q = mejor.p.map(j => [(j % w + .5) * e, ((j / w | 0) + .5) * e]); if (!pareceCarta(im, q)) continue;
    const a = acerca(im, acerca(im, q, .015, false), .01, false); return pareceCarta(im, a) ? a : q;
  }
  return null;
}
// Acerca las esquinas al borde real: primero busca lejos, desde fuera hacia dentro, y después afina. q = [[x, y] × 4], en píxeles
export function ajustar(im, q) {
  const a = acerca(im, q, .17, true);
  // Si lo encontrado no tiene forma de carta, se parte de lo que había
  return acerca(im, pareceCarta(im, a) ? a : q, .025, false);
}
const en1 = (im, x, y) => (Math.max(0, Math.min(im.height - 1, Math.round(y))) * im.width + Math.max(0, Math.min(im.width - 1, Math.round(x)))) * 4;
function salto(im, x, y, u, v) { const a = en1(im, x, y), b = en1(im, u, v), d = im.data; return Math.max(Math.abs(d[a] - d[b]), Math.abs(d[a + 1] - d[b + 1]), Math.abs(d[a + 2] - d[b + 2])); }
function acerca(im, q, radio, lejos) {
  const lados = q.map((p, i) => {
    const r = q[(i + 1) % 4], dx = r[0] - p[0], dy = r[1] - p[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, R = Math.max(4, L * radio * (i % 2 ? 1 : ALTO / ANCHO)), pts = [];
    for (let k = 0; k < 40; k++) {
      const t = .12 + .76 * k / 39, x = p[0] + dx * t, y = p[1] + dy * t; let mejor = 0, d0 = 0; const paso = Math.max(1, R / 40), sal = [];
      for (let d = -R; d <= R; d += paso) { const g = salto(im, x + nx * (d + 1.5 * paso), y + ny * (d + 1.5 * paso), x + nx * (d - 1.5 * paso), y + ny * (d - 1.5 * paso)); sal.push([g, d]); if (g > mejor) { mejor = g; d0 = d; } }
      if (lejos) { const j = sal.findIndex(z => z[0] > Math.max(14, mejor * .5)); if (j >= 0) d0 = sal.slice(j, j + 3).reduce((a, b) => b[0] > a[0] ? b : a)[1]; } // d negativa = fuera de la carta
      if (mejor > 14) pts.push([t * L, d0]);
    }
    if (pts.length < 14) return [p, r];
    // Recta que pasa por más puntos
    let v = null; for (let a = 0; a < pts.length; a++) for (let b = a + 5; b < pts.length; b += 3) { const m = (pts[b][1] - pts[a][1]) / (pts[b][0] - pts[a][0]), c = pts[a][1] - m * pts[a][0], dentro = pts.filter(z => Math.abs(m * z[0] + c - z[1]) < R * .07 + .6); if (!v || dentro.length > v.length) v = dentro; }
    if (!v || v.length < pts.length * .4) return [p, r]; const n = v.length, mx = v.reduce((s, z) => s + z[0], 0) / n, my = v.reduce((s, z) => s + z[1], 0) / n, m = v.reduce((s, z) => s + (z[0] - mx) * (z[1] - my), 0) / (v.reduce((s, z) => s + (z[0] - mx) ** 2, 0) || 1), en = s => { const d = my + m * (s - mx); return [p[0] + dx / L * s + nx * d, p[1] + dy / L * s + ny * d]; };
    return [en(0), en(L)];
  });
  const corte = ([a, b], [c, d]) => { const x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = d[0] - c[0], y2 = d[1] - c[1], D = x1 * y2 - y1 * x2; if (Math.abs(D) < 1e-6) return b; const t = ((c[0] - a[0]) * y2 - (c[1] - a[1]) * x2) / D; return [a[0] + x1 * t, a[1] + y1 * t]; };
  return q.map((p, i) => corte(lados[(i + 3) % 4], lados[i]));
}
// Primera propuesta de las líneas del marco: el salto más marcado cerca de cada lado. Devuelve milímetros [izq, arriba, der, abajo]
export function marco(im) {
  const w = im.width, h = im.height, busca = lado => {
    const vert = lado % 2 === 0, largo = vert ? h : w, sal = []; for (let mm = .8; mm <= 8; mm += .1) {
      let s = 0, n = 0; const d = mm * PX; for (let t = .2; t <= .8; t += .01) { const p = largo * t, g = e => vert ? luz(im, lado === 0 ? d + e : w - 1 - d - e, p) : luz(im, p, lado === 1 ? d + e : h - 1 - d - e); s += g(2) - g(-2); n++; } sal.push([Math.abs(s / n), mm]);
    }
    const m = sal.reduce((a, b) => b[0] > a[0] ? b : a); return m[0] > 8 ? Math.round(m[1] * 100) / 100 : 3;
  };
  return [0, 1, 2, 3].map(busca);
}
// Reparto en tanto por ciento con su margen: un error de «e» milímetros en cada línea
export function reparto(a, b, e = .12) {
  const t = a + b || 1, p = a / t * 100, may = Math.max(p, 100 - p), lim = x => Math.min(100, Math.max(50, x));
  const x = Math.max(a, b), y = Math.min(a, b), alto = lim((x + e) / (x + e + Math.max(0, y - e)) * 100), bajo = lim((x - e) / (x - e + y + e) * 100);
  return { a: Math.round(p), b: 100 - Math.round(p), peor: may, bajo, alto };
}

/* ---------- Pantalla ---------- */
export function pantallaCentrado(c, { esc, ico, avisar, detectar }) {
  const AVISO = `<p class="aviso estima">${ico('ayuda')}<span><b>Es solo una estimación.</b> No es una nota de gradeo ni la garantiza: PSA, Beckett o CGC miden con su propio equipo y también miran esquinas, bordes y superficie.</span></p>`;
  let foto = null, im = null, q = null, recta = null, m = null, listo = false;
  const lienzoDe = d => { const z = document.createElement('canvas'); z.width = d.width; z.height = d.height; z.getContext('2d').putImageData(new ImageData(d.data, d.width, d.height), 0, 0); return z; };
  function inicio() {
    c.innerHTML = `${AVISO}<div class="panel"><h2>Haz una foto a la carta</h2><ul class="consejos"><li>Desde arriba, con el móvil paralelo a la carta.</li><li>Entera, sin funda si puedes, y sobre un fondo de otro color.</li><li>Con luz uniforme y sin reflejos.</li></ul>
      <div class="acc varias"><label class="btn pri">${ico('camara')}Hacer foto<input type="file" accept="image/*" capture="environment" hidden></label><label class="btn">${ico('imagen')}Elegir foto<input type="file" accept="image/*" hidden></label></div></div>
      <p class="suave">Solo sirve en cartas con marco visible. En las que tienen el dibujo hasta el borde no hay nada que medir. La foto no sale de tu dispositivo.</p>`;
    for (const i of c.querySelectorAll('input')) i.onchange = () => i.files[0] && abrir(i.files[0]);
  }
  async function abrir(f) {
    try {
      const b = await createImageBitmap(f), k = Math.min(1, 1800 / Math.max(b.width, b.height)); foto = document.createElement('canvas'); foto.width = Math.round(b.width * k); foto.height = Math.round(b.height * k); const x = foto.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, foto.width, foto.height); b.close?.(); im = x.getImageData(0, 0, foto.width, foto.height);
    } catch { return avisar('No se puede abrir esa foto'); }
    c.innerHTML = '<p class="suave" role="status">Buscando la carta…</p>'; const s = silueta(im); let v = null; if (!s) try { v = await detectar(foto); } catch { /* se marca a mano */ } if (!c.isConnected) return;
    const W = foto.width, H = foto.height, a = Math.min(H * .8, W * .8 * ALTO / ANCHO), l = a * ANCHO / ALTO; q = s || (v ? ajustar(im, [0, 1, 2, 3].map(i => [v[i * 2] * W, v[i * 2 + 1] * H])) : [[W / 2 - l / 2, H / 2 - a / 2], [W / 2 + l / 2, H / 2 - a / 2], [W / 2 + l / 2, H / 2 + a / 2], [W / 2 - l / 2, H / 2 + a / 2]]);
    q = q.map(([x, y]) => [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))]); esquinas(!!(s || v));
  }
  // Arrastrar marcas con lupa. marcas: [[x, y, nombre], ...]; mueve(i, x, y) las cambia y pinta() redibuja
  function editor(z, pinta, coge, mueve) {
    const caja = c.querySelector('.cen-foto'), lupa = c.querySelector('.cen-lupa'), svg = caja.querySelector('svg'); caja.prepend(z); svg.setAttribute('viewBox', `0 0 ${z.width} ${z.height}`); let i = -1, dx = 0, dy = 0;
    const en = e => { const r = z.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * z.width, (e.clientY - r.top) / r.height * z.height, z.width / r.width]; };
    const ver = (x, y) => { const g = lupa.getContext('2d'), n = z.width / 14; lupa.hidden = false; lupa.classList.toggle('dcha', x < z.width / 2); g.imageSmoothingEnabled = false; g.fillStyle = '#000'; g.fillRect(0, 0, 160, 160); g.drawImage(z, x - n / 2, y - n / 2, n, n, 0, 0, 160, 160); g.strokeStyle = '#ff3b6b'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(80, 0); g.lineTo(80, 160); g.moveTo(0, 80); g.lineTo(160, 80); g.stroke(); };
    svg.onpointerdown = e => { const [x, y, k] = en(e), r = coge(x, y, 40 * k); if (!r) return; e.preventDefault(); i = r[0]; dx = r[1] - x; dy = r[2] - y; svg.setPointerCapture(e.pointerId); ver(x + dx, y + dy); };
    svg.onpointermove = e => { if (i < 0) return; const [x, y] = en(e), X = Math.max(0, Math.min(z.width, x + dx)), Y = Math.max(0, Math.min(z.height, y + dy)); mueve(i, X, Y); pinta(svg); ver(X, Y); };
    svg.onpointerup = svg.onpointercancel = () => { i = -1; lupa.hidden = true; };
    svg.onkeydown = e => { const g = e.target.closest('[data-m]'), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!g || !d) return; e.preventDefault(); const j = Number(g.dataset.m), p = coge(null, null, 0, j); mueve(j, p[1] + d[0], p[2] + d[1]); pinta(svg); svg.querySelector(`[data-m="${j}"]`).focus(); };
    pinta(svg);
  }
  const marcoFoto = '<div class="cen-foto"><svg preserveAspectRatio="none"></svg><canvas class="cen-lupa" width="160" height="160" hidden></canvas></div>';
  function esquinas(hallada) {
    c.innerHTML = `${AVISO}<p><b>1 de 2.</b> ${hallada ? 'He marcado las esquinas de la carta. Comprueba que están justo en la punta y arrástralas si hace falta.' : 'Arrastra cada círculo hasta una esquina de la carta.'}</p>${marcoFoto}<div class="acc"><button data-otra-foto>Otra foto</button><button class="pri" data-sigue>Siguiente</button></div>`;
    const N = ['Arriba a la izquierda', 'Arriba a la derecha', 'Abajo a la derecha', 'Abajo a la izquierda'], r = foto.width / 34;
    editor(foto, s => { s.innerHTML = `<polygon points="${q.map(p => p.join()).join(' ')}"/>${q.map((p, i) => `<circle data-m="${i}" tabindex="0" role="button" aria-label="${N[i]}: muévela con las flechas" cx="${p[0]}" cy="${p[1]}" r="${r}"/>`).join('')}`; },
      (x, y, d, j) => { if (j != null) return [j, ...q[j]]; const o = q.map((p, i) => [i, p[0], p[1], Math.hypot(p[0] - x, p[1] - y)]).sort((a, b) => a[3] - b[3])[0]; return o[3] < d * 1.4 ? o : null; }, (i, x, y) => { q[i] = [x, y]; });
    c.querySelector('[data-otra-foto]').onclick = inicio;
    c.querySelector('[data-sigue]').onclick = () => { let s = 0, conv = true; for (let i = 0; i < 4; i++) { const [a, b, d] = [q[i], q[(i + 1) % 4], q[(i + 2) % 4]]; s += a[0] * b[1] - b[0] * a[1]; if ((b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]) <= 0) conv = false; } if (!conv || s / 2 < foto.width * foto.height * .02) return avisar('Las esquinas están cruzadas: coloca cada una en su punta'); recta = enderezar(im, q); if (!recta) return avisar('No se puede enderezar así'); m = marco(recta); listo = false; lineas(); };
  }
  function lineas() {
    c.innerHTML = `${AVISO}<p><b>2 de 2.</b> Las líneas son una propuesta y muchas veces no aciertan. <b>Arrastra las cuatro</b> hasta el borde interior del marco, donde empieza el dibujo.</p><div class="cen-dos">${marcoFoto}<div class="cen-res" role="status"></div></div><div class="acc"><button data-atras>Volver</button><button data-otra-foto>Otra carta</button></div>`;
    const z = lienzoDe(recta), w = z.width, h = z.height, N = ['Izquierda', 'Arriba', 'Derecha', 'Abajo'], pos = i => i === 0 ? m[0] * PX : i === 1 ? m[1] * PX : i === 2 ? w - m[2] * PX : h - m[3] * PX;
    editor(z, s => { s.innerHTML = [0, 1, 2, 3].map(i => { const p = pos(i), v = i % 2 === 0; return `<g data-m="${i}" tabindex="0" role="button" aria-label="${N[i]}: muévela con las flechas"><line x1="${v ? p : 0}" y1="${v ? 0 : p}" x2="${v ? p : w}" y2="${v ? h : p}"/><circle cx="${v ? p : w / 2}" cy="${v ? h / 2 : p}" r="15"/></g>`; }).join(''); resultado(); },
      (x, y, d, j) => { const o = j != null ? [j, 0] : [0, 1, 2, 3].map(i => [i, Math.abs((i % 2 ? y : x) - pos(i))]).sort((a, b) => a[1] - b[1])[0]; const p = pos(o[0]); return o[1] < d ? o[0] % 2 ? [o[0], x ?? w / 2, p] : [o[0], p, y ?? h / 2] : j != null ? o[0] % 2 ? [o[0], w / 2, p] : [o[0], p, h / 2] : null; },
      (i, x, y) => { const T = [ANCHO, ALTO][i % 2] * .4, d = (i === 0 ? x : i === 1 ? y : i === 2 ? w - x : h - y) / PX; m[i] = Math.max(.1, Math.min(T, d)); });
    c.querySelector('[data-atras]').onclick = () => esquinas(true); c.querySelector('[data-otra-foto]').onclick = inicio;
  }
  function resultado() {
    if (!listo) { const r = c.querySelector('.cen-res'); if (!r.firstChild) { r.innerHTML = '<button class="pri" data-calcula>Las líneas están bien: calcular</button><p class="suave">Compara siempre los mismos puntos del marco: la esquina donde acaba el borde, a los dos lados.</p>'; r.firstChild.onclick = () => { listo = true; resultado(); }; } return; }
    const H = reparto(m[0], m[2]), V = reparto(m[1], m[3]), alto = Math.max(H.alto, V.alto), bajo = Math.max(H.bajo, V.bajo), lim = 55.5;
    const t = alto <= lim ? ['si', 'Parece bien centrada', 'Queda dentro de 55/45, lo que se suele pedir por delante para un 10.'] : bajo > 60.5 ? ['no', 'Parece descentrada', 'Pasa de 60/40: por el centrado, un 10 es poco probable.'] : bajo > lim ? ['casi', 'Algo descentrada', 'Está entre 55/45 y 60/40 aproximadamente.'] : ['casi', 'Está en el límite', 'Con el margen de error de la foto no se puede asegurar que cumpla 55/45.'];
    const f = (n, r, a, b) => `<div><span>${n}</span><b>${r.a} / ${r.b}</b><span class="cen-barra"><i style="width:${r.a}%"></i></span><small>${a} · ${b} · el lado mayor, entre ${Math.floor(r.bajo)} y ${Math.ceil(r.alto)} %</small></div>`;
    c.querySelector('.cen-res').innerHTML = `<p class="cen-v ${t[0]}"><small>Estimación</small><b>${t[1]}</b><span>${t[2]}</span></p>${f('Izquierda / derecha', H, `${m[0].toFixed(1).replace('.', ',')} mm`, `${m[2].toFixed(1).replace('.', ',')} mm`)}${f('Arriba / abajo', V, `${m[1].toFixed(1).replace('.', ',')} mm`, `${m[3].toFixed(1).replace('.', ',')} mm`)}<p class="suave">Mide también el reverso: suele permitirse más diferencia que por delante.</p>`;
  }
  inicio();
}
