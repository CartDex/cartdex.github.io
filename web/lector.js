// Busca una carta en TODA la imagen y dice cuál es comparando su ilustración con las huellas del catálogo.
// Funciona aunque esté descentrada, algo girada o en perspectiva. Se usa dentro de un worker y también desde las pruebas.
const C = 10, F = 14, Cb = 5, Fb = 7, MB = Cb * Fb * 3, NB = MB * 2, PROP = 63 / 88;
// Fuera la fila del pie, igual en casi todas las cartas
const MF = C * (F - 1) * 3, NF = MF * 2;

// Color de cada casilla más su diferencia con las vecinas: el detalle distingue un dibujo de un fondo liso y aguanta los brillos
const alto = new Float32Array(MF);
function firma(v, n, an, al, o, k0, peso) {
  for (let f = 0; f < al; f++) for (let c = 0; c < an; c++) for (let k = 0; k < 3; k++) {
    const i = (f * an + c) * 3 + k; let s = 0, m = 0;
    if (c) { s += v[i - 3]; m++; } if (c < an - 1) { s += v[i + 3]; m++; } if (f) { s += v[i - an * 3]; m++; } if (f < al - 1) { s += v[i + an * 3]; m++; } alto[i] = v[i] - s / m;
  }
  normaliza(v, n, o, k0, Math.sqrt(1 - peso)); normaliza(alto, n, o, k0 + n, Math.sqrt(peso));
}
const PESO = .55;

function normaliza(v, n, o, k0, r) { // cada canal con media 0 y norma 1
  for (let k = 0; k < 3; k++) { let s = 0, q = 0; for (let i = k; i < n; i += 3) s += v[i]; s /= n / 3; for (let i = k; i < n; i += 3) { const d = v[i] - s; q += d * d; o[k0 + i] = d; } q = r / Math.sqrt(q * 3 + n * 2); for (let i = k; i < n; i += 3) o[k0 + i] *= q; }
}
// d = { código: [huella base64, ...] }
export function catalogo(d) {
  const nums = [], hs = []; for (const n in d) for (const h of d[n]) { nums.push(n); hs.push(h); }
  const N = nums.length, fino = new Float32Array(N * NF), basto = new Float32Array(N * NB), v = new Float32Array(C * F * 3), b = new Float32Array(MB);
  for (let j = 0; j < N; j++) {
    const s = atob(hs[j]); for (let i = 0; i < s.length; i++) { const x = s.charCodeAt(i); v[i * 2] = (x >> 4) * 16 + 8; v[i * 2 + 1] = (x & 15) * 16 + 8; }
    firma(v, MF, C, F - 1, fino, j * NF, PESO); b.fill(0);
    for (let f = 0; f < F; f++) for (let c = 0; c < C; c++) for (let k = 0; k < 3; k++) b[((f >> 1) * Cb + (c >> 1)) * 3 + k] += v[(f * C + c) * 3 + k];
    firma(b, MB, Cb, Fb, basto, j * NB, PESO);
  }
  return { nums, N, fino, basto, b: resumen(basto, N, NB, 40), f: resumen(fino, N, NF, 64) };
}
// Resume cada huella en K números (componentes principales) para descartar casi todo el catálogo muy deprisa
function resumen(m, N, n, K) {
  const M = Math.min(N, 700), salto = N / M, base = new Float32Array(K * n), nueva = new Float32Array(K * n); for (let i = 0; i < K * n; i++) base[i] = Math.sin(i * 12.9898 + 1) * 43758.5453 % 1;
  for (let it = 0; it < 6; it++) {
    nueva.fill(0);
    for (let s = 0; s < M; s++) { const o = (s * salto | 0) * n; for (let k = 0; k < K; k++) { const a = k * n; let d = 0; for (let i = 0; i < n; i++) d += m[o + i] * base[a + i]; for (let i = 0; i < n; i++) nueva[a + i] += d * m[o + i]; } }
    for (let k = 0; k < K; k++) { const a = k * n; for (let j = 0; j < k; j++) { const b = j * n; let d = 0; for (let i = 0; i < n; i++) d += nueva[a + i] * base[b + i]; for (let i = 0; i < n; i++) nueva[a + i] -= d * base[b + i]; } let q = 0; for (let i = 0; i < n; i++) q += nueva[a + i] ** 2; q = 1 / (Math.sqrt(q) || 1); for (let i = 0; i < n; i++) base[a + i] = nueva[a + i] * q; }
  }
  const p = new Float32Array(N * K); for (let j = 0; j < N; j++) for (let k = 0; k < K; k++) { let d = 0; for (let i = 0; i < n; i++) d += m[j * n + i] * base[k * n + i]; p[j * K + k] = d; }
  return { K, n, base, p };
}
const proyecta = (d, r, o) => { for (let k = 0; k < r.K; k++) o[k] = punto(d, r.base, k * r.n, r.n); return o; };
const punto = (a, m, k0, n) => { let s = 0; for (let i = 0; i < n; i++) s += a[i] * m[k0 + i]; return s; };

