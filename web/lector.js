// Busca una carta en TODA la imagen y dice cuál es comparando su ilustración con las huellas del catálogo.
// Funciona aunque esté descentrada, algo girada o en perspectiva. Se usa dentro de un worker y también desde las pruebas.
import { nucleo } from './nucleo.js';
import { crearOjo } from './ojo.js';
const C = 10, F = 14, KF = 128, PROP = 63 / 88;
// Fuera la fila del pie, igual en casi todas las cartas
const MF = C * (F - 1) * 3, NF = MF * 2;

// Color de cada casilla más su diferencia con las vecinas: el detalle distingue un dibujo de un fondo liso y aguanta los brillos
const alto = new Float32Array(MF);
// Las imágenes del catálogo llevan «SAMPLE» en el centro y las cartas de verdad no: esa franja cuenta menos
const pesos = (an, al, f0, f1, p) => { const w = new Float32Array(an * al); for (let f = 0; f < al; f++) w.fill(f >= f0 && f <= f1 ? p : 1, f * an, (f + 1) * an); let s = 0; for (const x of w) s += x; return { s, w, r: w.map(Math.sqrt) }; };
const PF = pesos(C, F - 1, 6, 7, .35);
function firma(v, n, an, al, o, k0, peso) {
  for (let f = 0; f < al; f++) for (let c = 0; c < an; c++) for (let k = 0; k < 3; k++) {
    const i = (f * an + c) * 3 + k; let s = 0, m = 0;
    if (c) { s += v[i - 3]; m++; } if (c < an - 1) { s += v[i + 3]; m++; } if (f) { s += v[i - an * 3]; m++; } if (f < al - 1) { s += v[i + an * 3]; m++; } alto[i] = v[i] - s / m;
  }
  const W = PF; normaliza(v, n, o, k0, Math.sqrt(1 - peso), W); normaliza(alto, n, o, k0 + n, Math.sqrt(peso), W);
}
const PESO = .55;

function normaliza(v, n, o, k0, r, W) { // cada canal con media 0 y norma 1
  for (let k = 0; k < 3; k++) { let s = 0, q = 0; for (let i = k, j = 0; i < n; i += 3, j++) s += v[i] * W.w[j]; s /= W.s; for (let i = k, j = 0; i < n; i += 3, j++) { const d = (v[i] - s) * W.r[j]; q += d * d; o[k0 + i] = d; } q = r / Math.sqrt(q * 3 + W.s * 6); for (let i = k; i < n; i += 3) o[k0 + i] *= q; }
}
// d = { código: [huella base64, ...] } · red = pesos del detector de cartas (red.bin)
export function catalogo(d, red) {
  const nums = [], hs = []; for (const n in d) for (const h of d[n]) { nums.push(n); hs.push(h); }
  const N = nums.length; let pos = 0; const sitio = n => { const p = pos; pos += Math.ceil(n / 4) * 4; return p; };
  const M = Math.min(N, 1400), c = { nums, N, fino: sitio(N * NF), f: { K: KF, n: NF, base: sitio(KF * NF), p: sitio(N * KF) }, notas: sitio(N), lista: sitio(64), des: sitio(NF), pf: sitio(KF), aux: sitio(KF * NF), una: sitio(M) };
  c.ojo = crearOjo(red); c.k = nucleo(pos); const { F: G } = c.k, v = new Float32Array(C * F * 3);
  for (let j = 0; j < N; j++) {
    const s = atob(hs[j]); for (let i = 0; i < s.length; i++) { const x = s.charCodeAt(i); v[i * 2] = (x >> 4) * 16 + 8; v[i * 2 + 1] = (x & 15) * 16 + 8; }
    firma(v, MF, C, F - 1, G, c.fino + j * NF, PESO);
  }
  resumen(c, c.fino, c.f, M, .002); return c;
}
// Resume cada huella en K números (componentes principales) para descartar casi todo el catálogo muy deprisa
function resumen({ k: { F: G, punto, filas, suma }, N, aux }, m, { K, n, base, p }, M, e) {
  const salto = N / M, escala = new Float32Array(K); for (let i = 0; i < K * n; i++) G[base + i] = Math.sin(i * 12.9898 + 1) * 43758.5453 % 1;
  for (let it = 0; it < 5; it++) {
    G.fill(0, aux, aux + K * n);
    for (let s = 0; s < M; s++) { const o = m + (s * salto | 0) * n; for (let k = 0; k < K; k++) suma(aux + k * n, o, punto(o, base + k * n, n), n); }
    for (let k = 0; k < K; k++) { const a = aux + k * n; for (let j = 0; j < k; j++) { const b = base + j * n; suma(a, b, -punto(a, b, n), n); } const l = Math.sqrt(punto(a, a, n)), q = 1 / (l || 1); escala[k] = 1 / Math.sqrt(l / M + e); for (let i = 0; i < n; i++) G[base + k * n + i] = G[a + i] * q; }
  }
  for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) G[base + k * n + i] *= escala[k];
  for (let j = 0; j < N; j++) proyecta({ F: G, punto, filas }, base, K, n, m + j * n, p + j * K);
}

