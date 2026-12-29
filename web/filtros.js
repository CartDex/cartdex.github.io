// Buscar y filtrar un grupo de cartas por texto, clase, color y colección. Lo usan el portafolio y los portafolios compartidos.
import { COLOR } from './simulador.js';
export const CLASE = { L: 'Líderes', C: 'Personajes', E: 'Eventos', S: 'Escenarios', D: 'DON!!' };
// x.dato(num) devuelve [colores, clase, ...] de una carta, si ya se conocen
export function crearFiltro(caja, x, alCambiar) {
  const { esc, ico } = x, E = { q: '', clase: '', color: '', set: '' }; let firma = '', abierto = false;
  const clase = c => c.tipo === 'don' ? 'D' : x.dato(c.num)?.[1] || '', colores = c => x.dato(c.num)?.[0] || '', set = c => x.codigo(c.set) || 'otras', cuantos = () => ['clase', 'color', 'set'].filter(k => E[k]).length;
  const chips = (k, l, t) => l.length ? `<div class="tipos" role="group" aria-label="${t}">${l.map(([v, n]) => `<button type="button" data-f="${k}" data-val="${v}" aria-pressed="${E[k] === v}">${k === 'color' ? `<span class="colores"><i class="c${v}"></i></span>` : ''}${n}</button>`).join('')}</div>` : '';
  const boton = () => { const b = caja.querySelector('[data-fabre]'); if (!b) return; b.setAttribute('aria-expanded', abierto); b.classList.toggle('hay', cuantos() > 0); b.querySelector('span').textContent = cuantos() ? `Filtros (${cuantos()})` : 'Filtros'; const p = caja.querySelector('.f-panel'); p.hidden = !abierto; for (const y of p.querySelectorAll('[data-f]')) y.setAttribute('aria-pressed', E[y.dataset.f] === y.dataset.val); const s = p.querySelector('select'); if (s) s.value = E.set; p.querySelector('[data-flimpia]').hidden = !activo(); };
  const activo = () => !!(E.q.trim() || cuantos());
  function pon(cartas) {
    const cl = new Set(), co = new Set(), se = new Map(); for (const c of cartas) { cl.add(clase(c)); for (const y of colores(c)) co.add(y); const s = set(c); se.set(s, s === 'otras' ? 'Promos y otras' : x.titulo(c.set)); }
    // Si lo elegido ya no está en este grupo, se quita
    if (E.clase && !cl.has(E.clase)) E.clase = ''; if (E.color && !co.has(E.color)) E.color = ''; if (E.set && !se.has(E.set)) E.set = '';
    const L = Object.entries(CLASE).filter(([k]) => cl.has(k)), K = Object.entries(COLOR).filter(([k]) => co.has(k)), S = [...se].sort(([a], [b]) => a === 'otras' ? 1 : b === 'otras' ? -1 : b.localeCompare(a, 'es', { numeric: true })), f = JSON.stringify([L, K, S]); caja.hidden = cartas.length < 2 && !activo();
    if (f !== firma) {
      firma = f; const foco = document.activeElement === caja.querySelector('input');
      caja.innerHTML = `<div class="f-fila"><label class="lupa">${ico('buscar')}<input type="search" value="${esc(E.q)}" placeholder="Buscar" aria-label="Buscar en estas cartas" autocomplete="off"></label><button type="button" data-fabre aria-expanded="false">${ico('ajustes')}<span>Filtros</span></button></div>
        <div class="f-panel" hidden>${chips('clase', L, 'Clase de carta')}${chips('color', K, 'Color')}<div class="f-fila"><select aria-label="Colección"><option value="">Todas las colecciones</option>${S.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</select><button type="button" class="llano" data-flimpia>Quitar filtros</button></div></div>`;
      if (foco) { const i = caja.querySelector('input'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    }
    boton();
  }
  let t; caja.addEventListener('input', e => { if (e.target.type !== 'search') return; clearTimeout(t); t = setTimeout(() => { E.q = e.target.value; alCambiar(); boton(); }, 150); });
  caja.addEventListener('change', e => { if (e.target.tagName !== 'SELECT') return; E.set = e.target.value; alCambiar(); boton(); });
  caja.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('fabre' in b.dataset) { abierto = !abierto; return boton(); }
    if ('flimpia' in b.dataset) limpia(); else if (b.dataset.f) E[b.dataset.f] = E[b.dataset.f] === b.dataset.val ? '' : b.dataset.val; else return; alCambiar(); boton();
  });
  function limpia() { Object.assign(E, { q: '', clase: '', color: '', set: '' }); const i = caja.querySelector('input'); if (i) i.value = ''; }
  const pasa = c => { if (!c) return !activo(); const p = x.llano(E.q).split(/\s+/).filter(Boolean); return p.every(w => c.busca.includes(w)) && (!E.clase || clase(c) === E.clase) && (!E.color || colores(c).includes(E.color)) && (!E.set || set(c) === E.set); };
  return { pon, pasa, activo, limpia: () => { limpia(); boton(); } };
}