// Esquinas [x,y]×4 (arriba-izq, arriba-der, abajo-der, abajo-izq) de una carta centrada en cx,cy con alto h y giro g
function esquinas(cx, cy, h, g) { const w = h * PROP / 2, a = h / 2, c = Math.cos(g), s = Math.sin(g); return [[-w, -a], [w, -a], [w, a], [-w, a]].flatMap(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]); }
const buf = new Float32Array(C * F * 3), des = new Float32Array(NF);
function describe(im, q) {
  const { data: p, width: W, height: H } = im; let j = 0;
  for (let f = 0; f < F - 1; f++) for (let c = 0; c < C; c++) {
    let R = 0, G = 0, B = 0;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const u = (c + .25 + a * .5) / C, v = (f + .25 + b * .5) / F, A = (1 - u) * (1 - v), D = u * (1 - v), E = u * v, K = (1 - u) * v;
      let x = A * q[0] + D * q[2] + E * q[4] + K * q[6] | 0, y = A * q[1] + D * q[3] + E * q[5] + K * q[7] | 0;
      x = x < 0 ? 0 : x >= W ? W - 1 : x; y = y < 0 ? 0 : y >= H ? H - 1 : y; const i = (y * W + x) * 4; R += p[i]; G += p[i + 1]; B += p[i + 2];
    }
    buf[j++] = R; buf[j++] = G; buf[j++] = B;
  }
  firma(buf, MF, C, F - 1, des, 0, PESO); return des;
}
function integral(im) {
  const { data: p, width: W, height: H } = im, L = W + 1, I = new Float64Array(L * (H + 1) * 3);
  for (let y = 0; y < H; y++) { let r = 0, g = 0, b = 0; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, o = ((y + 1) * L + x + 1) * 3, u = o - L * 3; r += p[i]; g += p[i + 1]; b += p[i + 2]; I[o] = I[u] + r; I[o + 1] = I[u + 1] + g; I[o + 2] = I[u + 2] + b; } }
  return I;
}

