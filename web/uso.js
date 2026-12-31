// Contador anónimo de visitas y panel de administrador.
// Cada dispositivo suma 1 al día en visitas/{día}, sin identificador, y dice qué apartados abrió en su visita anterior. Se puede quitar en Ajustes.
const K = 'op-uso', DIA = 864e5, hoy = () => Math.floor(Date.now() / DIA);
const APARTADOS = { coleccion: 'Colección', portafolio: 'Portafolio', sellado: 'Sellado', mazos: 'Mazos', buscar: 'Buscar', escanear: 'Escanear', combate: 'Combate', torneo: 'Torneos creados', mercado: 'Mercado', reto: 'Reto diario', sobres: 'Simulador de sobres' };
// De dónde llega un dispositivo la primera vez: por la etiqueta del enlace (?de=tiktok), la app que lo abre o la web anterior. Solo se guarda la categoría
export const FUENTES = { o_tt: 'TikTok', o_yt: 'YouTube', o_th: 'Threads', o_tw: 'X', o_ig: 'Instagram', o_wa: 'WhatsApp', o_go: 'Google y buscadores', o_am: 'Invitación de un amigo', o_we: 'Otra web', o_di: 'Directo o sin saber' };
const ETIQUETA = { tiktok: 'o_tt', youtube: 'o_yt', threads: 'o_th', x: 'o_tw', instagram: 'o_ig', whatsapp: 'o_wa' };
export function fuente(url, ref, ua) {
  const u = new URL(url), e = ETIQUETA[(u.searchParams.get('de') || '').toLowerCase()]; if (e) return e; if (/^#amigo=/.test(u.hash)) return 'o_am';
  if (/musical_ly|Bytedance|trill_/i.test(ua)) return 'o_tt'; if (/Barcelona/.test(ua)) return 'o_th'; if (/Instagram/.test(ua)) return 'o_ig'; if (/Twitter/.test(ua)) return 'o_tw';
  // Las páginas de precios de CartDex están hechas para los buscadores: quien viene de ellas ha llegado por ahí
  try { const r = new URL(ref); if (r.hostname === u.hostname && !/^\/(en\/?)?(index\.html)?$/.test(r.pathname)) return 'o_go'; } catch { /* sin web anterior */ }
  let h = ''; try { h = new URL(ref).hostname.replace(/^(www|m|l|lm)\./, ''); } catch { /* sin web anterior */ } const de = (...l) => l.some(d => h === d || h.endsWith('.' + d));
  if (de('tiktok.com')) return 'o_tt'; if (de('youtube.com', 'youtu.be', 'com.google.android.youtube')) return 'o_yt'; if (de('threads.net', 'threads.com')) return 'o_th'; if (de('t.co', 'x.com', 'twitter.com', 'com.twitter.android')) return 'o_tw'; if (de('instagram.com')) return 'o_ig'; if (de('whatsapp.com', 'com.whatsapp')) return 'o_wa';
  if (/(^|\.)(google|bing|duckduckgo|ecosia|yahoo|brave|qwant)\./.test(h) || h === 'com.google.android.googlequicksearchbox') return 'o_go'; return h && h !== u.hostname ? 'o_we' : 'o_di';
}
const lee = () => { const t = localStorage.getItem(K); if (t === 'no') return null; try { const o = JSON.parse(t); if (Number.isInteger(o?.d) && Array.isArray(o.s)) return o; } catch { /* estropeado: se empieza de cero */ } return { d: 0, s: [] }; };

// Primeros pasos de un dispositivo nuevo: cada uno suma 1 una sola vez, sin saber de quién es
const P = 'op-pasos', PASOS = { a: 'Abre CartDex', e: 'Abre el escáner', l: 'Ve una carta y su precio', v: 'Llega a la ventana de cuenta', c: 'Entra en una cuenta', g: 'Guarda su primera carta', d: 'Vuelve otro día' };
const leePasos = () => { try { const o = JSON.parse(localStorage.getItem(P)); return Array.isArray(o?.s) ? o : null; } catch { return null; } };

export function crearUso(config, conCuenta) {
  // No cuentan los robots, las copias de prueba ni quien pide al navegador que no le sigan
  const vale = config && (config.rest || location.hostname === 'cartdex.github.io' && !navigator.webdriver && !/bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent)) && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1';
  const nuevo = !localStorage.getItem('op-visto') && !localStorage.getItem(K);
  const vino = nuevo ? fuente(location.href, document.referrer, navigator.userAgent) : ''; if (/[?&]de=/.test(location.search)) history.replaceState(history.state, '', location.pathname + location.hash);
  const suma = (doc, campos) => { const base = `projects/${config.projectId}/databases/(default)/documents`; return fetch(`${config.rest || 'https://firestore.googleapis.com/v1/'}${base}:commit?key=${config.apiKey}`, { method: 'POST', keepalive: true, body: JSON.stringify({ writes: [{ transform: { document: `${base}/${doc}/${hoy()}`, fieldTransforms: campos.map(f => ({ fieldPath: f, increment: { integerValue: 1 } })) } }] }) }); };
  if (nuevo && vale && !leePasos()) localStorage.setItem(P, JSON.stringify({ d: hoy(), s: [] }));
  function paso(k) {
    const o = vale && lee() && leePasos(); if (!o) return; const l = [...new Set(['a', k])].filter(y => !o.s.includes(y)); if (!l.length) return; o.s.push(...l); localStorage.setItem(P, JSON.stringify(o));
    suma('embudo', l).catch(() => { const y = leePasos(); if (y) localStorage.setItem(P, JSON.stringify({ d: y.d, s: y.s.filter(z => !l.includes(z)) })); }); // sin conexión: otra vez será
  }
  async function cuenta() {
    const pr = !document.hidden && leePasos(); if (pr) paso(pr.d < hoy() ? 'd' : 'a');
    const o = lee(); if (!vale || !o || document.hidden || o.d === hoy()) return;
    const c = ['v', ...o.s.filter(k => k in APARTADOS)]; if (nuevo && !o.d) c.push('n', vino); if (conCuenta()) c.push('c'); if (matchMedia('(max-width:899px)').matches) c.push('m'); if (matchMedia('(display-mode:standalone)').matches) c.push('i'); if (document.documentElement.lang === 'en') c.push('e');
    localStorage.setItem(K, JSON.stringify({ d: hoy(), s: [] }));
    try { await suma('visitas', [...new Set(c)]); }
    catch { const y = lee(); if (y) localStorage.setItem(K, JSON.stringify({ d: o.d, s: [...new Set([...o.s, ...y.s])] })); } // sin conexión: otra vez será
  }
  if (vale) { setTimeout(cuenta, 3000); document.addEventListener('visibilitychange', () => setTimeout(cuenta, 1500)); }
  return {
    puede: () => vale && lee() !== null,
    paso, abre(k) { if (k === 'escanear') paso('e'); const o = lee(); if (vale && o && k in APARTADOS && !o.s.includes(k)) { o.s.push(k); localStorage.setItem(K, JSON.stringify(o)); } },
    activo: () => localStorage.getItem(K) !== 'no', poner(si) { si ? localStorage.removeItem(K) : (localStorage.setItem(K, 'no'), localStorage.removeItem(P)); }
  };
}

