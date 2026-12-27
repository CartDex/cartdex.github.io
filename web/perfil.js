// Perfil personalizable: foto, lema, color, vitrina con las mejores cartas y logros. Se comparte en un enlace que lleva los datos dentro.
import { textoAEnlace, enlaceATexto } from './juego.js';
export const TOPE = 9;
const COLORES = { mar: ['Mar', '#1b7fc0', '#0b3a66'], fuego: ['Fuego', '#e0523a', '#7a1626'], bosque: ['Bosque', '#2f9e68', '#0f4a3a'], uva: ['Uva', '#8a5bd0', '#3a1d70'], noche: ['Noche', '#4a5668', '#141b26'], oro: ['Oro', '#b87a12', '#5c3403'], rosa: ['Rosa', '#d6539a', '#6d1c55'] };
const COD = /^([A-Z]{2,3}\d\d|P)-\d{3}$/, texto = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n), entero = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
export function leerPerfil(p) {
  return { nombre: texto(p?.nombre, 24), lema: texto(p?.lema, 120), color: Object.hasOwn(COLORES, p?.color) ? p.color : 'mar', cara: Number.isInteger(p?.cara) ? p.cara : 0,
    vitrina: [...new Set((Array.isArray(p?.vitrina) ? p.vitrina : []).filter(Number.isInteger))].slice(0, TOPE), mazo: typeof p?.mazo === 'string' && /^[a-z0-9]{6,24}$/.test(p.mazo) ? p.mazo : '', valor: p?.valor ? 1 : 0 };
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
  function datos() {
    const m = x.mis(), t = poseidas(), mias = [...t].map(carta).filter(Boolean), suma = m.carteras.flatMap(c => c.cartas), copias = suma.reduce((s, y) => s + y.n, 0), en = new Set(suma.map(y => y.id));
    let pct = 0, sets = 0; for (const i of ['EN', 'JP']) for (const a of albumes(i)) if (a.k < 3 && a.base.length > 4) { const p = progreso(a.base, t) / a.base.length * 100; if (p >= 100) sets++; pct = Math.max(pct, p); }
    return { cartas: copias + [...t].filter(i => !en.has(i)).length, distintas: mias.length, valor: suma.reduce((s, y) => s + (carta(y.id)?.precio || 0) * y.n, 0), mejor: Math.max(0, ...mias.map(c => c.precio || 0)), tipos: new Set(mias.map(c => c.tipo)), pct, sets, mazos: m.mazos.length, partidas: m.partidas.length, ganadas: m.partidas.filter(p => p.g).length };
  }
  // Lo que se enseña: igual para el tuyo y para el que llega por un enlace
  function visible() {
    const p = P(), d = datos(), z = x.mis().mazos.find(y => y.m === p.mazo);
    return { ...p, nombre: p.nombre || x.apodo() || 'Tu nombre', vitrina: p.vitrina.filter(i => carta(i)), num: [d.cartas, d.distintas, d.sets, d.partidas, d.ganadas], valor: p.valor ? Math.round(d.valor) : null, lider: z ? [z.l, z.nombre] : null, logros: Object.keys(LOGROS).filter(k => LOGROS[k][3](d)) };
  }
  const cara = v => carta(v.cara) || carta(v.vitrina[0]) || (v.lider && x.versiones(v.lider[0])?.[0]);
  const retrato = v => { const c = cara(v); return `<span class="retrato">${c ? img(c, 400) : ico('portafolio')}</span>`; };
  const tinte = v => `style="--c1:${COLORES[v.color][1]};--c2:${COLORES[v.color][2]}"`;
  function pinta(v, mio) {
    const c = cara(v), [n, dis, sets, par, gan] = v.num, l = v.lider && x.versiones(v.lider[0])?.[0], hueco = mio && v.vitrina.length < TOPE;
    return `<div class="lona" ${tinte(v)}>${c ? img(c, 400).replace('<img', '<img class="fondo"') : ''}${retrato(v)}<div><h2>${esc(v.nombre)}</h2>${v.lema ? `<p>${esc(v.lema)}</p>` : mio ? '<p>Pulsa el lápiz para ponerte nombre, foto y color.</p>' : ''}</div></div>
      <div class="panel"><p class="datos"><span><b>${n.toLocaleString('es-ES')}</b>${n === 1 ? 'carta' : 'cartas'}</span><span><b>${dis.toLocaleString('es-ES')}</b>distintas</span>${v.valor != null ? `<span><b>${eur(v.valor)}</b>valor</span>` : ''}${sets ? `<span><b>${sets}</b>${sets === 1 ? 'colección completa' : 'colecciones completas'}</span>` : ''}${par ? `<span><b>${Math.round(gan / par * 100)} %</b>victorias en ${par} ${par === 1 ? 'partida' : 'partidas'}</span>` : ''}</p></div>
      <h2 class="sub">Vitrina${mio && v.vitrina.length ? ` <button class="llano" data-vitrina>Cambiar</button>` : ''}</h2>
      ${v.vitrina.length ? `<div class="rejilla vitrina" ${tinte(v)}>${v.vitrina.map(i => carta(i)).map(k => `<button data-id="${k.id}" aria-label="${esc(k.nombre)}"><span class="cromo">${img(k, 400)}</span><b class="una">${esc(k.nombre)}</b><small class="suave">${esc([k.num, x.etiqueta(k)].filter(Boolean).join(' · '))}</small></button>`).join('')}${hueco ? `<button data-vitrina aria-label="Añadir a la vitrina"><span class="cromo hueco">${ico('mas')}</span></button>` : ''}</div>`
        : mio ? `<div class="panel muro">${ico('coleccion')}<h2>Enseña tus mejores cartas</h2><p>Elige hasta ${TOPE} y ordénalas como quieras.</p>${dis ? '<button class="pri" data-vitrina>Elegir cartas</button><button class="llano" data-valiosas>Poner las más valiosas</button>' : '<button class="pri" data-escanear>Añadir mi primera carta</button>'}</div>` : '<p class="suave">Aún no ha puesto cartas.</p>'}
      ${v.lider ? `<h2 class="sub">Mazo favorito</h2><div class="panel fav-mazo">${l ? `<span class="cara">${img(l, 200)}</span>` : ''}<span><b>${esc(v.lider[1])}</b><small class="suave">${esc([l?.nombre, v.lider[0]].filter(Boolean).join(' · '))}</small></span></div>` : ''}
      <h2 class="sub">Logros <small>${v.logros.length} / ${Object.keys(LOGROS).length}</small></h2><ul class="logros">${Object.entries(LOGROS).filter(([k]) => mio || v.logros.includes(k)).map(([k, [i, t, q]]) => `<li${v.logros.includes(k) ? '' : ' class="no"'}>${ico(i)}<span><b>${t}</b><small>${q}</small></span></li>`).join('')}</ul>
      ${mio && x.quien()?.google === false ? `<h2 class="sub">Tu cuenta</h2><div class="panel vinculo"><span><b>Vincula Google</b><small class="suave">Es opcional. Sirve para entrar más rápido y para no perder la cuenta si olvidas la contraseña.</small></span><button data-vincular>Vincular</button></div>` : ''}`;
  }
  function pintar() {
    const p = P(), v = { ...p, vitrina: p.vitrina.filter(i => carta(i)) };
    $('#b-perfil').innerHTML = `${retrato(v)}<span><b>${esc(p.nombre || x.apodo() || 'Tu perfil')}</b><small>${p.vitrina.length ? 'Ver mi perfil y mi vitrina' : 'Crea tu perfil y enseña tus mejores cartas'}</small></span>`; $('#b-perfil').style = `--c1:${COLORES[p.color][1]};--c2:${COLORES[p.color][2]}`;
    $('#b-yo').innerHTML = `${retrato(v)}<span>${esc(p.nombre || x.apodo() || 'Mi perfil')}</span>`; $('#b-yo').style = $('#b-perfil').getAttribute('style');
    if (!$('#v-perfil').hidden && cartas().length) $('#perfil').innerHTML = pinta(visible(), true);
  }
  const cab = (t, nota = '') => `<div class="cab"><h2>${t}${nota && `<small class="suave">${nota}</small>`}</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>`;

  function editar() {
    const p = P(), z = x.mis().mazos; let cual = p.cara;
    ficha.innerHTML = `${cab('Editar perfil')}<form><div class="foto-p">${retrato({ ...p })}<button type="button" data-cara>Cambiar foto</button></div>
      <div class="campos una"><label>Nombre<input name="nombre" maxlength="24" autocomplete="off" placeholder="Tu apodo" value="${esc(p.nombre || x.apodo())}"></label><label>Lema<input name="lema" maxlength="120" autocomplete="off" placeholder="Por ejemplo: Busco la Manga de Zoro" value="${esc(p.lema)}"></label>
      ${z.length ? `<label>Mazo favorito<select name="mazo"><option value="">Ninguno</option>${z.map(y => `<option value="${y.m}"${y.m === p.mazo ? ' selected' : ''}>${esc(y.nombre)}</option>`).join('')}</select></label>` : ''}</div>
      <fieldset class="colores"><legend>Color</legend>${Object.entries(COLORES).map(([k, [t, a, b]]) => `<label title="${t}"><input type="radio" name="color" value="${k}" aria-label="${t}"${p.color === k ? ' checked' : ''}><i style="background:linear-gradient(150deg,${a},${b})"></i></label>`).join('')}</fieldset>
      <label class="ver"><input type="checkbox" name="valor"${p.valor ? ' checked' : ''}> Enseñar cuánto vale mi colección</label>
      <div class="acc"><button class="pri">Guardar perfil</button></div></form><p class="suave">Si compartes tu perfil, quien tenga el enlace verá todo esto.</p>`;
    const f = ficha.querySelector('form'), toma = () => { Object.assign(p, leerPerfil({ ...p, nombre: f.nombre.value, lema: f.lema.value, color: f.color.value, valor: f.valor.checked, mazo: f.mazo ? f.mazo.value : p.mazo, cara: cual })); };
    ficha.onclick = e => { if (e.target.closest('[data-cara]')) { toma(); guardar(); return elegir(true); } comunes(e); };
    f.onsubmit = e => { e.preventDefault(); toma(); ficha.close(); guardar('Perfil guardado'); };
    mostrar();
  }
  // Elegir la foto (una) o la vitrina (hasta nueve, en el orden en que se tocan)
  function elegir(una = false) {
    const p = P(), t = poseidas(); let sel = una ? [p.cara] : p.vitrina.filter(i => carta(i)); const TODO = 90;
    ficha.innerHTML = `${cab(una ? 'Elige tu foto' : 'Tu vitrina', una ? 'Puedes buscar cualquier carta' : `Toca hasta ${TOPE}. Salen en el orden en que las tocas`)}<label class="lupa">${ico('buscar')}<input type="search" placeholder="Nombre o código" autocomplete="off" aria-label="Buscar carta"></label><div data-lista></div>${una ? '' : '<div class="acc fija"><button class="pri" data-listo></button></div>'}`;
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
        const i = Number(b.dataset.pon); if (una) { p.cara = i; guardar(); return editar(); }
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

  async function compartir() {
    const v = visible(), num = v.num; let url;
    try { url = `${location.origin}${location.pathname}#perfil=${await textoAEnlace(JSON.stringify([1, v.nombre, v.lema, v.color, v.cara, v.vitrina, num, v.valor, v.lider, v.logros]))}`; } catch { return avisar('Este navegador no permite crear el enlace'); }
    ficha.innerHTML = `${cab('Compartir perfil')}<p>Quien abra el enlace verá tu nombre, tu vitrina, tus logros y tus números${v.valor != null ? ', también <b>cuánto vale tu colección</b>' : ''}. No necesita cuenta.</p><p class="suave">Es una foto de hoy: si cambias tu perfil, comparte otro enlace.</p><div class="acc"><button class="pri" data-enlace>${navigator.share ? 'Compartir enlace' : 'Copiar enlace'}</button><button data-imagen>Imagen</button></div>`;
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
    const carga = c => new Promise(r => { if (!c?.img) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); setTimeout(() => r(null), 12000); i.src = foto(c, 400) + (c.jp ? '&c' : '?c'); });
    const k = v.vitrina.map(carta), [r, ...fotos] = await Promise.all([carga(cara(v)), ...k.map(carga)]);
    const f = g.createLinearGradient(0, 0, W * .5, H); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fillRect(0, 0, W, H); g.textBaseline = 'top';
    const letra = (t, X, y, tam, peso = 600, op = 1, max = W - M - X) => { g.font = `${peso} ${tam}px Archivo,system-ui,sans-serif`; g.globalAlpha = op; g.fillStyle = '#fff'; if (g.measureText(t).width > max) { let u = [...t]; while (u.length > 2 && g.measureText(u.join('') + '…').width > max) u.pop(); t = u.join('') + '…'; } g.fillText(t, X, y); g.globalAlpha = 1; };
    g.save(); g.beginPath(); g.arc(M + 85, M + 85, 85, 0, 7); g.fillStyle = '#ffffff33'; g.fill(); g.clip(); if (r) { const h = 170 * r.height / r.width; g.drawImage(r, M, M - h * .1, 170, h); } g.restore(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.arc(M + 85, M + 85, 85, 0, 7); g.stroke();
    letra(v.nombre, M + 200, M + 18, 58, 800); if (v.lema) letra(v.lema, M + 200, M + 90, 28, 500, .9);
    letra([`${v.num[0].toLocaleString('es-ES')} cartas`, v.valor != null && eur(v.valor), `${v.logros.length} logros`].filter(Boolean).join('  ·  '), M + 200, M + 132, 26, 600, .8);
    const n = k.length, col = n < 2 ? 1 : n < 5 ? 2 : 3, fil = Math.max(1, Math.ceil(n / col)), aire = 22, Y = M + 215, alto = H - Y - 90, w = Math.min((W - M * 2 - aire * (col - 1)) / col, (alto - aire * (fil - 1)) / fil * 63 / 88), h = w * 88 / 63, y0 = Y + (alto - fil * h - aire * (fil - 1)) / 2;
    k.forEach((c, i) => { const F = Math.floor(i / col), en = F === fil - 1 ? n - F * col : col, X = (W - en * w - aire * (en - 1)) / 2 + i % col * (w + aire), y = y0 + F * (h + aire); g.save(); g.beginPath(); g.roundRect(X, y, w, h, w * .045); g.shadowColor = '#0008'; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = '#0003'; g.fill(); g.shadowColor = 'transparent'; g.clip(); if (fotos[i]) g.drawImage(fotos[i], X, y, w, h); else letra(c.nombre, X + 14, y + 20, 26, 700, 1, w - 28); g.restore(); });
    letra(location.host, M, H - 62, 28, 700, .85); return new Promise((s, e) => z.toBlob(o => o ? s(o) : e(new Error('imagen')), 'image/png'));
  }
  // Perfil que llega en un enlace: se valida todo, lo ha podido escribir cualquiera
  async function desdeEnlace() {
    if (!location.hash.startsWith('#perfil=') || !cartas().length) return false; const h = location.hash.slice(8); history.replaceState(null, '', location.pathname);
    let v; try { const [ver, nombre, lema, color, cara, vitrina, num, valor, lider, logros] = JSON.parse(await enlaceATexto(h)); if (ver !== 1) throw 0;
      v = { ...leerPerfil({ nombre, lema, color, cara, vitrina }), num: [0, 1, 2, 3, 4].map(i => entero(num?.[i])), valor: valor == null ? null : entero(valor), lider: COD.test(lider?.[0]) ? [lider[0], texto(lider[1], 40)] : null, logros: Object.keys(LOGROS).filter(k => Array.isArray(logros) && logros.includes(k)) };
      v.nombre ||= 'Perfil'; v.vitrina = v.vitrina.filter(i => carta(i)); } catch { avisar('Ese enlace está cortado o no se puede leer'); return true; }
    ficha.innerHTML = `${cab('Perfil compartido')}<div class="ajeno">${pinta(v, false)}</div>`; ficha.onclick = comunes; mostrar(); return true;
  }
  $('#b-perfil').onclick = $('#b-yo').onclick = () => { irA('perfil'); pintar(); };
  $('#v-perfil').onclick = e => {
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if ('volver' in d) return irA('portafolio'); if ('editar' in d) return editar(); if ('compartir' in d) return compartir(); if ('vincular' in d) return x.vincular(); if ('vitrina' in d) return elegir(); if ('escanear' in d) return irA('escanear');
    if ('valiosas' in d) { P().vitrina = [...poseidas()].map(carta).filter(c => c?.img && c.precio).sort((a, b) => b.precio - a.precio).slice(0, TOPE).map(c => c.id); return guardar('Vitrina creada'); }
    if (d.id) x.abrirCarta(Number(d.id));
  };
  addEventListener('hashchange', desdeEnlace);
  return { pintar, desdeEnlace, enVitrina, alternar };
}