// Pasa una huella a esos K números. Lo que tienen en común muchas cartas (fondos lisos, degradados) pesa poco y lo que las distingue, mucho
function proyecta({ F: G, punto, filas }, base, K, n, v, o) { filas(base, K, n, v, o); const q = 1 / (Math.sqrt(punto(o, o, K)) || 1); for (let i = 0; i < K; i++) G[o + i] *= q; }

// Las esquinas van siempre [x,y]×4: arriba-izq, arriba-der, abajo-der, abajo-izq
const buf = new Float32Array(C * F * 3);
function describe(im, q, cat) {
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
  firma(buf, MF, C, F - 1, cat.k.F, cat.des, PESO);
}

// Notas de una colocación frente al catálogo entero: [[posición, parecido], ...]
function motor(im, cat) {
  const { F: G, I, punto, filas, algunas } = cat.k, T = cat.notas, ve = q => { describe(im, q, cat); proyecta(cat.k, cat.f.base, KF, NF, cat.des, cat.pf); };
  const primeros = (n, k, nota) => { const r = []; for (let i = 0; i < n; i++) { const [j, t] = nota(i); if (r.length < k || t > r[r.length - 1][1]) { let z = r.length; while (z && r[z - 1][1] < t) z--; r.splice(z, 0, [j, t]); if (r.length > k) r.pop(); } } return r; };
  const mejores = (q, k) => {
    ve(q); filas(cat.f.p, cat.N, KF, cat.pf, T); return primeros(cat.N, k, j => [j, G[T + j]]);
  };
  // Mueve, escala y gira la carta entera; luego ajusta cada esquina para la perspectiva
  const refina = c => {
    let q = c.q, js = c.js.map(x => x[0]), s = c.js[0][1], r = c.js; const pon = () => js.forEach((j, i) => { I[cat.lista + i] = j; }), nota = z => { ve(z); return algunas(cat.f.p, cat.lista, js.length, KF, cat.pf); }; pon();
    for (let ronda = 0; ronda < 2; ronda++) {
      for (let p = .045; p > .008; p *= .6) for (let sigue = 0; sigue < 3; sigue++) {
        const h = Math.hypot(q[6] - q[0], q[7] - q[1]), d = h * p, cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4; let mq = null;
        const gira = (k, g) => { const co = Math.cos(g) * k, si = Math.sin(g) * k; return q.map((_, i) => { const x = q[i & 6] - cx, y = q[i | 1] - cy; return i % 2 ? cy + x * si + y * co : cx + x * co - y * si; }); };
        const pr = [q.map((v, i) => i % 2 ? v : v + d), q.map((v, i) => i % 2 ? v : v - d), q.map((v, i) => i % 2 ? v + d : v), q.map((v, i) => i % 2 ? v - d : v), gira(1 + p, 0), gira(1 - p, 0), gira(1, p * 1.6), gira(1, -p * 1.6)];
        if (ronda) for (let k = 0; k < 8; k++) for (const u of [d, -d]) { const z = q.slice(); z[k] += u; pr.push(z); }
        for (const z of pr) { const t = nota(z); if (t > s + 1e-4) { s = t; mq = z; } } if (!mq) break; q = mq;
      }
      r = mejores(q, 24); js = r.map(x => x[0]); pon(); s = r[0][1]; if (s < .3) break;
    }
    // La forma tiene que seguir siendo la de una carta
    const lado = (a, b) => Math.hypot(q[a] - q[b], q[a + 1] - q[b + 1]), an = (lado(0, 2) + lado(6, 4)) / 2, al = (lado(0, 6) + lado(2, 4)) / 2;
    return an / al < .5 || an / al > .95 ? null : { s, q, r };
  };
  return { mejores, refina };
}
const salida = (im, cat, x) => { const l = [], v = new Set(); for (const [j, s] of x.r) if (!v.has(cat.nums[j])) { v.add(cat.nums[j]); l.push([cat.nums[j], s]); } return { q: x.q.map((z, i) => z / (i % 2 ? im.height : im.width)), l }; };

