// Pantallas de Mazos que no son el editor: qué me compro, qué cambia, cruces, probabilidades, diario y lectura de un mazo desde una foto
import { comprar, salir, cuentas, cambiosMeta, rivales, retrato } from './juego.js';
import { contar, ideal, liderVale, textoMazo } from './simulador.js';
import { USD, TIENDA, SIGNO, redonda, delCampo } from './moneda.js';

export function iniciarExtras(x) {
  const { a, est, dec, plural, dia, nombre, muestra, barata, coste, rejilla, portada, puntos, pinta } = x, { $, eur, esc, ico, img, pulsa, barra, avisar, guardar, ficha, mostrar, comunes } = a, D = () => x.D();
  Object.assign(est, { bolsa: Math.max(0, Math.min(5000, Number(localStorage.getItem('op-bolsa') ?? 20) || 0)), compra: null, turno: 3, primero: true, rivalVer: null });
  let M = null, pidiendo = null;
  const conMeta = () => { if (!M && !pidiendo) pidiendo = fetch('datos/meta.json').then(r => r.ok ? r.json() : Promise.reject()).then(d => { M = d; }, () => { M = { t: {}, cruces: {}, fallo: true }; }).then(pinta); return M; };
  const cromo = (n, pie = '', cual = '') => { const c = muestra(n); return `<button ${c ? `data-id="${c.id}"` : 'disabled'} class="${cual}" aria-label="${esc(nombre(n))}"><span class="cromo">${c ? img(c, 200) : `<span class="vacia">${n}</span>`}</span>${pie}</button>`; };
  const pct = (g, n) => n ? `<b class="${g / n >= .5 ? 'sube' : 'baja'}">${dec(g / n * 100)} %</b>` : '<b class="suave">–</b>';
  const mini = l => { const c = muestra(l); return `<span class="cara">${c ? img(c, 200) : ''}</span>`; };

  /* ---------- Qué me compro ---------- */
  let cuenta = null;
  function vistaCompras(tengo) {
    const h = JSON.stringify([est.bolsa, est.estandar, a.idioma(), [...tengo]]); if (cuenta?.h !== h) cuenta = { h, r: comprar(D(), { tengo, bolsa: delCampo(est.bolsa), precio: barata, estandar: est.estandar }) };
    const r = cuenta.r, m = est.compra && r.mazos.find(y => y.lider === est.compra);
    if (m) { x.actual({ l: m.lider, c: [...m.mazo], nombre: `${nombre(m.lider)} meta`, faltan: m.compra.map(([c, k]) => [c, k]) });
      return `${portada(m.lider, '', `<p class="cuenta"><span>De <b>${m.ya}</b> a <b>${m.n}</b> de 50</span><span>${eur(m.total)}</span></p>${barra(m.n, 50)}`)}
        <p class="suave">Con ${redonda(est.bolsa)}, comprando primero lo más barato que te falta del mazo promedio de este líder.${m.entero != null ? ` Tenerlo entero cuesta unos ${eur(m.entero)}.` : ''}</p>
        ${m.compra.length ? `<h3>Compra estas <small>${plural(m.compra.reduce((s, c) => s + c[1], 0), 'carta')} · ${eur(m.total)}</small></h3>${rejilla(m.compra.map(([c, k]) => [c, k]), new Map())}<div class="acc varias"><button class="pri" data-deseos>${ico('corazon')}A mi lista de deseos</button><button data-guardar>Guardar el mazo</button></div>` : `<p class="suave">${m.n === 50 ? '¡Ya lo tienes entero!' : 'Con ese dinero no llega para ninguna de las que faltan.'}</p>`}
        <button class="opc" data-montar="${m.lider}">${ico('mazos')}<span>Ver este mazo con mis cartas</span></button>`; }
    const l = r.mazos.filter(y => y.compra.length || y.n === 50).slice(0, 8);
    return `<form class="bolsa" data-bolsa><label>¿Cuánto quieres gastar?<span><input name="n" inputmode="decimal" value="${String(est.bolsa).replace('.', ',')}" aria-label="Presupuesto"> ${SIGNO}</span></label><button>Calcular</button></form>
      <div class="tipos">${[5, 10, 20, 50, 100].map(n => `<button data-euros="${n}" aria-pressed="${est.bolsa === n}">${redonda(n)}</button>`).join('')}</div>
      <h3>Mazos que puedes acercar más</h3><p class="suave">Cuántas de sus 50 cartas tendrías gastando ese dinero solo en ese mazo. Los más jugados salen antes.</p>
      <div class="hojas">${l.map(y => `<button class="carta mazo" data-compra="${y.lider}">${mini(y.lider)}<span class="t"><b>${esc(nombre(y.lider))}</b><small>${puntos(y.lider)}${y.lider}${y.uso ? ` · ${dec(y.uso * 100, 1)} % de uso` : ''}</small><small>Tienes ${y.ya} → <b class="sube">${y.n} de 50</b></small>${barra(y.n, 50)}</span><span class="p">${y.total ? eur(y.total) : 'Ya está'}</span></button>`).join('') || '<p class="suave">Con ese dinero no llega para ningún mazo. Prueba con algo más.</p>'}</div>
      <h3>Cartas que sirven para varios mazos</h3>${r.varias.length ? `<p class="suave">Si no te decides: ${eur(r.gasto)} en cartas que usan al menos dos de los 12 mazos más jugados.</p><div class="rejilla mano edita">${r.varias.slice(0, 18).map(y => `<div>${cromo(y.c)}<b>${esc(nombre(y.c))}</b><small>Compra ${y.k} · ${eur(y.k * y.p)}</small><small title="${esc(y.en.map(nombre).join(', '))}">En ${y.en.length} mazos: ${esc(y.en.slice(0, 3).map(nombre).join(', '))}</small></div>`).join('')}</div>` : '<p class="suave">Con ese dinero no hay ninguna que te falte.</p>'}
      <p class="suave">Precio de la versión más barata en ${TIENDA}, sin gastos de envío. Conviene pedir varias al mismo vendedor.</p>`;
  }

  /* ---------- Qué cambia en el meta ---------- */
  function vistaCambios() {
    const m = conMeta(); if (!m) return '<p class="suave">Cargando…</p>'; if (m.fallo) return '<p class="suave">No se ha podido cargar. Comprueba la conexión.</p>';
    const c = cambiosMeta(m); if (!c) return '<p class="suave">Acaba de empezar un formato nuevo y todavía no hay con qué comparar. Vuelve en unos días.</p>';
    const fila = y => `<button class="carta mazo" data-lider="${y.k}">${mini(y.k)}<span class="t"><b>${esc(nombre(y.k))}</b><small>${puntos(y.k)}${y.k}</small><small>${dec(y.antes, 1)} % → <b>${dec(y.ahora, 1)} %</b> de los mazos</small></span><span class="p ${y.d > 0 ? 'sube' : 'baja'}">${y.d > 0 ? '▲' : '▼'} ${dec(Math.abs(y.d), 1)}</span></button>`;
    const bien = c.lideres.filter(y => y.d > 0 && D().cartas[y.k]).slice(0, 6), mal = c.lideres.filter(y => y.d < 0 && D().cartas[y.k]).reverse().slice(0, 6).sort((p, q) => p.d - q.d), cs = c.cartas.filter(y => D().cartas[y.k]), pie = y => `<b>${y.d > 0 ? '+' : '−'}${dec(Math.abs(y.d))}</b><small>${dec(y.ahora)} % ahora</small>`;
    return `<p class="suave">Las dos últimas semanas (${plural(c.torneos[0], 'torneo')}, hasta el ${dia(c.hasta)}) frente a las dos anteriores (${plural(c.torneos[1], 'torneo')}). Se actualiza solo cada día.</p>
      <div class="dobles"><section><h3 class="sube">Suben</h3>${bien.map(fila).join('') || '<p class="suave">Ninguno.</p>'}</section><section><h3 class="baja">Bajan</h3>${mal.map(fila).join('') || '<p class="suave">Ninguno.</p>'}</section></div>
      ${cs.length ? `<h3>Cartas</h3><p class="suave">Qué parte de los mazos las lleva. Solo ${plural(c.conListas[0] + c.conListas[1], 'torneo')} publicaron las listas, así que es orientativo; se compara con el ${dia(c.antes)} y antes.</p><div class="paneles"><section class="bien"><h4>Se juegan más</h4><div>${cs.filter(y => y.d > 0).slice(0, 8).map(y => cromo(y.k, pie(y))).join('')}</div></section><section class="mal"><h4>Se juegan menos</h4><div>${cs.filter(y => y.d < 0).slice(-8).reverse().map(y => cromo(y.k, pie(y))).join('')}</div></section></div>` : ''}`;
  }

  /* ---------- Cruces ---------- */
  function cruces(l) {
    const m = conMeta(); if (!m) return '<h3>Contra quién gana</h3><p class="suave">Cargando…</p>'; if (m.fallo) return '';
    const r = rivales(m, D(), l), con = r.filter(y => y.n), mio = a.mis().partidas.filter(p => p.l === l && !esIA(p)); if (!con.length && !mio.length) return '<h3>Contra quién gana</h3><p class="suave">Este líder no ha jugado contra los más usados en los torneos de este formato.</p>';
    return `<h3>Contra quién gana</h3><p class="suave">Partidas reales de torneo contra los líderes más jugados. Toca uno para ver cómo jugarle.</p><div class="panel cruces">${r.map(y => {
      const p = mio.filter(q => q.r === y.l), abierto = est.rivalVer === y.l, t = abierto && retrato(D(), y.l);
      return `<button data-rivalver="${y.l}" aria-expanded="${abierto}">${mini(y.l)}<span><b>${esc(nombre(y.l))}</b><small>${y.l} · ${dec(y.uso, 1)} % de uso${p.length ? ` · tú ${p.filter(q => q.g).length} de ${p.length}` : ''}</small></span><span class="der">${pct(y.g, y.n)}<small>${y.n ? `${plural(y.n, 'partida')}${y.n < 20 ? ', pocas' : ''}` : 'sin datos'}</small></span></button>${t ? `<div class="consejo"><ul class="avisos">${t.f.map(z => `<li>${z}</li>`).join('')}</ul><p class="suave">Sus cartas más grandes:</p><div class="cinco-r">${t.clave.map(n => cromo(n)).join('')}</div></div>` : ''}`; }).join('')}</div>`;
  }

  /* ---------- Probabilidades ---------- */
  function proba(lista) {
    const n = contar(new Map(lista)); if (n < 10) return ''; const R = D().cartas, p = k => salir(n, k, est.turno, est.primero), pc = v => v < 1 && v > .995 ? '>99 %' : `${dec(v * 100)} %`;
    const g = [['Counter 2000', c => c[4] === 2], ['Personaje de coste 1 a 3', c => c[1] === 'C' && c[2] <= 3], ['Que bloquea', c => c[7].includes('b')], ['Que busca en el mazo', c => c[7].includes('m')], ['Coste 7 o más', c => c[2] >= 7]].map(([t, f]) => [t, lista.reduce((s, [q, k]) => s + (R[q] && f(R[q]) ? k : 0), 0)]).filter(y => y[1]);
    const tr = (t, k) => { const v = p(k); return `<tr><th scope="row">${t} <small>×${k}</small></th><td>${pc(v.mano)}</td><td>${pc(v.mulligan)}</td><td>${pc(v.ambos)}</td></tr>`; };
    return `<h3>Probabilidades</h3><div class="panel proba"><div class="linea"><span>Empiezas tú</span>${pulsa('primero', [['1', 'Sí'], ['0', 'No']], est.primero ? '1' : '0')}</div><div class="linea"><span>Hasta tu turno</span>${pulsa('turno', [1, 2, 3, 4, 5, 6].map(t => [String(t), String(t)]), String(est.turno))}</div>
      <table><thead><tr><td>Que te salga al menos una</td><th scope="col">Mano inicial</th><th scope="col">Con mulligan</th><th scope="col">Turno ${est.turno}</th></tr></thead><tbody>${g.map(([t, k]) => tr(t, k)).join('')}</tbody><tbody>${[...lista].sort((y, z) => z[1] - y[1] || (R[y[0]]?.[2] || 0) - (R[z[0]]?.[2] || 0)).map(([q, k]) => tr(esc(nombre(q)), k)).join('')}</tbody></table>
      <p class="suave">«Con mulligan» es si cambias la mano cuando no te sale. La última columna lo incluye. No cuenta las cartas que robas o buscas con efectos, ni las vidas.</p></div>`;
  }

  /* ---------- Diario ---------- */
  const esIA = p => !!p.o && p.o !== 'p';
  function vistaDiario() {
    const todas = [...a.mis().partidas].sort((p, q) => q.f - p.f), F = { t: ['Todas', () => true], p: ['Con personas', p => !esIA(p)], ia: ['Contra la IA', esIA] }, fil = F[est.conQuien] && todas.some(F[est.conQuien][1]) ? est.conQuien : 't', l = todas.filter(F[fil][1]), hayIA = todas.some(esIA), c = cuentas(l), cel = (t, y) => `<span>${pct(y.g, y.n)}${t}<small>${y.g} de ${y.n}</small></span>`;
    const tabla = (t, f, quien) => `<section><h3>${t}</h3><div class="panel cruces">${f.slice(0, 12).map(([k, y, ps]) => { const [li, no] = quien(k, ps); return `<div>${mini(li)}<span><b>${esc(no)}</b><small>${li}</small></span><span class="der">${pct(y.g, y.n)}<small>${y.g} de ${y.n}</small></span></div>`; }).join('')}</div></section>`;
    const mz = new Map(a.mis().mazos.map(m => [m.m, m.nombre]));
    return `<div class="acc"><button class="pri" data-partida>${ico('mas')}Apuntar partida de fuera</button></div><p class="suave">Las que juegas en Combate se guardan solas. Apunta aquí las de la tienda, torneos u otros simuladores.</p>${hayIA ? `<div class="tipos">${Object.entries(F).filter(([, [, f]]) => todas.some(f)).map(([k, [t]]) => `<button data-conquien="${k}" aria-pressed="${k === fil}">${t}</button>`).join('')}</div>` : ''}${l.length ? `<div class="panel"><p class="datos">${cel('en total', c.todo)}${cel('empezando', c.primero)}${cel('segundo', c.segundo)}</p></div>
      <div class="dobles">${tabla('Con cada mazo', c.mazos, (k, ps) => [ps[0].l, mz.get(k) || ps[0].nombre || nombre(ps[0].l)])}${tabla('Contra cada rival', c.rivales, k => [k, nombre(k)])}</div>${l.length < 20 ? '<p class="suave">Con menos de 20 partidas el porcentaje cambia mucho de una a otra.</p>' : ''}
      <h3>Partidas <small>${l.length}</small></h3><div class="panel cruces">${l.slice(0, est.todasP ? 9999 : 15).map(p => `<div>${mini(p.r)}<span><b><span class="${p.g ? 'sube' : 'baja'}">${p.g ? 'Ganada' : 'Perdida'}</span> contra ${esc(nombre(p.r))}</b><small>${esc(mz.get(p.m) || p.nombre || nombre(p.l))} · ${new Date(p.f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}${p.p ? ` · ${p.p === 1 ? 'empezando' : 'segundo'}` : ''}${p.o ? ` · ${{ p: 'partida privada', f: 'IA fácil', n: 'IA normal', d: 'IA difícil' }[p.o]}` : ''}</small>${p.nota ? `<small>${esc(p.nota)}</small>` : ''}</span><button class="llano" data-borrap="${p.v}" aria-label="Borrar esta partida">${ico('cerrar')}</button></div>`).join('')}</div>${l.length > 15 && !est.todasP ? '<div class="acc"><button data-todasp>Ver todas</button></div>' : ''}` : '<p class="suave">Las partidas de Combate se apuntan solas. Añade también las que juegues en mesa y verás con qué mazo ganas más, contra quién pierdes y si te va mejor empezando.</p>'}`;
  }
  function formPartida() {
    const mis = a.mis(), ult = [...mis.partidas].sort((p, q) => q.f - p.f)[0], R = D().cartas, lid = [...new Set([...(D().meta?.mazos || []).map(m => m.l), ...Object.keys(R).filter(n => R[n][1] === 'L')])].filter(n => R[n] && muestra(n)), op = (l, s) => l.map(([v, t]) => `<option value="${esc(v)}" ${v === s ? 'selected' : ''}>${esc(t)}</option>`).join('');
    ficha.innerHTML = `${x.cab('Apuntar partida')}<form><div class="campos una"><label>Tu mazo<select name="m">${mis.mazos.length ? `<optgroup label="Mis mazos">${op(mis.mazos.map(m => ['m' + m.m, m.nombre]), ult ? 'm' + ult.m : 'm' + (est.guardado || mis.mazos.at(-1).m))}</optgroup>` : ''}<optgroup label="Otro líder">${op(lid.map(n => ['l' + n, `${nombre(n)} ${n}`]), ult && !mis.mazos.some(m => m.m === ult.m) ? 'l' + ult.l : '')}</optgroup></select></label>
      <label>Líder rival<select name="r" required><option value="">Elige…</option>${op(lid.map(n => [n, `${nombre(n)} ${n}`]))}</select></label></div>
      <fieldset class="elige"><legend>¿Quién empezó?</legend>${[['1', 'Yo'], ['2', 'El rival'], ['0', 'No me acuerdo']].map(([v, t], i) => `<label><input type="radio" name="p" value="${v}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</fieldset>
      <div class="campos una"><label>Nota (opcional)<input name="nota" maxlength="200" autocomplete="off" placeholder="Qué falló, qué carta fue clave…"></label></div>
      <div class="acc"><button class="pri" value="1">La gané</button><button value="0">La perdí</button></div></form>`;
    ficha.onclick = comunes; ficha.querySelector('form').onsubmit = e => {
      e.preventDefault(); const f = e.target, v = f.m.value, m = v[0] === 'm' && mis.mazos.find(z => z.m === v.slice(1)), g = e.submitter?.value === '1' ? 1 : 0;
      a.mis().partidas.push({ v: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), m: m ? m.m : 'l' + v.slice(1).toLowerCase().replace(/\W/g, ''), l: m ? m.l : v.slice(1), nombre: m ? m.nombre : nombre(v.slice(1)), r: f.r.value, p: Number(f.p.value), g, f: Date.now(), nota: f.nota.value.trim() });
      ficha.close(); guardar(g ? 'Victoria apuntada' : 'Derrota apuntada');
    };
    mostrar();
  }

  /* ---------- Un mazo entero desde una foto ---------- */
  let catalogo = null;
  async function formFoto(archivo) {
    ficha.innerHTML = `${x.cab('Leer un mazo de una foto')}<p id="fo-estado" role="status">Abriendo la imagen…</p>`; ficha.onclick = comunes; mostrar(); const di = t => { const p = $('#fo-estado'); if (p) p.innerHTML = t; };
    let V, im, lienzo;
    try {
      const [mod, h, b] = await Promise.all([import('./vision.js'), catalogo ? null : fetch('datos/huellas.json').then(r => r.ok ? r.json() : Promise.reject(new Error('huellas'))), createImageBitmap(archivo)]); V = mod;
      if (h) { for (const n in h) if (!D().cartas[n]) delete h[n]; catalogo = V.preparar(h); }
      const e = Math.min(1, 2400 / Math.max(b.width, b.height)); lienzo = document.createElement('canvas'); lienzo.width = Math.round(b.width * e); lienzo.height = Math.round(b.height * e); const g = lienzo.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, lienzo.width, lienzo.height); im = g.getImageData(0, 0, lienzo.width, lienzo.height);
    } catch (err) { console.warn(err); return di('No se ha podido abrir. Comprueba la conexión y que sea una foto o captura.'); }
    const bloques = V.buscarCartas(im); if (bloques.length && bloques.some(b => b.length >= 4)) return elegirBloque(bloques.filter(b => b.length >= 4));
    return aMano('No encuentro yo solo las cartas.');
    function elegirBloque(bs) {
      if (bs.length === 1) return leer(bs[0]);
      ficha.innerHTML = `${x.cab('¿Qué mazo es?')}<p class="suave">Hay ${bs.length} grupos de cartas en la imagen.</p>${bs.map((b, i) => `<button class="opc trozo" data-b="${i}"><canvas></canvas><span>Grupo ${i + 1} · ${plural(b.length, 'carta distinta', 'cartas distintas')}</span></button>`).join('')}<div class="acc"><button data-mano>Marcarlo a mano</button></div>`;
      ficha.querySelectorAll('canvas').forEach((c, i) => { const r = caja(bs[i]); c.width = 600; c.height = Math.max(20, Math.round(600 * r.h / r.w)); c.getContext('2d').drawImage(lienzo, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height); });
      ficha.onclick = e => { const b = e.target.closest('[data-b]'); if (b) return leer(bs[b.dataset.b]); if (e.target.closest('[data-mano]')) return aMano(''); comunes(e); };
    }
    function caja(b) { const x0 = Math.min(...b.map(r => r.x)), y0 = Math.min(...b.map(r => r.y)); return { x: x0, y: y0, w: Math.max(...b.map(r => r.x + r.w)) - x0, h: Math.max(...b.map(r => r.y + r.h)) - y0 }; }
    // Dos toques: esquina de la primera carta y esquina contraria de la última
    function aMano(porque) {
      let p = []; ficha.innerHTML = `${x.cab('Marca las cartas')}<p class="suave">${porque} Toca la <b>esquina de arriba a la izquierda</b> de la primera carta y luego la <b>de abajo a la derecha</b> de la última. Las cartas tienen que estar en filas rectas.</p><canvas class="marcar"></canvas><form><div class="campos"><label>Cartas por fila<input name="c" type="number" min="1" max="25" value="10" required></label><label>Filas<input name="f" type="number" min="1" max="15" value="1" required></label></div><p id="fo-estado" class="suave" role="status"></p><div class="acc"><button class="pri">Leer</button></div></form>`;
      const c = ficha.querySelector('canvas'), f = ficha.querySelector('form'), g = c.getContext('2d'); c.width = im.width; c.height = im.height;
      const zona = () => p.length === 2 ? { x: Math.min(p[0][0], p[1][0]), y: Math.min(p[0][1], p[1][1]), w: Math.abs(p[0][0] - p[1][0]), h: Math.abs(p[0][1] - p[1][1]) } : null;
      const pinta2 = () => { g.drawImage(lienzo, 0, 0); g.lineWidth = Math.max(2, im.width / 300); g.strokeStyle = '#ffb400'; g.fillStyle = '#ffb400'; for (const [u, v] of p) { g.beginPath(); g.arc(u, v, im.width / 90, 0, 7); g.fill(); } const z = zona(); if (z) for (const r of V.cuadricula(z, Math.max(1, +f.c.value || 1), Math.max(1, +f.f.value || 1))[0]) g.strokeRect(r.x, r.y, r.w, r.h); };
      c.onclick = e => { const r = c.getBoundingClientRect(); if (p.length === 2) p = []; p.push([(e.clientX - r.left) / r.width * im.width, (e.clientY - r.top) / r.height * im.height]); const z = zona(); if (z && z.w && z.h) f.f.value = Math.max(1, Math.min(15, Math.round(z.h / (z.w / Math.max(1, +f.c.value || 1) * 88 / 63)))); pinta2(); };
      f.oninput = pinta2; f.onsubmit = e => { e.preventDefault(); const z = zona(); if (!z || z.w < 40 || z.h < 40) return di('Marca antes las dos esquinas en la imagen.'); leer(V.cuadricula(z, +f.c.value, +f.f.value)[0]); }; ficha.onclick = comunes; pinta2(); mostrar();
    }
    async function leer(l) {
      ficha.innerHTML = `${x.cab('Leyendo el mazo')}<p id="fo-estado" role="status">Reconociendo ${plural(l.length, 'carta')}…</p>`; ficha.onclick = comunes; const sal = [];
      for (const r of l) { const m = V.reconocer(im, r, catalogo, 5); sal.push({ r, m, n: m[0]?.[0], s: m[0]?.[1] || 0, k: 1 }); if (sal.length % 6 === 0) { di(`Reconociendo cartas… ${sal.length} de ${l.length}`); await new Promise(z => setTimeout(z)); if (!ficha.open) return; } }
      const vale = sal.filter(y => y.s >= .55); if (vale.length < 2) return aMano('No reconozco esas cartas.');
      // Muchas cartas repetidas: cada una es una copia. Si no, la cantidad va escrita en la esquina
      const sueltas = vale.length >= 35 || new Set(vale.map(y => y.n)).size < vale.length * .6; 
      if (!sueltas) { di('Leyendo cuántas copias hay de cada una…'); try { const w = await a.lector(); let i = 0; for (const y of vale) { if (!ficha.open) return; di(`Leyendo cuántas copias hay… ${++i} de ${vale.length}`); const k = D().cartas[y.n]?.[1] === 'L' ? 1 : await cantidad(w, y.r); if (k) y.k = k; else { y.k = 4; y.duda = true; } } } catch (e) { console.warn(e); for (const y of vale) if (!y.duda) { y.k = 4; y.duda = true; } } finally { try { const w = await a.lector(); await w.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-' }); } catch { /* sin lector */ } } }
      if (ficha.open) revisar(vale, sal.length - vale.length);
    }
    async function cantidad(w, r) {
      await w.setParameters({ tessedit_pageseg_mode: '10', tessedit_char_whitelist: '0123456789' }); const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), votos = {};
      for (const [fx, fy, fw, fh] of [[.72, .79, .3, .235], [.68, .76, .34, .27], [.75, .8, .24, .2]]) {
        c.width = 120; c.height = Math.round(120 * fh * r.h / (fw * r.w)); g.imageSmoothingQuality = 'high'; g.drawImage(lienzo, r.x + fx * r.w, r.y + fy * r.h, fw * r.w, fh * r.h, 0, 0, c.width, c.height);
        const d = g.getImageData(0, 0, c.width, c.height), L = []; for (let i = 0; i < d.data.length; i += 4) L.push(d.data[i] * .3 + d.data[i + 1] * .59 + d.data[i + 2] * .11); const cx = L.slice().sort((p, q) => p - q), lo = cx[cx.length * .04 | 0], hi = cx[cx.length * .96 | 0], media = cx[cx.length >> 1], inv = media < (lo + hi) / 2;
        for (let i = 0; i < L.length; i++) { let v = (L[i] - lo) / Math.max(1, hi - lo) * 255; if (inv) v = 255 - v; v = v > 150 ? 255 : v < 90 ? 0 : v; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; } g.putImageData(d, 0, 0);
        const t = (await w.recognize(c)).data.text.replace(/\D/g, ''); if (/^[1-4]$/.test(t)) { votos[t] = (votos[t] || 0) + 1; if (votos[t] === 2) return +t; }
      }
      const o = Object.keys(votos); return o.length === 1 ? +o[0] : 0;
    }
    function revisar(l, sin) {
      // Las repetidas se juntan
      const m = new Map(); for (const y of l) { const z = m.get(y.n); if (z) z.k += y.k; else m.set(y.n, { ...y }); } const v = [...m.values()], R = D().cartas; let lider = v.find(y => R[y.n]?.[1] === 'L')?.n || '';
      const posibles = () => { const col = new Set(v.filter(y => R[y.n]?.[1] !== 'L').flatMap(y => [...R[y.n][0]])), t = [...new Set([...(D().meta?.mazos || []).map(q => q.l), ...Object.keys(D().viejos || {}), ...Object.keys(R).filter(n => R[n][1] === 'L')])].filter(n => R[n] && muestra(n)); const bien = t.filter(n => v.every(y => R[y.n][1] === 'L' || [...R[y.n][0]].some(q => R[n][0].includes(q)))), nota = n => { const i = ideal(D(), n); return i ? v.reduce((s, y) => s + Math.min(y.k, i.get(y.n) || 0), 0) : 0; }; return (bien.length ? bien : t).map(n => [n, nota(n)]).sort((p, q) => q[1] - p[1]).map(p => p[0]); };
      const lid = posibles(); lider ||= lid[0]; const dibuja = () => {
        const cs = v.filter(y => R[y.n]?.[1] !== 'L'), t = cs.reduce((s, y) => s + y.k, 0), y0 = ficha.scrollTop;
        ficha.innerHTML = `${x.cab('Revisa el mazo')}<p class="suave">Compara con tu foto. Si una carta está mal, tócala para cambiarla.${cs.some(y => y.duda) ? ' En las marcadas no he podido leer cuántas hay y he puesto 4.' : ''}${sin ? ` No reconozco ${plural(sin, 'carta')}: ${sin === 1 ? 'añádela' : 'añádelas'} luego.` : ''}</p>
          <div class="campos una"><label>Líder<select data-lid>${lid.map(n => `<option value="${n}" ${n === lider ? 'selected' : ''}>${esc(nombre(n))} ${n}</option>`).join('')}</select></label></div><h3>${plural(t, 'carta')}${t === 50 ? '' : ' <small class="baja">lo normal son 50</small>'}</h3>
          <div class="rejilla mano edita">${v.map((y, i) => R[y.n]?.[1] === 'L' ? '' : `<div class="${y.duda || y.s < .75 ? 'duda' : ''}"><button data-otra="${i}" aria-label="Cambiar ${esc(nombre(y.n))}"><span class="cromo">${muestra(y.n) ? img(muestra(y.n), 200) : `<span class="vacia">${y.n}</span>`}</span></button><b>${esc(nombre(y.n))}</b><small>${y.n}</small><span class="copias"><button data-me="${i}" aria-label="Una menos">−</button><b>${y.k}</b><button data-ma="${i}" aria-label="Una más">+</button></span></div>`).join('')}</div><div class="acc"><button class="pri" data-seguir ${t ? '' : 'disabled'}>Seguir</button></div>`; ficha.scrollTop = y0;
      };
      dibuja(); ficha.onchange = e => { if ('lid' in e.target.dataset) lider = e.target.value; };
      ficha.addEventListener('close', () => { ficha.onchange = null; }, { once: true });
      ficha.onclick = e => {
        const d = e.target.closest('button')?.dataset; if (!d) return comunes(e); if (d.ma) { v[d.ma].k++; v[d.ma].duda = false; return dibuja(); } if (d.me) { v[d.me].duda = false; if (--v[d.me].k < 1) v.splice(d.me, 1); return dibuja(); }
        if (d.otra) return cambiar(+d.otra); if ('seguir' in d) { ficha.onchange = null; return x.importar(textoMazo(lider, v.filter(y => R[y.n]?.[1] !== 'L').map(y => [y.n, y.k])), nombre(lider)); } comunes(e);
      };
      function cambiar(i) {
        const y = v[i], deTexto = t => Object.keys(R).filter(n => R[n][1] !== 'L' && muestra(n) && `${n} ${nombre(n)}`.toLowerCase().includes(t)).slice(0, 12), pon = l => l.map(n => `<button data-pon="${n}"><span class="cromo">${muestra(n) ? img(muestra(n), 200) : ''}</span><b>${esc(nombre(n))}</b><small>${n}</small></button>`).join('');
        ficha.innerHTML = `${x.cab('¿Cuál es?')}<div class="recorte"><canvas></canvas><span>Así sale en tu foto</span></div><h3>Se parece a</h3><div class="rejilla mano" data-op>${pon(y.m.map(q => q[0]).filter(n => R[n] && R[n][1] !== 'L'))}</div><div class="campos una"><label>O búscala<input type="search" autocomplete="off" placeholder="Nombre o código"></label></div><div class="acc"><button data-vuelve>Volver</button><button data-fuera>Quitarla</button></div>`;
        const c = ficha.querySelector('canvas'); c.width = 160; c.height = 224; c.getContext('2d').drawImage(lienzo, y.r.x, y.r.y, y.r.w, y.r.h, 0, 0, 160, 224); ficha.scrollTop = 0;
        ficha.querySelector('input').oninput = e => { const t = e.target.value.trim().toLowerCase(); if (t.length > 1) ficha.querySelector('[data-op]').innerHTML = pon(deTexto(t)) || '<p class="suave">Ninguna.</p>'; };
        const antes = ficha.onclick; ficha.onclick = e => { const d = e.target.closest('button')?.dataset; if (!d) return comunes(e); if ('cerrar' in d) return ficha.close(); if (d.pon) { const ya = v.findIndex((z, j) => j !== i && z.n === d.pon); if (ya >= 0) { v[ya].k += y.k; v.splice(i, 1); } else { y.n = d.pon; y.s = 1; } } else if ('fuera' in d) v.splice(i, 1); else if (!('vuelve' in d)) return; ficha.onclick = antes; dibuja(); };
      }
    }
  }

  // Devuelve true si el botón era de aquí
  function pulsar(d, quieto) {
    if (d.euros) { est.bolsa = Number(d.euros); localStorage.setItem('op-bolsa', est.bolsa); pinta(); return true; }
    if (d.rivalver) { quieto(() => { est.rivalVer = est.rivalVer === d.rivalver ? null : d.rivalver; pinta(); }); return true; }
    if (d.turno) { quieto(() => { est.turno = Number(d.turno); pinta(); }); return true; }
    if (d.primero) { quieto(() => { est.primero = d.primero === '1'; pinta(); }); return true; }
    if ('partida' in d) { formPartida(); return true; }
    if ('todasp' in d) { quieto(() => { est.todasP = true; pinta(); }); return true; }
    if (d.conquien) { quieto(() => { est.conQuien = d.conquien; pinta(); }); return true; }
    if (d.borrap) { const m = a.mis(); quieto(() => { m.partidas = m.partidas.filter(p => p.v !== d.borrap); guardar('Partida borrada'); }); return true; }
    return false;
  }
  function enviar(f) { const n = Number(f.n.value.replace(',', '.')); if (!(n >= 0) || n > 5000) return avisar(`Escribe una cantidad entre 0 y 5000 ${SIGNO}`); est.bolsa = n; localStorage.setItem('op-bolsa', n); f.n.blur(); pinta(); }
  return { vistaCompras, vistaCambios, vistaDiario, cruces, proba, formFoto, pulsar, enviar };
}
