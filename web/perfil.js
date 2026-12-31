// Perfil personalizable: foto, lema, color, vitrina con las mejores cartas y logros. Se comparte en un enlace que lleva los datos dentro.
import { textoAEnlace, enlaceATexto } from './juego.js';
import { leerImagen, propia, vars, encuadrar, reducir, pedir } from './imagenes.js';
import { leerMesa } from './mesa.js';
import { cumplidas } from './misiones.js';
import { BANNERS, MARCOS, FONDOS, RANGOS, rango, titulos } from './adornos.js';
export const TOPE = 9;
const COLORES = { mar: ['Mar', '#1b7fc0', '#0b3a66'], fuego: ['Fuego', '#e0523a', '#7a1626'], bosque: ['Bosque', '#2f9e68', '#0f4a3a'], uva: ['Uva', '#8a5bd0', '#3a1d70'], noche: ['Noche', '#4a5668', '#141b26'], oro: ['Oro', '#b87a12', '#5c3403'], rosa: ['Rosa', '#d6539a', '#6d1c55'] };
const de = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) ? k : '';
const COD = /^([A-Z]{2,3}\d\d|P)-\d{3}$/, texto = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n), entero = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
export function leerPerfil(p) {
  return { nombre: texto(p?.nombre, 24), lema: texto(p?.lema, 120), color: Object.hasOwn(COLORES, p?.color) ? p.color : 'oro', cara: Number.isInteger(p?.cara) ? p.cara : 0,
    vitrina: [...new Set((Array.isArray(p?.vitrina) ? p.vitrina : []).filter(Number.isInteger))].slice(0, TOPE), mazo: typeof p?.mazo === 'string' && /^[a-z0-9]{6,24}$/.test(p.mazo) ? p.mazo : '', valor: p?.valor ? 1 : 0,
    banner: de(BANNERS, p?.banner), marco: de(MARCOS, p?.marco), fondo: de(FONDOS, p?.fondo), titulo: typeof p?.titulo === 'string' && /^[\w-]{1,24}$/.test(p.titulo) ? p.titulo : '', arte: Number.isInteger(p?.arte) ? p.arte : 0,
    iCara: leerImagen(p?.iCara, 'iCara'), iBanner: leerImagen(p?.iBanner, 'iBanner'), iFondo: leerImagen(p?.iFondo, 'iFondo'), pag: p?.pag === 'color' || p?.pag === 'imagen' ? p.pag : '', fonT: p?.fonT ? 1 : 0,
    alias: typeof p?.alias === 'string' && /^[a-z0-9._-]{3,20}$/.test(p.alias) ? p.alias : '', noCmp: p?.noCmp ? 1 : 0, liga: p?.liga ? 1 : 0, mesa: leerMesa(p?.mesa) };
}
// id: [icono, nombre, cómo se consigue, ¿lo tiene?]
const LOGROS = {
  primera: ['escanear', 'Primer botín', 'Guarda tu primera carta', d => d.cartas >= 1], cien: ['coleccion', 'Cofre lleno', 'Junta 100 cartas', d => d.cartas >= 100], mil: ['coleccion', 'Isla del tesoro', 'Junta 1.000 cartas', d => d.cartas >= 1000],
  joya: ['venta', 'Joya', 'Ten una carta de 100 € o más', d => d.mejor >= 100], manga: ['imagen', 'Viñeta', 'Consigue una carta Manga', d => d.tipos.has('manga')], sp: ['corazon', 'Edición especial', 'Consigue una SP', d => d.tipos.has('sp')],
  tesoro: ['buscar', 'Cazatesoros', 'Consigue una Treasure Rare', d => d.tipos.has('tr')], media: ['grafica', 'Media ruta', 'Llega al 50 % de una colección', d => d.pct >= 50], entera: ['ok', 'Grand Line', 'Completa una colección', d => d.pct >= 100],
  mazo: ['mazos', 'Capitán', 'Guarda un mazo', d => d.mazos >= 1], diez: ['cambio', 'Veterano', 'Apunta 10 partidas', d => d.partidas >= 10], ganador: ['subir', 'Imparable', 'Gana 25 partidas', d => d.ganadas >= 25],
};