const AUTO = '[auto] ', CLASE = { f: 'Fallo', i: 'Idea', o: 'Opinión' };
export function iniciarAdmin({ esc, ico, cuenta, uso }) {
  const num = n => Number(n || 0).toLocaleString('es-ES'), fecha = (d, o) => new Date(d * DIA).toLocaleDateString('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'short', ...o });
  const fichas = l => `<div class="adm-f">${l.map(([t, n, s, ir]) => `<${ir ? 'button' : 'div'}${ir ? ` data-pest="${ir}"` : ''}><span>${t}</span><b>${num(n)}</b>${s ? `<small>${s}</small>` : ''}</${ir ? 'button' : 'div'}>`).join('')}</div>`;
  const filas = l => { const M = Math.max(1, ...l.map(x => x[1])); return `<div class="panel adm-u">${l.map(([t, n, s]) => `<div><span>${t}</span><i><u style="width:${n / M * 100}%"></u></i><b>${num(n)}${s ? ` <small>${s}</small>` : ''}</b></div>`).join('')}</div>`; }, nada = '<p class="suave">Todavía no hay datos.</p>';
  const hace = t => { const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DIA); return n < 1 ? 'Hoy' : n === 1 ? 'Ayer' : `Hace ${n} días`; };
  const barras = (t, l, que) => {
    const M = Math.max(1, ...l.map(x => x[1])); return `<figure class="adm-g"><figcaption><b>${t}</b><output>${num(l.reduce((s, x) => s + x[1], 0))} en ${l.length} días</output></figcaption><div class="adm-max">${num(M)}</div>
      <div class="adm-b">${l.map(([d, n]) => `<button aria-label="${fecha(d)}: ${num(n)} ${que}" data-dice="${fecha(d)}: ${num(n)} ${que}"><i style="height:${n ? Math.max(3, n / M * 100) : 0}%"></i></button>`).join('')}</div><p class="ejes-a"><span>${fecha(l[0][0])}</span><span>${fecha(l.at(-1)[0])}</span></p></figure>`;
  };
  // Lista de cuentas, de la más nueva a la más antigua. Solo nombres y fechas
  async function lista(c, n, tras) {
    const { F, db } = n, r = await F.getDocs(F.query(F.collection(db, 'altas'), F.orderBy('c', 'desc'), ...(tras ? [F.startAfter(tras)] : []), F.limit(50))), t = c.querySelector('#adm-c'), mas = c.querySelector('[data-adm=mas]'); if (!t) return;
    t.insertAdjacentHTML('beforeend', r.docs.map(s => { const d = s.data(); return `<tr><th>${d.u ? esc(d.u) : '<span class="suave">Sin usuario</span>'}${d.g ? `<small>Perfil público: @${esc(d.g)}</small>` : ''}</th><td>${fecha(d.c, { year: 'numeric' })}</td><td>${d.t?.toDate ? hace(d.t.toDate()) : ''}</td></tr>`; }).join(''));
    mas.hidden = r.docs.length < 50; mas.onclick = () => { mas.hidden = true; lista(c, n, r.docs.at(-1)).catch(() => { mas.hidden = false; }); };
  }
  // Buzón: lo que escribe la gente desde «Escríbenos» y los errores que manda la propia app. Texto de cualquiera: siempre escapado
  async function buzon(c, n) {
    const { F, db } = n, z = c.querySelector('#adm-z'), r = await F.getDocs(F.query(F.collection(db, 'buzon'), F.orderBy('t', 'desc'), F.limit(50))); if (!z?.isConnected) return; const refs = r.docs.map(d => d.ref);
    z.innerHTML = r.docs.map((s, i) => { const d = s.data(), correo = /^[^\s@<>"]+@[^\s@<>"]+$/.test(d.c) ? d.c : ''; const solo = d.k === 'f' && d.x.startsWith(AUTO); return `<article class="panel carta-b"><p><b class="tipo-${d.k === 'f' ? 'f' : 'o'}">${solo ? 'Error automático' : CLASE[d.k] || ''}</b> <span class="suave">${d.t?.toDate ? d.t.toDate().toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</span></p><p class="dice">${esc(solo ? d.x.slice(AUTO.length) : d.x)}</p><details><summary>Datos del dispositivo</summary><pre>${esc(d.d)}</pre></details><div class="acc varias">${correo ? `<a class="btn" href="mailto:${esc(encodeURIComponent(correo))}?subject=CartDex">Responder a ${esc(correo)}</a>` : ''}<button data-borra-b="${i}">Borrar</button></div></article>`; }).join('') || '<p class="suave">No hay mensajes.</p>';
    z.onclick = async e => { const b = e.target.closest('[data-borra-b]'); if (!b || !confirm('¿Borrar este mensaje? No se puede recuperar.')) return; b.disabled = true; try { await F.deleteDoc(refs[b.dataset.borraB]); b.closest('article').remove(); if (!z.querySelector('article')) z.innerHTML = '<p class="suave">No hay mensajes.</p>'; } catch { b.disabled = false; } };
  }
  const pendientes = async () => { const { F, db } = await cuenta.nube(); return (await F.getCount(F.collection(db, 'buzon'))).data().count; };
  let pest = 'resumen', rango = 7;
  async function pagina(c) {
    let n; const F0 = hoy(), dias = Array.from({ length: 30 }, (_, i) => F0 - 29 + i);
    try {
      n = await cuenta.nube(); const { F, db } = n, A = F.collection(db, 'altas'), cuantas = (...w) => F.getCount(F.query(A, ...w)).then(s => s.data().count), desde = h => F.where('t', '>=', new Date(Date.now() - h * 36e5)), de30 = k => F.getDocs(F.query(F.collection(db, k), F.where(F.documentId(), '>=', String(dias[0]))));
      const [total, d1, d7, d30, pub, mer, anu, altas, vis, emb, cartas] = await Promise.all([cuantas(), cuantas(desde(24)), cuantas(desde(168)), cuantas(desde(720)), cuantas(F.where('p', '==', 1)), cuantas(F.where('m', '==', 1)), F.getAggregate(A, { s: F.sum('a') }).then(s => s.data().s),
        Promise.all(dias.map(d => cuantas(F.where('c', '==', d)))), de30('visitas'), de30('embudo').catch(() => null), pendientes().catch(() => 0)]);
      if (!c.isConnected) return;
      const tabla = q => new Map((q?.docs || []).map(s => [Number(s.id), s.data()])), V = tabla(vis), E = tabla(emb), suma = (T, k, d, salta = 0) => dias.slice(30 - d - salta, 30 - salta).reduce((s, x) => s + (T.get(x)?.[k] || 0), 0);
      const nuevas = d => altas.slice(-d).reduce((a, b) => a + b, 0), antes = suma(V, 'v', 7, 7), ayer = suma(V, 'v', 1, 1), dia = new Map(dias.map((d, i) => [d, altas[i]]));
      const elige = () => `<div class="idioma adm-r" role="group" aria-label="Periodo">${[7, 30].map(d => `<button data-rango="${d}" aria-pressed="${rango === d}">${d} días</button>`).join('')}</div>`;
      const serie = f => dias.slice(-rango).map(d => [d, f(d)]);
      const vistas = {
        resumen: () => `${fichas([['Cuentas registradas', total, `Nuevas en 7 días: ${num(nuevas(7))}`, 'cuentas'], ['Visitas de hoy', suma(V, 'v', 1), `Ayer: ${num(ayer)}`, 'visitas'], ['Visitas en 7 días', suma(V, 'v', 7), antes ? `Los 7 días antes: ${num(antes)}` : '', 'visitas'], ['Dispositivos nuevos', suma(V, 'n', 7), 'en 7 días', 'visitas'], ['Mensajes en el buzón', cartas, cartas ? 'Toca para leerlos' : 'Vacío', 'buzon']])}
          <div class="panel adm-que"><p><b>Una cuenta</b> es una persona registrada, con su usuario.</p><p><b>Una visita</b> es un dispositivo que abre CartDex ese día, con cuenta o sin ella. Si tú entras hoy con el móvil y el ordenador, son 2 visitas y 1 cuenta.</p></div>
          ${barras('Visitas por día', dias.map(d => [d, V.get(d)?.v || 0]), 'visitas')}`,
        cuentas: () => `${fichas([['Registradas', total], ['Han entrado en 24 horas', d1], ['Han entrado en 7 días', d7], ['Han entrado en 30 días', d30], ['Con perfil público', pub], ['Con el mercado activado', mer], ['Anuncios en el mercado', anu]])}
          <h2 class="sub">Lista de cuentas</h2><div class="panel"><table class="adm-t"><thead><tr><th>Usuario</th><th>Creada</th><th>Último uso</th></tr></thead><tbody id="adm-c"></tbody></table><button data-adm="mas" hidden>Ver más</button></div>
          <p class="suave">«Sin usuario» es quien entra solo con Google. Si alguien se registró antes del 29 de diciembre de 2026 y no ha vuelto, no sale aquí: está en la consola de Firebase.</p><p><a class="btn" target="_blank" rel="noopener" href="https://console.firebase.google.com/project/cartdex-4454e/authentication/users">Ver todas en Firebase</a></p>
          ${barras('Cuentas nuevas por día', dias.map(d => [d, dia.get(d)]), 'cuentas')}`,
        visitas: () => {
          const v = suma(V, 'v', rango), pct = k => v ? `${Math.round(suma(V, k, rango) / v * 100)} % de las visitas` : '', orden = o => Object.entries(o).map(([k, t]) => [t, suma(V, k, rango)]).sort((a, b) => b[1] - a[1]), llegan = orden(FUENTES).filter(x => x[1]), a = Math.max(1, suma(E, 'a', rango));
          return `${elige()}${fichas([['Visitas', v, `en ${rango} días`], ['Dispositivos nuevos', suma(V, 'n', rango), 'la primera vez que entran'], ['Visitas con sesión iniciada', suma(V, 'c', rango), pct('c')], ['Visitas desde el móvil', suma(V, 'm', rango), pct('m')], ['Visitas con la app instalada', suma(V, 'i', rango), pct('i')], ['Visitas en inglés', suma(V, 'e', rango), pct('e')]])}
          <p class="suave">Son visitas, no personas ni cuentas: el mismo dispositivo suma 1 cada día que entra.</p>
          ${uso.puede() || !uso.activo() ? `<div class="panel adm-que"><p>${uso.activo() ? 'Las tuyas también cuentan. Si no quieres que se mezclen con las de la gente, quita este dispositivo.' : 'Este dispositivo no cuenta como visita.'}</p><button data-adm="yo">${uso.activo() ? 'No contar este dispositivo' : 'Volver a contarlo'}</button></div>` : ''}
          ${barras('Visitas por día', serie(d => V.get(d)?.v || 0), 'visitas')}
          <h2 class="sub">De dónde llega la gente nueva</h2>${llegan.length ? filas(llegan) : nada}<p class="suave">Muchas apps no dicen de dónde vienen: usa los enlaces de abajo en cada red para saberlo seguro.</p>
          <details><summary>Enlaces para cada red</summary><div class="enlaces">${Object.entries(ETIQUETA).map(([k, f]) => `<label>${FUENTES[f]}<input readonly value="https://cartdex.github.io/?de=${k}"></label>`).join('')}</div></details>
          <h2 class="sub">Hasta dónde llega la gente nueva</h2>${suma(E, 'a', rango) ? filas(Object.entries(PASOS).map(([k, t]) => [t, suma(E, k, rango), `${Math.round(suma(E, k, rango) / a * 100)} %`])) : nada}<p class="suave">Donde más baja la barra es donde más gente se va.</p>
          <h2 class="sub">Qué se usa</h2>${filas(orden(APARTADOS))}<p class="suave">Visitas en las que se abrió cada apartado. Se suma cuando el dispositivo vuelve otro día.</p>
          <details><summary>Ver los números por día</summary><table class="adm-t"><thead><tr><th>Día</th><th>Visitas</th><th>Cuentas nuevas</th></tr></thead><tbody>${serie(d => V.get(d)?.v || 0).reverse().map(([d, x]) => `<tr><th>${fecha(d)}</th><td>${num(x)}</td><td>${num(dia.get(d))}</td></tr>`).join('')}</tbody></table></details>`;
        },
        buzon: () => '<div id="adm-z"><p class="suave">Cargando…</p></div>'
      };
      const pinta = () => {
        c.innerHTML = `<div class="adm"><div class="idioma" role="group" aria-label="Apartados del panel">${[['resumen', 'Resumen'], ['cuentas', 'Cuentas'], ['visitas', 'Visitas'], ['buzon', 'Buzón']].map(([k, t]) => `<button data-pest="${k}" aria-pressed="${pest === k}">${t}${k === 'buzon' && cartas ? ` <b class="adm-n">${num(cartas)}</b>` : ''}</button>`).join('')}</div>${vistas[pest]()}
          <div class="acc"><button data-adm="otra">${ico('sinc')}Actualizar</button><a class="btn" target="_blank" rel="noopener" href="https://console.firebase.google.com/project/cartdex-4454e/firestore/databases/-default-/usage">Ver el gasto de Firebase</a></div></div>`;
        const mal = e => { const z = c.querySelector('#adm-z,#adm-c'); if (z) z.insertAdjacentHTML('afterbegin', z.id === 'adm-c' ? `<tr><td colspan="3">${esc(n.traducir(e).message)}</td></tr>` : `<p>${esc(n.traducir(e).message)}</p>`); };
        if (pest === 'cuentas') lista(c, n).catch(mal); if (pest === 'buzon') buzon(c, n).catch(mal);
      };
      pinta();
      const dice = e => { const b = e.target.closest?.('[data-dice]'), g = e.target.closest?.('.adm-g'); if (b) g.querySelector('output').textContent = b.dataset.dice; }; c.onpointerover = dice; c.addEventListener('focusin', dice);
      c.onclick = e => {
        dice(e); if (e.target.matches('.enlaces input')) e.target.select();
        if (e.target.closest('[data-pest]')) { pest = e.target.closest('[data-pest]').dataset.pest; pinta(); scrollTo(0, 0); } else if (e.target.closest('[data-rango]')) { rango = Number(e.target.closest('[data-rango]').dataset.rango); pinta(); }
        else if (e.target.closest('[data-adm=yo]')) { uso.poner(!uso.activo()); pinta(); } else if (e.target.closest('[data-adm=otra]')) { c.innerHTML = '<p class="suave">Cargando…</p>'; pagina(c); }
      };
    } catch (e) { if (c.isConnected) c.innerHTML = `<div class="panel"><p>No se ha podido abrir el panel: ${esc((n ? n.traducir(e) : e).message)}</p></div>`; }
  }
  return { pagina, pendientes };
}