// Primero dónde hay una carta (ojo.js) y después cuál es. Cada hueco se prueba también del revés
function candidatas(im, cat, max, min) {
  const { width: W, height: H } = im, { mejores, refina } = motor(im, cat), l = [];
  for (const d of cat.ojo.detecta(im, { max, min })) { const q = d.q.map((v, i) => v * (i % 2 ? H : W)); l.push([q, [4, 5, 6, 7, 0, 1, 2, 3].map(i => q[i])].map(q => ({ q, js: mejores(q, 24) })).sort((a, b) => b.js[0][1] - a.js[0][1])); }
  return { refina, l: l.sort((a, b) => b[0].js[0][1] - a[0].js[0][1]) };
}
function mirar(im, cat) {
  const { refina, l } = candidatas(im, cat, 3, .25); let fin = null;
  for (const [a, b] of l) { let x = refina(a); if (!x || x.s < .5) { const y = refina(b); if (y && (!x || y.s > x.s)) x = y; } if (x && (!fin || x.s > fin.s)) fin = x; if (x?.s > .6) break; }
  return fin && salida(im, cat, fin);
}
// im: imagen pequeña (lado menor ~180). Devuelve { q: esquinas de 0 a 1, l: [[código, parecido], ...] } o null.
// giros: inclinaciones que se prueban, en radianes, hasta dar con una segura; así salen cartas tumbadas o muy torcidas
export function buscar(im, cat, giros = [0]) {
  let mejor = null; for (const g of giros) { let r; if (g) { const z = girada(im, g); r = mirar(z.im, cat); if (r) { r.q = z.vuelve(r.q); r.girada = true; } } else r = mirar(im, cat); if (r && (!mejor || r.l[0][1] > mejor.l[0][1])) mejor = r; if (segura(mejor)) break; }
  return mejor;
}

