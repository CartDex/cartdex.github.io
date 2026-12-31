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

// Uso por dentro: se junta en el dispositivo y se manda el total, como mucho cada 10 minutos, al dejar la app. Sin decir qué cartas ni de quién
const Q = 'op-dentro', DENTRO = { f: 'Fotos hechas al escanear', s: 'Cartas reconocidas', x: 'Fotos sin reconocer', k: 'Códigos escritos a mano', g: 'Cartas guardadas', pi: 'Partidas contra la IA', pp: 'Partidas privadas', so: 'Sobres del simulador' };
const leeDentro = () => { try { const o = JSON.parse(localStorage.getItem(Q)); if (o && typeof o.c === 'object' && o.c) return o; } catch { /* estropeado: se empieza de cero */ } return { c: {}, t: 0, h: '' }; };

export function crearUso(config, conCuenta) {
  // No cuentan los robots, las copias de prueba ni quien pide al navegador que no le sigan
  const vale = config && (config.rest || location.hostname === 'cartdex.github.io' && !navigator.webdriver && !/bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent)) && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1';
  const nuevo = !localStorage.getItem('op-visto') && !localStorage.getItem(K);
  const vino = nuevo ? fuente(location.href, document.referrer, navigator.userAgent) : ''; if (/[?&]de=/.test(location.search)) history.replaceState(history.state, '', location.pathname + location.hash);
  const suma = (doc, campos, n = {}) => { const base = `projects/${config.projectId}/databases/(default)/documents`; return fetch(`${config.rest || 'https://firestore.googleapis.com/v1/'}${base}:commit?key=${config.apiKey}`, { method: 'POST', keepalive: true, body: JSON.stringify({ writes: [{ transform: { document: `${base}/${doc}/${hoy()}`, fieldTransforms: campos.map(f => ({ fieldPath: f, increment: { integerValue: n[f] || 1 } })) } }] }) }); };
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
  const apunta = o => localStorage.setItem(Q, JSON.stringify(o));
  function dentro(k, n = 1) { if (!vale || !lee() || !(k in DENTRO) || !(n > 0)) return; const o = leeDentro(); o.c[k] = Math.min(500, (o.c[k] || 0) + Math.round(n)); apunta(o); }
  function hora() { if (!vale || !lee() || document.hidden) return; const d = new Date(), k = `${hoy()}-${d.getHours()}`, o = leeDentro(); if (o.h === k) return; o.h = k; const l = Object.keys(o.c).filter(y => y[0] === 'h'); if (l.length > 2) delete o.c[l[0]]; o.c['h' + String(d.getHours()).padStart(2, '0')] = 1; apunta(o); }
  async function manda() {
    const o = leeDentro(), l = Object.keys(o.c); if (!vale || !lee() || !l.length || Date.now() - o.t < 6e5) return; apunta({ c: {}, t: Date.now(), h: o.h });
    try { const r = await suma('dentro', l, o.c); if (!r.ok) throw 0; } catch { if (!lee()) return; const y = leeDentro(); for (const k of l) y.c[k] = k[0] === 'h' ? 1 : Math.min(500, (y.c[k] || 0) + o.c[k]); apunta(y); } // otra vez será
  }
  if (vale) { setTimeout(hora, 3000); document.addEventListener('visibilitychange', () => { if (document.hidden) manda(); else setTimeout(hora, 1500); }); addEventListener('pagehide', manda); }
  if (vale) { setTimeout(cuenta, 3000); document.addEventListener('visibilitychange', () => setTimeout(cuenta, 1500)); }
  return {
    puede: () => vale && lee() !== null, dentro,
    paso, abre(k) { if (k === 'escanear') paso('e'); const o = lee(); if (vale && o && k in APARTADOS && !o.s.includes(k)) { o.s.push(k); localStorage.setItem(K, JSON.stringify(o)); } },
    activo: () => localStorage.getItem(K) !== 'no', poner(si) { si ? localStorage.removeItem(K) : (localStorage.setItem(K, 'no'), localStorage.removeItem(P), localStorage.removeItem(Q)); }
  };
}