// im: imagen pequeña (lado menor ~180). Devuelve { q: esquinas de 0 a 1, l: [[código, parecido], ...] } o null.
// min = tamaño menor de la carta respecto al máximo que cabe; giros = inclinaciones que se prueban; pista = esquinas de la vez anterior
export function localizar(im, cat, { min = .48, giros = [0, -.2, .2], pista = null, semillas = 16, tope = 0 } = {}) {
  const { width: W, height: H } = im, ini = []; tope ||= Math.min(H, W / PROP);
  if (pista) ini.push({ q: pista.map((v, i) => v * (i % 2 ? H : W)), s: 1, js: null });
  else {
    const I = integral(im), L = W + 1, b = new Float32Array(MB), n = new Float32Array(NB), pb = new Float32Array(cat.b.K), l = [];
    for (let e = 1.04; e >= min; e /= 1.17) {
      const h = tope * e, w = h * PROP, paso = h * .1, mx = w * .06, my = h * .06;
      const nx = Math.max(1, Math.ceil((W - w + 2 * mx) / paso) + 1), ny = Math.max(1, Math.ceil((H - h + 2 * my) / paso) + 1);
      for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
        const x0 = nx > 1 ? -mx + (W - w + 2 * mx) * ix / (nx - 1) : (W - w) / 2, y0 = ny > 1 ? -my + (H - h + 2 * my) * iy / (ny - 1) : (H - h) / 2;
        for (let f = 0; f < Fb; f++) { const ya = Math.min(H - 1, Math.max(0, y0 + f * h / Fb | 0)), yb = Math.min(H, Math.max(ya + 1, y0 + (f + 1) * h / Fb | 0));
          for (let c = 0; c < Cb; c++) { const xa = Math.min(W - 1, Math.max(0, x0 + c * w / Cb | 0)), xb = Math.min(W, Math.max(xa + 1, x0 + (c + 1) * w / Cb | 0)), k = 1 / ((xb - xa) * (yb - ya)), o = (f * Cb + c) * 3;
            for (let z = 0; z < 3; z++) b[o + z] = (I[(yb * L + xb) * 3 + z] - I[(ya * L + xb) * 3 + z] - I[(yb * L + xa) * 3 + z] + I[(ya * L + xa) * 3 + z]) * k; } }
        firma(b, MB, Cb, Fb, n, 0, PESO); proyecta(n, cat.b, pb); let m = -1; for (let j = 0, k = 0; j < cat.N; j++, k += cat.b.K) { const s = punto(pb, cat.b.p, k, cat.b.K); if (s > m) m = s; }
        l.push({ cx: x0 + w / 2, cy: y0 + h / 2, h, s: m });
      }
    }
    l.sort((a, b) => b.s - a.s); const el = [];
    for (const c of l) { if (el.length >= semillas) break; if (el.some(z => Math.hypot(z.cx - c.cx, z.cy - c.cy) < c.h * .08 && Math.abs(z.h - c.h) < c.h * .1)) continue; el.push(c); }
    for (const c of el) for (const g of giros) ini.push({ q: esquinas(c.cx, c.cy, c.h, g) });
  }
  const pf = new Float32Array(cat.f.K);
  // Primero se ordenan los puntos de partida con el catálogo entero
  const primeros = (n, k, nota) => { const r = []; for (let i = 0; i < n; i++) { const [j, t] = nota(i); if (r.length < k || t > r[r.length - 1][1]) { let z = r.length; while (z && r[z - 1][1] < t) z--; r.splice(z, 0, [j, t]); if (r.length > k) r.pop(); } } return r; };
  const notas = new Float32Array(cat.N);
  const mejores = (q, k) => {
    const d = describe(im, q); proyecta(d, cat.f, pf); let m = -1, s2 = 0; for (let j = 0; j < cat.N; j++) { const t = notas[j] = punto(pf, cat.f.p, j * cat.f.K, cat.f.K); s2 += t * t; if (t > m) m = t; }
    const corte = Math.max(m - .22, Math.sqrt(s2 / cat.N) * 1.6), v = []; for (let j = 0; j < cat.N; j++) if (notas[j] >= corte) v.push(j); if (v.length < k) return primeros(cat.N, k, j => [j, notas[j]]).map(([j]) => [j, punto(d, cat.fino, j * NF, NF)]).sort((a, b) => b[1] - a[1]);
    return primeros(v.length, k, i => [v[i], punto(d, cat.fino, v[i] * NF, NF)]);
  };
  for (const c of ini) { c.js = mejores(c.q, 24); c.s = c.js[0][1]; }
  ini.sort((a, b) => b.s - a.s); let fin = null;
  for (const c of ini.slice(0, 10)) {
    let q = c.q, js = c.js.map(x => x[0]), s = c.s; const nota = z => { const d = describe(im, z); let m = -1; for (const j of js) { const t = punto(d, cat.fino, j * NF, NF); if (t > m) m = t; } return m; };
    for (let ronda = 0; ronda < 2; ronda++) {
      // Mueve, escala y gira la carta entera; luego ajusta cada esquina para la perspectiva
      for (let p = .045; p > .008; p *= .6) for (let sigue = 0; sigue < 3; sigue++) {
        const h = Math.hypot(q[6] - q[0], q[7] - q[1]), d = h * p, cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4; let mq = null;
        const gira = (k, g) => { const co = Math.cos(g) * k, si = Math.sin(g) * k; return q.map((_, i) => { const x = q[i & 6] - cx, y = q[i | 1] - cy; return i % 2 ? cy + x * si + y * co : cx + x * co - y * si; }); };
        const pr = [q.map((v, i) => i % 2 ? v : v + d), q.map((v, i) => i % 2 ? v : v - d), q.map((v, i) => i % 2 ? v + d : v), q.map((v, i) => i % 2 ? v - d : v), gira(1 + p, 0), gira(1 - p, 0), gira(1, p * 1.6), gira(1, -p * 1.6)];
        if (ronda) for (let k = 0; k < 8; k++) for (const u of [d, -d]) { const z = q.slice(); z[k] += u; pr.push(z); }
        for (const z of pr) { const t = nota(z); if (t > s + 1e-4) { s = t; mq = z; } } if (!mq) break; q = mq;
      }
      const r = mejores(q, 24); js = r.map(x => x[0]); c.r = r; s = r[0][1]; if (s < .5) break;
    }
    // La forma tiene que seguir siendo la de una carta
    const lado = (a, b) => Math.hypot(q[a] - q[b], q[a + 1] - q[b + 1]), an = (lado(0, 2) + lado(6, 4)) / 2, al = (lado(0, 6) + lado(2, 4)) / 2; if (an / al < .5 || an / al > .95) continue;
    if (!fin || s > fin.s) fin = { s, q, r: c.r }; if (s > .84) break;
  }
  if (!fin) return null; const l = [], v = new Set(); for (const [j, s] of fin.r) if (!v.has(cat.nums[j])) { v.add(cat.nums[j]); l.push([cat.nums[j], s]); }
  return { q: fin.q.map((x, i) => x / (i % 2 ? H : W)), l };
}
// Busca en la imagen girada un ángulo g: así también encuentra cartas inclinadas o tumbadas
export function buscar(im, cat, g = 0, op = {}) {
  if (!g) return localizar(im, cat, op);
  const { data: p, width: W, height: H } = im, co = Math.cos(g), si = Math.sin(g), w = Math.round(Math.abs(W * co) + Math.abs(H * si)), h = Math.round(Math.abs(W * si) + Math.abs(H * co)), d = new Uint8ClampedArray(w * h * 4);
  const vuelve = (x, y) => [(x - w / 2) * co - (y - h / 2) * si + W / 2, (x - w / 2) * si + (y - h / 2) * co + H / 2];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [a, b] = vuelve(x + .5, y + .5), i = (Math.max(0, Math.min(H - 1, b | 0)) * W + Math.max(0, Math.min(W - 1, a | 0))) * 4, o = (y * w + x) * 4; d[o] = p[i]; d[o + 1] = p[i + 1]; d[o + 2] = p[i + 2]; d[o + 3] = 255; }
  const r = localizar({ data: d, width: w, height: h }, cat, { ...op, tope: Math.min(H, W / PROP, h, w / PROP) }); if (!r) return r;
  for (let i = 0; i < 8; i += 2) { const [a, b] = vuelve(r.q[i] * w, r.q[i + 1] * h); r.q[i] = a / W; r.q[i + 1] = b / H; }
  return r;
}
// ¿Basta la ilustración, o hace falta confirmar con el código impreso?
export const segura = r => !!r && r.l[0][1] >= .74 && r.l[0][1] - (r.l[1]?.[1] ?? 0) >= .13;
export const posible = r => !!r && r.l[0][1] >= .58;

// Trozo de la carta (u0..v1 de 0 a 1) enderezado desde la imagen grande
export function endereza(im, q, u0, v0, u1, v1, w, h) {
  const { data: p, width: W, height: H } = im, g = new Uint8ClampedArray(w * h), Q = q.map((x, i) => x * (i % 2 ? H : W)), gris = i => p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = u0 + (u1 - u0) * (x + .5) / w, v = v0 + (v1 - v0) * (y + .5) / h, A = (1 - u) * (1 - v), D = u * (1 - v), E = u * v, K = (1 - u) * v;
    const X = Math.max(0, Math.min(W - 2, A * Q[0] + D * Q[2] + E * Q[4] + K * Q[6])), Y = Math.max(0, Math.min(H - 2, A * Q[1] + D * Q[3] + E * Q[5] + K * Q[7])), a = X | 0, b = Y | 0, i = (b * W + a) * 4, fx = X - a, fy = Y - b;
    g[y * w + x] = (gris(i) * (1 - fx) + gris(i + 4) * fx) * (1 - fy) + (gris(i + W * 4) * (1 - fx) + gris(i + W * 4 + 4) * fx) * fy;
  }
  return g;
}
