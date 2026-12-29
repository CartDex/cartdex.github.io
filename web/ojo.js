// Encuentra dónde hay cartas en una imagen: una red neuronal pequeña, entrenada para esto con fotos reales y montajes (ver detector/).
// Sabe qué forma tiene una carta aunque la sujete una mano, esté girada o sea pequeña. No dice cuál es: de eso se encarga lector.js.
import { nucleo } from './nucleo.js';
const L = 160, G = 20;
export function crearOjo(bin) {
  const v = new DataView(bin), capas = []; let p = 0, pesos = 0;
  while (p < v.byteLength) {
    const [ci, co, k, paso, d, relu] = [0, 4, 8, 12, 16, 20].map(i => v.getInt32(p + i, true)); p += 24; const e = p; p += co * 4; const b = p; p += co * 4; const n = k * k * ci * co, w = p; p += Math.ceil(n / 4) * 4;
    capas.push({ ci, co, k, paso, d, relu, e, b, w, n, pos: pesos }); pesos += co + n;
  }
  // Memoria: pesos, entrada y la salida de cada capa
  let sitio = pesos, lado = L; const entrada = sitio; sitio += L * L * 4; const lados = [];
  capas.forEach((c, i) => { if (i === 8) lado = G; lado = Math.ceil(lado / c.paso); lados.push(lado); c.sal = sitio; sitio += lado * lado * c.co; });
  const K = nucleo(sitio), F = K.F;
  for (const c of capas) { for (let i = 0; i < c.co; i++) F[c.pos + i] = v.getFloat32(c.b + i * 4, true); const es = Float32Array.from({ length: c.co }, (_, i) => v.getFloat32(c.e + i * 4, true)); for (let i = 0; i < c.n; i++) F[c.pos + c.co + i] = v.getInt8(c.w + i) * es[i % c.co]; }
  function pasa() { // F[entrada] ya tiene la imagen
    let x = entrada, l = L; const corre = i => { const c = capas[i]; K.conv(x, l, l, c.ci, c.sal, c.co, c.pos + c.co, c.pos, c.paso, c.d, c.k, c.relu); x = c.sal; l = lados[i]; };
    for (let i = 0; i < 8; i++) corre(i); const b = x, m = l, a = capas[3].sal, n = capas[3].co;
    for (let y = 0; y < G; y++) for (let z = 0; z < G; z++) { const o = a + (y * G + z) * n, u = b + ((y >> 1) * m + (z >> 1)) * n; for (let c = 0; c < n; c++) F[o + c] += F[u + c]; }
    x = a; l = G; corre(8); corre(9); return [x, capas[9].co];
  }
  // im: { data, width, height } → [{ q: esquinas de 0 a 1, s: seguridad }], de más a menos segura
  function detecta(im, { max = 3, min = .25 } = {}) {
    const { data: d, width: W, height: H } = im, k = Math.max(W, H) / L, ox = (L - W / k) / 2, oy = (L - H / k) / 2, n = Math.max(1, Math.round(k * 1.2)); F.fill(0, entrada, entrada + L * L * 3);
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      const cx = (x + .5 - ox) * k, cy = (y + .5 - oy) * k; if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue; let r = 0, g = 0, b = 0, m = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = Math.min(W - 1, Math.max(0, cx + (i + .5) / n * k - k / 2 | 0)), Y = Math.min(H - 1, Math.max(0, cy + (j + .5) / n * k - k / 2 | 0)), z = (Y * W + X) * 4; r += d[z]; g += d[z + 1]; b += d[z + 2]; m += 255; }
      const o = entrada + (y * L + x) * 3; F[o] = r / m - .5; F[o + 1] = g / m - .5; F[o + 2] = b / m - .5;
    }
    const [s, c] = pasa(), l = [];
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      const o = s + (y * G + x) * c, z = F[o]; let pico = true; for (let j = -1; j < 2 && pico; j++) for (let i = -1; i < 2; i++) if ((i || j) && x + i >= 0 && y + j >= 0 && x + i < G && y + j < G && F[s + ((y + j) * G + x + i) * c] > z) { pico = false; break; }
      const t = 1 / (1 + Math.exp(-z)); if (!pico || t < min) continue;
      l.push({ s: t, q: Array.from({ length: 8 }, (_, i) => i % 2 ? ((F[o + 1 + i] + (y + .5) / G) * L - oy) * k / H : ((F[o + 1 + i] + (x + .5) / G) * L - ox) * k / W) });
    }
    return l.sort((a, b) => b.s - a.s).slice(0, max);
  }
  return { detecta, prueba: x => { F.set(x, entrada); const [s, c] = pasa(); return [F.subarray(s, s + G * G * c), c]; }, rapido: K.rapido };
}
