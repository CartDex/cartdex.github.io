// Contador anónimo de visitas y panel de administrador.
// Cada dispositivo suma 1 al día en visitas/{día}, sin identificador, y dice qué apartados abrió en su visita anterior. Se puede quitar en Ajustes.
const K = 'op-uso', DIA = 864e5, hoy = () => Math.floor(Date.now() / DIA);
const APARTADOS = { coleccion: 'Colección', portafolio: 'Portafolio', sellado: 'Sellado', mazos: 'Mazos', buscar: 'Buscar', escanear: 'Escanear', combate: 'Combate', torneo: 'Torneos creados', mercado: 'Mercado', reto: 'Reto diario', sobres: 'Simulador de sobres' };
const lee = () => { const t = localStorage.getItem(K); if (t === 'no') return null; try { const o = JSON.parse(t); if (Number.isInteger(o?.d) && Array.isArray(o.s)) return o; } catch { /* estropeado: se empieza de cero */ } return { d: 0, s: [] }; };

export function crearUso(config, conCuenta) {
  // No cuentan los robots, las copias de prueba ni quien pide al navegador que no le sigan
  const vale = config && (config.rest || location.hostname === 'cartdex.github.io' && !navigator.webdriver && !/bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent)) && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1';
  const nuevo = !localStorage.getItem('op-visto') && !localStorage.getItem(K);
  async function cuenta() {
    const o = lee(); if (!vale || !o || document.hidden || o.d === hoy()) return;
    const c = ['v', ...o.s.filter(k => k in APARTADOS)]; if (nuevo && !o.d) c.push('n'); if (conCuenta()) c.push('c'); if (matchMedia('(max-width:899px)').matches) c.push('m'); if (matchMedia('(display-mode:standalone)').matches) c.push('i'); if (document.documentElement.lang === 'en') c.push('e');
    localStorage.setItem(K, JSON.stringify({ d: hoy(), s: [] })); const base = `projects/${config.projectId}/databases/(default)/documents`;
    try { await fetch(`${config.rest || 'https://firestore.googleapis.com/v1/'}${base}:commit?key=${config.apiKey}`, { method: 'POST', body: JSON.stringify({ writes: [{ transform: { document: `${base}/visitas/${hoy()}`, fieldTransforms: [...new Set(c)].map(f => ({ fieldPath: f, increment: { integerValue: 1 } })) } }] }) }); }
    catch { const y = lee(); if (y) localStorage.setItem(K, JSON.stringify({ d: o.d, s: [...new Set([...o.s, ...y.s])] })); } // sin conexión: otra vez será
  }
  if (vale) { setTimeout(cuenta, 3000); document.addEventListener('visibilitychange', () => setTimeout(cuenta, 1500)); }
  return {
    abre(k) { const o = lee(); if (vale && o && k in APARTADOS && !o.s.includes(k)) { o.s.push(k); localStorage.setItem(K, JSON.stringify(o)); } },
    activo: () => localStorage.getItem(K) !== 'no', poner(si) { si ? localStorage.removeItem(K) : localStorage.setItem(K, 'no'); }
  };
}

