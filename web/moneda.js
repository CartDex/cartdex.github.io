// Precios en euros (Cardmarket) o en dólares (TCGplayer), a elegir en cada dispositivo.
// Por dentro todo va en la misma unidad, el euro. En dólares, un precio de TCGplayer se guarda dividido por K y se enseña multiplicado por K: sale el mismo.
// K no cambia nunca, para que los 10 US$ que alguien apuntó sigan siendo 10 US$; el cambio de verdad de cada día solo se usa con lo que TCGplayer no tiene.
export const K = 1.06;
const CLAVE = 'op-moneda';
const deAmerica = () => { try { return /^America\//.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return false; } };
const guardada = (() => { try { return localStorage.getItem(CLAVE); } catch { return null; } })();
export const USD = (guardada || (deAmerica() ? 'USD' : 'EUR')) === 'USD';
export const TIENDA = USD ? 'TCGplayer' : 'Cardmarket', SIGNO = USD ? 'US$' : '€', elegida = !!guardada;
export const elige = m => { localStorage.setItem(CLAVE, m === 'USD' ? 'USD' : 'EUR'); location.reload(); };
// En dólares, los números como se escriben en el país de cada uno: 1,250.50 en México, 1.250,50 en Argentina
const LOC = USD ? /^es-(?!ES)/.test(navigator.language) ? navigator.language : 'es-MX' : 'es-ES';
export const enDolares = (n, loc = LOC) => `${n < 0 ? '-' : ''}US$ ${Math.abs(n).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const eur = n => USD ? enDolares(n * K) : n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
export const enEuros = n => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
// Cantidades redondas de los presupuestos: 30 € o US$ 30
export const redonda = n => USD ? `US$ ${n}` : globalThis.document?.documentElement.lang === 'en' ? `€${n}` : `${n} €`;
// Lo que se escribe en un campo y lo que se guarda
export const alCampo = n => n == null ? '' : USD ? String(Math.round(n * K * 100) / 100) : String(Math.round(n * 100) / 100).replace('.', ',');
export const delCampo = n => USD ? n / K : n;
// Cambia los precios de Cardmarket por los de TCGplayer. Lo que no tienen (japonesas y algunas promos) se pasa a dólares con el cambio del día y queda marcado
export function aDolares(cartas, productos, u) {
  const f = u.cambio / K;
  for (const c of cartas) {
    c.enEur = c.precio; const q = u.c[c.id]; if (q) { [c.trend, c.low, c.m7, c.m30] = q.slice(0, 4).map(v => v / K); c.precio = c.trend; c.tcg = q[4]; c.junto = false; }
    else { for (const k of ['trend', 'low', 'm7', 'm30', 'precio']) c[k] *= f; c.aprox = true; }
  }
  for (const p of productos.values()) { const q = u.s[p.id]; if (q) { p.precio = q[0] / K; p.m7 = q[2] / K; p.tcg = q[4]; } else { p.precio *= f; p.m7 *= f; p.aprox = true; } }
  return f;
}
