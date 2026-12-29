// Las cuentas pesadas del lector (comparar una imagen con miles de cartas), en WebAssembly con instrucciones de 4 en 4.
// Si el navegador no las tiene, hace lo mismo en JavaScript, más despacio. Todas las posiciones son índices de F.
// Código fuente en nucleo.ts
const WASM = 'AGFzbQEAAAABJwRgBX9/f39/AX1gA39/fwF9YAR/f31/AGAMf39/f39/f39/f39/AAIPAQNlbnYGbWVtb3J5AgAAAwYFAQIAAwAHMgYFcHVudG8AAAVmaWxhcwACB2FsZ3VuYXMABARzdW1hAAEEY29udgADBm1lbW9yeQIACpQKBeIBAgJ/BHsDQCAEQRBqIgMgAkwEQCAIIAD9AAQAIAH9AAQA/eYB/eQBIQggByAA/QAEECAB/QAEEP3mAf3kASEHIAYgAP0ABCAgAf0ABCD95gH95AEhBiAFIAD9AAQwIAH9AAQw/eYB/eQBIQUgAyEEIABBQGshACABQUBrIQEMAQsLA0AgAiAESgRAIAggAP0ABAAgAf0ABAD95gH95AEhCCAEQQRqIQQgAEEQaiEAIAFBEGohAQwBCwsgCCAH/eQBIAYgBf3kAf3kASIF/R8AIAX9HwGSIAX9HwKSIAX9HwOSC0gCAX8BeyAC/RMhBQNAIAMgBEoEQCAAIAD9AAQAIAH9AAQAIAX95gH95AH9CwQAIARBBGohBCAAQRBqIQAgAUEQaiEBDAELCwtTAgJ9An9DAAAQwSEFIAJBAnQhCANAIAEgB0oEQCAEIAAgAyACEAAiBjgCACAGIAUgBSAGXRshBSAHQQFqIQcgACAIaiEAIARBBGohBAwBCwsgBQvBBgIFexB/IAEgCGpBAWsgCG0hHSACIAhqQQFrIAhtISAgCkEDRiEUA0AgGyAgSARAQQAhFwNAIBcgHUgEQCAEIBsgHWwgF2ogBWxBAnRqIRxBACEYA0AgBSAYSgRAIBhBAnQiFSAHaiIR/QAEACEOIAUgGGsiEkEESgR7IBH9AAQQBf0MAAAAAAAAAAAAAAAAAAAAAAshDSASQQhKBHsgByAVav0ABCAF/QwAAAAAAAAAAAAAAAAAAAAACyEMIBJBDEoEeyAHIBVq/QAEMAX9DAAAAAAAAAAAAAAAAAAAAAALIQ9BACAUayEZA0AgFCAZTgRAIAggG2wgCSAZbGoiHkEASCACIB5MckUEQEEAIBRrIRoDQCAUIBpOBEAgCCAXbCAJIBpsaiIRQQBIIAEgEUxyRQRAIAAgASAebCARaiADbEECdGohFiAGIBQgGWogCmwgGmogFGogA2wgBWxBAnRqIBVqIREgBUECdCEfIBJBDEoEQEEAIRMDQCADIBNKBEAgDiAW/QkCACIQIBH9AAQA/eYB/eQBIQ4gDSAQIBH9AAQQ/eYB/eQBIQ0gDCAQIBH9AAQg/eYB/eQBIQwgDyAQIBH9AAQw/eYB/eQBIQ8gE0EBaiETIBZBBGohFiARIB9qIREMAQsLBUEAIRMDQCADIBNKBEAgDiAW/QkCACIQIBH9AAQA/eYB/eQBIQ4gEkEESgRAIA0gECAR/QAEEP3mAf3kASENCyASQQhKBEAgDCAQIBH9AAQg/eYB/eQBIQwLIBNBAWohEyAWQQRqIRYgESAfaiERDAELCwsLIBpBAWohGgwBCwsLIBlBAWohGQwBCwsgFSAcaiIRIAsEeyAN/QwAAAAAAAAAAAAAAAAAAAAA/ekBIQ0gDP0MAAAAAAAAAAAAAAAAAAAAAP3pASEMIA/9DAAAAAAAAAAAAAAAAAAAAAD96QEhDyAO/QwAAAAAAAAAAAAAAAAAAAAA/ekBBSAOC/0LBAAgEkEESgRAIBEgDf0LBBALIBJBCEoEQCAVIBxqIAz9CwQgCyASQQxKBEAgFSAcaiAP/QsEMAsgGEEQaiEYDAELCyAXQQFqIRcMAQsLIBtBAWohGwwBCwsLTgICfQJ/QwAAEMEhBSADQQJ0IQgDQCACIAdKBEAgACABKAIAIAhsaiAEIAMQACIGIAVeBEAgBiEFCyAHQQFqIQcgAUEEaiEBDAELCyAFCw==';
export function nucleo(total) {
  try {
    const memory = new WebAssembly.Memory({ initial: Math.ceil((total * 4 + 4096) / 65536) }), b = Uint8Array.from(atob(WASM), c => c.charCodeAt(0));
    const e = new WebAssembly.Instance(new WebAssembly.Module(b), { env: { memory, abort() {} } }).exports, F = new Float32Array(memory.buffer, 4096), I = new Int32Array(memory.buffer, 4096), p = x => 4096 + x * 4;
    return { F, I, rapido: true, punto: (a, b, n) => e.punto(p(a), p(b), n), filas: (m, N, n, v, o) => e.filas(p(m), N, n, p(v), p(o)), algunas: (m, l, c, n, v) => e.algunas(p(m), p(l), c, n, p(v)), suma: (y, x, k, n) => e.suma(p(y), p(x), k, n), conv: (x, W, H, ci, y, co, w, b, ...z) => e.conv(p(x), W, H, ci, p(y), co, p(w), p(b), ...z) };
  } catch {
    const F = new Float32Array(total), I = new Int32Array(F.buffer), punto = (a, b, n) => { let s = 0; for (let i = 0; i < n; i++) s += F[a + i] * F[b + i]; return s; };
    return { F, I, rapido: false, punto,
      filas(m, N, n, v, o) { let x = -9; for (let j = 0; j < N; j++) { const s = F[o + j] = punto(m + j * n, v, n); if (s > x) x = s; } return x; },
      algunas(m, l, c, n, v) { let x = -9; for (let j = 0; j < c; j++) { const s = punto(m + I[l + j] * n, v, n); if (s > x) x = s; } return x; },
      suma(y, x, k, n) { for (let i = 0; i < n; i++) F[y + i] += F[x + i] * k; },
      conv(x, W, H, ci, y, co, w, b, paso, d, k, relu) {
        const w2 = Math.ceil(W / paso), h2 = Math.ceil(H / paso), r = k === 3 ? 1 : 0, a = new Float32Array(co);
        for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) {
          for (let c = 0; c < co; c++) a[c] = F[b + c];
          for (let v = -r; v <= r; v++) { const yy = j * paso + v * d; if (yy < 0 || yy >= H) continue; for (let u = -r; u <= r; u++) { const xx = i * paso + u * d; if (xx < 0 || xx >= W) continue; let q = w + ((v + r) * k + u + r) * ci * co; for (let t = 0, p = x + (yy * W + xx) * ci; t < ci; t++, p++) { const e = F[p]; if (e) for (let c = 0; c < co; c++) a[c] += e * F[q + c]; q += co; } } }
          const o = y + (j * w2 + i) * co; for (let c = 0; c < co; c++) F[o + c] = relu && a[c] < 0 ? 0 : a[c];
        }
      } };
  }
}