const centro = q => [(q[0] + q[2] + q[4] + q[6]) / 4, (q[1] + q[3] + q[5] + q[7]) / 4];
const dentro = (q, x, y) => { let s = 0; for (let i = 0; i < 8; i += 2) { const j = (i + 2) % 8, c = (q[j] - q[i]) * (y - q[i + 1]) - (q[j + 1] - q[i + 1]) * (x - q[i]); if (!c) continue; if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } return true; };
const trozoDe = (im, x, y, w, h) => { const d = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) d.set(im.data.subarray(((y + j) * im.width + x) * 4, ((y + j) * im.width + x + w) * 4), j * w * 4); return { data: d, width: w, height: h }; };
// Todas las cartas de una foto: una página de archivador o varias sobre la mesa. im: lado menor ~450. Se mira entera y por trozos que se pisan.
// Devuelve [{ q, l, ok }] de arriba abajo; ok = segura, si no conviene revisarla
export function varias(im, cat) {
  const { width: W, height: H } = im, hay = [];
  for (const [n, k] of [[1, 1], [2, .64], [3, .46]]) for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) {
    const w = Math.round(W * k), h = Math.round(H * k), x0 = n > 1 ? Math.round((W - w) * c / (n - 1)) : 0, y0 = n > 1 ? Math.round((H - h) * f / (n - 1)) : 0, z = n > 1 ? trozoDe(im, x0, y0, w, h) : im, { refina, l } = candidatas(z, cat, 9, .3);
    for (const [a, b] of l) {
      const [cx, cy] = centro(a.q); if (hay.some(o => o.ok && dentro(o.q, cx + x0, cy + y0))) continue;
      let x = refina(a); if (!x || x.s < .5) { const y = refina(b); if (y && (!x || y.s > x.s)) x = y; } if (!x || x.s < .42) continue;
      const r = salida(z, cat, x), o = { q: x.q.map((v, i) => v + (i % 2 ? y0 : x0)), l: r.l, s: x.s, ok: segura(r) }, [ox, oy] = centro(o.q), choca = hay.filter(t => dentro(t.q, ox, oy) || dentro(o.q, ...centro(t.q)));
      if (choca.some(t => t.s >= o.s)) continue; for (const t of choca) hay.splice(hay.indexOf(t), 1); hay.push(o);
    }
  }
  const alto = q => (Math.hypot(q[6] - q[0], q[7] - q[1]) + Math.hypot(q[4] - q[2], q[5] - q[3])) / 2, hm = hay.map(z => alto(z.q)).sort((a, b) => a - b)[hay.length >> 1];
  // Las dudosas solo cuentan si son del tamaño de las demás
  const sal = hay.filter(o => o.ok || Math.abs(alto(o.q) / hm - 1) < .25).map(({ q, l, ok }) => ({ q: q.map((v, i) => v / (i % 2 ? H : W)), l, ok })); sal.sort((a, b) => a.q[1] - b.q[1]);
  // Filas de arriba abajo y, en cada una, de izquierda a derecha
  const filas = []; for (const x of sal) { const f = filas.find(y => Math.abs(centro(y[0].q)[1] - centro(x.q)[1]) < hm / H * .5); f ? f.push(x) : filas.push([x]); }
  return filas.flatMap(f => f.sort((a, b) => centro(a.q)[0] - centro(b.q)[0]));
}
// Cuántas cartas de tamaño parecido se ven, de un vistazo y sin decir cuáles son
export function cuantas(im, cat) {
  const { width: W, height: H } = im, a = cat.ojo.detecta(im, { max: 12, min: .3 }).map(({ q }) => Math.hypot((q[6] - q[0]) * W, (q[7] - q[1]) * H)), m = Math.max(0, ...a); return a.filter(x => x > m * .6).length;
}
export function buscarVarias(im, cat, g = 0) { if (!g) return varias(im, cat); const z = girada(im, g); return varias(z.im, cat).map(r => ({ ...r, q: z.vuelve(r.q) })); }
function girada(im, g) {
  const { data: p, width: W, height: H } = im, co = Math.cos(g), si = Math.sin(g), w = Math.round(Math.abs(W * co) + Math.abs(H * si)), h = Math.round(Math.abs(W * si) + Math.abs(H * co)), d = new Uint8ClampedArray(w * h * 4);
  const punto2 = (x, y) => [(x - w / 2) * co - (y - h / 2) * si + W / 2, (x - w / 2) * si + (y - h / 2) * co + H / 2];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [a, b] = punto2(x + .5, y + .5), i = (Math.max(0, Math.min(H - 1, b | 0)) * W + Math.max(0, Math.min(W - 1, a | 0))) * 4, o = (y * w + x) * 4; d[o] = p[i]; d[o + 1] = p[i + 1]; d[o + 2] = p[i + 2]; d[o + 3] = 255; }
  return { im: { data: d, width: w, height: h }, vuelve: q => { const s = q.slice(); for (let i = 0; i < 8; i += 2) { const [a, b] = punto2(q[i] * w, q[i + 1] * h); s[i] = a / W; s[i + 1] = b / H; } return s; } };
}
// ¿Basta la ilustración, o hace falta confirmar con el código impreso?
const ventaja = r => r.l[0][1] - (r.l[1]?.[1] ?? 0);
export const segura = r => !!r && (r.l[0][1] >= (r.girada ? .66 : .6) && ventaja(r) >= .15 || r.l[0][1] >= .7 && ventaja(r) >= .1);
export const posible = r => !!r && r.l[0][1] >= .42;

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