const AUTO = '[auto] ', CLASE = { f: 'Fallo', i: 'Idea', o: 'Opinión' };
export function iniciarAdmin({ esc, ico, cuenta, uso }) {
  const num = n => Number(n || 0).toLocaleString('es-ES'), fecha = (d, o) => new Date(d * DIA).toLocaleDateString('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'short', ...o });
  const fichas = l => `<div class="adm-f">${l.map(([t, n, s]) => `<div><span>${t}</span><b>${num(n)}</b>${s ? `<small>${s}</small>` : ''}</div>`).join('')}</div>`;
  const barras = (t, l, que) => {
    const M = Math.max(1, ...l.map(x => x[1])); return `<figure class="adm-g"><figcaption><b>${t}</b><output>${num(l.reduce((s, x) => s + x[1], 0))} en 30 días</output></figcaption><div class="adm-max">${num(M)}</div>
      <div class="adm-b">${l.map(([d, n]) => `<button aria-label="${fecha(d)}: ${num(n)} ${que}" data-dice="${fecha(d)}: ${num(n)} ${que}"><i style="height:${n ? Math.max(3, n / M * 100) : 0}%"></i></button>`).join('')}</div><p class="ejes-a"><span>${fecha(l[0][0])}</span><span>${fecha(l.at(-1)[0])}</span></p></figure>`;
  };
  // Lista de cuentas, de la más nueva a la más antigua. Solo nombres y fechas
  async function lista(c, n, tras) {
    const { F, db } = n, r = await F.getDocs(F.query(F.collection(db, 'altas'), F.orderBy('c', 'desc'), ...(tras ? [F.startAfter(tras)] : []), F.limit(50))), t = c.querySelector('#adm-c'), mas = c.querySelector('[data-adm=mas]'); if (!t) return;
    t.insertAdjacentHTML('beforeend', r.docs.map(s => { const d = s.data(); return `<tr><th>${d.u ? esc(d.u) : '<span class="suave">Sin usuario</span>'}${d.g ? `<small>Perfil público: @${esc(d.g)}</small>` : ''}</th><td>${fecha(d.c, { year: 'numeric' })}</td><td>${d.t?.toDate ? d.t.toDate().toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</td></tr>`; }).join(''));
    mas.hidden = r.docs.length < 50; mas.onclick = () => { mas.hidden = true; lista(c, n, r.docs.at(-1)).catch(() => { mas.hidden = false; }); };
  }
  // Buzón: lo que escribe la gente desde «Escríbenos» y los errores que manda la propia app. Texto de cualquiera: siempre escapado
  async function buzon(c, n) {
    const { F, db } = n, z = c.querySelector('#adm-z'), r = await F.getDocs(F.query(F.collection(db, 'buzon'), F.orderBy('t', 'desc'), F.limit(50))); if (!z?.isConnected) return; const refs = r.docs.map(d => d.ref);
    z.innerHTML = r.docs.map((s, i) => { const d = s.data(), correo = /^[^\s@<>"]+@[^\s@<>"]+$/.test(d.c) ? d.c : ''; const solo = d.k === 'f' && d.x.startsWith(AUTO); return `<article class="panel carta-b"><p><b class="tipo-${d.k === 'f' ? 'f' : 'o'}">${solo ? 'Error automático' : CLASE[d.k] || ''}</b> <span class="suave">${d.t?.toDate ? d.t.toDate().toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</span></p><p class="dice">${esc(solo ? d.x.slice(AUTO.length) : d.x)}</p><details><summary>Datos del dispositivo</summary><pre>${esc(d.d)}</pre></details><div class="acc varias">${correo ? `<a class="btn" href="mailto:${esc(encodeURIComponent(correo))}?subject=CartDex">Responder a ${esc(correo)}</a>` : ''}<button data-borra-b="${i}">Borrar</button></div></article>`; }).join('') || '<p class="suave">No hay mensajes.</p>';
    z.onclick = async e => { const b = e.target.closest('[data-borra-b]'); if (!b || !confirm('¿Borrar este mensaje? No se puede recuperar.')) return; b.disabled = true; try { await F.deleteDoc(refs[b.dataset.borraB]); b.closest('article').remove(); if (!z.querySelector('article')) z.innerHTML = '<p class="suave">No hay mensajes.</p>'; } catch { b.disabled = false; } };
  }
  const pendientes = async () => { const { F, db } = await cuenta.nube(); return (await F.getCount(F.collection(db, 'buzon'))).data().count; };
  async function pagina(c) {
    let n; const F0 = hoy(), dias = Array.from({ length: 30 }, (_, i) => F0 - 29 + i);
    try {
      n = await cuenta.nube(); const { F, db } = n, A = F.collection(db, 'altas'), cuantas = (...w) => F.getCount(F.query(A, ...w)).then(s => s.data().count), desde = h => F.where('t', '>=', new Date(Date.now() - h * 36e5));
      const [total, d1, d7, d30, pub, mer, anu, altas, vis, emb, den] = await Promise.all([cuantas(), cuantas(desde(24)), cuantas(desde(168)), cuantas(desde(720)), cuantas(F.where('p', '==', 1)), cuantas(F.where('m', '==', 1)), F.getAggregate(A, { s: F.sum('a') }).then(s => s.data().s),
        Promise.all(dias.map(d => cuantas(F.where('c', '==', d)))), F.getDocs(F.query(F.collection(db, 'visitas'), F.where(F.documentId(), '>=', String(dias[0])))),
        F.getDocs(F.query(F.collection(db, 'embudo'), F.where(F.documentId(), '>=', String(dias[0])))).catch(() => null), F.getDocs(F.query(F.collection(db, 'dentro'), F.where(F.documentId(), '>=', String(dias[0])))).catch(() => null)]);
      if (!c.isConnected) return;
      const V = new Map(vis.docs.map(s => [Number(s.id), s.data()])), suma = (k, d = 30) => dias.slice(-d).reduce((s, x) => s + (V.get(x)?.[k] || 0), 0), v = suma('v'), pct = k => v ? `${Math.round(suma(k) / v * 100)} % de las visitas` : '', usos = Object.entries(APARTADOS).map(([k, t]) => [t, suma(k), suma(k, 7), suma(k, 14) - suma(k, 7)]).sort((a, b) => b[1] - a[1]), U = Math.max(1, usos[0][1]), llegan = Object.entries(FUENTES).map(([k, t]) => [t, suma(k)]).filter(y => y[1]).sort((a, b) => b[1] - a[1]);
      const E = Object.fromEntries(Object.keys(PASOS).map(k => [k, emb ? emb.docs.reduce((s, y) => s + (y.data()[k] || 0), 0) : 0])), EM = Math.max(1, E.a);
      const gv = dias.map(d => [d, V.get(d)?.v || 0]), ga = dias.map((d, i) => [d, altas[i]]);
      // Lo que se saca de esos mismos datos: comparaciones, quién vuelve, cuándo se usa más y dónde se pierde la gente
      const de = (k, x) => V.get(x)?.[k] || 0, previos = k => suma(k, 14) - suma(k, 7), hayAntes = dias.slice(-14, -7).some(d => V.has(d)), nv = suma('n'), vuelven = Math.max(0, v - nv), con = gv.filter(x => V.has(x[0])), mejor = con.reduce((a, b) => b[1] > a[1] ? b : a, [F0, 0]);
      const cambio = k => { const a = suma(k, 7), b = previos(k); return !hayAntes ? '' : a === b ? 'Igual que los 7 días antes' : a > b ? `▲ ${num(a - b)} más que los 7 días antes` : `▼ ${num(b - a)} menos que los 7 días antes`; };
      const semana = [1, 2, 3, 4, 5, 6, 0].map(w => { const l = con.filter(([d]) => new Date(d * DIA).getUTCDay() === w); return [new Date((4 + (w + 6) % 7) * DIA).toLocaleDateString('es-ES', { timeZone: 'UTC', weekday: 'long' }), l.length ? Math.round(l.reduce((a, x) => a + x[1], 0) / l.length * 10) / 10 : 0]; });
      const pasos = Object.keys(PASOS).filter(k => k !== 'd'), huecos = pasos.slice(1).map((k, i) => [pasos[i], k, E[pasos[i]] - E[k]]).sort((a, b) => b[2] - a[2])[0], tasa = (a, b) => b ? `${Math.round(a / b * 100)} %` : '0 %';
      const claves = v ? [['Media de visitas al día', num(Math.round(v / Math.max(1, con.length) * 10) / 10)], ['El mejor día', `${fecha(mejor[0])}: ${num(mejor[1])}`], ['Lo más usado', usos[0][1] ? usos[0][0] : 'Sin datos'], ['Lo menos usado', usos.at(-1)[0]], ['La red que más gente trae', llegan.filter(x => x[0] !== FUENTES.o_di)[0]?.[0] || 'Sin datos'], ['Gente nueva que se registra o entra', tasa(E.c, E.a)], ['Gente nueva que guarda una carta', tasa(E.g, E.a)], ['Gente nueva que vuelve otro día', tasa(E.d, E.a)], ['Donde más gente se va', huecos[2] > 0 ? `${PASOS[huecos[0]]} → ${PASOS[huecos[1]]}` : 'Sin datos']] : [];
      const I = new Map((den?.docs || []).map(s => [Number(s.id), s.data()])), dd = (k, x) => I.get(x)?.[k] || 0, sd = (k, d = 30) => dias.slice(-d).reduce((s, x) => s + dd(k, x), 0), horas = Array.from({ length: 24 }, (_, i) => sd('h' + String(i).padStart(2, '0'))), HM = Math.max(...horas);
      const lista2 = l => `<dl class="panel adm-d">${l.map(([t, x]) => `<div><dt>${t}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>`;
      const COL = [['Día', d => fecha(d)], ['Visitas', d => de('v', d)], ['Nuevos', d => de('n', d)], ['Vuelven', d => Math.max(0, de('v', d) - de('n', d))], ['Con sesión', d => de('c', d)], ['Móvil', d => de('m', d)], ['App', d => de('i', d)], ['Inglés', d => de('e', d)], ['Cuentas nuevas', d => altas[dias.indexOf(d)]]];
      const csv = () => { const f = [...COL.slice(1), ...Object.entries(APARTADOS).map(([k, t]) => [t, d => de(k, d)]), ...Object.entries(FUENTES).map(([k, t]) => [t, d => de(k, d)]), ...Object.entries(DENTRO).map(([k, t]) => [t, d => dd(k, d)])], a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + [['Día', ...f.map(x => x[0])], ...dias.map(d => [new Date(d * DIA).toISOString().slice(0, 10), ...f.map(x => x[1](d))])].map(l => l.join(';')).join('\r\n')], { type: 'text/csv' })); a.download = 'cartdex-uso.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
      c.innerHTML = `<div class="adm"><h2 class="sub">Lo más importante</h2>${claves.length ? lista2(claves) + '<p class="suave">De los últimos 30 días. Con pocas visitas, estos números cambian mucho de un día a otro.</p>' : '<p class="suave">Todavía no hay datos.</p>'}<h2 class="sub">Buzón</h2><div id="adm-z"><p class="suave">Cargando…</p></div><h2 class="sub">Cuentas</h2>${fichas([['Cuentas registradas', total], ['Activas en 24 horas', d1], ['Activas en 7 días', d7], ['Activas en 30 días', d30, `${tasa(d30, total)} de las cuentas`], ['Sin entrar en 30 días', Math.max(0, total - d30)], ['Nuevas en 7 días', altas.slice(-7).reduce((a, b) => a + b, 0)], ['Nuevas en 30 días', altas.reduce((a, b) => a + b, 0)], ['Con perfil público', pub], ['Con el mercado activado', mer], ['Anuncios en el mercado', anu]])}
        <p class="suave">Si alguien se registró antes del 29 de diciembre de 2026 y no ha vuelto, no sale aquí: está en la consola de Firebase.</p><p><a class="btn" target="_blank" rel="noopener" href="https://console.firebase.google.com/project/cartdex-4454e/authentication/users">Ver todas en Firebase</a></p>${barras('Cuentas nuevas por día', ga, 'cuentas')}
        <details open><summary>Lista de cuentas</summary><table class="adm-t"><thead><tr><th>Usuario</th><th>Creada</th><th>Último uso</th></tr></thead><tbody id="adm-c"></tbody></table><button data-adm="mas" hidden>Ver más</button><p class="suave">«Sin usuario» es quien entra solo con Google o aún no ha abierto la última versión.</p></details>
        <h2 class="sub">Visitas</h2>${fichas([['Hoy', suma('v', 1), `Ayer: ${num(suma('v', 2) - suma('v', 1))}`], ['7 días', suma('v', 7), cambio('v')], ['30 días', v], ['Dispositivos nuevos', nv, 'en 30 días'], ['Nuevos en 7 días', suma('n', 7), cambio('n')], ['Visitas de gente que vuelve', vuelven, `${tasa(vuelven, v)} de las visitas`], ['Visitas con sesión iniciada', suma('c'), pct('c')], ['Desde el móvil', suma('m'), pct('m')], ['App instalada', suma('i'), pct('i')], ['En inglés', suma('e'), pct('e')]])}
        <div class="panel adm-que"><p><b>Una cuenta</b> es una persona registrada, con su usuario.</p><p><b>Una visita</b> es un dispositivo que abre CartDex ese día, con cuenta o sin ella. Si tú entras hoy con el móvil y el ordenador, son 2 visitas y 1 cuenta.</p>${uso.puede() || !uso.activo() ? `<button data-adm="yo">${uso.activo() ? 'No contar este dispositivo' : 'Volver a contarlo'}</button>` : ''}</div>${barras('Visitas por día', gv, 'visitas')}${barras('Dispositivos nuevos por día', dias.map(d => [d, de('n', d)]), 'nuevos')}${barras('Visitas de gente que vuelve, por día', dias.map(d => [d, Math.max(0, de('v', d) - de('n', d))]), 'visitas')}
        <h2 class="sub">Qué día de la semana se usa más</h2><div class="panel adm-u">${semana.map(([t, k]) => `<div><span class="adm-w">${t}</span><i><u style="width:${k / Math.max(1, ...semana.map(x => x[1])) * 100}%"></u></i><b>${num(k)}</b></div>`).join('')}</div><p class="suave">Media de visitas de cada día de la semana.</p>
        <h2 class="sub">De dónde llega la gente nueva</h2>${llegan.length ? `<div class="panel adm-u">${llegan.map(([t, k]) => `<div><span>${t}</span><i><u style="width:${k / llegan[0][1] * 100}%"></u></i><b>${num(k)}</b></div>`).join('')}</div>` : '<p class="suave">Todavía no hay datos.</p>'}<p class="suave">Dispositivos nuevos de los últimos 30 días. Muchas apps no dicen de dónde vienen: usa los enlaces de abajo en cada red para saberlo seguro.</p>
        <details><summary>Enlaces para cada red</summary><div class="enlaces">${Object.entries(ETIQUETA).map(([k, f]) => `<label>${FUENTES[f]}<input readonly value="https://cartdex.github.io/?de=${k}"></label>`).join('')}</div></details>
        <h2 class="sub">Qué hace la gente dentro</h2>${I.size ? `${fichas(Object.entries(DENTRO).map(([k, t]) => [t, sd(k), k === 's' ? `${num(sd('s', 7))} en 7 días` : k === 'x' ? `${tasa(sd('x'), sd('f'))} de las fotos` : k === 'g' && v ? `${num(Math.round(sd('g') / v * 10) / 10)} por visita` : `${num(sd(k, 7))} en 7 días`]))}${barras('Cartas reconocidas por día', dias.map(d => [d, dd('s', d)]), 'cartas')}${barras('Cartas guardadas por día', dias.map(d => [d, dd('g', d)]), 'cartas')}
        <figure class="adm-g"><figcaption><b>A qué horas se usa más</b><output>${HM ? `La que más: las ${horas.indexOf(HM)}:00` : ''}</output></figcaption><div class="adm-max">${num(HM)}</div><div class="adm-b">${horas.map((n, i) => `<button aria-label="${i}:00: ${num(n)} usos" data-dice="${i}:00: ${num(n)} usos"><i style="height:${n ? Math.max(3, n / HM * 100) : 0}%"></i></button>`).join('')}</div><p class="ejes-a"><span>0:00</span><span>12:00</span><span>23:00</span></p></figure>` : '<p class="suave">Todavía no hay datos.</p>'}<p class="suave">De los últimos 30 días, contado desde el 31 de diciembre de 2026. La hora es la del dispositivo de cada persona.</p>
        <h2 class="sub">Los primeros pasos de la gente nueva</h2>${E.a ? `<div class="panel adm-u">${Object.entries(PASOS).map(([k, t]) => `<div><span>${t}</span><i><u style="width:${Math.min(100, E[k] / EM * 100)}%"></u></i><b>${num(E[k])} <small>${Math.round(E[k] / EM * 100)} %</small></b></div>`).join('')}</div>` : '<p class="suave">Todavía no hay datos.</p>'}<p class="suave">Dispositivos nuevos de los últimos 30 días y hasta dónde llegan. Donde más baja la barra es donde más gente se va.</p>
        <h2 class="sub">Qué se usa</h2><div class="panel adm-u">${usos.map(([t, k]) => `<div><span>${t}</span><i><u style="width:${k / U * 100}%"></u></i><b>${num(k)} <small>${tasa(k, v)}</small></b></div>`).join('')}</div>
        <details><summary>Qué apartados crecen y cuáles bajan</summary><table class="adm-t"><thead><tr><th>Apartado</th><th>Últimos 7 días</th><th>Los 7 antes</th><th>Cambio</th></tr></thead><tbody>${usos.map(([t, , a, b]) => `<tr><th>${t}</th><td>${num(a)}</td><td>${num(b)}</td><td>${a === b ? '=' : `${a > b ? '▲' : '▼'} ${num(Math.abs(a - b))}`}</td></tr>`).join('')}</tbody></table></details><p class="suave">Visitas de los últimos 30 días en las que se abrió cada apartado. Se suma cuando el dispositivo vuelve otro día.</p>
        <details><summary>Ver los números por día</summary><div class="adm-x"><table class="adm-t"><thead><tr>${COL.map(([t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${dias.map(d => `<tr>${COL.map(([, f], i) => i ? `<td>${num(f(d))}</td>` : `<th>${f(d)}</th>`).join('')}</tr>`).reverse().join('')}</tbody></table></div><button data-adm="csv">Descargar para Excel</button></details>
        <div class="acc"><a class="btn" target="_blank" rel="noopener" href="https://console.firebase.google.com/project/cartdex-4454e/firestore/databases/-default-/usage">Ver el gasto de Firebase</a><button data-adm="otra">${ico('sinc')}Actualizar</button></div></div>`;
      const dice = e => { const b = e.target.closest?.('[data-dice]'), g = e.target.closest?.('.adm-g'); if (b) g.querySelector('output').textContent = b.dataset.dice; }; c.onpointerover = dice; c.addEventListener('focusin', dice);
      c.onclick = e => { dice(e); if (e.target.matches('.enlaces input')) e.target.select(); if (e.target.closest('[data-adm=csv]')) csv(); if (e.target.closest('[data-adm=yo]')) { uso.poner(!uso.activo()); e.target.closest('button').textContent = uso.activo() ? 'No contar este dispositivo' : 'Volver a contarlo'; } if (e.target.closest('[data-adm=otra]')) { c.innerHTML = '<p class="suave">Cargando…</p>'; pagina(c); } };
      await Promise.all([lista(c, n), buzon(c, n)]);
    } catch (e) { if (c.isConnected) c.innerHTML = `<div class="panel"><p>No se ha podido abrir el panel: ${esc((n ? n.traducir(e) : e).message)}</p></div>`; }
  }
  return { pagina, pendientes };
}
