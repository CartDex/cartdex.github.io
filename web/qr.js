// Código QR pequeño, hecho en el dispositivo: versión 4 (33×33), nivel L, hasta 78 caracteres
const N = 33, DATOS = 80, EC = 20, EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0); }
const por = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
export function qr(texto) {
  const t = new TextEncoder().encode(texto); if (t.length > 78) throw new Error('Texto demasiado largo');
  const bits = [], mete = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); }; mete(4, 4); mete(t.length, 8); for (const b of t) mete(b, 8); mete(0, Math.min(4, DATOS * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const c = []; for (let i = 0; i < bits.length; i += 8) c.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; c.length < DATOS; i++) c.push(i % 2 ? 17 : 236);
  let g = [1]; for (let i = 0; i < EC; i++) { const h = [...g, 0]; g.forEach((a, j) => { h[j + 1] ^= por(a, EXP[i]); }); g = h; }
  const r = [...c, ...Array(EC).fill(0)]; for (let i = 0; i < DATOS; i++) { const f = r[i]; if (f) g.forEach((a, j) => { r[i + j] ^= por(a, f); }); }
  const todo = [...c, ...r.slice(DATOS)].flatMap(b => [7, 6, 5, 4, 3, 2, 1, 0].map(i => b >> i & 1));
  const M = Array.from({ length: N }, () => Array(N).fill(0)), F = Array.from({ length: N }, () => Array(N).fill(false)), pon = (y, x, v) => { if (y >= 0 && x >= 0 && y < N && x < N) { M[y][x] = v ? 1 : 0; F[y][x] = true; } };
  for (const [y, x] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let a = -1; a < 8; a++) for (let b = -1; b < 8; b++) { const d = Math.max(Math.abs(a - 3), Math.abs(b - 3)); pon(y + a, x + b, d < 2 || d === 3); }
  for (let i = 8; i < N - 8; i++) { pon(6, i, i % 2 === 0); pon(i, 6, i % 2 === 0); }
  for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) pon(26 + a, 26 + b, Math.max(Math.abs(a), Math.abs(b)) !== 1);
  // Nivel L y máscara 0
  let f = 1 << 3, q = f << 10; for (let i = 14; i >= 10; i--) if (q >> i & 1) q ^= 0x537 << i - 10; f = (f << 10 | q) ^ 0x5412; const bit = i => f >> i & 1;
  for (let i = 0; i < 6; i++) pon(i, 8, bit(i)); pon(7, 8, bit(6)); pon(8, 8, bit(7)); pon(8, 7, bit(8)); for (let i = 9; i < 15; i++) pon(8, 14 - i, bit(i));
  for (let i = 0; i < 8; i++) pon(8, N - 1 - i, bit(i)); for (let i = 8; i < 15; i++) pon(N - 15 + i, 8, bit(i)); pon(N - 8, 8, 1);
  let k = 0, sube = true; for (let x = N - 1; x > 0; x -= 2) { if (x === 6) x--; for (let i = 0; i < N; i++) { const y = sube ? N - 1 - i : i; for (const z of [x, x - 1]) if (!F[y][z]) M[y][z] = (todo[k++] || 0) ^ ((y + z) % 2 === 0 ? 1 : 0); } sube = !sube; }
  return M;
}
export const dibujaQr = texto => { const M = qr(texto); return `<svg class="qr" viewBox="0 0 ${N + 8} ${N + 8}" shape-rendering="crispEdges" role="img" aria-label="Código QR"><path fill="#fff" d="M0 0h${N + 8}v${N + 8}H0z"/><path fill="#000" d="${M.flatMap((f, y) => f.map((v, x) => v ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')}"/></svg>`; };
