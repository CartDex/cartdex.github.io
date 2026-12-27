// Reconoce las cartas de un mazo en una foto o captura comparando cada ilustración con las huellas del catálogo. Sin red ni IA externa.
const PROP = 63 / 88, C = 10, F = 14;

// Busca cartas sueltas sobre un fondo liso. im = { data (RGBA), width, height }. Devuelve bloques de rectángulos (un bloque por mazo).
export function buscarCartas(im) {
  const { data: p, width: W, height: H } = im, n = W * H, cubos = new Map();
  for (let i = 0; i < n; i += 7) { const k = (p[i * 4] >> 4) << 8 | (p[i * 4 + 1] >> 4) << 4 | p[i * 4 + 2] >> 4; cubos.set(k, (cubos.get(k) || 0) + 1); }
  const fondos = [...cubos].sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, v], i) => !i || v > n / 7 * .06).map(([k]) => [(k >> 8) * 16 + 8, (k >> 4 & 15) * 16 + 8, (k & 15) * 16 + 8]);
  let mejor = [];
  for (let u = 1; u <= fondos.length; u++) for (const tol of [30, 48]) {
    const m = new Uint8Array(n); for (let i = 0; i < n; i++) { let fondo = false; for (let f = 0; f < u && !fondo; f++) fondo = Math.abs(p[i * 4] - fondos[f][0]) + Math.abs(p[i * 4 + 1] - fondos[f][1]) + Math.abs(p[i * 4 + 2] - fondos[f][2]) < tol; m[i] = fondo ? 0 : 1; }
    const r = rectangulos(m, W, H); if (r.length > mejor.length) mejor = r;
  }
  return bloques(mejor);
}
function rectangulos(m, W, H) {
  const cajas = [], pila = new Int32Array(W * H);
  for (let s = 0; s < m.length; s++) {
    if (m[s] !== 1) continue; let t = 0, x0 = W, x1 = 0, y0 = H, y1 = 0, k = 0; pila[t++] = s; m[s] = 2;
    while (t) { const q = pila[--t], x = q % W, y = (q - x) / W; k++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x && m[q - 1] === 1) { m[q - 1] = 2; pila[t++] = q - 1; } if (x < W - 1 && m[q + 1] === 1) { m[q + 1] = 2; pila[t++] = q + 1; } if (y && m[q - W] === 1) { m[q - W] = 2; pila[t++] = q - W; } if (y < H - 1 && m[q + W] === 1) { m[q + W] = 2; pila[t++] = q + W; } }
    const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w >= 24 && h >= 32 && k > w * h * .45) cajas.push({ x: x0, y: y0, w, h });
  }
  const unas = cajas.filter(c => c.w / c.h > PROP * .86 && c.w / c.h < PROP * 1.17); if (!cajas.length) return [];
  // El tamaño que más se repite manda; las cajas mayores son varias cartas pegadas
  let alto = 0, v = 0; for (const c of unas) { const q = unas.filter(z => Math.abs(z.h - c.h) < c.h * .1).length * Math.sqrt(c.h); if (q > v) { v = q; alto = c.h; } }
  const sal = []; for (const c of cajas) {
    let filas = alto ? Math.round(c.h / alto) : 0;
    if (!alto) { let e = 1; for (let f = 1; f <= 10; f++) { const col = c.w / (c.h / f * PROP), d = Math.abs(col - Math.round(col)); if (Math.round(col) >= 1 && Math.round(col) <= 15 && d < e - .05) { e = d; filas = f; } } }
    if (!filas || alto && Math.abs(c.h / filas - alto) > alto * .13) continue; const h = c.h / filas, cols = Math.round(c.w / (h * PROP)); if (!cols || cols > 25 || Math.abs(c.w / cols / h - PROP) > PROP * .16) continue;
    for (let f = 0; f < filas; f++) for (let k = 0; k < cols; k++) sal.push({ x: c.x + k * c.w / cols, y: c.y + f * h, w: c.w / cols, h });
  }
  return sal;
}
function bloques(l) {
  if (!l.length) return []; const alto = [...l].sort((a, b) => a.h - b.h)[l.length >> 1].h, filas = [];
  for (const c of [...l].sort((a, b) => a.y - b.y)) { const f = filas.at(-1); if (f && c.y - f[0].y < alto * .5) f.push(c); else filas.push([c]); }
  const b = []; for (const f of filas) { f.sort((x, y) => x.x - y.x); const u = b.at(-1); if (u && f[0].y - (u.at(-1).y + alto) < alto * .45) u.push(...f); else b.push([...f]); }
  return b.filter(x => x.length >= 2 || b.length === 1);
}
// Cuadrícula puesta a mano: r = zona, columnas y filas
export const cuadricula = (r, cols, filas) => [Array.from({ length: cols * filas }, (_, i) => ({ x: r.x + i % cols * r.w / cols, y: r.y + Math.floor(i / cols) * r.h / filas, w: r.w / cols, h: r.h / filas }))];