export function iniciarPerfil(x) {
  const { $, esc, ico, img, foto, eur, avisar, guardar, ficha, mostrar, comunes, irA, carta, cartas, poseidas, albumes, progreso } = x, P = () => x.mis().perfil;
  // Colecciones con código, una por idioma. No cambian hasta que se cargan otras cartas
  let memo = null, deCartas = null;
  function sets() {
    if (deCartas === cartas()) return memo; const m = new Map();
    for (const idioma of ['EN', 'JP']) for (const a of albumes(idioma)) { const cod = x.codigoSet(a.nombre); if (a.k > 2 || !cod || a.base.length < 5 || /pre-errata|\(asia\)/i.test(a.nombre) || m.has(`${idioma}-${cod}`)) continue; m.set(`${idioma}-${cod}`, { id: `${idioma}-${cod}`, cod, idioma, nombre: a.nombre, k: a.k, base: a.base, esp: a.esp }); }
    deCartas = cartas(); return memo = [...m.values()];
  }
  function datos() {
    const m = x.mis(), t = poseidas(), mias = [...t].map(carta).filter(Boolean), suma = m.carteras.flatMap(c => c.cartas), copias = suma.reduce((s, y) => s + y.n, 0), en = new Set(suma.map(y => y.id)), van = new Map(), hechos = [];
    let pct = 0; for (const a of sets()) { const n = progreso(a.base, t); van.set(a.id, [n, progreso(a.esp, t)]); if (n === a.base.length) hechos.push(a.id); pct = Math.max(pct, n / a.base.length * 100); }
    const d = { cartas: copias + [...t].filter(i => !en.has(i)).length, distintas: mias.length, valor: suma.reduce((s, y) => s + (carta(y.id)?.precio || 0) * y.n, 0), mejor: mias.reduce((s, c) => Math.max(s, c.enEur ?? c.precio ?? 0), 0), tipos: new Set(mias.map(c => c.tipo)), pct, sets: hechos, van, misiones: cumplidas(m.semanas), mazos: m.mazos.length, partidas: m.partidas.length, ganadas: m.partidas.filter(p => p.g && p.o !== 'f').length };
    d.logros = Object.keys(LOGROS).filter(k => LOGROS[k][3](d)); d.titulos = titulos(sets(), d);
    d.puntos = d.distintas + d.misiones * 10 + d.logros.length * 25 + hechos.reduce((s, i) => s + (/-(ST|SD|LT)/.test(i) ? 25 : 150), 0); return d;
  }
  const tiene = (o, k, d) => o[k].at(-1)(d) ? k : '';
  // Lo que se enseña: igual para el tuyo y para el que llega por un enlace. Solo sale lo que está desbloqueado
  function visible(p = P(), d = datos()) {
    const z = x.mis().mazos.find(y => y.m === p.mazo), t = d.titulos.find(y => y.id === p.titulo && y.ok);
    return { ...p, nombre: p.nombre || x.apodo() || 'Tu nombre', vitrina: p.vitrina.filter(i => carta(i)), num: [d.cartas, d.distintas, d.sets.length, d.partidas, d.ganadas], valor: p.valor ? Math.round(d.valor) : null, lider: z ? [z.l, z.nombre] : null, logros: d.logros,
      banner: tiene(BANNERS, p.banner, d), marco: tiene(MARCOS, p.marco, d), fondo: tiene(FONDOS, p.fondo, d), titulo: t ? t.id : '', tit: t, puntos: d.puntos, medallas: d.sets };
  }
  const cara = v => carta(v.cara) || carta(v.vitrina[0]) || (v.lider && x.versiones(v.lider[0])?.[0]);
  const retrato = v => { const c = cara(v); return `<span class="marco${v.marco ? ' m-' + v.marco : ''}"><span class="retrato">${v.iCara ? propia(v.iCara, 'iCara') : c ? img(c, 400) : ico('portafolio')}</span></span>`; };
  const tinte = v => `style="--c1:${COLORES[v.color][1]};--c2:${COLORES[v.color][2]}"`;
  const lienzo = k => k ? `<i class="lienzo${k === 'aurora' ? ' aurora' : ''}" style='background-image:${BANNERS[k][1]};background-size:${BANNERS[k][2]}'></i>` : '';
  const chapa = t => t ? `<span class="titulo r${t.r}">${esc(t.t)}</span>` : '';
  const tela = v => v.iBanner ? `<span class="propio">${propia(v.iBanner, 'iBanner')}</span>` : '';
  const lona = (v, pista = '') => { const c = v.iBanner ? null : carta(v.arte); return `<div class="lona${c?.img ? ' con-arte' : ''}" ${tinte(v)}>${c?.img ? img(c, 400).replace('<img', '<img class="fondo"') : ''}${tela(v)}${lienzo(v.banner)}${v.puntos == null ? '' : `<span class="rango">${ico('grafica')}${RANGOS[rango(v.puntos)][1]}</span>`}${retrato(v)}<div><h2>${esc(v.nombre)}</h2>${chapa(v.tit)}${v.lema ? `<p>${esc(v.lema)}</p>` : pista}</div></div>`; };
  const medalla = (s, n = s.base.length) => { const c = s.base.flat().reduce((m, y) => y.img && (!m || (y.precio || 0) > (m.precio || 0)) ? y : m, null), ya = n >= s.base.length; return `<li class="${ya ? 'ya' : ''}" style="--p:${Math.floor(n / s.base.length * 100)}"><span>${c ? img(c, 200) : ''}</span><b>${s.cod}${s.idioma === 'JP' ? ' JP' : ''}</b><small>${ya ? '¡Completa!' : `${n} / ${s.base.length}`}</small></li>`; };
  function pinta(v, mio, d) {
    const [n, dis, comp, par, gan] = v.num, l = v.lider && x.versiones(v.lider[0])?.[0], hueco = mio && v.vitrina.length < TOPE, r = rango(v.puntos), sig = RANGOS[r + 1], S = sets(), hechas = S.filter(s => v.medallas.includes(s.id));
    const cerca = mio ? S.filter(s => d.van.get(s.id)[0] && !d.sets.includes(s.id)).sort((a, b) => d.van.get(b.id)[0] / b.base.length - d.van.get(a.id)[0] / a.base.length).slice(0, 6) : [];
    return `${lona(v, mio ? '<p>Pulsa el lápiz: elige banner, título, marco y foto.</p>' : '')}
      <div class="panel"><p class="datos"><span><b>${n.toLocaleString('es-ES')}</b>${n === 1 ? 'carta' : 'cartas'}</span><span><b>${dis.toLocaleString('es-ES')}</b>distintas</span>${v.valor != null ? `<span><b>${eur(v.valor)}</b>valor</span>` : ''}${comp ? `<span><b>${comp}</b>${comp === 1 ? 'colección completa' : 'colecciones completas'}</span>` : ''}${par ? `<span><b>${Math.round(gan / par * 100)} %</b>victorias en ${par} ${par === 1 ? 'partida' : 'partidas'}</span>` : ''}</p>
        ${mio ? `<p class="nivel"><b>${RANGOS[r][1]}</b><small>${sig ? `Te faltan ${(sig[0] - v.puntos).toLocaleString('es-ES')} puntos para ${sig[1]}` : 'Has llegado al rango más alto'}</small></p><span class="barra"><i style="width:${sig ? (v.puntos - RANGOS[r][0]) / (sig[0] - RANGOS[r][0]) * 100 : 100}%"></i></span><p class="suave mini">Cada carta distinta suma 1 punto, cada misión semanal 10, cada logro 25 y cada colección completa 150 (los mazos de inicio, 25).</p>` : ''}</div>
      <div class="cols"><div><h2 class="sub">Vitrina${mio && v.vitrina.length ? ` <button class="llano" data-vitrina>Cambiar</button>` : ''}</h2>
      ${v.vitrina.length ? `<div class="rejilla vitrina${v.fondo ? ' f-' + v.fondo : ''}" ${tinte(v)}>${v.vitrina.map(i => carta(i)).map(k => `<button data-id="${k.id}" aria-label="${esc(k.nombre)}"><span class="cromo${k.tipo ? ' brilla' : ''}">${img(k, 400)}</span><b class="una">${esc(k.nombre)}</b><small class="suave">${esc([k.num, x.etiqueta(k)].filter(Boolean).join(' · '))}</small></button>`).join('')}${hueco ? `<button data-vitrina aria-label="Añadir a la vitrina"><span class="cromo hueco">${ico('mas')}</span></button>` : ''}</div>`
        : mio ? `<div class="panel muro">${ico('coleccion')}<h2>Enseña tus mejores cartas</h2><p>Elige hasta ${TOPE} y ordénalas como quieras.</p>${dis ? '<button class="pri" data-vitrina>Elegir cartas</button><button class="llano" data-valiosas>Poner las más valiosas</button>' : '<button class="pri" data-escanear>Añadir mi primera carta</button>'}</div>` : '<p class="suave">Aún no ha puesto cartas.</p>'}
      </div><div>${hechas.length || mio ? `<h2 class="sub">Medallas <small>${hechas.length}</small></h2>${hechas.length ? `<ul class="medallas">${hechas.map(s => medalla(s)).join('')}</ul>` : '<p class="suave">Completa una colección para ganar su medalla y su título.</p>'}` : ''}
      ${cerca.length ? `<h2 class="sub">Las que llevas más avanzadas</h2><ul class="medallas">${cerca.map(s => medalla(s, d.van.get(s.id)[0])).join('')}</ul>` : ''}
      ${mio ? `<h2 class="sub">Títulos <small>${d.titulos.filter(t => t.ok).length} / ${d.titulos.length}</small> <button class="llano" data-titulos>Ver todos</button></h2><div class="titulos-p">${d.titulos.filter(t => t.ok).sort((a, b) => b.r - a.r).slice(0, 8).map(chapa).join('') || '<p class="suave">Guarda tu primera carta para conseguir uno.</p>'}</div>` : ''}
      ${v.lider ? `<h2 class="sub">Mazo favorito</h2><div class="panel fav-mazo">${l ? `<span class="cara">${img(l, 200)}</span>` : ''}<span><b>${esc(v.lider[1])}</b><small class="suave">${esc([l?.nombre, v.lider[0]].filter(Boolean).join(' · '))}</small></span></div>` : ''}
      </div></div>
      <h2 class="sub">Logros <small>${v.logros.length} / ${Object.keys(LOGROS).length}</small></h2><ul class="logros">${Object.entries(LOGROS).filter(([k]) => mio || v.logros.includes(k)).map(([k, [i, t, q]]) => `<li${v.logros.includes(k) ? '' : ' class="no"'}>${ico(i)}<span><b>${t}</b><small>${q}</small></span></li>`).join('')}</ul>
      ${mio && x.quien()?.google === false ? `<h2 class="sub">Tu cuenta</h2><div class="panel vinculo"><span><b>Vincula tu correo</b><small class="suave">Es opcional. Se hace con Google y sirve para no perder la cuenta si olvidas la contraseña.</small></span><button data-vincular>Vincular</button></div>` : ''}`;
  }
  // Aviso cuando se consigue algo nuevo. La primera vez en un dispositivo solo se apunta lo que ya hay
  function premios(d) {
    const q = x.quien(); if (!q) return; const k = 'op-premios-' + q.uid, todo = [...d.titulos.filter(t => t.ok).map(t => t.id), ...['BANNERS', 'MARCOS', 'FONDOS'].flatMap((n, i) => { const o = [BANNERS, MARCOS, FONDOS][i]; return Object.keys(o).filter(y => y && o[y].at(-1)(d)).map(y => `${n}:${y}`); })];
    let ya = null; try { ya = JSON.parse(localStorage.getItem(k)); } catch { /* se vuelve a apuntar */ } const nuevos = Array.isArray(ya) ? todo.filter(i => !ya.includes(i)) : [];
    if (!Array.isArray(ya) || nuevos.length) localStorage.setItem(k, JSON.stringify([...new Set([...(ya || []), ...todo])])); if (!nuevos.length) return;
    const t = d.titulos.filter(y => nuevos.includes(y.id)).sort((a, b) => b.r - a.r || b.id.startsWith('s-') - a.id.startsWith('s-'))[0], otros = nuevos.length - (t ? 1 : 0); let e = $('#premio'); if (!e) { e = document.createElement('div'); e.id = 'premio'; e.setAttribute('role', 'status'); document.body.append(e); }
    e.innerHTML = `<i class="confeti">${'<u></u>'.repeat(14)}</i><small>${t ? 'Título conseguido' : 'Recompensa conseguida'}</small>${t ? chapa(t) : '<b>Tienes adornos nuevos</b>'}${t && otros ? `<small>y ${otros} ${otros === 1 ? 'recompensa' : 'recompensas'} más</small>` : ''}<span class="acc"><button class="pri" data-poner>${t ? 'Ponérmelo' : 'Verlos'}</button><button data-luego>Luego</button></span>`;
    e.hidden = false; if (e.showPopover) { e.popover = 'manual'; try { e.hidePopover(); e.showPopover(); } catch { /* se ve igual */ } } clearTimeout(e.fin); const quitar = () => { e.hidden = true; }; e.fin = setTimeout(quitar, 9000);
    e.onclick = y => { if (y.target.closest('[data-luego]')) return quitar(); if (!y.target.closest('[data-poner]')) return; quitar(); if (ficha.open) ficha.close(); irA('perfil'); if (t) { P().titulo = t.id; guardar('Título puesto'); } else { pintar(); editar(undefined, 'banner'); } };
  }
  // Fondo de la página del perfil o, si se elige, de toda la app
  function pintarFondo() {
    const p = x.quien() ? P() : {}, h = document.documentElement.classList, hay = p.pag === 'color' || (p.pag === 'imagen' && p.iFondo); let e = $('#mifondo');
    h.toggle('mf', !!hay); h.toggle('mf-todo', !!hay && !!p.fonT); if (!hay) return e?.remove(); if (!e) { e = document.createElement('div'); e.id = 'mifondo'; document.body.prepend(e); }
    const s = p.pag === 'color' ? p.color : JSON.stringify(p.iFondo); if (e.de === s) return; e.de = s;
    e.style = p.pag === 'color' ? `--v:55%;background:linear-gradient(160deg,${COLORES[p.color][1]},${COLORES[p.color][2]})` : `--v:${p.iFondo.v}%`; e.innerHTML = p.pag === 'color' ? '' : propia(p.iFondo, 'iFondo');
  }
  function pintar() {
    pintarFondo();
    const lleno = cartas().length, d = lleno && x.quien() ? datos() : null, p = P(), v = d ? visible(p, d) : { ...p, marco: '', vitrina: p.vitrina.filter(i => carta(i)) }, nom = p.nombre || x.apodo();
    $('#b-perfil').innerHTML = `${d ? tela(v) + lienzo(v.banner) : ''}${retrato(v)}<span><b>${esc(nom || 'Tu perfil')}</b>${chapa(v.tit)}${v.tit ? '' : `<small>${p.vitrina.length ? 'Ver mi perfil y mi vitrina' : 'Crea tu perfil y enseña tus mejores cartas'}</small>`}</span>`; $('#b-perfil').style = `--c1:${COLORES[p.color][1]};--c2:${COLORES[p.color][2]}`;
    $('#b-yo').innerHTML = `${retrato(v)}<span>${esc(nom || 'Mi perfil')}</span>`; $('#b-yo').style = $('#b-perfil').getAttribute('style');
    if (d) { if (!$('#v-perfil').hidden) $('#perfil').innerHTML = pinta(v, true, d); premios(d); }
  }
  const cab = (t, nota = '') => `<div class="cab"><h2>${t}${nota && `<small class="suave">${nota}</small>`}</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>`;

  // Editor con vista previa. Trabaja sobre un borrador: nada cambia hasta pulsar Guardar
  function editar(b = { ...P() }, pestana = 'datos') {
    const d = datos(), z = x.mis().mazos, PES = [['datos', 'Datos'], ['banner', 'Banner'], ['titulo', 'Título'], ['marco', 'Marco'], ['fondo', 'Vitrina'], ['pag', 'Fondo']];
    const op = (campo, k, nombre, muestra, ok, como) => `<button type="button" class="adorno" data-campo="${campo}" data-k="${k}" aria-pressed="${b[campo] === k}"${ok ? '' : ' aria-disabled="true"'}>${muestra}<b>${esc(nombre)}</b>${ok ? '' : `<small>${ico('ok')}${esc(como)}</small>`}</button>`;
    const color = () => `<fieldset class="colores"><legend>Color</legend>${Object.entries(COLORES).map(([k, [t, a, c]]) => `<label title="${t}"><input type="radio" name="color" value="${k}" aria-label="${t}"${b.color === k ? ' checked' : ''}><i style="background:linear-gradient(150deg,${a},${c})"></i></label>`).join('')}</fieldset>`;
    const filaT = t => `<button type="button" class="fila-t" data-campo="titulo" data-k="${t.id}" aria-pressed="${b.titulo === t.id}"${t.ok ? '' : ' aria-disabled="true"'}>${chapa(t)}<small>${esc(t.como)}${t.ok || t.meta === 1 ? '' : ` · ${Math.floor(t.n).toLocaleString('es-ES')} / ${t.meta.toLocaleString('es-ES')}`}</small>${t.ok ? '' : `<span class="barra"><i style="width:${t.n / t.meta * 100}%"></i></span>`}</button>`;
    // Encuadre de una imagen propia: se arrastra en cualquiera de las muestras y cambia en todas
    const encuadre = (k, cuadros) => `<div class="cuadros">${cuadros.map(([t, cl]) => `<figure class="${cl}"><span class="cuadro"${k === 'iFondo' ? ` style="--v:${b[k].v}%"` : ''} data-mueve="${k}">${propia(b[k], k)}</span><figcaption>${t}</figcaption></figure>`).join('')}</div><p class="suave mini">Arrastra la imagen para encuadrarla.</p>
      <label class="desliza">Tamaño<input type="range" min="1" max="4" step="0.05" value="${b[k].z}" data-zoom="${k}"></label>${k === 'iFondo' ? `<label class="desliza">Suavizar<input type="range" min="20" max="90" step="5" value="${b[k].v}" data-velo></label>` : ''}`;
    const subir = (k, t) => `<button type="button" data-sube="${k}">${ico('imagen')}${b[k] ? 'Cambiar imagen' : t}</button>`;
    const PANEL = {
      datos: () => `<div class="foto-p">${b.iCara ? '' : retrato(visible(b, d))}<div class="acc">${subir('iCara', 'Subir una foto')}<button type="button" data-carta="cara">Usar una carta</button>${b.iCara ? '<button type="button" class="llano" data-borra="iCara">Quitar la mía</button>' : ''}</div></div>${b.iCara ? encuadre('iCara', [['Tu foto', 'redonda']]) : ''}<div class="campos una"><label>Nombre<input name="nombre" maxlength="24" autocomplete="off" placeholder="Tu apodo" value="${esc(b.nombre || x.apodo())}"></label><label>Lema<input name="lema" maxlength="120" autocomplete="off" placeholder="Por ejemplo: Busco la Manga de Zoro" value="${esc(b.lema)}"></label>
        ${z.length ? `<label>Mazo favorito<select name="mazo"><option value="">Ninguno</option>${z.map(y => `<option value="${y.m}"${y.m === b.mazo ? ' selected' : ''}>${esc(y.nombre)}</option>`).join('')}</select></label>` : ''}</div><label class="ver"><input type="checkbox" name="valor"${b.valor ? ' checked' : ''}> Enseñar cuánto vale mi colección</label>`,
      banner: () => `${color()}<div class="acc">${subir('iBanner', 'Subir una imagen')}<button type="button" data-carta="arte">Usar una carta</button>${b.iBanner ? '<button type="button" class="llano" data-borra="iBanner">Quitar la mía</button>' : carta(b.arte) ? '<button type="button" data-sin-arte>Quitar ilustración</button>' : ''}</div>${b.iBanner ? encuadre('iBanner', [['Móvil', 'b-movil'], ['Ordenador', 'b-pc']]) : ''}<h3>Dibujo por encima</h3><div class="adornos" ${tinte(b)}>${Object.entries(BANNERS).map(([k, y]) => op('banner', k, y[0], `<span class="muestra">${lienzo(k)}</span>`, y.at(-1)(d), y[3])).join('')}</div>`,
      marco: () => `<div class="adornos chicos" ${tinte(b)}>${Object.entries(MARCOS).map(([k, y]) => op('marco', k, y[0], retrato({ ...visible(b, d), marco: k }), y.at(-1)(d), y[1])).join('')}</div>`,
      fondo: () => `<p class="suave">El fondo donde lucen tus cartas.</p><div class="adornos chicos" ${tinte(b)}>${Object.entries(FONDOS).map(([k, y]) => op('fondo', k, y[0], `<span class="muestra vitrina${k ? ' f-' + k : ''}"></span>`, y.at(-1)(d), y[1])).join('')}</div>`,
      pag: () => `<p class="suave">Lo que se ve detrás de tu perfil.</p><div class="tipos">${[['', 'Mapa'], ['color', 'Mi color'], ['imagen', 'Mi imagen']].map(([k, t]) => `<button type="button" data-pag="${k}" aria-pressed="${b.pag === k}">${t}</button>`).join('')}</div>
        ${b.pag === 'color' ? color() : ''}${b.pag === 'imagen' && b.iFondo ? `${encuadre('iFondo', [['Móvil', 'f-movil'], ['Ordenador', 'f-pc']])}<div class="acc">${subir('iFondo', '')}<button type="button" class="llano" data-borra="iFondo">Quitar</button></div>` : ''}
        ${b.pag ? `<label class="ver"><input type="checkbox" name="fonT"${b.fonT ? ' checked' : ''}> Usarlo en toda la app</label>` : ''}`,
      titulo: () => { const si = d.titulos.filter(t => t.ok).sort((a, c) => c.r - a.r), no = d.titulos.filter(t => !t.ok).sort((a, c) => c.n / c.meta - a.n / a.meta || a.r - c.r); return `<button type="button" class="fila-t" data-campo="titulo" data-k="" aria-pressed="${!b.titulo}"><b>Sin título</b></button>${si.map(filaT).join('')}<h3>Por conseguir</h3>${no.slice(0, 20).map(filaT).join('')}<details><summary>Ver los otros ${no.length - 20}</summary>${no.slice(20).map(filaT).join('')}</details>`; },
    };
    ficha.innerHTML = `${cab('Personalizar perfil')}<div class="previa"></div><div class="tipos pestanas">${PES.map(([k, t]) => `<button type="button" data-pes="${k}">${t}</button>`).join('')}</div><form><div data-panel></div><div class="acc fija"><button class="pri">Guardar perfil</button></div></form>`;
    const f = ficha.querySelector('form'), panel = f.querySelector('[data-panel]');
    const previa = () => { ficha.querySelector('.previa').innerHTML = lona(visible(b, d)); };
    const panelar = () => { panel.innerHTML = PANEL[pestana](); for (const y of ficha.querySelectorAll('[data-pes]')) y.setAttribute('aria-pressed', y.dataset.pes === pestana); previa(); };
    const toma = () => { if (f.nombre) { b.nombre = f.nombre.value; b.lema = f.lema.value; b.valor = f.valor.checked ? 1 : 0; if (f.mazo) b.mazo = f.mazo.value; } if (f.color) b.color = f.color.value; if (f.fonT) b.fonT = f.fonT.checked ? 1 : 0; };
    const mover = (k, m) => { b[k] = leerImagen({ ...b[k], ...m }, k); for (const i of ficha.querySelectorAll(`.propia[data-p=${k}]`)) i.style = vars(b[k]); };
    const sube = async k => { toma(); const a = await pedir(); if (!a || !f.isConnected) return; try { avisar('Preparando la imagen…'); const m = await reducir(a, k); if (!f.isConnected) return; toma(); b[k] = k === 'iFondo' && b[k] ? { ...m, v: b[k].v } : m; if (k === 'iFondo') b.pag = 'imagen'; panelar(); avisar('Imagen puesta. Arrástrala para encuadrarla'); } catch (e) { avisar(e.message); } };
    panel.onpointerdown = e => {
      const q = e.target.closest('[data-mueve]'); if (!q) return; e.preventDefault(); const k = q.dataset.mueve, i = q.querySelector('img'), r = q.getBoundingClientRect(), s = Math.max(r.width / i.naturalWidth, r.height / i.naturalHeight) * b[k].z, sx = i.naturalWidth * s - r.width, sy = i.naturalHeight * s - r.height, x0 = b[k].x, y0 = b[k].y; try { q.setPointerCapture(e.pointerId); } catch { /* sigue sin captura */ }
      q.onpointermove = o => mover(k, { x: sx > 1 ? x0 - (o.clientX - e.clientX) / sx * 100 : x0, y: sy > 1 ? y0 - (o.clientY - e.clientY) / sy * 100 : y0 }); q.onpointerup = q.onpointercancel = () => { q.onpointermove = null; };
    };
    f.oninput = e => { const o = e.target.dataset; if (o.zoom) return mover(o.zoom, { z: Number(e.target.value) }); if ('velo' in o) { mover('iFondo', { v: Number(e.target.value) }); for (const y of panel.querySelectorAll('.cuadro')) y.style.setProperty('--v', b.iFondo.v + '%'); return; } toma(); if (e.target.name === 'color') for (const y of panel.querySelectorAll('.adornos')) y.style = `--c1:${COLORES[b.color][1]};--c2:${COLORES[b.color][2]}`; previa(); };
    ficha.onclick = e => {
      const y = e.target.closest('button'), q = y?.dataset; if (!q) return comunes(e);
      if (q.pes) { toma(); pestana = q.pes; panelar(); y.scrollIntoView({ block: 'nearest', inline: 'center' }); return; }
      if (q.sube) return sube(q.sube);
      if (q.borra) { toma(); b[q.borra] = null; if (q.borra === 'iFondo') b.pag = ''; return panelar(); }
      if ('pag' in q) { toma(); if (q.pag === 'imagen' && !b.iFondo) return sube('iFondo'); b.pag = q.pag; return panelar(); }
      if (q.carta) { toma(); return elegir(q.carta, b, pestana); }
      if ('sinArte' in q) { b.arte = 0; return panelar(); }
      if (q.campo) { if (y.getAttribute('aria-disabled')) return avisar(`Aún no lo tienes: ${y.querySelector('small').textContent}`); b[q.campo] = q.k; for (const o of panel.querySelectorAll('[data-campo]')) o.setAttribute('aria-pressed', o === y); return previa(); }
      comunes(e);
    };
    f.onsubmit = e => { e.preventDefault(); toma(); Object.assign(P(), leerPerfil(b)); ficha.close(); guardar('Perfil guardado'); };
    panelar(); mostrar();
  }
  // Elegir una carta para el borrador (foto o fondo del banner) o la vitrina (hasta nueve, en el orden en que se tocan)
  function elegir(una = '', borrador, pestana) {
    const p = P(), t = poseidas(); let sel = una ? [borrador[una]] : p.vitrina.filter(i => carta(i)); const TODO = 90;
    ficha.innerHTML = `${cab(una === 'arte' ? 'Carta de fondo' : una ? 'Elige tu foto' : 'Tu vitrina', una ? 'Puedes buscar cualquier carta' : `Toca hasta ${TOPE}. Salen en el orden en que las tocas`)}<label class="lupa">${ico('buscar')}<input type="search" placeholder="Nombre o código" autocomplete="off" aria-label="Buscar carta"></label><div data-lista></div>${una ? '' : '<div class="acc fija"><button class="pri" data-listo></button></div>'}`;
    const q = ficha.querySelector('input'), caja = ficha.querySelector('[data-lista]');
    const lista = () => {
      const pal = x.sinTildes(q.value).split(' ').filter(Boolean), mias = [...t].map(carta).filter(c => c?.img), base = una && (pal.length || !mias.length) ? cartas().filter(c => c.img && c.idioma !== (x.idioma() === 'JP' ? 'EN' : 'JP')) : mias;
      const l = base.filter(c => pal.every(w => c.busca.includes(w))).sort((a, b) => (sel.includes(b.id) - sel.includes(a.id)) || (b.precio || 0) - (a.precio || 0));
      caja.innerHTML = l.length ? `<div class="rejilla elegir">${l.slice(0, TODO).map(c => `<button data-pon="${c.id}" aria-pressed="${sel.includes(c.id)}" aria-label="${esc(c.nombre)}"><span class="cromo">${img(c, 200)}<u></u></span><b class="una">${esc(c.nombre)}</b></button>`).join('')}</div>${l.length > TODO ? '<p class="suave">Hay más: escribe el nombre para encontrarla.</p>' : ''}` : `<p class="suave">${pal.length ? 'No encuentro esa carta entre las tuyas.' : 'Todavía no tienes cartas guardadas.'}</p>`; marca();
    };
    const marca = () => { for (const b of caja.querySelectorAll('[data-pon]')) { const i = sel.indexOf(Number(b.dataset.pon)); b.setAttribute('aria-pressed', i >= 0); b.querySelector('u').textContent = i < 0 ? '' : una ? '✓' : i + 1; } if (!una) ficha.querySelector('[data-listo]').textContent = `Guardar vitrina (${sel.length} de ${TOPE})`; };
    q.oninput = lista;
    ficha.onclick = e => {
      const b = e.target.closest('[data-pon]'); if (b) {
        const i = Number(b.dataset.pon); if (una) { borrador[una] = i; borrador[una === 'cara' ? 'iCara' : 'iBanner'] = null; return editar(borrador, pestana); }
        if (sel.includes(i)) sel = sel.filter(y => y !== i); else if (sel.length < TOPE) sel.push(i); else return avisar(`Caben ${TOPE}. Quita una para poner otra`); return marca();
      }
      if (e.target.closest('[data-listo]')) { p.vitrina = sel; ficha.close(); return guardar('Vitrina guardada'); }
      comunes(e);
    };
    lista(); mostrar();
  }
  const enVitrina = id => P().vitrina.includes(id);
  function alternar(id) {
    const p = P(); if (enVitrina(id)) { p.vitrina = p.vitrina.filter(i => i !== id); guardar(); return avisar('Quitada de tu vitrina'); }
    const v = p.vitrina.filter(i => carta(i)); if (v.length >= TOPE) return avisar(`Tu vitrina está llena (${TOPE}). Cambia alguna en tu perfil`); p.vitrina = [...v, id]; guardar(); avisar('Puesta en tu vitrina');
  }

  const aLista = v => [1, v.nombre, v.lema, v.color, v.cara, v.vitrina, v.num, v.valor, v.lider, v.logros, v.banner, v.marco, v.fondo, v.titulo, v.arte, v.puntos, v.medallas];
  async function compartir() {
    const v = visible(); let url;
    try { url = `${location.origin}${location.pathname}#perfil=${await textoAEnlace(JSON.stringify(aLista(v)))}`; } catch { return avisar('Este navegador no permite crear el enlace'); }
    ficha.innerHTML = `${cab('Compartir perfil')}<p>Quien abra el enlace verá tu nombre, tu título, tu vitrina, tus medallas, tus logros y tus números${v.valor != null ? ', también <b>cuánto vale tu colección</b>' : ''}. No necesita cuenta.</p><p class="suave">Es una foto de hoy: si cambias tu perfil, comparte otro enlace${v.alias ? '' : ', o activa tu perfil público en Amigos para que esté siempre al día'}.</p>${v.iCara || v.iBanner ? '<p class="suave">En el enlace no caben las imágenes que has subido: en su lugar salen tus cartas y tu color. En «Imagen» sí se ven.</p>' : ''}<div class="acc"><button class="pri" data-enlace>${navigator.share ? 'Compartir enlace' : 'Copiar enlace'}</button><button data-imagen>Imagen</button></div>`;
    ficha.onclick = async e => {
      const b = e.target.closest('[data-enlace],[data-imagen]'); if (!b) return comunes(e);
      try {
        if ('enlace' in b.dataset) { if (navigator.share) await navigator.share({ title: `${v.nombre} en CartDex`, url }); else { await navigator.clipboard.writeText(url); avisar('Enlace copiado'); } }
        else {
          b.disabled = true; b.textContent = 'Preparando…'; const g = await imagen(v), f = new File([g], 'cartdex-perfil.png', { type: 'image/png' });
          b.disabled = false; b.textContent = 'Imagen';
          if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(g); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); avisar('Imagen guardada'); }
        }
        ficha.close();
      } catch (y) { b.disabled = false; if (y.name === 'AbortError') return; 'enlace' in b.dataset ? prompt('Copia el enlace:', url) : avisar('No se ha podido crear la imagen'); }
    };
    mostrar();
  }
  async function imagen(v) {
    const W = 1080, H = 1350, M = 56, z = document.createElement('canvas'), g = z.getContext('2d'), [, a, b] = COLORES[v.color]; z.width = W; z.height = H; await document.fonts?.load('800 60px Archivo').catch(() => {});
    const carga = c => new Promise(r => { if (!c?.img) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => { if (!x.repon(i)) r(null); }; setTimeout(() => r(null), 12000); i.src = foto(c, 400) + (c.jp ? '&c' : '?c'); });
    const k = v.vitrina.map(carta), mia = m => m && new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = m.i; }), dibujo = v.banner && new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = BANNERS[v.banner][1].slice(5, -2); }), [r, arte, tela, yo, ban, ...fotos] = await Promise.all([v.iCara ? null : carga(cara(v)), v.iBanner ? null : carga(carta(v.arte)), dibujo, mia(v.iCara), mia(v.iBanner), ...k.map(carga)]);
    const f = g.createLinearGradient(0, 0, W * .5, H); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fillRect(0, 0, W, H); g.textBaseline = 'top';
    if (arte) { const h = W * arte.height / arte.width; g.globalAlpha = .4; g.drawImage(arte, 0, -h * .12, W, h); g.globalAlpha = 1; const o = g.createLinearGradient(0, 0, 0, h * .85); o.addColorStop(0, b + '55'); o.addColorStop(1, b); g.fillStyle = o; g.fillRect(0, 0, W, H); }
    if (ban) { const h = 640; g.globalAlpha = .75; encuadrar(g, ban, v.iBanner, 0, 0, W, h); g.globalAlpha = 1; const o = g.createLinearGradient(0, 0, 0, h); o.addColorStop(0, b + '66'); o.addColorStop(1, b); g.fillStyle = o; g.fillRect(0, 0, W, h); g.fillStyle = b; g.fillRect(0, h - 1, W, H - h + 1); }
    if (tela) { if (BANNERS[v.banner][2] === 'cover') { const e = Math.max(W / tela.width, H / tela.height); g.drawImage(tela, (W - tela.width * e) / 2, (H - tela.height * e) / 2, tela.width * e, tela.height * e); } else { g.save(); g.scale(2, 2); g.fillStyle = g.createPattern(tela, 'repeat'); g.fillRect(0, 0, W / 2, H / 2); g.restore(); } }
    const letra = (t, X, y, tam, peso = 600, op = 1, max = W - M - X) => { g.font = `${peso} ${tam}px Archivo,system-ui,sans-serif`; g.globalAlpha = op; g.fillStyle = '#fff'; if (g.measureText(t).width > max) { let u = [...t]; while (u.length > 2 && g.measureText(u.join('') + '…').width > max) u.pop(); t = u.join('') + '…'; } g.fillText(t, X, y); g.globalAlpha = 1; };
    g.save(); g.beginPath(); g.arc(M + 85, M + 85, 85, 0, 7); g.fillStyle = '#ffffff33'; g.fill(); g.clip(); if (yo) encuadrar(g, yo, v.iCara, M, M, 170, 170); else if (r) { const h = 170 * r.height / r.width; g.drawImage(r, M, M - h * .1, 170, h); } g.restore(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.arc(M + 85, M + 85, 85, 0, 7); g.stroke();
    letra(v.nombre, M + 200, M + 18, 58, 800); { const s = v.tit ? v.tit.t : v.lema; if (s) letra(s, M + 200, M + 90, v.tit ? 32 : 28, v.tit ? 750 : 500, .95); }
    letra([RANGOS[rango(v.puntos)][1], `${v.num[0].toLocaleString('es-ES')} cartas`, v.valor != null && eur(v.valor), `${v.logros.length} logros`].filter(Boolean).join('  ·  '), M + 200, M + 132, 26, 600, .8);
    const n = k.length, col = n < 2 ? 1 : n < 5 ? 2 : 3, fil = Math.max(1, Math.ceil(n / col)), aire = 22, Y = M + 215, alto = H - Y - 90, w = Math.min((W - M * 2 - aire * (col - 1)) / col, (alto - aire * (fil - 1)) / fil * 63 / 88), h = w * 88 / 63, y0 = Y + (alto - fil * h - aire * (fil - 1)) / 2;
    k.forEach((c, i) => { const F = Math.floor(i / col), en = F === fil - 1 ? n - F * col : col, X = (W - en * w - aire * (en - 1)) / 2 + i % col * (w + aire), y = y0 + F * (h + aire); g.save(); g.beginPath(); g.roundRect(X, y, w, h, w * .045); g.shadowColor = '#0008'; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = '#0003'; g.fill(); g.shadowColor = 'transparent'; g.clip(); if (fotos[i]) g.drawImage(fotos[i], X, y, w, h); else letra(c.nombre, X + 14, y + 20, 26, 700, 1, w - 28); g.restore(); });
    letra(location.host, M, H - 62, 28, 700, .85); return new Promise((s, e) => z.toBlob(o => o ? s(o) : e(new Error('imagen')), 'image/png'));
  }
  // Perfil de otra persona: se valida todo, lo ha podido escribir cualquiera
  function leerPublico(l) {
    try {
      const [ver, nombre, lema, color, cara, vitrina, num, valor, lider, logros, banner, marco, fondo, titulo, arte, puntos, medallas] = l; if (ver !== 1) return null;
      const v = { ...leerPerfil({ nombre, lema, color, cara, vitrina, banner, marco, fondo, titulo, arte }), puntos: puntos == null ? null : entero(puntos), medallas: sets().map(s => s.id).filter(i => Array.isArray(medallas) && medallas.includes(i)), num: [0, 1, 2, 3, 4].map(i => entero(num?.[i])), valor: valor == null ? null : entero(valor), lider: COD.test(lider?.[0]) ? [lider[0], texto(lider[1], 40)] : null, logros: Object.keys(LOGROS).filter(k => Array.isArray(logros) && logros.includes(k)) };
      v.tit = titulos(sets()).find(t => t.id === v.titulo); v.nombre ||= 'Perfil'; v.vitrina = v.vitrina.filter(i => carta(i));
      return v;
    } catch { return null; }
  }
  async function desdeEnlace() {
    if (!location.hash.startsWith('#perfil=') || !cartas().length) return false; const h = location.hash.slice(8); history.replaceState(null, '', location.pathname);
    let v = null; try { v = leerPublico(JSON.parse(await enlaceATexto(h))); } catch { /* cortado */ } if (!v) { avisar('Ese enlace está cortado o no se puede leer'); return true; }
    ficha.innerHTML = `${cab('Perfil compartido')}<div class="ajeno">${pinta(v, false)}</div>`; ficha.onclick = comunes; mostrar(); return true;
  }
  $('#b-perfil').onclick = $('#b-yo').onclick = () => { irA('perfil'); pintar(); };
  $('#v-perfil').onclick = e => {
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if ('volver' in d) return irA('portafolio'); if ('editar' in d) return editar(); if ('titulos' in d) return editar(undefined, 'titulo'); if ('compartir' in d) return compartir(); if ('vincular' in d) return x.vincular(); if ('vitrina' in d) return elegir(); if ('escanear' in d) return irA('escanear');
    if ('valiosas' in d) { P().vitrina = [...poseidas()].map(carta).filter(c => c?.img && c.precio).sort((a, b) => b.precio - a.precio).slice(0, TOPE).map(c => c.id); return guardar('Vitrina creada'); }
    if (d.id) x.abrirCarta(Number(d.id));
  };
  // Las cartas de la vitrina se inclinan hacia el cursor o el dedo
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
    let ant = null; const suelta = () => { if (ant) { ant.classList.remove('mueve'); for (const k of ['--rx', '--ry', '--mx']) ant.style.removeProperty(k); ant = null; } };
    document.addEventListener('pointermove', e => { const c = e.target.closest?.('.vitrina button')?.querySelector('.cromo:not(.hueco)'); if (c !== ant) suelta(); if (!c) return; ant = c; const r = c.parentElement.getBoundingClientRect(), a = (e.clientX - r.left) / r.width - .5, b = (e.clientY - r.top) / r.height - .5; c.classList.add('mueve'); c.style.setProperty('--ry', a * 22 + 'deg'); c.style.setProperty('--rx', -b * 18 + 'deg'); c.style.setProperty('--mx', 50 - a * 120 + '%'); }, { passive: true });
    for (const t of ['pointerleave', 'pointerup', 'pointercancel']) document.addEventListener(t, suelta);
  }
  addEventListener('hashchange', desdeEnlace);
  const mini = (v, a, nota) => `${retrato(v)}<span><b>${esc(v.nombre)}</b>${chapa(v.tit)}<small>${esc(a)}</small><small>${esc(nota)}</small></span>`;
  return { pintar, desdeEnlace, enVitrina, alternar, leerPublico, mini, publico: () => aLista(visible()), ajeno: v => pinta(v, false) };
}
