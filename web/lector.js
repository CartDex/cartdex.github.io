// Busca una carta en TODA la imagen y dice cuál es comparando su ilustración con las huellas del catálogo.
// Funciona aunque esté descentrada, algo girada o en perspectiva. Se usa dentro de un worker y también desde las pruebas.
const C = 10, F = 14, Cb = 5, Fb = 7, MB = Cb * Fb * 3, NB = MB * 2, PROP = 63 / 88;
// Fuera la fila del pie, igual en casi todas las cartas
const MF = C * (F - 1) * 3, NF = MF * 2;

// Color de cada casilla más su diferencia con las vecinas: el detalle distingue un dibujo de un fondo liso y aguanta los brillos
const alto = new Float32Array(MF);
// Las imágenes del catálogo llevan «SAMPLE» en el centro y las cartas de verdad no: esa franja cuenta menos
const pesos = (an, al, f0, f1, p) => { const w = new Float32Array(an * al); for (let f = 0; f < al; f++) w.fill(f >= f0 && f <= f1 ? p : 1, f * an, (f + 1) * an); let s = 0; for (const x of w) s += x; return { s, w, r: w.map(Math.sqrt) }; };
const PF = pesos(C, F - 1, 6, 7, .35), PB = pesos(Cb, Fb, 3, 3, 1);
function firma(v, n, an, al, o, k0, peso) {
  for (let f = 0; f < al; f++) for (let c = 0; c < an; c++) for (let k = 0; k < 3; k++) {
    const i = (f * an + c) * 3 + k; let s = 0, m = 0;
    if (c) { s += v[i - 3]; m++; } if (c < an - 1) { s += v[i + 3]; m++; } if (f) { s += v[i - an * 3]; m++; } if (f < al - 1) { s += v[i + an * 3]; m++; } alto[i] = v[i] - s / m;
  }
  const W = an === C ? PF : PB; normaliza(v, n, o, k0, Math.sqrt(1 - peso), W); normaliza(alto, n, o, k0 + n, Math.sqrt(peso), W);
}
const PESO = .55;

