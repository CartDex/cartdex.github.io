// Pantalla «Empezar»: guía para quien no sabe nada. app.js le pasa sus herramientas en `x`.
import { INICIO, SOBRE, PREGUNTAS, recomendar, pasos, GLOSARIO, PARTIDA, CHULETA } from './inicio.js';
import { liderVale } from './simulador.js';
import { copiasDe } from './inicios.js';
import { USD, TIENDA, K as FIJO, redonda, delCampo } from './moneda.js';
const SENCILLO = 'op-sencillo';
export const esSencillo = () => { try { return localStorage.getItem(SENCILLO) === '1'; } catch { return false; } };

export function iniciarEmpezar(x) {
  const { $, esc, ico, img, eur, carta, irA } = x, caja = $('#empezar');
  let pag = '', D = null, r = {}, n = 0, paso = 0, eleg = null, bolsa = 30, mejora = '', lider = '';
  const nom = l => carta(l)?.nombre || l, sel = id => x.sellado(id), precio = m => sel(m.id), redondo = p => redonda(Math.round(USD ? p * FIJO : p));
  const cm = (id, t) => { const p = x.tcg(id); return `<a class="btn" target="_blank" rel="noopener" href="${p ? `https://www.tcgplayer.com/product/${p}` : `https://www.cardmarket.com/es/OnePiece/Products?idProduct=${id}`}">${t || (p ? 'Ver en TCGplayer' : 'Ver en Cardmarket')}</a>`; };
  const info = m => ({ precio: precio(m), juego: D?.meta?.mazos.find(y => m.lideres.includes(y.l))?.n || 0, legal: !D || m.lideres.some(l => liderVale(D, l)) });
  const chips = (attr, l, act) => `<div class="tipos">${l.map(([v, t]) => `<button data-${attr}="${v}" aria-pressed="${String(act) === String(v)}">${t}</button>`).join('')}</div>`;
  const ficha = (m, por = []) => `<div class="panel ini"><span class="ini-c">${img(carta(m.lideres[0]), 200)}</span><div><h3>${esc(m.nombre)}</h3><p class="precio">${precio(m) ? redondo(precio(m)) : 'Sin precio'} <small class="suave">${m.cod}</small></p>${por.length ? `<p class="sube">${ico('ok')}${esc(por.join(', ').replace(/^./, c => c.toUpperCase()))}</p>` : ''}<p>${esc(m.por)}</p>${D && !info(m).legal ? '<p class="aviso">Su líder ya no vale en torneos de Estándar.</p>' : ''}<div class="acc varias"><button data-mejora="${m.cod}">Cómo mejorarlo</button>${cm(m.id)}</div></div></div>`;
  const MENU = [['mazo', 'mazos', '¿Qué mazo me va?', '5 preguntas y te recomiendo uno'], ['jugar', 'ok', 'Aprende a jugar', 'Una partida guiada de 5 minutos'], ['compra', 'venta', 'Tu primera compra', `Qué comprar con 15, 30 o ${redonda(50)}`], ['mejora', 'grafica', 'De mazo de inicio a mazo bueno', `Mejoras de 10 en ${redonda(10)}`], ['palabras', 'ayuda', 'Palabras raras', 'Blocker, counter, SP… en una frase'], ['falsas', 'escanear', 'Cartas falsas y cuidado', 'Cómo detectarlas y guardarlas bien'], ['torneo', 'campana', 'Tu primer torneo', 'Qué llevar y cómo funciona']];
  const P = {
    '': () => `<div class="menu-e">${MENU.map(([k, i, t, s]) => `<button data-pag="${k}">${ico(i)}<span><b>${t}</b><small>${s}</small></span></button>`).join('')}</div>
      <label class="rapido panel"><span>Modo sencillo<small>Esconde lo avanzado: cruces, probabilidades, cambios del meta, diario, ventas y avisos</small></span><input type="checkbox" role="switch" data-sencillo aria-label="Modo sencillo"${esSencillo() ? ' checked' : ''}></label>`,
    mazo: () => {
      if (n < PREGUNTAS.length) { const [k, t, l] = PREGUNTAS[n]; return `<span class="barra"><i style="width:${n / PREGUNTAS.length * 100}%"></i></span><h2 class="preg">${t}</h2><div class="resp">${l.map(([v, s]) => `<button data-resp="${v}" aria-pressed="${r[k] === v}">${s}</button>`).join('')}</div>${n ? '<button class="llano" data-atras>Pregunta anterior</button>' : ''}`; }
      const l = recomendar(r, info).slice(0, 3); if (!l.length) return '<p class="suave">Hoy no se han podido leer los precios. Prueba más tarde.</p>';
      return `<h2 class="preg">Tu mazo: ${esc(l[0].m.nombre)}</h2>${ficha(l[0].m, l[0].por)}${l[0].precio > delCampo(Number(r.bolsa)) ? `<p class="aviso">Se pasa un poco de tus ${redonda(r.bolsa)}, pero es el que mejor te encaja.</p>` : ''}<h3>También te pueden gustar</h3>${l.slice(1).map(y => ficha(y.m, y.por)).join('')}<p class="suave">Son precios de ${TIENDA}, en inglés y sin el envío. Compara con tu tienda: a veces sale mejor.</p><div class="acc varias"><button data-pag="jugar" class="pri">Aprender a jugar</button><button data-repetir>Repetir las preguntas</button></div>`;
    },
    jugar: () => {
      const s = PARTIDA[paso], y = { ...s.y }; if (eleg && s.y.m === null) { y.v = eleg[3]; y.m = eleg[4]; } if (s.o && eleg) { y.v = eleg[3]; y.m = eleg[4]; } if (s.robo) y.m = [...y.m, 'ST21-006']; if (s.q) y.m = y.m.filter(c => c !== s.q);
      const una = (c, e) => { const g = c.endsWith('*'); c = c.replace('*', ''); return `<span class="mc${g ? ' girada' : ''}">${img(carta(c), 200).replace(' loading="lazy"', '')}${e ? `<u>${e}</u>` : ''}</span>`; };
      const lado = (z, l, q) => `<div class="lado-m ${q}"><div class="fila-m">${una(l + (z.g ? '*' : ''), q === 'mio' ? s.e : '')}${z.p.map(c => una(c)).join('')}</div><p><b>${q === 'mio' ? 'Tú' : 'Rival'}</b> <span class="vidas" aria-label="${z.v} vidas">${'♥'.repeat(z.v)}<s>${'♥'.repeat(5 - z.v)}</s></span>${z.d ? `<span class="dones">${z.d} DON!!</span>` : ''}</p></div>`;
      return `<span class="barra"><i style="width:${(paso + 1) / PARTIDA.length * 100}%"></i></span><div class="mesa">${lado(s.r, 'OP12-020', 'rival')}${lado(y, 'ST21-001', 'mio')}${y.m.length ? `<div class="mano-m"><small>Tu mano</small><div>${y.m.map(c => una(c)).join('')}</div></div>` : ''}</div>
        <h2 class="preg">${s.t}</h2><p>${s.x}</p>${s.o ? eleg ? `<p class="${eleg[1] ? 'bien' : 'aviso'}">${eleg[2]}</p>` : `<div class="resp">${s.o.map((o, i) => `<button data-op="${i}">${o[0]}</button>`).join('')}</div>` : ''}
        ${s.fin ? `<h3>Tu turno, en orden</h3><ol class="chuleta">${CHULETA.map(c => `<li>${c}</li>`).join('')}</ol><p class="suave">Es un resumen. Las reglas completas están en la <a href="https://en.onepiece-cardgame.com/rules/" target="_blank" rel="noopener">web oficial</a>, y el manual rápido en <a href="https://en.onepiece-cardgame.com/pdf/rule_overview_sheet_es.pdf" target="_blank" rel="noopener">español</a>.</p>` : ''}
        <div class="acc varias">${s.fin ? '<button class="pri" data-pag="mazo">¿Qué mazo me va?</button><button data-otra>Repetir</button>' : s.o && !eleg ? '' : `<button class="pri" data-sig>${s.o ? 'Seguir' : s.b}</button>`}${paso && !s.fin ? '<button data-prev>Atrás</button>' : ''}</div>`;
    },
    compra: () => {
      const l = INICIO.filter(m => precio(m) > 0 && info(m).legal), solos = l.filter(m => !['SD01', 'LT01'].includes(m.cod)).sort((a, b) => precio(a) - precio(b)), dos = l.find(m => m.cod === 'SD01'), so = sel(SOBRE[0]), ca = sel(SOBRE[1]);
      const mas = f => solos.filter(f).sort((a, b) => a.dif - b.dif || info(b).juego - info(a).juego || precio(a) - precio(b)), entra = mas(m => precio(m) <= delCampo(bolsa)), top = b => mas(m => precio(m) <= delCampo(b)).slice(0, 2);
      const plan = bolsa === 15 ? `<p><b>Un mazo de inicio y nada más.</b> Trae 50 cartas, líder y 10 DON!!: puedes jugar hoy mismo. No lo gastes en sobres, porque con sobres no se monta un mazo.</p>${entra.slice(0, 3).map(m => ficha(m)).join('') || (solos[0] ? ficha(solos[0]) : '')}`
        : bolsa === 30 ? `<p><b>Si empezáis dos,</b> comprad el mazo doble. <b>Si vas a jugar solo tú,</b> un mazo de inicio y lo que sobre, en cartas sueltas para mejorarlo.</p>${dos && precio(dos) <= delCampo(30) ? ficha(dos) : ''}${top(20).map(m => ficha(m)).join('')}`
        : `<p><b>Un mazo de inicio, cartas sueltas y fundas.</b> Un mazo de unos ${redonda(20)}, otros ${redonda(20)} en cartas sueltas para mejorarlo y el resto en fundas opacas, que necesitarás en torneos.</p>${top(25).map(m => ficha(m)).join('')}`;
      return `<p>¿Cuánto quieres gastar?</p>${chips('bolsa', [15, 30, 50].map(n => [n, redonda(n)]), bolsa)}${plan}
        <h3>¿Qué compensa más?</h3><ul class="comparo"><li><b>Mazo de inicio</b>Para empezar a jugar. Sabes lo que trae.</li><li><b>Cartas sueltas</b>Para mejorar un mazo o conseguir una carta concreta. Casi siempre es lo más barato.</li><li><b>Sobres</b>Por la ilusión de abrirlos. No sabes qué te toca y lo normal es que no recuperes lo gastado.${so ? ` Un sobre de ${SOBRE[2]} cuesta unos ${eur(so)}${ca ? ` y una caja, ${redondo(ca)}` : ''}.` : ''}</li></ul><p class="suave">Precios de ${TIENDA}, sin envío. En tu tienda pueden cambiar.</p><button class="pri" data-pag="mazo">Ayúdame a elegir mazo</button>`;
    },
    mejora: () => {
      const m = INICIO.find(y => y.cod === mejora); const elige = `<label class="campo">Tu mazo de inicio<select data-elige><option value="">Elige uno</option>${INICIO.map(y => `<option value="${y.cod}"${y === m ? ' selected' : ''}>${y.cod} · ${esc(y.nombre)}</option>`).join('')}</select></label>`;
      if (!m) return `<p>Dime cuál tienes y te digo qué comprar primero para acercarte a los mazos de torneo.</p>${elige}`; if (!D) return `${elige}<p class="suave">Cargando mazos…</p>`;
      const l = m.lideres.includes(lider) ? lider : m.lideres[0], q = pasos(D, l, x.trae(m.cod), x.tengo(), x.barata, delCampo(10)), cartas = c => `<div class="rejilla mano">${c.map(([k, u]) => { const y = carta(k); return `<button data-id="${y?.id}"${y ? '' : ' disabled'}><span class="cromo">${y ? img(y, 200) : `<span class="vacia">${k}</span>`}<u>×${u}</u></span><b class="una">${esc(nom(k))}</b><small>${x.barata(k) ? eur(x.barata(k)) : 'Sin precio'}</small></button>`; }).join('')}</div>`;
      return `${elige}${m.lideres.length > 1 ? chips('lider', m.lideres.map(y => [y, esc(nom(y))]), l) : ''}${q ? `<p>El mazo de torneo de <b>${esc(nom(l))}</b> tiene ${q.total} cartas. Entre las que trae tu mazo de inicio y las que ya tienes guardadas, cuentas con unas <b>${q.ya}</b>.</p>
        ${q.pasos.slice(0, 5).map((p, i) => `<h3>Paso ${i + 1} <small>${eur(p.total)} · llegas a ${p.hasta} de ${q.total}</small></h3>${cartas(p.cartas)}`).join('') || '<p class="bien">Ya tienes casi todo lo que se compra barato.</p>'}${q.pasos.length > 5 ? `<p class="suave">Quedan ${q.pasos.length - 5} pasos más, con cartas que se notan menos.</p>` : ''}
        ${q.caras.length ? `<details><summary>Las caras, para el final (${redondo(q.precioCaras)})</summary>${cartas(q.caras)}</details>` : ''}<p class="suave">${copiasDe(m.cod) ? 'Ya descuento las copias que trae tu mazo de inicio.' : 'No tengo el dato de cuántas copias trae de cada carta: antes de comprar, compara con tu mazo.'} Primero van las que más se juegan y menos cuestan.</p><button data-meta="${l}">Ver el mazo completo</button>`
        : `<p class="suave">No hay suficientes mazos de torneo con ${esc(nom(l))} para recomendarte mejoras. Prueba con otro.</p>`}`;
    },
    palabras: () => `<p>También puedes tocarlas cuando las veas subrayadas con puntos en CartDex.</p><label class="lupa">${ico('buscar')}<input type="search" data-busca placeholder="Buscar palabra" autocomplete="off" aria-label="Buscar palabra"></label><dl class="glos">${Object.entries(GLOSARIO).sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([t, [d, , o = '']]) => `<div data-t="${esc(x.sinTildes(`${t} ${o}`))}"><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>`,
    falsas: () => `<h3>Señales de una carta falsa</h3><ul class="comparo"><li><b>Las letras</b>Fuente distinta, texto borroso o faltas de ortografía. Es lo que más cuesta copiar.</li><li><b>La impresión</b>Dibujo pixelado, bordes borrosos o colores muy apagados o muy fuertes.</li><li><b>El grosor</b>Las falsas suelen ser más gruesas o tener otro tacto. Compárala con una carta de un sobre tuyo.</li><li><b>El brillo y el relieve</b>Compáralos con otra carta de la misma rareza: en las falsas suele ser un brillo plano.</li><li><b>El precio</b>Si vale ${redonda(200)} y la venden por ${redonda(20)}, desconfía.</li></ul><p class="aviso">Ninguna señal es segura por sí sola, y CartDex no detecta falsas: el escáner solo lee el código. Con cartas caras, compra a vendedores con buenas valoraciones, pide fotos de cerca o llévala a tu tienda.</p>
      <h3>Cómo guardarlas</h3><ul class="comparo"><li><b>Las que juegas</b>Una funda para cada una, todas iguales.</li><li><b>Las que valen algo</b>Funda blanda y, encima, un toploader. Si las pones en un álbum, que sea sin PVC.</li><li><b>Siempre</b>Lejos del sol, la humedad y el calor. Cógelas por los bordes, con las manos limpias, y no uses gomas.</li></ul><button data-ir="escanear">Escanear una carta para ver su precio</button>`,
    torneo: () => `<h3>Antes de ir</h3><ol class="chuleta"><li>Busca una tienda que organice torneos y pregunta si hay alguno para principiantes.</li><li>Mira si hay que apuntarse antes. Muchos usan la app oficial Bandai TCG+.</li><li>Comprueba que tu mazo vale: en CartDex, Mazos te avisa de las cartas que ya no se permiten.</li></ol>
      <h3>Qué llevar</h3><ul class="comparo"><li><b>Tu mazo</b>1 líder, 50 cartas y 10 DON!!. Como mucho, 4 copias de la misma carta.</li><li><b>Fundas opacas e iguales</b>Obligatorias para las 50 cartas en los torneos oficiales. El líder y los DON!! tienen que distinguirse del resto. Lleva algunas de repuesto.</li><li><b>La lista del mazo</b>Te la pueden pedir. En Mis mazos, usa Exportar.</li><li><b>Bolígrafo y dados</b>Para apuntar resultados y llevar cuentas. El tapete es opcional.</li><li><b>El dinero de la entrada</b>Pregunta el precio en la tienda.</li></ul>
      <p class="aviso">En Europa, el líder y las 50 cartas tienen que estar en inglés o en francés. Las japonesas no valen en torneos oficiales; los DON!! sirven en cualquier idioma.</p>
      <h3>Cómo funciona</h3><ul class="comparo"><li><b>Las rondas</b>Juegas varias contra gente con resultados parecidos. Lo habitual es una partida de unos 30 o 35 minutos; si se acaba el tiempo, se juegan unos turnos más.</li><li><b>Si no sabes algo</b>Pregunta al rival o llama al juez. Es lo normal.</li><li><b>Pierdas o ganes</b>Sigues jugando casi siempre: no te eliminan a la primera.</li></ul><p class="suave">Cada tienda puede tener sus normas. Las oficiales están en el <a href="https://en.onepiece-cardgame.com/pdf/tournament_rules_manual.pdf" target="_blank" rel="noopener">manual de torneos</a> (en inglés).</p>`
  };
  function pintar() {
    if ($('#v-empezar').hidden) return; const m = MENU.find(y => y[0] === pag); $('#emp-t').textContent = m ? m[2] : 'Empezar';
    if (!x.hay()) { caja.innerHTML = '<p class="suave">Cargando cartas…</p>'; return; }
    caja.innerHTML = P[pag]();
    if (!D && ['mazo', 'compra', 'mejora'].includes(pag)) x.mazos().then(d => { if (d && !D) { D = d; if (['mazo', 'compra', 'mejora'].includes(pag)) pintar(); } });
  }
  const abrir = (p = '') => { pag = p; irA('empezar'); pintar(); };
  const ve = f => { f(); pintar(); scrollTo(0, 0); };
  $('#v-empezar').onclick = e => {
    const b = e.target.closest('button'), d = b?.dataset; if (!d) return;
    if ('volver' in d) return pag ? ve(() => { pag = ''; }) : irA('escanear');
    if ('pag' in d) return ve(() => { pag = d.pag; if (pag === 'mazo') { n = 0; r = {}; } if (pag === 'jugar') { paso = 0; eleg = null; for (const c of new Set(PARTIDA.flatMap(s => [...s.r.p, ...s.y.p, ...(s.y.m || [])]).map(c => c.replace('*', '')).concat('ST21-004'))) { const t = document.createElement('template'); t.innerHTML = img(carta(c), 200); if (t.content.firstChild?.src) new Image().src = t.content.firstChild.src; } } });
    if ('resp' in d) return ve(() => { r[PREGUNTAS[n][0]] = d.resp; n++; }); if ('atras' in d) return ve(() => n--); if ('repetir' in d) return ve(() => { n = 0; r = {}; });
    if ('sig' in d) return ve(() => paso++); if ('prev' in d) return ve(() => { paso--; if (PARTIDA[paso].o || PARTIDA.findIndex(s => s.o) > paso) eleg = null; }); if ('otra' in d) return ve(() => { paso = 0; eleg = null; });
    if (d.op) { eleg = PARTIDA[paso].o[d.op]; return pintar(); }
    if (d.bolsa) { bolsa = Number(d.bolsa); return pintar(); } if (d.mejora) return ve(() => { pag = 'mejora'; mejora = d.mejora; }); if (d.lider) { lider = d.lider; return pintar(); }
    if (d.meta) return x.verMeta(d.meta); if (d.ir) return irA(d.ir); if (d.id) x.abrirCarta(Number(d.id));
  };
  caja.onchange = e => { if ('elige' in e.target.dataset) { mejora = e.target.value; pintar(); } if ('sencillo' in e.target.dataset) sencillo(e.target.checked); };
  caja.oninput = e => { if (!('busca' in e.target.dataset)) return; const q = x.sinTildes(e.target.value).trim(); for (const g of caja.querySelectorAll('.glos>div')) g.hidden = !g.dataset.t.includes(q); };
  function sencillo(si) { localStorage.setItem(SENCILLO, si ? '1' : '0'); document.documentElement.classList.toggle('sencillo', si); for (const c of document.querySelectorAll('[data-sencillo]')) c.checked = si; x.alCambiar(); x.avisar(si ? 'Modo sencillo activado' : 'Ya ves todas las opciones'); }
  document.documentElement.classList.toggle('sencillo', esSencillo());

  /* ---------- Palabras que se pueden tocar ---------- */
  const formas = new Map(Object.entries(GLOSARIO).filter(([, v]) => v[1]).flatMap(([t, [, , o = '']]) => [t, ...o.split('|').filter(Boolean)].map(f => [f.toLowerCase(), t])));
  const RE = new RegExp(`(?<![\\p{L}\\p{N}])(${[...formas.keys()].sort((a, b) => b.length - a.length).map(f => f.replace(/\./g, '\\.')).join('|')})(?![\\p{L}\\p{N}])`, 'giu'), NO = 'button,a,label,form,summary,select,textarea,.glo,.glos,.titulo,.lona,h1,b.una,#lote,.mesa';
  function marcar(raiz) {
    const ya = new Set([...raiz.querySelectorAll('.glo')].map(g => g.dataset.g)), w = document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, y => y.nodeType === 3 ? y.data.length > 1 ? 1 : 3 : y.matches(NO) ? 2 : 3), l = []; while (w.nextNode()) l.push(w.currentNode);
    for (const t of l) { RE.lastIndex = 0; let q, m = null; while ((q = RE.exec(t.data))) { const k = formas.get(q[0].toLowerCase()); if (!ya.has(k) && !(k === 'SP' && q[0] !== 'SP')) { m = [q, k]; break; } } if (!m) continue; const s = document.createElement('span'), resto = t.splitText(m[0].index); resto.splitText(m[0][0].length); s.className = 'glo'; s.dataset.g = m[1]; s.tabIndex = 0; s.setAttribute('role', 'button'); resto.replaceWith(s); s.append(resto); ya.add(m[1]); }
  }
  const raices = ['#mazos', '#ficha', '#album', '#empezar', '#lista'].map(s => $(s)).filter(Boolean); let pend = new Set(), reloj;
  const ojo = new MutationObserver(l => { for (const m of l) for (const q of raices) if (q.contains(m.target)) pend.add(q); clearTimeout(reloj); reloj = setTimeout(() => { const p = pend; pend = new Set(); for (const q of p) if (q.offsetParent || q.open) marcar(q); ojo.takeRecords(); }, 250); });
  for (const q of raices) ojo.observe(q, { childList: true, subtree: true });
  let globo; const cerrar = () => { if (globo && !globo.hidden) { globo.hidden = true; try { globo.hidePopover?.(); } catch { /* ya estaba */ } } };
  const explicar = g => { if (!globo) { globo = document.createElement('div'); globo.id = 'glosa'; globo.setAttribute('role', 'status'); globo.popover = 'manual'; document.body.append(globo); } globo.innerHTML = `<b>${g}</b>${GLOSARIO[g][0]}`; globo.hidden = false; try { globo.hidePopover(); globo.showPopover(); } catch { /* se ve igual */ } };
  document.addEventListener('click', e => { const g = e.target.closest?.('.glo'); if (!g) return cerrar(); e.preventDefault(); e.stopPropagation(); explicar(g.dataset.g); }, true);
  document.addEventListener('keydown', e => { if (e.target.classList?.contains('glo') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); explicar(e.target.dataset.g); } }); addEventListener('scroll', cerrar, { passive: true });
  return { abrir, pintar, sencillo };
}
