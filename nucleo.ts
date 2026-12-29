// Posiciones en bytes. n siempre es múltiplo de 4.
export function punto(a: usize, b: usize, n: i32): f32 {
  let s0 = f32x4.splat(0), s1 = f32x4.splat(0), s2 = f32x4.splat(0), s3 = f32x4.splat(0); let i = 0;
  for (; i + 16 <= n; i += 16, a += 64, b += 64) {
    s0 = f32x4.add(s0, f32x4.mul(v128.load(a), v128.load(b))); s1 = f32x4.add(s1, f32x4.mul(v128.load(a, 16), v128.load(b, 16)));
    s2 = f32x4.add(s2, f32x4.mul(v128.load(a, 32), v128.load(b, 32))); s3 = f32x4.add(s3, f32x4.mul(v128.load(a, 48), v128.load(b, 48)));
  }
  for (; i < n; i += 4, a += 16, b += 16) s0 = f32x4.add(s0, f32x4.mul(v128.load(a), v128.load(b)));
  s0 = f32x4.add(f32x4.add(s0, s1), f32x4.add(s2, s3));
  return f32x4.extract_lane(s0, 0) + f32x4.extract_lane(s0, 1) + f32x4.extract_lane(s0, 2) + f32x4.extract_lane(s0, 3);
}
// v contra las N filas de m: escribe cada parecido en o y devuelve el mayor
export function filas(m: usize, N: i32, n: i32, v: usize, o: usize): f32 {
  let x: f32 = -9; const p = <usize>n * 4;
  for (let j = 0; j < N; j++, m += p, o += 4) { const s = punto(m, v, n); store<f32>(o, s); if (s > x) x = s; }
  return x;
}
// El mayor parecido entre v y las c filas de m cuyos números están en l
export function algunas(m: usize, l: usize, c: i32, n: i32, v: usize): f32 {
  let x: f32 = -9; const p = <usize>n * 4;
  for (let j = 0; j < c; j++, l += 4) { const s = punto(m + <usize>load<i32>(l) * p, v, n); if (s > x) x = s; }
  return x;
}
// y += k * x
export function suma(y: usize, x: usize, k: f32, n: i32): void { const q = f32x4.splat(k); for (let i = 0; i < n; i += 4, y += 16, x += 16) v128.store(y, f32x4.add(v128.load(y), f32x4.mul(v128.load(x), q))); }
// Convolución 3x3 con ReLU opcional. Datos en orden alto·ancho·canal; canales de salida múltiplo de 4 (pesos: por cada celda del 3x3, cada canal de entrada, los de salida).
export function conv(x: usize, W: i32, H: i32, ci: i32, y: usize, co: i32, w: usize, b: usize, paso: i32, d: i32, k: i32, relu: i32): void {
  const w2 = (W + paso - 1) / paso, h2 = (H + paso - 1) / paso, r = k == 3 ? 1 : 0, cero = f32x4.splat(0);
  for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) {
    const o = y + <usize>((j * w2 + i) * co) * 4;
    for (let c = 0; c < co; c += 16) {
      const n = co - c; const m = <usize>c * 4;
      let a0 = v128.load(b + m), a1 = n > 4 ? v128.load(b + m, 16) : cero, a2 = n > 8 ? v128.load(b + m, 32) : cero, a3 = n > 12 ? v128.load(b + m, 48) : cero;
      for (let v = -r; v <= r; v++) { const yy = j * paso + v * d; if (yy < 0 || yy >= H) continue;
        for (let u = -r; u <= r; u++) { const xx = i * paso + u * d; if (xx < 0 || xx >= W) continue;
          let p = x + <usize>((yy * W + xx) * ci) * 4, q = w + <usize>((((v + r) * k + u + r) * ci) * co) * 4 + m; const s = <usize>co * 4;
          if (n > 12) for (let t = 0; t < ci; t++, p += 4, q += s) { const e = v128.load32_splat(p); a0 = f32x4.add(a0, f32x4.mul(e, v128.load(q))); a1 = f32x4.add(a1, f32x4.mul(e, v128.load(q, 16))); a2 = f32x4.add(a2, f32x4.mul(e, v128.load(q, 32))); a3 = f32x4.add(a3, f32x4.mul(e, v128.load(q, 48))); }
          else for (let t = 0; t < ci; t++, p += 4, q += s) { const e = v128.load32_splat(p); a0 = f32x4.add(a0, f32x4.mul(e, v128.load(q))); if (n > 4) a1 = f32x4.add(a1, f32x4.mul(e, v128.load(q, 16))); if (n > 8) a2 = f32x4.add(a2, f32x4.mul(e, v128.load(q, 32))); }
        } }
      if (relu) { a0 = f32x4.max(a0, cero); a1 = f32x4.max(a1, cero); a2 = f32x4.max(a2, cero); a3 = f32x4.max(a3, cero); }
      v128.store(o + m, a0); if (n > 4) v128.store(o + m, a1, 16); if (n > 8) v128.store(o + m, a2, 32); if (n > 12) v128.store(o + m, a3, 48);
    }
  }
}