// Media de color por casilla, como la huella guardada
function miniatura(im, r) {
  const o = new Float32Array(C * F * 3), { data: p, width: W, height: H } = im;
  for (let f = 0; f < F; f++) for (let c = 0; c < C; c++) {
    const xa = r.x + c * r.w / C, xb = r.x + (c + 1) * r.w / C, ya = r.y + f * r.h / F, yb = r.y + (f + 1) * r.h / F, px = Math.max(1, (xb - xa) / 5), py = Math.max(1, (yb - ya) / 5); let R = 0, G = 0, B = 0, n = 0;
    for (let y = ya + py / 2; y < yb; y += py) for (let x = xa + px / 2; x < xb; x += px) { const i = (Math.min(H - 1, Math.max(0, y | 0)) * W + Math.min(W - 1, Math.max(0, x | 0))) * 4; R += p[i]; G += p[i + 1]; B += p[i + 2]; n++; }
    const k = (f * C + c) * 3; o[k] = R / n; o[k + 1] = G / n; o[k + 2] = B / n;
  }
  return o;
}
// Se ignora la esquina donde los simuladores ponen la cantidad y el borde inferior
const USA = Array.from({ length: C * F }, (_, i) => { const f = Math.floor(i / C), c = i % C; return f < F - 1 && !(f >= F - 5 && c >= C - 4); }), N = USA.filter(Boolean).length;
function normal(v) {
  const o = new Float32Array(N * 3); for (let k = 0; k < 3; k++) { let s = 0, q = 0, j = 0; for (let i = 0; i < USA.length; i++) if (USA[i]) s += v[i * 3 + k]; s /= N; for (let i = 0; i < USA.length; i++) if (USA[i]) { const d = v[i * 3 + k] - s; q += d * d; o[j++ * 3 + k] = d; } q = Math.sqrt(q) || 1; for (j = 0; j < N; j++) o[j * 3 + k] /= q; }
  return o;
}
// d = { código: [huella en base64, ...] }
export function preparar(d) {
  const l = []; for (const [n, hs] of Object.entries(d)) for (const h of hs) { const b = atob(h), v = new Float32Array(C * F * 3); for (let i = 0; i < b.length; i++) { const x = b.charCodeAt(i); v[i * 2] = (x >> 4) * 16 + 8; v[i * 2 + 1] = (x & 15) * 16 + 8; } l.push([n, normal(v)]); }
  return l;
}
const parecido = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s / 3; };
// Las cartas más parecidas a un rectángulo: [[código, parecido de 0 a 1], ...]
export function reconocer(im, r, catalogo, max = 6) {
  const mover = (x, y, z) => normal(miniatura(im, { x: r.x + r.w * (x - z / 2), y: r.y + r.h * (y - z / 2), w: r.w * (1 + z), h: r.h * (1 + z) }));
  const nota = new Map(), prueba = (v, l) => { for (const [n, h] of l) { const s = parecido(v, h); if (s > (nota.get(n)?.[0] ?? -1)) nota.set(n, [s, h]); } };
  prueba(mover(0, 0, 0), catalogo); const orden = () => [...nota].sort((a, b) => b[1][0] - a[1][0]);
  // Segunda vuelta con encuadres algo movidos, solo para las mejores
  const buenas = new Set(orden().slice(0, 60).map(x => x[0])), corta = catalogo.filter(x => buenas.has(x[0]));
  for (const z of [-.06, 0, .05]) for (const x of [-.03, 0, .03]) for (const y of [-.03, 0, .03]) if (x || y || z) prueba(mover(x, y, z), corta);
  return orden().slice(0, max).map(([n, [s]]) => [n, s]);
}
