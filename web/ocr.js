// Zona de la carta (fracción de ancho/alto) donde está impreso el código, con margen para un encuadre imperfecto.
export const ZONA = { x: .64, y: .905, w: .30, h: .085 };

const recorte = (g, w, h, x0, y0, x1, y1) => {
  const a = w * x0 | 0, b = h * y0 | 0, W = (w * x1 | 0) - a, H = (h * y1 | 0) - b, o = new Uint8ClampedArray(W * H);
  for (let y = 0; y < H; y++) o.set(g.subarray((y + b) * w + a, (y + b) * w + a + W), y * W);
  return [o, W, H];
};
const percentil = g => { const s = Uint8Array.from(g).sort(); return p => s[Math.min(s.length - 1, s.length * p | 0)]; };

// Contraste global: texto oscuro sobre fondo claro, sea cual sea el color de la carta
function normalizar(g) {
  const q = percentil(g), fondo = q(.5), alto = q(.98), bajo = q(.02), claro = alto - fondo >= fondo - bajo;
  const rango = Math.max(20, claro ? alto - fondo : fondo - bajo);
  return Uint8ClampedArray.from(g, v => 255 - 255 * (claro ? v - fondo : fondo - v) / rango);
}

// Contraste local: resta el fondo de alrededor, útil con brillos o ilustración detrás del código
function contrasteLocal(g, w, h) {
  const q = percentil(g), signo = q(.95) - q(.5) < q(.5) - q(.05) ? -1 : 1, r = h * .17 | 0, F = w + 1;
  const I = new Float64Array(F * (h + 1)), d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * F + x + 1] = I[y * F + x + 1] + s; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = Math.max(0, x - r), b = Math.min(w, x + r + 1), c = Math.max(0, y - r), e = Math.min(h, y + r + 1);
    d[y * w + x] = signo * (g[y * w + x] - (I[e * F + b] - I[c * F + b] - I[e * F + a] + I[c * F + a]) / ((b - a) * (e - c)));
  }
  const tope = Math.max(12, Float32Array.from(d).sort()[d.length * .97 | 0]);
  return Uint8ClampedArray.from(d, v => 255 - 255 * Math.max(0, v) / tope);
}

// Las dos lecturas que mejor se complementan (medido con cartas simuladas): [[gris, ancho, alto], ...]
export function variantes(gris, w, h) {
  const [a, aw, ah] = recorte(gris, w, h, .1, .15, 1, .85), [b, bw, bh] = recorte(gris, w, h, .22, .28, .95, .82);
  return [[contrasteLocal(a, aw, ah), aw, ah], [normalizar(b), bw, bh]];
}

const D = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', B: '8', G: '6' };
const dig = s => s.replace(/[OQDILZSBG]/g, c => D[c]);

// Busca un código válido en el texto leído. `existe` comprueba que esté en el catálogo.
export function extraerCodigo(texto, existe) {
  const t = texto.toUpperCase().replace(/[—–_~]/g, '-').replace(/[^A-Z0-9-]/g, ''), N = '[0-9OQDILZSBG]';
  for (const m of t.matchAll(new RegExp(`(?=(PRB|[O0QD]P|[S5]T|[E][B8])(${N}{2})-?(${N}{3}))`, 'g'))) {
    const s = m[1] === 'PRB' ? 'PRB' : m[1].endsWith('P') ? 'OP' : m[1].endsWith('T') ? 'ST' : 'EB';
    const c = `${s}${dig(m[2])}-${dig(m[3])}`; if (existe(c)) return c;
  }
  const p = t.match(new RegExp(`(?:^|[^O0QDA-Z])P-(${N}{3})(?![0-9])`));
  if (p && existe('P-' + dig(p[1]))) return 'P-' + dig(p[1]);
  return null;
}