function normaliza(v, n, o, k0, r, W) { // cada canal con media 0 y norma 1
  for (let k = 0; k < 3; k++) { let s = 0, q = 0; for (let i = k, j = 0; i < n; i += 3, j++) s += v[i] * W.w[j]; s /= W.s; for (let i = k, j = 0; i < n; i += 3, j++) { const d = (v[i] - s) * W.r[j]; q += d * d; o[k0 + i] = d; } q = r / Math.sqrt(q * 3 + W.s * 6); for (let i = k; i < n; i += 3) o[k0 + i] *= q; }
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

// Notas de una colocación frente al catálogo entero: [[posición, parecido], ...]
function motor(im, cat) {
  const pf = new Float32Array(cat.f.K), notas = new Float32Array(cat.N);
  const primeros = (n, k, nota) => { const r = []; for (let i = 0; i < n; i++) { const [j, t] = nota(i); if (r.length < k || t > r[r.length - 1][1]) { let z = r.length; while (z && r[z - 1][1] < t) z--; r.splice(z, 0, [j, t]); if (r.length > k) r.pop(); } } return r; };
  const mejores = (q, k) => {
    const d = describe(im, q); proyecta(d, cat.f, pf); let m = -1, s2 = 0; for (let j = 0; j < cat.N; j++) { const t = notas[j] = punto(pf, cat.f.p, j * cat.f.K, cat.f.K); s2 += t * t; if (t > m) m = t; }
    const corte = Math.max(m - .22, Math.sqrt(s2 / cat.N) * 1.6), v = []; for (let j = 0; j < cat.N; j++) if (notas[j] >= corte) v.push(j); if (v.length < k) return primeros(cat.N, k, j => [j, notas[j]]).map(([j]) => [j, punto(d, cat.fino, j * NF, NF)]).sort((a, b) => b[1] - a[1]);
    return primeros(v.length, k, i => [v[i], punto(d, cat.fino, v[i] * NF, NF)]);
  };
  // Mueve, escala y gira la carta entera; luego ajusta cada esquina para la perspectiva
  const refina = c => {
    let q = c.q, js = c.js.map(x => x[0]), s = c.js[0][1], r = c.js; const nota = z => { const d = describe(im, z); let m = -1; for (const j of js) { const t = punto(d, cat.fino, j * NF, NF); if (t > m) m = t; } return m; };
    for (let ronda = 0; ronda < 2; ronda++) {
      for (let p = .045; p > .008; p *= .6) for (let sigue = 0; sigue < 3; sigue++) {
        const h = Math.hypot(q[6] - q[0], q[7] - q[1]), d = h * p, cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4; let mq = null;
        const gira = (k, g) => { const co = Math.cos(g) * k, si = Math.sin(g) * k; return q.map((_, i) => { const x = q[i & 6] - cx, y = q[i | 1] - cy; return i % 2 ? cy + x * si + y * co : cx + x * co - y * si; }); };
        const pr = [q.map((v, i) => i % 2 ? v : v + d), q.map((v, i) => i % 2 ? v : v - d), q.map((v, i) => i % 2 ? v + d : v), q.map((v, i) => i % 2 ? v - d : v), gira(1 + p, 0), gira(1 - p, 0), gira(1, p * 1.6), gira(1, -p * 1.6)];
        if (ronda) for (let k = 0; k < 8; k++) for (const u of [d, -d]) { const z = q.slice(); z[k] += u; pr.push(z); }
        for (const z of pr) { const t = nota(z); if (t > s + 1e-4) { s = t; mq = z; } } if (!mq) break; q = mq;
      }
      r = mejores(q, 24); js = r.map(x => x[0]); s = r[0][1]; if (s < .5) break;
    }
    // La forma tiene que seguir siendo la de una carta
    const lado = (a, b) => Math.hypot(q[a] - q[b], q[a + 1] - q[b + 1]), an = (lado(0, 2) + lado(6, 4)) / 2, al = (lado(0, 6) + lado(2, 4)) / 2;
    return an / al < .5 || an / al > .95 ? null : { s, q, r };
  };
  return { mejores, refina };
}
// Barre la imagen con ventanas de alto hs y puntúa cada una deprisa
function barrer(im, cat, hs) {
  const { width: W, height: H } = im, I = integral(im), L = W + 1, b = new Float32Array(MB), n = new Float32Array(NB), pb = new Float32Array(cat.b.K), l = [];
  for (const h of hs) {
    const w = h * PROP, paso = h * .1, mx = w * .06, my = h * .06;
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
  return l.sort((a, b) => b.s - a.s);
}
const separadas = (l, max) => { const el = []; for (const c of l) { if (el.length >= max) break; if (el.some(z => Math.hypot(z.cx - c.cx, z.cy - c.cy) < c.h * .08 && Math.abs(z.h - c.h) < c.h * .1)) continue; el.push(c); } return el; };
const salida = (im, cat, x) => { const l = [], v = new Set(); for (const [j, s] of x.r) if (!v.has(cat.nums[j])) { v.add(cat.nums[j]); l.push([cat.nums[j], s]); } return { q: x.q.map((z, i) => z / (i % 2 ? im.height : im.width)), l }; };

// im: imagen pequeña (lado menor ~180). Devuelve { q: esquinas de 0 a 1, l: [[código, parecido], ...] } o null.
// min = tamaño menor de la carta respecto al máximo que cabe; giros = inclinaciones que se prueban; pista = esquinas de la vez anterior
export function localizar(im, cat, { min = .48, giros = [0, -.2, .2], pista = null, semillas = 28, tope = 0 } = {}) {
  const { width: W, height: H } = im, ini = [], { mejores, refina } = motor(im, cat); tope ||= Math.min(H, W / PROP);
  if (pista) ini.push({ q: pista.map((v, i) => v * (i % 2 ? H : W)) });
  else { const hs = []; for (let e = 1.04; e >= min; e /= 1.17) hs.push(tope * e); for (const c of separadas(barrer(im, cat, hs), semillas)) for (const g of giros) ini.push({ q: esquinas(c.cx, c.cy, c.h, g) }); }
  for (const c of ini) c.js = mejores(c.q, 24);
  ini.sort((a, b) => b.js[0][1] - a.js[0][1]); let fin = null;
  for (const c of ini.slice(0, 18)) { const x = refina(c); if (x && (!fin || x.s > fin.s)) fin = x; if (x?.s > .84) break; }
  return fin && salida(im, cat, fin);
}

const centro = q => [(q[0] + q[2] + q[4] + q[6]) / 4, (q[1] + q[3] + q[5] + q[7]) / 4];
const dentro = (q, x, y) => { let s = 0; for (let i = 0; i < 8; i += 2) { const j = (i + 2) % 8, c = (q[j] - q[i]) * (y - q[i + 1]) - (q[j + 1] - q[i + 1]) * (x - q[i]); if (!c) continue; if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } return true; };
const clara = (x, cat) => { const n = cat.nums[x.r[0][0]], o = x.r.find(y => cat.nums[y[0]] !== n)?.[1] ?? 0; return x.s >= .74 && x.s - o >= .12; };
// Todas las cartas de una foto: una página de archivador o varias sobre la mesa. im: lado menor ~450.
// Devuelve [{ q, l, ok }] de arriba abajo; ok = segura, si no conviene revisarla
export function varias(im, cat, { min = .2, max = .6 } = {}) {
  const { width: W, height: H } = im, { mejores, refina } = motor(im, cat), tope = Math.min(H, W / PROP), hs = [], hay = [];
  for (let e = max; e >= min; e /= 1.15) hs.push(tope * e);
  const choca = q => { const [x, y] = centro(q); return hay.some(z => dentro(z.q, x, y) || dentro(q, ...centro(z.q))); };
  const mete = x => { if (!x || choca(x.q)) return false; hay.push(x); return true; };
  const prueba = (cx, cy, h, gs) => { let m = null; for (const g of gs) { const q = esquinas(cx, cy, h, g), js = mejores(q, 24); if (!m || js[0][1] > m.js[0][1]) m = { q, js }; } return m; };
  // 1. Las evidentes
  const l = separadas(barrer(im, cat, hs), 90), giro = () => { if (!hay.length) return [0, -.12, .12, -.24, .24]; const g = hay.map(z => Math.atan2(z.q[3] - z.q[1], z.q[2] - z.q[0])).sort((a, b) => a - b)[hay.length >> 1]; return [g, g - .1, g + .1]; };
  for (const c of l) { if (hay.some(z => dentro(z.q, c.cx, c.cy))) continue; const m = prueba(c.cx, c.cy, c.h, giro()); if (m.js[0][1] < .4) continue; const x = refina(m); if (x && clara(x, cat)) mete(x); }
  if (!hay.length) return [];
  // 2. Las cartas de una página van en cuadrícula: con las que ya están se sabe dónde caen las demás
  const alto = q => (Math.hypot(q[6] - q[0], q[7] - q[1]) + Math.hypot(q[4] - q[2], q[5] - q[3])) / 2, hm = hay.map(z => alto(z.q)).sort((a, b) => a - b)[hay.length >> 1];
  for (let v = 0; v < 4; v++) {
    const antes = hay.length, huecos = [];
    for (const z of hay) {
      const [x, y] = centro(z.q), ux = (z.q[2] - z.q[0] + z.q[4] - z.q[6]) / 2, uy = (z.q[3] - z.q[1] + z.q[5] - z.q[7]) / 2, vx = (z.q[6] - z.q[0] + z.q[4] - z.q[2]) / 2, vy = (z.q[7] - z.q[1] + z.q[5] - z.q[3]) / 2;
      // Separación real si la vecina ya se conoce; si no, la habitual de una funda
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const k of [1.05, 1.1, 1.17]) huecos.push({ q: z.q.map((p, i) => p + (i % 2 ? uy * a * k + vy * b * k : ux * a * k + vx * b * k)), x: x + ux * a * k + vx * b * k, y: y + uy * a * k + vy * b * k });
    }
    const c = huecos.filter(o => o.x > 0 && o.y > 0 && o.x < W && o.y < H && !choca(o.q)).map(o => ({ ...o, js: mejores(o.q, 24) })).sort((a, b) => b.js[0][1] - a.js[0][1]);
    for (const o of c) { if (choca(o.q) || o.js[0][1] < .3) continue; const x = refina(o); if (x && x.s >= .6 && Math.abs(alto(x.q) / hm - 1) < .22) mete(x); }
    if (hay.length === antes) break;
  }
  const sal = hay.map(x => ({ ...salida(im, cat, x), ok: clara(x, cat) })), h = hm / H; sal.sort((a, b) => a.q[1] - b.q[1]);
  // Filas de arriba abajo y, en cada una, de izquierda a derecha
  const filas = []; for (const x of sal) { const f = filas.find(y => Math.abs(centro(y[0].q)[1] - centro(x.q)[1]) < h * .5); f ? f.push(x) : filas.push([x]); }
  return filas.flatMap(f => f.sort((a, b) => centro(a.q)[0] - centro(b.q)[0]));
}
// Busca en la imagen girada un ángulo g: así también encuentra cartas inclinadas o tumbadas
export function buscar(im, cat, g = 0, op = {}) {
  if (!g) return localizar(im, cat, op); const { width: W, height: H } = im, z = girada(im, g), r = localizar(z.im, cat, { ...op, tope: Math.min(H, W / PROP, z.im.height, z.im.width / PROP) }); if (r) r.q = z.vuelve(r.q); return r;
}
export function buscarVarias(im, cat, g = 0) { if (!g) return varias(im, cat); const z = girada(im, g); return varias(z.im, cat).map(r => ({ ...r, q: z.vuelve(r.q) })); }
function girada(im, g) {
  const { data: p, width: W, height: H } = im, co = Math.cos(g), si = Math.sin(g), w = Math.round(Math.abs(W * co) + Math.abs(H * si)), h = Math.round(Math.abs(W * si) + Math.abs(H * co)), d = new Uint8ClampedArray(w * h * 4);
  const punto2 = (x, y) => [(x - w / 2) * co - (y - h / 2) * si + W / 2, (x - w / 2) * si + (y - h / 2) * co + H / 2];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [a, b] = punto2(x + .5, y + .5), i = (Math.max(0, Math.min(H - 1, b | 0)) * W + Math.max(0, Math.min(W - 1, a | 0))) * 4, o = (y * w + x) * 4; d[o] = p[i]; d[o + 1] = p[i + 1]; d[o + 2] = p[i + 2]; d[o + 3] = 255; }
  return { im: { data: d, width: w, height: h }, vuelve: q => { const s = q.slice(); for (let i = 0; i < 8; i += 2) { const [a, b] = punto2(q[i] * w, q[i + 1] * h); s[i] = a / W; s[i + 1] = b / H; } return s; } };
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
