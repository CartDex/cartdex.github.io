// Sellado, cartas gradeadas, archivador, lista para Cardmarket y hoja de cálculo. app.js le pasa sus herramientas en `x`.
import { fotoProducto, soloCarta } from './packs.js';
import { lineasCM, aCSV, leerCSV, casar } from './listas.js';
import { empaquetar, desempaquetar } from './juego.js';
import { USD, TIENDA, SIGNO, alCampo, K as FIJO } from './moneda.js';

export const CASAS = ['PSA', 'BGS', 'CGC', 'SGC', 'TAG', 'ACE', 'Otra'];
// Lo que se guarda no cambia con el idioma de la app; esto es solo cómo se enseña
const NOMBRES = { BGS: 'Beckett (BGS)', Otra: 'Otra empresa', Auténtica: 'Auténtica (sin nota)' }, nombreCasa = c => NOMBRES[c] || c;
export const NOTAS = ['10 Black Label', '10 Pristine', '10', '9.5', '9', '8.5', '8', '7.5', '7', '6.5', '6', '5.5', '5', '4.5', '4', '3.5', '3', '2.5', '2', '1.5', '1', 'Auténtica'];
const CLASES = { s: 'Sobre', c: 'Caja', m: 'Mazo', o: 'Pack' }, HUECOS = 360, UID = /^[a-z0-9]{6,24}$/;
// Notas que da cada empresa
const notasDe = c => NOTAS.filter(n => n === '10 Black Label' ? c === 'BGS' : n === '10 Pristine' ? c === 'CGC' || c === 'TAG' : n === '9.5' ? c !== 'PSA' : true);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const eu = v => Number.isFinite(v) && v >= 0 ? v : null, lista = v => Array.isArray(v) ? v : [], unicos = (l, k) => [...new Map(l.map(v => [v[k], v])).values()];

// Lo guardado o recibido de la nube, revisado. El orden de los campos es siempre el mismo para poder comparar
export const leerSellado = d => unicos(lista(d).filter(v => Number.isInteger(v?.id) && v.n >= 1).map(v => ({ id: v.id, n: Math.min(9999, Math.floor(v.n)), pagado: eu(v.pagado), alta: Number(v.alta) || 0, nombre: String(v.nombre || '').slice(0, 120) })), 'id');
export const leerGraduadas = d => unicos(lista(d).filter(v => UID.test(v?.g) && Number.isInteger(v.id)).map(v => ({ g: v.g, id: v.id, casa: CASAS.includes(v.casa) ? v.casa : 'Otra', nota: NOTAS.includes(v.nota) ? v.nota : '10', cert: String(v.cert || '').replace(/[^\w-]/g, '').slice(0, 20), valor: eu(v.valor), pagado: eu(v.pagado), alta: Number(v.alta) || 0, nombre: String(v.nombre || '').slice(0, 120) })), 'g');
const recorta = h => { let n = h.length; while (n && !h[n - 1]) n--; return h.slice(0, n); };
export const leerArchivos = d => unicos(lista(d).filter(v => UID.test(v?.a)).map(v => ({ a: v.a, nombre: String(v.nombre || 'Archivador').slice(0, 40), h: recorta(lista(v.h).slice(0, HUECOS).map(i => Number.isInteger(i) ? i : 0)), f: Number(v.f) || 0 })), 'a').slice(0, 200);

