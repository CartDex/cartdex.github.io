// Resumen semanal y calendario de lanzamientos
import { cambiosMeta } from './juego.js';
import { USD, K as FIJO } from './moneda.js';
const DIA = 864e5, hoyTxt = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const lunes = (d = new Date()) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return hoyTxt(x); };
export const faltan = (f, hoy = hoyTxt()) => Math.round((Date.parse(f) - Date.parse(hoy)) / DIA);
// cartas: Map id -> copias; precio(id) hoy; antes(id) hace una semana
export function semana(cartas, precio, antes) {
  const l = []; let ahora = 0, dif = 0, base = 0; for (const [id, n] of cartas) { const p = precio(id), q = antes(id); if (!p) continue; ahora += p * n; if (!q) continue; base += q * n; dif += (p - q) * n; if (Math.abs(p - q) >= .1) l.push({ id, n, d: (p - q) * n, pct: (p / q - 1) * 100 }); }
  l.sort((a, b) => b.d - a.d); return { ahora, dif, pct: base ? dif / base * 100 : 0, suben: l.filter(x => x.d > 0).slice(0, 5), bajan: l.filter(x => x.d < 0).reverse().slice(0, 5) };
}
export function iniciarNovedades(x) {
  const { $, esc, ico, eur, signo, signoPct, fila, carta } = x, trozo = {}, K = 'op-semana'; let idioma = null, todo = false;
  const leer = f => trozo[f] ??= fetch(`datos/${f}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
  const fecha = (f, o = { day: 'numeric', month: 'long' }) => new Date(f + 'T12:00').toLocaleDateString('es-ES', o), TIPO = { boosters: 'Sobres', decks: 'Mazos', others: 'Accesorios' };
  // Los japoneses llevan debajo el nombre en inglés, si ya se conoce
  const conNombre = (d, i) => { const l = d?.[i] || []; if (i !== 'JP') return l; const en = new Map((d.EN || []).filter(p => p.cod).map(p => [p.cod, p.nombre])); return l.map(p => ({ ...p, en: en.get(p.cod) || '' })); };
  const cuando = n => n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n > 0 ? `Faltan ${n} días` : n === -1 ? 'Salió ayer' : `Salió hace ${-n} días`;
  const lanzamiento = p => { const n = faltan(p.f); return `<li class="lanza${n >= 0 && n <= 14 ? ' pronto' : ''}"><time datetime="${p.f}"><b>${Number(p.f.slice(8))}</b>${fecha(p.f, { month: 'short' })}</time><span><b>${esc(p.nombre.replace(/^(BOOSTER PACK|EXTRA BOOSTER|PREMIUM EXTRA BOOSTER|STARTER DECK)\s*-?/i, (q, t) => ({ 'BOOSTER PACK': 'Sobre', 'EXTRA BOOSTER': 'Sobre extra', 'PREMIUM EXTRA BOOSTER': 'Sobre extra premium', 'STARTER DECK': 'Mazo de inicio' })[t.toUpperCase()] + ': ').replace(/-\s*$/, ''))}</b>${p.en ? `<small class="suave">${esc(p.en)}</small>` : ''}<small>${[p.cod, TIPO[p.tipo], cuando(n)].filter(Boolean).join(' · ')}</small></span>${/^https:\/\/[a-z.]*onepiece-cardgame\.com\//.test(p.url) ? `<a class="btn" target="_blank" rel="noopener" href="${esc(p.url)}">Ver</a>` : ''}</li>`; };
  async function calendario(c) {
    idioma ||= x.idioma(); const d = await leer('calendario'); if (!c.isConnected || x.pagina() !== 'calendario') return; const l = conNombre(d, idioma), hoy = l.filter(p => todo || p.tipo !== 'others'), prox = hoy.filter(p => faltan(p.f) >= 0), ya = hoy.filter(p => faltan(p.f) < 0 && faltan(p.f) > -75).reverse();
    c.innerHTML = `<div class="idioma"><button data-cal="EN" aria-pressed="${idioma === 'EN'}">Inglés</button><button data-cal="JP" aria-pressed="${idioma === 'JP'}">Japonés</button></div><label class="rapido"><span>Fundas, tapetes y cajas<small>Además de sobres y mazos</small></span><input type="checkbox" role="switch" data-todo${todo ? ' checked' : ''}></label>
      ${!l.length ? '<p class="suave">No se han podido leer las fechas. Prueba más tarde.</p>' : `<h2 class="sub">Próximos lanzamientos</h2><ul class="lanzas">${prox.map(lanzamiento).join('') || '<li class="suave">No hay ninguno anunciado.</li>'}</ul>${ya.length ? `<h2 class="sub">Recién salidos</h2><ul class="lanzas">${ya.map(lanzamiento).join('')}</ul>` : ''}`}
      <p class="suave">Fechas de la <a target="_blank" rel="noopener" href="https://${idioma === 'JP' ? 'www' : 'en'}.onepiece-cardgame.com/products/">web oficial</a>. Se actualizan solas cada día y pueden cambiar; en tu tienda puede llegar otro día.</p>`;
  }
  async function resumen(c) {
    if (!x.quien()) { c.innerHTML = x.muro(); return; } localStorage.setItem(K, lunes()); const [S, M, C] = await Promise.all([leer(USD ? 'semana-usd' : 'semana'), leer('meta'), leer('calendario')]); if (!c.isConnected || x.pagina() !== 'semana') return;
    const mis = x.mis(), cartas = new Map(); for (const y of mis.carteras.flatMap(k => k.cartas)) cartas.set(y.id, (cartas.get(y.id) || 0) + y.n); const s = semana(cartas, i => carta(i)?.precio || 0, i => USD ? S?.p[i] ? S.p[i] / 100 / FIJO : carta(i)?.m7 || 0 : S ? (S.p[Math.abs(i)] || 0) / 100 : carta(i)?.m7 || 0), desde = Date.now() - 7 * DIA;
    const nuevas = mis.carteras.flatMap(k => k.cartas).filter(y => y.alta >= desde), ventas = mis.ventas.filter(v => v.fecha >= desde), part = mis.partidas.filter(p => p.f >= desde), g = part.filter(p => p.g).length, m = M && cambiosMeta(M, 7), prox = conNombre(C, x.idioma()).find(p => p.tipo !== 'others' && faltan(p.f) >= 0);
    const mov = l => l.map(y => fila(carta(y.id), `${signo(y.d)}<br><small>${signoPct(y.pct)}</small>`, y.n > 1 ? `<small>${y.n} copias</small>` : '')).join(''), lid = l => l.map(y => `<li><b>${esc(x.nombre(y.k))}</b> ${y.k} <span class="${y.d < 0 ? 'baja' : 'sube'}">${y.d < 0 ? '▼' : '▲'} ${Math.abs(y.d).toLocaleString('es-ES', { maximumFractionDigits: 1 })} puntos</span></li>`).join('');
    c.innerHTML = `<div class="heroe"><span>Tu colección esta semana</span><p class="gordo">${cartas.size ? signo(s.dif) : eur(0)}</p><p>${cartas.size ? `${signoPct(s.pct)} · ahora vale ${eur(s.ahora)}` : 'Añade cartas para ver cómo cambia su valor.'}</p></div>
      ${cartas.size ? `<p class="suave">${S ? `Precio de hoy frente al del ${fecha(S.f)}` : 'Precio de hoy frente a la media de los últimos 7 días'}, con las cartas que tienes ahora.</p>` : ''}
      <div class="panel"><p class="datos"><span><b>${nuevas.reduce((t, y) => t + y.n, 0)}</b>cartas añadidas</span><span><b>${ventas.reduce((t, v) => t + v.n, 0)}</b>vendidas</span><span><b>${part.length ? `${g} de ${part.length}` : 0}</b>${part.length ? 'partidas ganadas' : 'partidas'}</span></p></div>
      <div class="dos-c"><div><h2 class="sub">Las que más suben</h2>${mov(s.suben) || '<p class="suave">Ninguna ha subido.</p>'}</div><div><h2 class="sub">Las que más bajan</h2>${mov(s.bajan) || '<p class="suave">Ninguna ha bajado.</p>'}</div></div>
      <h2 class="sub">Qué cambia en el meta</h2>${m?.lideres.length ? `<ul class="metas">${lid(m.lideres.slice(0, 3))}${lid(m.lideres.slice(3).slice(-2).filter(y => y.d < 0))}</ul><p class="suave">Uso en ${m.torneos[0]} torneos de la última semana frente a ${m.torneos[1]} de la anterior.</p>` : '<p class="suave">Esta semana no hay torneos suficientes para comparar.</p>'}
      ${prox ? `<h2 class="sub">Lo próximo en salir</h2><ul class="lanzas">${lanzamiento(prox)}</ul><button data-otra="calendario">Ver el calendario</button>` : ''}`;
  }
  $('#v-otra').addEventListener('click', e => { const i = e.target.closest('[data-cal]')?.dataset.cal; if (i) { idioma = i; calendario($('#otra').firstElementChild); } });
  $('#v-otra').addEventListener('change', e => { if ('todo' in e.target.dataset) { todo = e.target.checked; calendario($('#otra').firstElementChild); } });
  // Una vez por semana avisa de que hay resumen; la primera vez solo se apunta
  const toca = () => { const v = localStorage.getItem(K); if (!v) localStorage.setItem(K, lunes()); return !!v && v !== lunes(); };
  return { calendario, resumen, toca, visto: () => localStorage.setItem(K, lunes()) };
}