const CLASE = { f: 'Fallo', i: 'Idea', o: 'Opinión' };
export function iniciarAdmin({ esc, ico, cuenta }) {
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
  // Buzón: lo que escribe la gente desde «Escríbenos». Texto de cualquiera: siempre escapado
  async function buzon(c, n) {
    const { F, db } = n, z = c.querySelector('#adm-z'), r = await F.getDocs(F.query(F.collection(db, 'buzon'), F.orderBy('t', 'desc'), F.limit(50))); if (!z?.isConnected) return; const refs = r.docs.map(d => d.ref);
    z.innerHTML = r.docs.map((s, i) => { const d = s.data(), correo = /^[^\s@<>"]+@[^\s@<>"]+$/.test(d.c) ? d.c : ''; return `<article class="panel carta-b"><p><b class="tipo-${d.k === 'f' ? 'f' : 'o'}">${CLASE[d.k] || ''}</b> <span class="suave">${d.t?.toDate ? d.t.toDate().toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</span></p><p class="dice">${esc(d.x)}</p><details><summary>Datos del dispositivo</summary><pre>${esc(d.d)}</pre></details><div class="acc varias">${correo ? `<a class="btn" href="mailto:${esc(encodeURIComponent(correo))}?subject=CartDex">Responder a ${esc(correo)}</a>` : ''}<button data-borra-b="${i}">Borrar</button></div></article>`; }).join('') || '<p class="suave">No hay mensajes.</p>';
    z.onclick = async e => { const b = e.target.closest('[data-borra-b]'); if (!b || !confirm('¿Borrar este mensaje? No se puede recuperar.')) return; b.disabled = true; try { await F.deleteDoc(refs[b.dataset.borraB]); b.closest('article').remove(); if (!z.querySelector('article')) z.innerHTML = '<p class="suave">No hay mensajes.</p>'; } catch { b.disabled = false; } };
  }
  const pendientes = async () => { const { F, db } = await cuenta.nube(); return (await F.getCount(F.collection(db, 'buzon'))).data().count; };
  async function pagina(c) {
    let n; const F0 = hoy(), dias = Array.from({ length: 30 }, (_, i) => F0 - 29 + i);
    try {
      n = await cuenta.nube(); const { F, db } = n, A = F.collection(db, 'altas'), cuantas = (...w) => F.getCount(F.query(A, ...w)).then(s => s.data().count), desde = h => F.where('t', '>=', new Date(Date.now() - h * 36e5));
      const [total, d1, d7, d30, pub, mer, anu, altas, vis] = await Promise.all([cuantas(), cuantas(desde(24)), cuantas(desde(168)), cuantas(desde(720)), cuantas(F.where('p', '==', 1)), cuantas(F.where('m', '==', 1)), F.getAggregate(A, { s: F.sum('a') }).then(s => s.data().s),
        Promise.all(dias.map(d => cuantas(F.where('c', '==', d)))), F.getDocs(F.query(F.collection(db, 'visitas'), F.where(F.documentId(), '>=', String(dias[0]))))]);
      if (!c.isConnected) return;
      const V = new Map(vis.docs.map(s => [Number(s.id), s.data()])), suma = (k, d = 30) => dias.slice(-d).reduce((s, x) => s + (V.get(x)?.[k] || 0), 0), v = suma('v'), pct = k => v ? `${Math.round(suma(k) / v * 100)} % de las visitas` : '', usos = Object.entries(APARTADOS).map(([k, t]) => [t, suma(k)]).sort((a, b) => b[1] - a[1]), U = Math.max(1, usos[0][1]);
      const gv = dias.map(d => [d, V.get(d)?.v || 0]), ga = dias.map((d, i) => [d, altas[i]]);
      c.innerHTML = `<div class="adm"><h2 class="sub">Buzón</h2><div id="adm-z"><p class="suave">Cargando…</p></div><h2 class="sub">Cuentas</h2>${fichas([['Cuentas', total], ['Activas en 24 horas', d1], ['Activas en 7 días', d7], ['Activas en 30 días', d30], ['Con perfil público', pub], ['Con el mercado activado', mer], ['Anuncios en el mercado', anu]])}
        <p class="suave">Solo salen las cuentas que han abierto CartDex desde que existe este panel. La lista completa está en la consola de Firebase.</p>${barras('Cuentas nuevas por día', ga, 'cuentas')}
        <details open><summary>Lista de cuentas</summary><table class="adm-t"><thead><tr><th>Usuario</th><th>Creada</th><th>Último uso</th></tr></thead><tbody id="adm-c"></tbody></table><button data-adm="mas" hidden>Ver más</button><p class="suave">«Sin usuario» es quien entra solo con Google o aún no ha abierto la última versión.</p></details>
        <h2 class="sub">Visitas</h2>${fichas([['Hoy', suma('v', 1)], ['7 días', suma('v', 7)], ['30 días', v], ['Dispositivos nuevos', suma('n'), 'en 30 días'], ['Con cuenta', suma('c'), pct('c')], ['Desde el móvil', suma('m'), pct('m')], ['App instalada', suma('i'), pct('i')], ['En inglés', suma('e'), pct('e')]])}
        <p class="suave">Cada dispositivo cuenta una vez al día. No se sabe quién es, así que una persona con móvil y ordenador cuenta dos veces.</p>${barras('Visitas por día', gv, 'visitas')}
        <h2 class="sub">Qué se usa</h2><div class="panel adm-u">${usos.map(([t, k]) => `<div><span>${t}</span><i><u style="width:${k / U * 100}%"></u></i><b>${num(k)}</b></div>`).join('')}</div><p class="suave">Visitas de los últimos 30 días en las que se abrió cada apartado. Se suma cuando el dispositivo vuelve otro día.</p>
        <details><summary>Ver los números por día</summary><table class="adm-t"><thead><tr><th>Día</th><th>Visitas</th><th>Cuentas nuevas</th></tr></thead><tbody>${dias.map((d, i) => `<tr><th>${fecha(d)}</th><td>${num(gv[i][1])}</td><td>${num(ga[i][1])}</td></tr>`).reverse().join('')}</tbody></table></details>
        <div class="acc"><button data-adm="otra">${ico('sinc')}Actualizar</button></div></div>`;
      const dice = e => { const b = e.target.closest?.('[data-dice]'), g = e.target.closest?.('.adm-g'); if (b) g.querySelector('output').textContent = b.dataset.dice; }; c.onpointerover = dice; c.addEventListener('focusin', dice);
      c.onclick = e => { dice(e); if (e.target.closest('[data-adm=otra]')) { c.innerHTML = '<p class="suave">Cargando…</p>'; pagina(c); } };
      await Promise.all([lista(c, n), buzon(c, n)]);
    } catch (e) { if (c.isConnected) c.innerHTML = `<div class="panel"><p>No se ha podido abrir el panel: ${esc((n ? n.traducir(e) : e).message)}</p></div>`; }
  }
  return { pagina, pendientes };
}