export function iniciarColector(x) {
  const { $, esc, ico, eur, img, fila, signo, avisar, guardar, ficha, mostrar, comunes, leerEuros } = x;
  const cab = (t, s = '') => `<div class="cab"><h2>${t}${s && `<small class="suave">${s}</small>`}</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>`, dec = alCampo;
  const bajar = (t, nombre, tipo) => { const a = document.createElement('a'); a.href = URL.createObjectURL(t instanceof Blob ? t : new Blob([t], { type: tipo })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const grande = matchMedia('(min-width:900px)');

  /* ---------- Valor ---------- */
  const valorS = v => (x.producto(v.id)?.precio || 0) * v.n, valorG = v => v.valor ?? x.carta(v.id)?.precio ?? 0, suma = (l, f) => l.reduce((s, v) => s + f(v), 0);
  const total = () => suma(x.mis().sellado, valorS) + suma(x.mis().graduadas, valorG);

  /* ---------- Elegir una carta o un producto ---------- */
  function elegir({ titulo, nota = '', pista, busca, filas, luego }) {
    ficha.innerHTML = `${cab(titulo)}${nota}<label class="lupa">${ico('buscar')}<input type="search" placeholder="${pista}" autocomplete="off" aria-label="${pista}"></label><div class="eleg"></div>`;
    const q = ficha.querySelector('input'), caja = ficha.querySelector('.eleg'), ver = () => { caja.innerHTML = busca(q.value).slice(0, 60).map(filas).join('') || '<p class="suave">Nada coincide.</p>'; };
    let t; q.oninput = () => { clearTimeout(t); t = setTimeout(ver, 150); }; ver();
    ficha.onclick = e => { const b = e.target.closest('[data-elige]'); if (b) { clearTimeout(t); return luego(Number(b.dataset.elige)); } if (e.target.closest('.carta')) return; comunes(e); }; mostrar(); if (grande.matches) q.focus();
  }
  const filaCarta = c => fila(c, c.precio ? eur(c.precio) : 'Sin precio').replace('data-id=', 'data-elige=');
  const buscaCarta = propias => t => { const p = x.sinTildes(t).split(' ').filter(Boolean), v = l => l.sort((a, b) => b.precio - a.precio); return p.join('').length < 2 ? v(propias()) : v(x.cartas().filter(c => p.every(w => c.busca.includes(w)))).sort((a, b) => (b.idioma === x.idioma()) - (a.idioma === x.idioma())); };
  const mias = () => [...x.poseidas()].map(x.carta).filter(Boolean);

  /* ---------- Producto sellado ---------- */
  const imgS = p => p?.img ? `<img src="${fotoProducto(p.img, 200)}" alt="" loading="lazy">` : `<span class="sin caja">${esc(p?.set || CLASES[p?.clase] || '')}</span>`;
  const claseS = p => p.clase === 'c' && /\bcase\b/i.test(p.nombre) ? 'Lote de cajas' : CLASES[p.clase];
  const datosS = p => [claseS(p), p.set, p.idioma].filter(Boolean).map(esc).join(' · ');
  const filaS = (p, der, extra = '', attr = 'elige') => `<button class="carta sellado" data-${attr}="${p.id}">${imgS(p)}<span class="t"><b>${esc(p.nombre)}</b><small>${datosS(p)}</small>${extra}</span><span class="p">${der}</span></button>`;
  function pintarSellado() {
    const l = [...x.mis().sellado].sort((a, b) => valorS(b) - valorS(a)), con = l.filter(v => v.pagado != null && x.producto(v.id)?.precio), g = suma(con, v => valorS(v) - v.pagado * v.n), n = suma(l, v => v.n);
    $('#etiqueta').textContent = 'Tu producto sellado'; $('#total').textContent = eur(suma(l, valorS)); $('#resumen').innerHTML = l.length ? `<span>${n} ${n === 1 ? 'producto' : 'productos'}</span>${con.length ? `<span>${signo(g)} sobre lo pagado</span>` : ''}` : 'Lo que guardas sin abrir: cajas, sobres, mazos y packs.';
    $('#lista').innerHTML = `<div class="acc ancha"><button class="pri" data-col="sellado">${ico('mas')}Añadir producto</button></div>${l.length ? '' : `<p class="suave ancha">Elige una caja, un sobre o un mazo de la lista, di cuántos tienes y verás lo que valen hoy en ${TIENDA}. Suman al total de tu portafolio.</p>`}` + l.map(v => { const p = x.producto(v.id); return p ? filaS(p, `${p.precio ? eur(valorS(v)) : 'Sin precio'}${v.pagado == null || !p.precio ? '' : `<br><small>${signo(valorS(v) - v.pagado * v.n)}</small>`}`, v.n > 1 ? `<small>${v.n} × ${eur(p.precio)}</small>` : '', 'sello') : `<button class="carta" data-sello="${v.id}"><span class="sin"></span><span class="t"><b>${esc(v.nombre || v.id)}</b><small>Ya no aparece en Cardmarket</small></span></button>`; }).join('');
  }
  const T = { '': 'Todo', c: 'Cajas', s: 'Sobres', m: 'Mazos', o: 'Packs' }, chips = k => `<div class="tipos">${Object.entries(T).map(([c, t]) => `<button data-clase="${c}" aria-pressed="${c === k}">${t}</button>`).join('')}</div>`;
  const buscaS = (t, clase) => { const p = x.sinTildes(t).split(' ').filter(Boolean); return x.productos().filter(s => (!clase || s.clase === clase) && p.every(w => s.busca.includes(w))).sort((a, b) => (b.idioma === x.idioma()) - (a.idioma === x.idioma()) || b.id - a.id); };
  /* Apartado Sellado: el catálogo se ve sin cuenta */
  // ST: una sola caja por mazo, la normal en inglés. Las japonesas, asiáticas y «Deck Pack» no salen en el catálogo; los demás mazos van con los packs
  const esST = p => p.clase === 'm' && /^ST\d\d$/.test(p.set), rara = p => p.idioma !== 'EN' || /Super PreRelease|Deck Pack|Deck Set/i.test(p.nombre);
  const grupo = p => p.clase !== 'm' ? p.clase : esST(p) ? rara(p) ? '' : 'm' : 'o';
  const PL = { c: 'Cajas', s: 'Sobres', m: 'ST', o: 'Packs y colecciones' }, S = { lado: '', clase: '', tope: 48, puesto: false };
  const enTienda = id => { const t = x.producto(id)?.tcg; return t ? [`https://www.tcgplayer.com/product/${t}`, 'TCGplayer'] : [`https://www.cardmarket.com/es/OnePiece/Products?idProduct=${id}`, 'Cardmarket']; };
  const tarjeta = (p, mio) => `<button data-sello="${p.id}"><span class="s-foto">${p.img ? `<img src="${fotoProducto(p.img, 400)}" alt="" loading="lazy">${soloCarta(p.img) ? '<i>Una carta que trae</i>' : ''}` : `<span class="s-falta f-${p.clase}">${ico('caja')}<b>${esc(p.nombre.replace(/\s*\(.*?\)/g, ''))}</b><small>Aún sin foto</small></span>`}${mio ? `<em>${mio.n}</em>` : ''}</span><b>${esc(p.nombre)}</b><small>${datosS(p)}</small><strong>${p.precio ? eur(p.precio) : 'Sin precio'}</strong>${mio?.pagado != null && p.precio && S.lado ? `<small>${signo(valorS(mio) - mio.pagado * mio.n)}</small>` : ''}</button>`;
  function tienda() {
    if (!S.puesto) { S.puesto = true; $('#s-idioma').value = x.idioma(); }
    const mios = new Map(x.mis().sellado.map(v => [v.id, v])), n = suma([...mios.values()], v => v.n), caja = $('#tienda');
    for (const b of $('#s-modo').children) { b.setAttribute('aria-pressed', b.dataset.lado === S.lado); if (b.dataset.lado) b.textContent = n ? `Lo mío · ${n}` : 'Lo mío'; }
    $('#s-filtros').hidden = !!S.lado;
    if (S.lado) {
      const l = [...mios.values()].sort((a, b) => valorS(b) - valorS(a)), con = l.filter(v => v.pagado != null && x.producto(v.id)?.precio);
      caja.innerHTML = !l.length ? `<div class="panel s-vacio">${ico('caja')}<b>${x.quien() ? 'Aún no has guardado nada' : 'Guarda aquí tus cajas y sobres sin abrir'}</b><p class="suave">Busca un producto en el catálogo, tócalo y di cuántos tienes. Aquí verás lo que valen hoy.</p><button class="pri" data-hacer="${x.quien() ? 'catalogo' : 'entrar'}">${x.quien() ? 'Ver el catálogo' : 'Entrar o crear cuenta'}</button></div>`
        : `<div class="panel s-total"><small>Valor en ${TIENDA}</small><b>${eur(suma(l, valorS))}</b>${con.length ? `<span>${signo(suma(con, v => valorS(v) - v.pagado * v.n))} sobre lo pagado</span>` : ''}</div><div class="rejilla s-rej">${l.map(v => tarjeta(x.producto(v.id) || { id: v.id, nombre: v.nombre || String(v.id), clase: '', precio: 0 }, v)).join('')}</div>`;
      return;
    }
    const t = $('#s-q').value, idi = $('#s-idioma').value, o = $('#s-orden').value, catalogo = buscaS(t, '').filter(grupo), hay = k => catalogo.filter(p => k === 'm' ? grupo(p) === k : (!idi || p.idioma === idi) && (!k || grupo(p) === k));
    const orden = { nuevo: (a, b) => !a.img - !b.img || b.id - a.id, caro: (a, b) => b.precio - a.precio, barato: (a, b) => !a.precio - !b.precio || a.precio - b.precio, nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }) }[o];
    $('#s-clases').innerHTML = Object.entries({ '': 'Todo', ...PL }).map(([k, v]) => `<button data-clase="${k}" aria-pressed="${k === S.clase}">${v} <small>${hay(k).length}</small></button>`).join('');
    const porST = (a, b) => b.set.localeCompare(a.set); const rej = l => `<div class="rejilla s-rej">${l.map(p => esST(p) ? `<div class="s-st">${tarjeta(p, mios.get(p.id))}<a class="btn" target="_blank" rel="noopener" href="${enTienda(p.id)[0]}">Comprar en ${enTienda(p.id)[1]}</a></div>` : tarjeta(p, mios.get(p.id))).join('')}</div>`, nada = '<p class="suave">Nada coincide. Prueba con otro nombre o cambia el idioma.</p>';
    if (!S.clase && !t.trim() && o === 'nuevo') caja.innerHTML = Object.entries(PL).map(([k, v]) => { const l = hay(k).sort(k === 'm' ? porST : (a, b) => !a.img - !b.img || b.id - a.id); return l.length ? `<div class="s-cab"><h2>${v}</h2><button class="llano" data-clase="${k}" aria-label="Ver todo: ${v}">Ver todo (${l.length})</button></div>${rej(l.slice(0, grande.matches ? 8 : 4))}` : ''; }).join('') || nada;
    else { const l = hay(S.clase).sort(S.clase === 'm' && o === 'nuevo' ? porST : orden); caja.innerHTML = l.length ? `${rej(l.slice(0, S.tope))}${l.length > S.tope ? `<div class="acc"><button data-hacer="mas">Ver más (${l.length - S.tope})</button></div>` : ''}` : nada; }
    caja.insertAdjacentHTML('beforeend', `<p class="suave">Precios de ${TIENDA}. Toca un producto para apuntar que lo tienes.</p><div class="acc"><button data-enlace>${ico('compartir')}Enviar enlace de esta página</button></div>`);
  }
  $('#v-sellado').addEventListener('click', e => {
    const b = e.target.closest('[data-lado],[data-clase],[data-sello],[data-hacer]'); if (!b) return; const d = b.dataset;
    if (d.sello) return formSellado(Number(d.sello), true); if (d.hacer === 'entrar') return x.pedirCuenta();
    if (d.hacer === 'mas') S.tope += 48; else { S.tope = 48; if ('lado' in d) S.lado = d.lado; else if ('clase' in d) S.clase = d.clase; else S.lado = ''; }
    tienda(); if (b.closest('.s-cab')) scrollTo(0, 0);
  });
  let espera; $('#s-q').oninput = () => { clearTimeout(espera); espera = setTimeout(() => { S.tope = 48; tienda(); }, 150); }; $('#s-idioma').onchange = $('#s-orden').onchange = () => { S.tope = 48; tienda(); };
  const refresca = () => { if (!$('#v-sellado').hidden) tienda(); };
  function nuevoSellado() {
    let clase = ''; const busca = t => buscaS(t, clase);
    elegir({ titulo: 'Añadir producto sellado', nota: chips(''), pista: 'Caja OP18, mazo Zoro…', busca, filas: s => filaS(s, s.precio ? eur(s.precio) : 'Sin precio'), luego: id => formSellado(id) });
    const antes = ficha.onclick; ficha.onclick = e => { const b = e.target.closest('[data-clase]'); if (!b) return antes(e); clase = b.dataset.clase; for (const o of ficha.querySelectorAll('[data-clase]')) o.setAttribute('aria-pressed', o === b); ficha.querySelector('input').oninput(); };
  }
  function formSellado(id, dentro, vuelve) {
    const p = x.producto(id), v = x.mis().sellado.find(s => s.id === id), nombre = p?.nombre || v?.nombre || String(id);
    ficha.innerHTML = `${cab(esc(nombre), p ? datosS(p) : 'Ya no está a la venta')}<div class="det-s">${imgS(p)}<div><p class="precio">${p?.precio ? eur(p.precio) : 'Sin precio'}</p><small class="suave">${p?.precio ? p.aprox ? 'Precio de Cardmarket pasado a dólares' : `Lo que vale ahora, según ${TIENDA}` : 'No hay precio ahora mismo'}</small></div></div><div class="s-hist" hidden></div>
      <form class="s-tengo"><h3>${v ? 'Lo tienes apuntado' : '¿Lo tienes en casa?'}</h3><p class="suave">${v ? 'Cambia los datos si has conseguido más o has abierto alguno.' : 'Apúntalo para saber cuánto vale tu colección. Aquí no se compra ni se paga nada.'}</p><div class="campos"><label>¿Cuántos tienes?<input name="n" type="number" inputmode="numeric" min="1" max="9999" step="1" required value="${v?.n || 1}"></label><label>Lo que te costó cada uno (${SIGNO})<input name="pagado" inputmode="decimal" placeholder="Opcional" value="${dec(v?.pagado)}"></label></div>
      <div class="acc varias"><button class="pri">${v ? 'Guardar cambios' : 'Lo tengo, apuntar'}</button>${v ? '<button type="button" data-quitar>Quitar</button>' : dentro ? '' : '<button type="button" data-atras>Buscar otro</button>'}</div></form><div class="acc varias">${vuelve ? '<button type="button" data-a-carta>Volver a la carta</button>' : ''}${p && esST(p) && x.hayST(p.set) ? `<button type="button" data-cartasst="${p.set}">Ver qué cartas trae</button>` : ''}<a class="btn" target="_blank" rel="noopener" href="${enTienda(id)[0]}">Comprar en ${enTienda(id)[1]}</a></div>${v ? '<p class="suave">Si lo has abierto, baja la cantidad o quítalo, y añade a tu portafolio las cartas que te hayan salido.</p>' : ''}`;
    const f = ficha.querySelector('form');
    ficha.onclick = e => { if (e.target.closest('[data-a-carta]')) return vuelve(); const st = e.target.closest('[data-cartasst]'); if (st) return x.cartasST(st.dataset.cartasst); if (e.target.closest('[data-atras]')) return nuevoSellado(); if (e.target.closest('[data-quitar]')) { const m = x.mis(); m.sellado = m.sellado.filter(s => s.id !== id); ficha.close(); return guardar(`Quitado: ${nombre}`); } comunes(e); };
    const h = ficha.querySelector('.s-hist'); if (p) x.historia(id).then(l => { if (h.isConnected) h.hidden = false, h.innerHTML = '<h3>Cómo ha cambiado su precio</h3>' + (l.length > 1 ? x.curva(l) : `<p class="suave">${l.length ? 'El historial de precio empieza hoy: mañana verás la línea.' : 'Todavía no hay historial de este producto: se guarda un precio cada día.'}</p>`); }).catch(() => {});
    f.onsubmit = e => { e.preventDefault(); if (!x.quien()) return x.pedirCuenta(); const pg = leerEuros(f.pagado); if (pg === undefined) return; const m = x.mis(), s = m.sellado.find(s => s.id === id), d = { n: Number(f.n.value), pagado: pg }; s ? Object.assign(s, d) : m.sellado.push({ id, ...d, alta: Date.now(), nombre }); ficha.close(); guardar(s ? 'Cambios guardados' : `Apuntado: ${nombre}`); };
    mostrar();
  }

  /* ---------- Cartas gradeadas ---------- */
  const sello = v => `<span class="slab">${v.casa === 'BGS' ? 'Beckett' : v.casa === 'Otra' ? 'Nota' : esc(v.casa)} ${esc(nombreCasa(v.nota).replace('.', ','))}</span>`;
  function pintarGraduadas() {
    const l = [...x.mis().graduadas].sort((a, b) => valorG(b) - valorG(a)), con = l.filter(v => v.pagado != null), sin = l.filter(v => v.valor == null).length;
    $('#etiqueta').textContent = 'Tus cartas gradeadas'; $('#total').textContent = eur(suma(l, valorG)); $('#resumen').innerHTML = l.length ? `<span>${l.length} ${l.length === 1 ? 'carta' : 'cartas'}</span>${con.length ? `<span>${signo(suma(con, v => valorG(v) - v.pagado))} sobre lo pagado</span>` : ''}` : 'PSA, Beckett, CGC y otras, con su nota.';
    $('#lista').innerHTML = `<div class="acc ancha"><button class="pri" data-col="graduada">${ico('mas')}Añadir gradeada</button><button data-otra="centrado">Medir centrado</button></div>${sin ? `<p class="suave ancha">El valor de una gradeada lo pones tú: no hay precios gratis de gradeadas. ${sin === 1 ? 'Una cuenta' : `${sin} cuentan`} con el precio de la carta sin gradear.</p>` : ''}` + l.map(v => { const c = x.carta(v.id), der = `${valorG(v) ? eur(valorG(v)) : 'Sin valor'}${v.pagado == null ? '' : `<br><small>${signo(valorG(v) - v.pagado)}</small>`}`, ex = `<small>${sello(v)}${v.valor == null ? ' precio sin gradear' : ''}</small>`; return c ? fila(c, der, ex).replace(/data-id="[^"]*"/, `data-grad="${v.g}"`) : `<button class="carta" data-grad="${v.g}"><span class="sin"></span><span class="t"><b>${esc(v.nombre)}</b>${ex}</span><span class="p">${der}</span></button>`; }).join('');
  }
  const nuevaGraduada = () => elegir({ titulo: '¿Qué carta es?', pista: 'Nombre o código', busca: buscaCarta(mias), filas: filaCarta, luego: id => formGraduada(id) });
  function formGraduada(id, g) {
    const m = x.mis(), v = g && m.graduadas.find(s => s.g === g), c = x.carta(id), nombre = c?.nombre || v?.nombre || '', lotes = v ? [] : m.carteras.flatMap(k => k.cartas.filter(y => y.id === id).map(y => [k, y])), psa = v?.casa === 'PSA' && /^\d+$/.test(v.cert);
    const op = (l, a, t = y => y) => l.map(y => `<option value="${y}"${y === a ? ' selected' : ''}>${t(y)}</option>`).join('');
    ficha.innerHTML = `${cab(v ? 'Carta gradeada' : 'Añadir gradeada', `${esc(nombre)}${c ? ' · ' + x.datos(c) : ''}`)}<div class="det-s">${c ? img(c, 200) : '<span class="sin"></span>'}<div><p class="precio">${c?.precio ? eur(c.precio) : 'Sin precio'}</p><small class="suave">Sin gradear, según Cardmarket</small></div></div>
      <form><fieldset class="casas"><legend>¿Quién la ha gradeado?</legend>${CASAS.map(y => `<label><input type="radio" name="casa" value="${y}"${y === (v?.casa || 'PSA') ? ' checked' : ''}><span>${nombreCasa(y)}</span></label>`).join('')}</fieldset><div class="campos"><label class="ancho">Nota<select name="nota"></select></label>
      <label>Valor que le das (${SIGNO})<input name="valor" inputmode="decimal" placeholder="Opcional" value="${dec(v?.valor)}"></label><label>Pagado en total (${SIGNO})<input name="pagado" inputmode="decimal" placeholder="Opcional" value="${dec(v?.pagado)}"></label>
      <label class="ancho">Número de certificado<input name="cert" maxlength="20" autocomplete="off" pattern="[A-Za-z0-9\\-]*" title="Solo letras, números y guiones" placeholder="Opcional" value="${esc(v?.cert || '')}"></label></div>
      ${lotes.length ? `<label class="rapido"><span>Pasarla desde «${esc(lotes[0][0].nombre)}»<small>Quita una copia de ahí, para no contarla dos veces</small></span><input type="checkbox" name="pasa" role="switch" checked></label>` : ''}<p class="suave">Mira ventas recientes de esa nota para poner el valor. Si lo dejas vacío, cuenta el precio sin gradear.</p>
      <div class="acc varias"><button class="pri">${v ? 'Guardar cambios' : 'Añadir'}</button>${v ? '<button type="button" data-quitar>Quitar</button><button type="button" data-vercarta>Ver la carta</button>' : ''}${psa ? `<a class="btn" target="_blank" rel="noopener" href="https://www.psacard.com/cert/${v.cert}">Comprobar en PSA</a>` : ''}</div></form>`;
    const f = ficha.querySelector('form'), notas = a => { const l = notasDe(f.casa.value); f.nota.innerHTML = op(l, l.includes(a) ? a : '10', y => nombreCasa(y).replace('.', ',')); }; notas(v?.nota || '10'); for (const r of f.casa) r.onchange = () => notas(f.nota.value);
    ficha.onclick = e => { if (e.target.closest('[data-vercarta]')) return x.abrirCarta(id); if (e.target.closest('[data-quitar]')) { m.graduadas = m.graduadas.filter(s => s !== v); ficha.close(); return guardar(`Gradeada quitada: ${nombre}`); } comunes(e); };
    f.onsubmit = e => {
      e.preventDefault(); const valor = leerEuros(f.valor); if (valor === undefined) return; const pagado = leerEuros(f.pagado); if (pagado === undefined) return; const d = { casa: f.casa.value, nota: f.nota.value, cert: f.cert.value.trim(), valor, pagado };
      if (v) Object.assign(v, d); else { if (f.pasa?.checked) { const [k, y] = lotes[0]; if (y.n > 1) y.n--; else k.cartas = k.cartas.filter(z => z !== y); if (d.pagado == null && y.pagado != null) d.pagado = y.pagado; } m.graduadas.push({ g: uid(), id, ...d, alta: Date.now(), nombre }); }
      ficha.close(); guardar(v ? 'Cambios guardados' : `Gradeada añadida: ${nombre}`);
    };
    mostrar();
  }

  /* ---------- Archivador ---------- */
  // En el ordenador la carpeta se ve siempre abierta por dos páginas, aunque la segunda esté vacía
  const VACIA = `<div class="hoja-a" aria-hidden="true">${'<span class="bolsillo"></span>'.repeat(9)}</div>`;
  let abierto = null, hoja = 0, sel = null; const paginas = h => Math.min(HUECOS / 9, Math.max(1, Math.ceil(h.length / 9)) + (h.length && h.length % 9 === 0 || h.length ? 1 : 0)), paso = () => grande.matches ? 2 : 1;
  const celdas = (h, p, t, vivo) => Array.from({ length: 9 }, (_, i) => { const k = p * 9 + i, id = h[k], c = id && x.carta(id), atr = vivo ? `data-hueco="${k}" aria-pressed="${sel === k}"` : id ? `data-id="${id}"` : 'disabled'; return `<button ${atr} class="bolsillo${id && t && !t.has(id) ? ' falta' : ''}" aria-label="${esc(c ? `${c.nombre}${t && !t.has(id) ? ', te falta' : ''}` : id ? 'Carta desconocida' : 'Hueco vacío')}">${c ? c.img ? img(c, 200) : `<span class="vacia">${esc(c.nombre)}</span>` : id ? '<span class="vacia">?</span>' : vivo ? ico('mas') : ''}</button>`; }).join('');
  const hojas = (h, t, vivo) => { const P = paginas(h), n = paso(); hoja = Math.max(0, Math.min(hoja, P - 1)); hoja -= hoja % n; return `<div class="arch">${Array.from({ length: Math.min(n, P - hoja) }, (_, i) => `<div class="hoja-a">${celdas(h, hoja + i, t, vivo)}</div>`).join('')}${n > 1 && hoja + 1 >= P ? VACIA : ''}</div>${P > n ? `<div class="pasa"><button class="redondo" data-hoja="-1" aria-label="Página anterior"${hoja ? '' : ' disabled'}>${ico('volver')}</button><span>${n > 1 && hoja + 1 < P ? `Páginas ${hoja + 1} y ${hoja + 2}` : `Página ${hoja + 1}`} de ${P}</span><button class="redondo gira" data-hoja="1" aria-label="Página siguiente"${hoja + n < P ? '' : ' disabled'}>${ico('volver')}</button></div>` : ''}`; };
  const valorA = (h, t) => h.reduce((s, i) => s + (i && t.has(i) ? x.carta(i)?.precio || 0 : 0), 0);
  function pintarArchivador() {
    const c = $('#otra').firstElementChild; if (!c) return; if (!x.quien()) { c.innerHTML = x.muro(); return; }
    const l = sueltos(), t = x.poseidas(), a = l.find(y => y.a === abierto); c.className = 'archivador';
    if (!a) {
      abierto = sel = null; c.innerHTML = `<p class="suave">Aquí siguen los archivadores que hiciste antes. Ahora cada portafolio se puede ver como carpeta desde Portafolio → Carpeta.</p><div class="tapas">${[...l].sort((p, q) => q.f - p.f).map(y => { const n = y.h.filter(Boolean); return `<button data-abre="${y.a}"><span class="mini">${Array.from({ length: 9 }, (_, i) => { const k = y.h[i] && x.carta(y.h[i]); return `<i>${k?.img ? img(k, 200) : ''}</i>`; }).join('')}</span><b>${esc(y.nombre)}</b><small>${n.length} ${n.length === 1 ? 'carta' : 'cartas'} · ${eur(valorA(n, t))}</small></button>`; }).join('')}</div>`;
    } else {
      const n = a.h.filter(Boolean), tiene = n.filter(i => t.has(i)).length, id = sel != null && a.h[sel];
      c.innerHTML = `<div class="arch-cab"><div><h2>${esc(a.nombre)}</h2><small class="suave">${tiene === n.length ? `${n.length} ${n.length === 1 ? 'carta' : 'cartas'}` : `${tiene} de ${n.length} cartas`} · ${eur(valorA(a.h, t))}</small></div><button data-arch="todos">Todos</button></div>${hojas(a.h, t, true)}
        ${id ? `<div class="arch-sel" role="status"><p>Toca otro hueco para mover <b>${esc(x.carta(id)?.nombre || 'esta carta')}</b> ahí.</p><div class="acc"><button data-arch="ver">Ver</button><button data-arch="cambia">Cambiar</button><button data-arch="quita">Quitar</button><button data-arch="suelta">Cancelar</button></div></div>` : `<div class="acc varias"><button data-arch="varias" class="pri">${ico('mas')}Añadir cartas</button><button data-arch="enlace">Compartir</button><button data-arch="imagen">Imagen</button><button data-arch="nombre">Nombre</button><button data-arch="borra">Borrar</button></div>`}`;
    }
  }
  /* ---------- Carpeta: un portafolio en páginas de 9 huecos ---------- */
  // El orden que elige cada uno se guarda en `archivos`, con el mismo identificador que el portafolio
  const C = { k: '', hoja: 0, sel: null, mover: false, h: [], cartera: null }, ordenDe = k => k && x.mis().archivos.find(y => y.a === k.id), sueltos = () => x.mis().archivos.filter(y => !x.mis().carteras.some(k => k.id === y.a));
  // Archivadores de antes de que cada portafolio se viera como carpeta
  const viejos = () => sueltos().filter(y => y.f < Date.UTC(2026, 11, 31));
  function colocar(k, ids) { // lo guardado manda; las cartas nuevas van al final y las que ya no están dejan su hueco
    const g = ordenDe(k); if (!g) return [...ids]; const hay = new Set(ids), h = recorta(g.h.map(i => hay.has(i) ? i : 0)), ya = new Set(h); return [...h, ...ids.filter(i => !ya.has(i))];
  }
  function carpeta(caja, k, ids, copias, nota = '') { // con nota: solo las cartas filtradas, que no se pueden mover
    const id = k?.id || ''; if (C.k !== id) Object.assign(C, { k: id, hoja: 0, sel: null, mover: false }); C.cartera = k; C.h = nota ? [...ids] : colocar(k, ids); if (nota) { C.mover = false; C.sel = null; } if (C.sel != null && !C.h[C.sel]) C.sel = null;
    const puede = k && !nota && UID.test(k.id), n = paso(), P = Math.max(1, Math.ceil(C.h.length / 9)) + (C.mover && C.h.length && C.h.length % 9 === 0 ? 1 : 0); C.hoja = Math.max(0, Math.min(C.hoja, P - 1)); C.hoja -= C.hoja % n;
    const celda = q => { const i = C.h[q], c = i && x.carta(i), m = copias.get(i) || 1; return `<button ${C.mover ? `data-cq="${q}" aria-pressed="${C.sel === q}"${C.sel == null && !i ? ' disabled' : ''}` : c ? `data-id="${i}"` : 'disabled'} class="bolsillo" aria-label="${esc(c ? c.nombre + (m > 1 ? `, ${m} copias` : '') : i ? 'Carta desconocida' : 'Hueco vacío')}">${c ? c.img ? img(c, 200) : `<span class="vacia">${esc(c.nombre)}</span>` : i ? '<span class="vacia">?</span>' : ''}${c && m > 1 ? `<b class="copias">×${m}</b>` : ''}</button>`; };
    caja.innerHTML = `<div class="carpeta">${nota}${C.mover ? `<p class="suave" role="status">${C.sel == null ? 'Toca la carta que quieras mover.' : `Ahora toca el hueco donde va <b>${esc(x.carta(C.h[C.sel])?.nombre || 'la carta')}</b>.`}</p>` : ''}<div class="arch">${Array.from({ length: Math.min(n, P - C.hoja) }, (_, p) => `<div class="hoja-a">${Array.from({ length: 9 }, (_, q) => celda((C.hoja + p) * 9 + q)).join('')}</div>`).join('')}${n > 1 && C.hoja + 1 >= P ? VACIA : ''}</div>
      ${P > n ? `<div class="pasa"><button class="redondo" data-cp="-1" aria-label="Página anterior"${C.hoja ? '' : ' disabled'}>${ico('volver')}</button><span>${n > 1 && C.hoja + 1 < P ? `Páginas ${C.hoja + 1} y ${C.hoja + 2}` : `Página ${C.hoja + 1}`} de ${P}</span><button class="redondo gira" data-cp="1" aria-label="Página siguiente"${C.hoja + n < P ? '' : ' disabled'}>${ico('volver')}</button></div>` : ''}
      <div class="acc">${C.mover ? '<button class="pri" data-ca="listo">Listo</button>' : puede ? `<button data-ca="mover">${ico('cambio')}Mover cartas</button>` : ''}${puede && ordenDe(k) ? '<button data-ca="auto">Ordenar solo</button>' : ''}</div>${!k ? '<p class="suave">Para colocar las cartas a tu gusto, abre uno de tus portafolios.</p>' : ''}</div>`;
  }
  function tocarCarpeta(e) { // true si el toque era de la carpeta
    const b = e.target.closest('.carpeta button'); if (!b) return false; const d = b.dataset, m = x.mis(), k = C.cartera;
    if (d.cp) { C.hoja += Number(d.cp) * paso(); x.repinta(); return true; }
    if (d.cq) {
      const q = Number(d.cq); if (C.sel == null) C.sel = C.h[q] ? q : null; else if (C.sel === q) C.sel = null;
      else if (Math.max(q, C.sel) >= HUECOS) { C.sel = null; avisar(`Solo se pueden mover las primeras ${HUECOS} cartas`); }
      else { while (C.h.length <= q) C.h.push(0); [C.h[C.sel], C.h[q]] = [C.h[q], C.h[C.sel]]; C.sel = null; const h = recorta(C.h.slice(0, HUECOS)), g = ordenDe(k); if (g) Object.assign(g, { h, f: Date.now() }); else m.archivos.push({ a: k.id, nombre: k.nombre, h, f: Date.now() }); guardar(); return true; }
      x.repinta(); return true;
    }
    if (d.ca === 'auto') { if (confirm('¿Quitar tu orden? Las cartas volverán a colocarse solas.')) { m.archivos = m.archivos.filter(y => y.a !== k.id); C.sel = null; C.mover = false; guardar('Las cartas se ordenan solas'); } return true; }
    if (d.ca) { C.mover = d.ca === 'mover'; C.sel = null; x.repinta(); return true; }
    return false;
  }
  function ponEn(k) { // elegir carta para un hueco
    const a = x.mis().archivos.find(y => y.a === abierto); elegir({ titulo: 'Elige una carta', pista: 'Nombre o código', busca: buscaCarta(mias), filas: filaCarta, luego: id => { while (a.h.length <= k) a.h.push(0); a.h[k] = id; a.f = Date.now(); sel = null; ficha.close(); guardar(); pintarArchivador(); } });
  }
  function ponVarias() {
    const a = x.mis().archivos.find(y => y.a === abierto), marcas = new Set(), pie = () => { ficha.querySelector('[data-mete]').textContent = marcas.size ? `Añadir ${marcas.size}` : 'Toca las cartas que quieras'; ficha.querySelector('[data-mete]').disabled = !marcas.size; };
    elegir({ titulo: 'Añadir cartas', nota: '<div class="acc fija"><button class="pri" data-mete disabled>Toca las cartas que quieras</button></div>', pista: 'Nombre o código', busca: buscaCarta(mias), filas: c => filaCarta(c).replace('<button ', `<button aria-pressed="${marcas.has(c.id)}" `), luego: id => { marcas.has(id) ? marcas.delete(id) : marcas.add(id); ficha.querySelector(`[data-elige="${id}"]`)?.setAttribute('aria-pressed', marcas.has(id)); pie(); } });
    const antes = ficha.onclick; ficha.onclick = e => { if (!e.target.closest('[data-mete]')) return antes(e); let k = 0; let fuera = 0; for (const id of marcas) { while (a.h[k]) k++; if (k >= HUECOS) { fuera++; continue; } while (a.h.length <= k) a.h.push(0); a.h[k] = id; } a.f = Date.now(); ficha.close(); guardar(fuera ? `No caben ${fuera}: el máximo son ${HUECOS}` : `${marcas.size} ${marcas.size === 1 ? 'carta añadida' : 'cartas añadidas'}`); pintarArchivador(); };
  }
  async function compartirArch(a) {
    const l = a.h.map((id, i) => [id, i + 1, '']).filter(y => y[0]); if (!l.length) return avisar('Esta carpeta está vacía'); let url; try { url = `${location.origin}${location.pathname}#archivador=${await empaquetar(a.nombre, l)}`; } catch { return avisar('Este navegador no permite crear el enlace'); }
    try { if (navigator.share && !grande.matches) await navigator.share({ title: `${a.nombre} en CartDex`, url }); else { await navigator.clipboard.writeText(url); avisar('Enlace copiado: es una foto de cómo está hoy'); } } catch (e) { if (e.name !== 'AbortError') prompt('Copia el enlace:', url); }
  }
  async function imagenArch(a, hoja) {
    avisar('Preparando la imagen…'); const ids = Array.from({ length: 9 }, (_, i) => a.h[hoja * 9 + i]), w = 320, h = Math.round(w * 88 / 63), s = 20, z = document.createElement('canvas'), g = z.getContext('2d'); z.width = w * 3 + s * 4; z.height = h * 3 + s * 4 + 110; g.fillStyle = '#0d1b2a'; g.fillRect(0, 0, z.width, z.height);
    const f = await Promise.all(ids.map(id => { const c = id && x.carta(id); return !c?.img ? null : new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => { if (!x.repon(i)) r(null); }; setTimeout(() => r(null), 12000); i.src = x.foto(c, 400) + (c.jp ? '&c' : '?c'); }); }));
    g.fillStyle = '#f4ead5'; g.font = '700 42px system-ui,sans-serif'; g.fillText(a.nombre, s, 66, z.width - s * 2); ids.forEach((id, i) => { const X = s + i % 3 * (w + s), Y = 100 + Math.floor(i / 3) * (h + s); g.fillStyle = '#1a2e44'; g.fillRect(X, Y, w, h); if (f[i]) g.drawImage(f[i], X, Y, w, h); }); g.fillStyle = '#a9b8c6'; g.font = '400 20px system-ui,sans-serif'; g.fillText(`${location.host} · Página ${hoja + 1}`, s, z.height - 12);
    z.toBlob(async b => { if (!b) return avisar('No se ha podido crear la imagen'); const F = new File([b], 'cartdex-carpeta.png', { type: 'image/png' }); if (!grande.matches && navigator.canShare?.({ files: [F] })) try { return await navigator.share({ files: [F] }); } catch (e) { if (e.name === 'AbortError') return; } bajar(b, F.name); avisar('Imagen guardada'); }, 'image/png');
  }
  async function verArchivador() { // el de otra persona, por enlace
    if (!location.hash.startsWith('#archivador=')) return false; const q = location.hash.slice(12); history.replaceState(null, '', location.pathname); let d; try { d = await desempaquetar(q); } catch { avisar('Ese enlace está cortado o no se puede leer'); return true; }
    const h = []; for (const [id, p] of d.l) if (p <= HUECOS && x.carta(id)) h[p - 1] = id; for (let i = 0; i < h.length; i++) h[i] ||= 0; if (!h.length) { avisar('Esa carpeta está vacía'); return true; } hoja = 0;
    const ver = () => { ficha.innerHTML = `${cab(esc(d.nombre || 'Archivador'), `Carpeta compartida${d.f ? ' el ' + new Date(d.f + 'T12:00').toLocaleDateString('es-ES') : ''} · solo lectura`)}<div class="archivador">${hojas(h, null, false)}</div>`; };
    ver(); ficha.onclick = e => { const b = e.target.closest('[data-hoja]'); if (b) { hoja += Number(b.dataset.hoja) * paso(); return ver(); } comunes(e); }; mostrar(); return true;
  }
  $('#otra').addEventListener('click', e => {
    const b = e.target.closest('.archivador button'); if (!b) return; const d = b.dataset, m = x.mis(), a = m.archivos.find(y => y.a === abierto);
    if (d.abre) { abierto = d.abre; hoja = 0; sel = null; return pintarArchivador(); }
    if (d.hoja) { hoja += Number(d.hoja) * paso(); return pintarArchivador(); }
    if (d.hueco) { const k = Number(d.hueco); if (sel == null) { if (!a.h[k]) return ponEn(k); sel = k; } else if (sel === k) sel = null; else { while (a.h.length <= k) a.h.push(0); [a.h[sel], a.h[k]] = [a.h[k], a.h[sel]]; a.h = recorta(a.h); a.f = Date.now(); sel = null; guardar(); } return pintarArchivador(); }
    switch (d.arch) {
      case 'todos': abierto = null; return pintarArchivador(); case 'suelta': sel = null; return pintarArchivador();
      case 'ver': return x.abrirCarta(a.h[sel]); case 'cambia': return ponEn(sel); case 'quita': a.h[sel] = 0; a.h = recorta(a.h); a.f = Date.now(); sel = null; guardar('Quitada del archivador'); return pintarArchivador();
      case 'varias': return ponVarias(); case 'enlace': return compartirArch(a); case 'imagen': return imagenArch(a, hoja);
      case 'nombre': { const n = prompt('Nombre del archivador:', a.nombre)?.trim().slice(0, 40); if (n) { a.nombre = n; a.f = Date.now(); guardar(); pintarArchivador(); } return; }
      case 'borra': m.archivos = m.archivos.filter(y => y !== a); abierto = null; guardar(`Archivador borrado: ${a.nombre}`); return pintarArchivador();
    }
  });
  grande.addEventListener('change', () => { if (x.pagina() === 'archivador') pintarArchivador(); });

  /* ---------- Lista para Cardmarket ---------- */
  // l = [[cantidad, id de la carta], ...]
  // TCGplayer abre su lista de compra ya rellena, con la versión exacta de cada carta
  function paraTCG(l) {
    const t = new Map(); let sin = 0; for (const [n, id] of l) { const p = x.carta(id)?.tcg; p ? t.set(p, (t.get(p) || 0) + n) : sin++; } if (!l.length) return avisar('No te falta ninguna carta'); if (!t.size) return avisar('TCGplayer no tiene estas cartas');
    ficha.innerHTML = `${cab('Lista para TCGplayer')}<p><b>${t.size === 1 ? '1 carta distinta' : `${t.size} cartas distintas`}</b> listas para buscar.</p><ol class="consejos"><li>Abre la lista: ya va con la versión exacta de cada carta.</li><li>Elige el estado que quieres y pulsa <b>Add to Cart</b>.</li><li>Antes de pagar, mira si el vendedor envía a tu país: muchos solo envían a Estados Unidos.</li></ol>${sin ? `<p class="suave">${sin === 1 ? 'Una carta no está' : `${sin} cartas no están`} en TCGplayer, como las japonesas: búscalas en otro sitio.</p>` : ''}<div class="acc varias"><a class="btn pri" target="_blank" rel="noopener" href="https://www.tcgplayer.com/massentry?productline=One%20Piece%20Card%20Game&c=${[...t].slice(0, 400).map(([p, n]) => `${n}-${p}`).join('||')}">Abrir en TCGplayer</a></div>`; ficha.onclick = comunes; mostrar();
  }
  function paraCardmarket(l, { titulo = 'Lista para Cardmarket', versiones = false } = {}) {
    if (USD) return paraTCG(l);
    const f = l.map(([n, id]) => [n, x.carta(id)]).filter(y => y[1]?.num), sin = l.length - f.length; if (!f.length) return avisar(l.length ? 'Los DON!! no tienen código: hay que buscarlos a mano en Cardmarket' : 'No te falta ninguna carta');
    const t = lineasCM(f.map(([n, c]) => [n, c.en || c.nombre, c.num]));
    ficha.innerHTML = `${cab(titulo)}<ol class="consejos"><li>Copia la lista.</li><li>En Cardmarket, entra en tu cuenta y crea una lista en <b>Comprar → Wants</b>.</li><li>Pégala en el campo para añadir una lista de cartas y pulsa «Añadir».</li><li>Usa el <b>asistente de compras</b> para encontrar la combinación más barata.</li></ol><textarea rows="9" readonly aria-label="Lista para Cardmarket">${esc(t)}</textarea>
      ${versiones ? '<p class="aviso">La lista no distingue versiones: para un Alt Art, Manga o foil, elige la versión en Cardmarket después de pegarla.</p>' : ''}${sin ? `<p class="suave">${sin} DON!! sin código no van en la lista: búscalos a mano.</p>` : ''}<div class="acc varias"><button class="pri" data-copia>Copiar lista</button><a class="btn" target="_blank" rel="noopener" href="https://www.cardmarket.com/es/OnePiece/Wants">Abrir Cardmarket</a></div>`;
    ficha.onclick = async e => { if (!e.target.closest('[data-copia]')) return comunes(e); try { await navigator.clipboard.writeText(t); avisar('Lista copiada'); } catch { ficha.querySelector('textarea').select(); avisar('Mantén pulsada la lista y elige «Copiar»'); } }; mostrar();
  }

  /* ---------- Hoja de cálculo ---------- */
  const M = n => n ? USD ? n * FIJO : n : n === 0 ? 0 : null, deCSV = y => y.pagado == null || !(y.usd ?? USD) ? y.pagado : y.pagado / FIJO;
  function exportar() {
    const m = x.mis(), filas = [], c4 = c => [c.num, c.en || c.nombre, c.set, c.idioma, x.etiqueta(c)], perdida = v => ['', v.nombre, '', '', ''];
    for (const k of m.carteras) for (const y of k.cartas) { const c = x.carta(y.id); filas.push([k.nombre, 'Carta', ...(c ? c4(c) : perdida(y)), y.estado, y.n, M(y.pagado), M(c?.precio), M(c?.precio && c.precio * y.n), y.id]); }
    for (const v of m.graduadas) { const c = x.carta(v.id); filas.push(['Gradeadas', 'Gradeada', ...(c ? c4(c) : perdida(v)), `${v.casa} ${v.nota}`, 1, M(v.pagado), M(v.valor ?? c?.precio), M(valorG(v)), v.id]); }
    for (const v of m.sellado) { const p = x.producto(v.id); filas.push(['Sellado', 'Sellado', '', p?.nombre || v.nombre, p?.set || '', p?.idioma || '', p ? CLASES[p.clase] : '', '', v.n, M(v.pagado), M(p?.precio), M(p?.precio && valorS(v)), v.id]); }
    if (!filas.length) return avisar('Todavía no tienes nada que exportar'); bajar(aCSV(filas, USD), `cartdex-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8'); avisar('Archivo guardado: ábrelo con Excel');
  }
  async function importar(f) {
    if (f.size > 5e6) return avisar('Ese archivo es demasiado grande'); let r = null; try { r = casar(leerCSV(await f.text()), { id: i => x.carta(i), num: x.versiones, sello: x.producto }); } catch { /* no se entiende */ }
    if (!r) return avisar('No entiendo ese archivo: necesita una fila con los nombres de las columnas y otra por carta'); if (!r.cartas.length && !r.sellado.length) return avisar('No he encontrado cartas de One Piece en ese archivo');
    const n = suma(r.cartas, y => y.n), varias = new Set(r.cartas.map(y => y.carp).filter(Boolean)).size > 1;
    ficha.innerHTML = `${cab('Importar lista')}<p><b>${n} ${n === 1 ? 'carta' : 'cartas'}</b>${r.sellado.length ? ` y <b>${suma(r.sellado, y => y.n)} productos sellados</b>` : ''} listas para añadir.</p>${r.dudosas ? `<p class="aviso">En ${r.dudosas} hay varias versiones posibles y he puesto la más barata. Repásalas después.</p>` : ''}${r.graduadas ? `<p class="suave">${r.graduadas} gradeadas no se importan: añádelas a mano con su nota.</p>` : ''}
      ${r.fuera.length ? `<details><summary>${r.fuera.length === 1 ? '1 fila no reconocida' : `${r.fuera.length} filas no reconocidas`}</summary><p class="suave">${r.fuera.slice(0, 40).map(esc).join('<br>')}${r.fuera.length > 40 ? '<br>…' : ''}</p></details>` : ''}<form><div class="campos una"><label>Se guardan en un portafolio nuevo<input name="nombre" maxlength="40" required value="${esc(f.name.replace(/\.\w+$/, '').slice(0, 40) || 'Importado')}"></label></div>${varias ? '<label class="rapido"><span>Respetar los portafolios del archivo<small>Crea uno por cada nombre</small></span><input type="checkbox" name="cada" role="switch"></label>' : ''}<p class="suave">No borra nada de lo que ya tienes.</p><div class="acc"><button class="pri">Importar</button></div></form>`;
    ficha.onclick = comunes; ficha.querySelector('form').onsubmit = e => {
      e.preventDefault(); const F = e.target, m = x.mis(), ks = new Map(), de = y => { const k = F.cada?.checked && y.carp ? y.carp.slice(0, 40) : F.nombre.value.trim() || 'Importado'; if (!ks.has(k)) ks.set(k, x.nuevaCartera(k)); return ks.get(k); };
      for (const y of r.cartas) x.meter(de(y), { id: y.id, n: y.n, pagado: deCSV(y), alta: Date.now(), nombre: x.carta(y.id).nombre, estado: y.estado });
      for (const y of r.sellado) { const s = m.sellado.find(v => v.id === y.id); if (s) s.n = Math.min(9999, s.n + y.n); else m.sellado.push({ id: y.id, n: y.n, pagado: deCSV(y), alta: Date.now(), nombre: x.producto(y.id).nombre }); }
      m.carteras.push(...ks.values()); ficha.close(); guardar(`Lista importada: ${n} cartas`);
    }; mostrar();
  }

  $('#lista').addEventListener('click', e => { const b = e.target.closest('[data-col],[data-sello],[data-grad]'); if (!b) return; const d = b.dataset; if (d.col === 'sellado') nuevoSellado(); else if (d.col === 'graduada') nuevaGraduada(); else if (d.col === 'cm') paraCardmarket(x.mis().deseos.map(i => [1, i]), { versiones: true }); else if (d.sello) formSellado(Number(d.sello)); else { const v = x.mis().graduadas.find(y => y.g === d.grad); if (v) formGraduada(v.id, v.g); } });
  return { total, tienda, verProducto: (id, vuelve) => formSellado(id, true, vuelve), enST: () => !S.lado && S.clase === 'm', cajaST: s => x.productos().find(p => p.set === s && grupo(p) === 'm')?.img || 0, verST: () => { Object.assign(S, { lado: '', clase: 'm', tope: 48 }); $('#s-q').value = ''; tienda(); }, refresca, sellado: () => suma(x.mis().sellado, valorS), graduadas: () => suma(x.mis().graduadas, valorG), pintarSellado, pintarGraduadas, formGraduada, sello, pintarArchivador, verArchivador, carpeta, tocarCarpeta, conOrden: k => !!ordenDe(k), viejos, borraViejos() { const v = new Set(viejos()), m = x.mis(); if (!v.size) return; m.archivos = m.archivos.filter(y => !v.has(y)); guardar('Archivador antiguo borrado'); }, enlaceCarpeta: nombre => compartirArch({ nombre, h: C.h.slice(0, HUECOS) }), imagenCarpeta: nombre => imagenArch({ nombre, h: C.h }, C.hoja), paraCardmarket, exportar, importar, cambiaCuenta: () => { abierto = sel = null; C.k = '-'; } };
}
