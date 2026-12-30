// Inicio: portada, tus números y lo último que has hecho. Sin cuenta enseña lo que hay hoy en CartDex
import { tarjeta } from './misiones.js';
const DIA = 864e5, PLAZOS = [[30, '1M'], [90, '3M'], [180, '6M'], [365, '1A']];
export function iniciarPanel(x) {
  const { $, esc, ico, eur } = x, caja = $('#panel'); let plazo = 30, pedido = 0, meta = null;
  const cuando = t => { const m = Math.max(0, Math.floor((Date.now() - t) / 6e4)); return m < 1 ? 'Ahora' : m < 60 ? `Hace ${m} min` : m < 1440 ? `Hace ${Math.floor(m / 60)} h` : m < 2880 ? 'Ayer' : m < 43200 ? `Hace ${Math.floor(m / 1440)} días` : new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }); };
  const num = n => n.toLocaleString('es-ES'), cambio = (a, d) => !a || a === d ? '' : `<small class="${d < a ? 'baja' : 'sube'}">${d < a ? '↓' : '↑'} ${Math.abs((d / a - 1) * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %</small>`;
  // Línea pequeña con los puntos que haya de verdad; con menos de dos no se dibuja
  const linea = l => { if (l.length < 2 || new Set(l).size < 2) return ''; const a = Math.min(...l), b = Math.max(...l) - a, p = l.map((v, i) => `${(i / (l.length - 1) * 100).toFixed(1)},${(34 - (v - a) / b * 28).toFixed(1)}`).join(' '); return `<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,40 ${p} 100,40"/><polyline points="${p}"/></svg>`; };
  const mas = (a, d) => d <= a ? '' : `<small class="sube">+${num(d - a)} en 30 días</small>`;
  const dato = (i, t, v, extra, l, va, c = '') => `<button class="dato ${c}" ${va}><span class="d-i">${ico(i)}</span><span><small>${t}</small><b>${v}</b>${extra}</span>${l}</button>`;
  const titulo = (i, t, b = '') => `<div class="p-t">${ico(i)}<h2>${t}</h2>${b}</div>`, ver = (v, t) => `<button class="llano" data-pir="${v}">${t}${ico('ir')}</button>`;

  function heroe(dentro) {
    return `<div class="p-heroe"><p class="p-k">One Piece Card Game</p><h1>Tu colección.<br><i>Tu universo.</i></h1><p>Gestiona tus cartas, descubre su valor y construye tu colección definitiva.</p>
      <div class="p-b">${dentro ? `<button class="pri" data-pir="portafolio">${ico('coleccion')}Mis cartas</button><button data-pir="escanear">${ico('escanear')}Escanear</button>` : `<button class="pri" data-pir="escanear">${ico('escanear')}Escanear una carta</button><button data-acceso="crear">${ico('portafolio')}Crear mi cuenta</button>`}</div></div>`;
  }
  // Precios sin actualizar y cuentas que se perderían si se olvida la contraseña
  const avisos = () => { const v = x.viejos(); return (v ? `<div class="p-av" role="status"><span><b>Los precios son del ${esc(v)}</b><small>La actualización diaria va con retraso. Tus cartas están bien y los precios se pondrán al día solos.</small></span></div>` : '') + (x.sinRescate() ? `<div class="p-av"><span><b>Protege tu cuenta</b><small>Si olvidas la contraseña no podrías volver a entrar. Saca un código de recuperación: tarda 10 segundos.</small></span><div class="acc"><button class="pri" data-rescate="si">Sacar mi código</button><button data-rescate="no">Ahora no</button></div></div>` : ''); };
  const pasos = () => `<section class="p-c p-pasos">${titulo('escanear', 'Guarda tu primera carta')}<p class="suave">Elige cómo empezar. Verás al momento cuánto vale tu colección.</p><div class="p-b3"><button class="pri" data-pir="escanear">${ico('escanear')}Escanear con la cámara</button><button data-pir="buscar">${ico('buscar')}Buscar por nombre</button><label class="btn" for="de-csv">${ico('subir')}Traer una lista de otra app</label></div></section>`;
  // Cuántas había cada día del último mes, según cuándo se apuntaron
  const crece = l => { const h = Date.now() - 30 * DIA; return Array.from({ length: 11 }, (_, i) => l.reduce((s, [t, n]) => s + (t <= h + i * 3 * DIA ? n : 0), 0)); };
  function actividad(mis) {
    const l = [], cartas = mis.carteras.flatMap(c => c.cartas).filter(c => c.alta > 1e12).sort((a, b) => b.alta - a.alta);
    for (const c of cartas) { const u = l.at(-1); if (u && u.t0 - c.alta < 6e5) { u.n += c.n; u.t0 = c.alta; u.otras = 1; } else if (l.length < 8) l.push({ t: c.alta, t0: c.alta, n: c.n, c }); else break; }
    const r = l.map(y => { const c = x.carta(y.c.id); return { t: y.t, i: 'mas', k: 've', a: y.n > 1 ? `${num(y.n)} cartas añadidas` : 'Carta añadida', b: y.otras ? `${c?.nombre || y.c.nombre} y más` : [c?.nombre || y.c.nombre, c?.num].filter(Boolean).join(' · '), c, va: `data-id="${y.c.id}"` }; });
    for (const m of mis.mazos) if (m.f > 1e12) r.push({ t: m.f, i: 'mazos', k: 'na', a: 'Mazo guardado', b: m.nombre, c: x.lider(m.l), va: 'data-pir="mazos"' });
    for (const p of mis.partidas) if (p.f > 1e12) r.push({ t: p.f, i: 'combate', k: p.g ? 've' : 'ro', a: p.g ? 'Partida ganada' : 'Partida perdida', b: `Contra ${x.lider(p.r)?.nombre || p.r}`, c: x.lider(p.l), va: 'data-pir="mazos"' });
    for (const v of mis.ventas) if (v.fecha > 1e12) r.push({ t: v.fecha, i: 'venta', k: 'na', a: `Vendida por ${eur(v.precio)}`, b: v.nombre || x.carta(v.id)?.nombre || '', c: x.carta(v.id), va: 'data-pir="portafolio"' });
    return r.sort((a, b) => b.t - a.t).slice(0, 4);
  }
  const suceso = y => `<button class="p-f" ${y.va}>${x.img(y.c, 200)}<span class="p-o ${y.k}">${ico(y.i)}</span><span class="t"><b>${esc(y.a)}</b><small>${esc(y.b)}</small></span><small>${cuando(y.t)}</small></button>`;
  function valor(mis) {
    const h = Object.entries(mis.hist).sort(([a], [b]) => a < b ? -1 : 1), l = h.filter(([f]) => Date.parse(f) >= Date.now() - (plazo + 1) * DIA), v = x.total();
    return `<section class="p-c p-v">${titulo('grafica', 'Valor de tu colección')}<p class="p-n">${eur(v)} ${l.length > 1 ? cambio(l[0][1], v) : ''}</p>${l.length > 1 ? x.curva(l) : '<p class="suave p-vacia">La línea empieza a verse mañana: el valor se apunta una vez al día.</p>'}<div class="idioma p-p">${PLAZOS.map(([d, t]) => `<button data-plazo="${d}" aria-pressed="${d === plazo}">${t}</button>`).join('')}</div></section>`;
  }
  const mazo = (m, sub, boton) => { const c = x.lider(m.l); return `<button class="p-m" data-pir="mazos">${c ? `<img src="${esc(x.foto(c, 400))}" alt="" loading="lazy">` : ''}<span><b>${esc(m.nombre || c?.nombre || m.l)}</b><small>${sub}</small></span></button><button class="pri p-g" data-pir="mazos">${boton}${ico('ir')}</button>`; };
  const zonas = () => `<div class="p-z"><button data-zona="combate"><span class="p-o na">${ico('combate')}</span><span><b>Combate</b><small>Juega contra la IA o contra un amigo</small></span>${ico('ir')}</button><button data-zona="sobres"><span class="p-o mo">${ico('sobre')}</span><span><b>Simulador de sobres</b><small>2 sobres gratis al día y una caja a la semana</small></span>${ico('ir')}</button><button data-pir="sellado"><span class="p-o ve">${ico('caja')}</span><span><b>Producto sellado</b><small>Precios de cajas, sobres y mazos</small></span>${ico('ir')}</button></div>`;

  function pintar() {
    if ($('#v-inicio').hidden) return; const cartas = x.cartas(); if (!cartas.length) return;
    const mis = x.mis();
    if (x.dentro()) {
      const todas = mis.carteras.flatMap(c => c.cartas), n = todas.reduce((s, c) => s + c.n, 0), unicas = new Map(); for (const c of todas) unicas.set(c.id, Math.min(unicas.get(c.id) ?? Infinity, c.alta || 0));
      const t = crece(todas.map(c => [c.alta || 0, c.n])), u = crece([...unicas.values()].map(a => [a, 1])), d = crece(mis.mazos.map(m => [m.f || 0, 1])), h = Object.entries(mis.hist).sort(([a], [b]) => a < b ? -1 : 1).slice(-30).map(y => y[1]), act = actividad(mis), m = [...mis.mazos].sort((a, b) => b.f - a.f)[0], total = x.total();
      caja.innerHTML = heroe(true) + avisos() + (n ? '' : pasos()) + `<div class="p-d">${dato('mazos', 'Todas tus cartas', num(n), mas(t[0], n), linea(t), 'data-pir="portafolio"')}${dato('portafolio', 'Valor de tu colección', eur(total), cambio(h[0], total), linea(h), 'data-pir="portafolio"')}${dato('combate', 'Tus mazos', num(mis.mazos.length), mas(d[0], mis.mazos.length), linea(d), 'data-pir="mazos"', 'mo')}${dato('estrella', 'Cartas únicas', num(unicas.size), mas(u[0], unicas.size), linea(u), 'data-pir="coleccion"')}</div>${tarjeta({ esc, ico, mis })}
        <div class="p-r"><section class="p-c">${titulo('reloj', 'Actividad reciente', act.length ? ver('portafolio', 'Ver todo') : '')}${act.map(suceso).join('') || `<div class="p-vacia"><p class="suave">Aquí saldrá lo último que añadas, juegues o vendas.</p><button data-pir="escanear">${ico('escanear')}Escanear una carta</button></div>`}</section>
        <section class="p-c">${titulo('mazos', 'Tus mazos', m ? ver('mazos', 'Ver todos') : '')}${m ? mazo(m, `${num(m.c.reduce((s, c) => s + c[1], 0))} cartas`, 'Gestionar mazos') : `<div class="p-vacia"><p class="suave">Aún no tienes mazos. Copia uno que gane torneos o monta el tuyo.</p><button data-pir="mazos">${ico('mazos')}Ver mazos</button></div>`}</section>${valor(mis)}</div>` + zonas();
    } else {
      const con = cartas.filter(c => c.precio), sets = new Set(cartas.map(c => c.set)).size, sube = con.filter(c => c.idioma === 'EN' && c.seguro && c.img && c.precio >= 3 && x.pct(c) != null && x.pct(c) < 60).sort((a, b) => x.pct(b) - x.pct(a)).slice(0, 4), m = meta?.mazos?.[0];
      caja.innerHTML = heroe(false) + avisos() + `<div class="p-d">${dato('mazos', 'Cartas con precio', num(con.length), '', '', 'data-pir="buscar"')}${dato('coleccion', 'Colecciones', num(sets), '', '', 'data-pir="coleccion"')}${dato('combate', 'Mazos de torneo', meta ? num(meta.mazos.reduce((s, y) => s + y.n, 0)) : '…', '', '', 'data-pir="mazos"', 'mo')}${dato('estrella', 'Precio de CartDex', 'Gratis', '', '', 'data-acceso')}</div>
        <div class="p-r dos-p"><section class="p-c">${titulo('grafica', 'Lo que más sube esta semana', ver('buscar', 'Buscar'))}${sube.map(c => `<button class="p-f" data-id="${c.id}">${x.img(c, 200)}<span class="t"><b>${esc(c.nombre)}</b><small>${c.num}</small></span><span class="p-e"><b>${eur(c.precio)}</b><small>${x.signoPct(x.pct(c))}</small></span></button>`).join('')}</section>
        <section class="p-c">${titulo('mazos', 'El mazo más usado', ver('mazos', 'Ver todos'))}${m ? mazo({ l: m.l }, 'En los torneos de estas semanas', 'Ver mazos de torneo') : '<p class="suave p-vacia">Cargando…</p>'}</section></div>` + zonas();
      if (!pedido) { pedido = 1; x.meta().then(d => { meta = d?.meta || null; pintar(); }).catch(() => { pedido = 0; }); }
    }
  }
  caja.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const { pir, zona, id, rescate } = b.dataset; if (rescate) return x.rescate(rescate === 'si');
    if (b.dataset.plazo) { plazo = Number(b.dataset.plazo); pintar(); return caja.querySelector(`[data-plazo="${plazo}"]`)?.focus({ preventScroll: true }); }
    if (pir) return x.irA(pir); if (zona) return x.zona(zona); if (id) x.abrir(Number(id));
  });
  return { pintar };
}
