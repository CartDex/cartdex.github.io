// Objetivos: colecciones que quieres completar, cuánto te cuesta lo que falta y qué cartas salen más a cuenta
import { TIENDA, redonda, delCampo } from './moneda.js';
const MAX = 20, PRESUS = [5, 10, 20, 50];
export const leerMetas = l => [...new Set((Array.isArray(l) ? l : []).filter(x => typeof x === 'string' && /^[bt]:./.test(x) && x.length < 120))].slice(0, MAX);
// grupos: cada carta con sus versiones. Lo que falta va de más barato a más caro, y lo que no tiene precio al final
export function plan(grupos, tengo, tope = Infinity) {
  const faltan = grupos.filter(g => !g.some(c => tengo.has(c.id))).map(g => [...g].sort((a, b) => (a.precio || 1e9) - (b.precio || 1e9))[0]), con = faltan.filter(c => c.precio).sort((a, b) => a.precio - b.precio), sin = faltan.filter(c => !c.precio);
  let s = 0; const caben = []; for (const c of con) { if (s + c.precio > tope + .001) break; s += c.precio; caben.push(c); }
  return { total: grupos.length, tiene: grupos.length - faltan.length, faltan: [...con, ...sin], coste: con.reduce((t, c) => t + c.precio, 0), sin: sin.length, caben, gasto: s };
}
export function iniciarMetas(x) {
  const { $, esc, ico, eur, fila, barra, guardar } = x; let abierto = '', tope = 10, todas = false;
  const de = n => x.mis().metas.find(m => m.slice(2) === n), grupos = (a, m) => m[0] === 't' ? [...a.base, ...a.esp] : a.base;
  function poner(n) {
    if (!x.quien()) return x.pedirCuenta(); const mis = x.mis(); if (de(n)) return ver(n); if (mis.metas.length >= MAX) return x.avisar(`Como mucho puedes tener ${MAX} objetivos`);
    mis.metas = [...mis.metas, 'b:' + n]; guardar('Objetivo añadido'); ver(n);
  }
  function ver(n) { abierto = n; todas = false; x.abrir(); }
  function pintar() {
    const c = $('#otra').firstElementChild; if (!c || x.pagina() !== 'objetivos') return; if (!x.quien()) { c.innerHTML = x.muro(); return; }
    const l = x.albumes(), tengo = x.poseidas(), metas = x.mis().metas.map(m => [m, l.find(a => a.nombre === m.slice(2))]).filter(m => m[1]), m = metas.find(y => y[1].nombre === abierto); c.className = 'metas';
    if (!m) {
      const ps = metas.map(([k, a]) => [a, plan(grupos(a, k), tengo)]).sort((a, b) => b[1].tiene / b[1].total - a[1].tiene / a[1].total);
      c.innerHTML = `<p class="suave">Elige qué colecciones quieres completar y verás cuánto te cuesta lo que falta, empezando por lo más barato.</p>${ps.map(([a, p]) => `<button class="meta" data-meta-ver="${esc(a.nombre)}"><b>${esc(a.titulo)}</b><span><b>${p.tiene}</b> / ${p.total}</span>${barra(p.tiene, p.total)}<small>${p.faltan.length ? `Te faltan ${p.faltan.length} · unos ${eur(p.coste)}` : '¡Completa!'}</small></button>`).join('')}
        <label class="meta-n">Añadir un objetivo<select data-meta-nueva><option value="">Elige una colección…</option>${l.filter(a => a.base.length && !de(a.nombre)).map(a => `<option value="${esc(a.nombre)}">${esc(a.titulo)}</option>`).join('')}</select></label>`; return;
    }
    const [k, a] = m, p = plan(grupos(a, k), tengo, delCampo(tope)), ven = todas ? p.faltan : p.faltan.slice(0, 30), pct = t => Math.floor(t / p.total * 100);
    c.innerHTML = `<div class="arch-cab"><div><h2>${esc(a.titulo)}</h2><small class="suave">${p.tiene} de ${p.total} cartas · ${pct(p.tiene)} %</small></div><button data-meta-todos>Todos</button></div>${barra(p.tiene, p.total)}
      ${a.esp.length ? `<label class="rapido"><span>Incluir las especiales<small>Alt Art, SP, Manga y otras: suelen ser las más caras</small></span><input type="checkbox" role="switch" data-meta-esp${k[0] === 't' ? ' checked' : ''}></label>` : ''}
      ${p.faltan.length ? `<div class="meta-caja"><span>Completarla cuesta unos</span><p class="gordo">${eur(p.coste)}</p>${p.sin ? `<small>Sin contar ${p.sin === 1 ? 'una carta que no tiene' : `${p.sin} cartas que no tienen`} precio</small>` : ''}</div>
      <h2 class="sub">¿Cuánto quieres gastar?</h2><div class="idioma">${PRESUS.map(e => `<button data-meta-tope="${e}" aria-pressed="${tope === e}">${redonda(e)}</button>`).join('')}</div>
      <p>${p.caben.length ? `Con ${eur(p.gasto)} consigues <b>${p.caben.length === 1 ? 'una carta' : `${p.caben.length} cartas`}</b> y llegas al <b>${pct(p.tiene + p.caben.length)} %</b>.` : 'Con eso no llega para ninguna de las que faltan.'}</p><p class="suave">Es una estimación con los precios de hoy en ${TIENDA}, sin gastos de envío.</p>
      <div class="acc varias">${p.caben.length ? `<button class="pri" data-meta-cm="caben">${ico('compartir')}Copiar esas para ${TIENDA}</button>` : ''}<button data-meta-cm="todas">Copiar todas las que faltan</button></div>
      <h2 class="sub">Lo que te falta, de más barato a más caro</h2><div class="meta-l">${ven.map((c, i) => fila(c, c.precio ? eur(c.precio) : 'Sin precio', i < p.caben.length ? '<small class="cabe">Entra en tu presupuesto</small>' : '')).join('')}</div>${ven.length < p.faltan.length ? `<div class="acc"><button data-meta-mas>Ver las ${p.faltan.length}</button></div>` : ''}` : '<p class="meta-caja"><b>¡La tienes completa!</b></p>'}
      <div class="acc"><button data-meta-quitar>Quitar este objetivo</button></div>`;
  }
  $('#otra').addEventListener('click', e => {
    const b = e.target.closest('button'), d = b?.dataset; if (!d || x.pagina() !== 'objetivos') return; const mis = x.mis();
    if ('metaVer' in d) { ver(d.metaVer); scrollTo(0, 0); } else if ('metaTodos' in d) { abierto = ''; pintar(); } else if ('metaTope' in d) { tope = Number(d.metaTope); pintar(); } else if ('metaMas' in d) { todas = true; pintar(); }
    else if ('metaQuitar' in d) { mis.metas = mis.metas.filter(m => m.slice(2) !== abierto); abierto = ''; guardar('Objetivo quitado'); pintar(); }
    else if ('metaCm' in d) { const m = de(abierto), a = x.albumes().find(y => y.nombre === abierto), p = plan(grupos(a, m), x.poseidas(), delCampo(tope)); x.paraCardmarket((d.metaCm === 'caben' ? p.caben : p.faltan).map(c => [1, c.id]), { versiones: m[0] === 't' }); }
  });
  $('#otra').addEventListener('change', e => {
    if (x.pagina() !== 'objetivos') return; const t = e.target, mis = x.mis();
    if ('metaNueva' in t.dataset && t.value) poner(t.value); else if ('metaEsp' in t.dataset) { mis.metas = mis.metas.map(m => m.slice(2) === abierto ? (t.checked ? 't:' : 'b:') + abierto : m); guardar(); pintar(); }
  });
  return { pintar, poner, es: n => !!de(n), inicio: () => { abierto = ''; } };
}
