// Buzón: fallos, ideas y opiniones. Llega al panel de administrador, sin nombre ni correo salvo que la persona los escriba
const errores = [], K = 'op-buzon', DIA = 864e5;
const apunta = t => { t = String(t || '').slice(0, 220); if (t && errores.at(-1) !== t && errores.push(t) > 5) errores.shift(); };
addEventListener('error', e => apunta(e.message && `${e.message} (${String(e.filename || '').split('/').pop()}:${e.lineno})`));
addEventListener('unhandledrejection', e => apunta(e.reason?.message || e.reason));
export const TIPOS = { f: 'Algo falla', i: 'Tengo una idea', o: 'Mi opinión' };
const PIDE = { f: ['¿Qué ha pasado?', 'Por ejemplo: pulso Escanear y la cámara se queda en negro'], i: ['¿Qué añadirías o cambiarías?', 'Por ejemplo: me gustaría ordenar mis cartas por precio'], o: ['¿Qué te parece CartDex?', 'Lo que más te gusta, lo que menos, lo que no entiendes…'] };
export function iniciarFallo({ $, esc, avisar, config, contacto, version, ficha, mostrar, comunes, donde }) {
  const datos = () => [`Pantalla: ${donde()}`, `Versión: ${version()}`, `Tamaño: ${innerWidth}×${innerHeight}`, `Idioma: ${document.documentElement.lang}`, `Navegador: ${navigator.userAgent}`, ...(errores.length ? ['Errores: ' + errores.join(' | ')] : [])].join('\n').slice(0, 1500);
  const hoy = () => { try { return JSON.parse(localStorage.getItem(K)).filter(t => Date.now() - t < DIA); } catch { return []; } };
  async function manda(d) {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', id = Array.from(crypto.getRandomValues(new Uint8Array(20)), n => abc[n % 62]).join(''), base = `projects/${config.projectId}/databases/(default)/documents`;
    const r = await fetch(`${config.rest || 'https://firestore.googleapis.com/v1/'}${base}:commit?key=${config.apiKey}`, { method: 'POST', signal: AbortSignal.timeout?.(15000), body: JSON.stringify({ writes: [{ update: { name: `${base}/buzon/${id}`, fields: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, { stringValue: v }])) }, updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }) });
    if (!r.ok) throw new Error('error ' + r.status); localStorage.setItem(K, JSON.stringify([...hoy(), Date.now()]));
  }
  return function avisarFallo(tipo = 'f') {
    let k = tipo in TIPOS ? tipo : 'f'; const tec = datos();
    ficha.innerHTML = `<div class="cab"><div><h2>Escríbenos</h2><small>Nos ayuda mucho a mejorar</small></div><button data-cerrar aria-label="Cerrar">✕</button></div>
      <form class="fallo"><div class="idioma">${Object.entries(TIPOS).map(([i, t]) => `<button type="button" data-tipo="${i}">${t}</button>`).join('')}</div>
      <label class="ancho"><span data-que></span><textarea name="t" rows="5" maxlength="1000" required></textarea></label>
      <label class="ancho">Si quieres respuesta, deja tu correo (opcional)<input name="c" type="email" maxlength="80" autocomplete="email"></label>
      <details><summary>Datos que se añaden</summary><pre>${esc(tec)}</pre><p class="suave">No llevan tu nombre, tu correo ni tus cartas.</p></details>
      <p class="baja" role="alert" hidden></p><div class="acc varias"><button class="pri">Enviar</button><button type="button" data-copiar hidden>Copiar el texto</button></div></form>`;
    const f = ficha.querySelector('form'), mal = f.querySelector('[role=alert]'), b = f.querySelector('.pri'), pon = () => { f.querySelector('[data-que]').textContent = PIDE[k][0]; f.t.placeholder = PIDE[k][1]; f.querySelectorAll('[data-tipo]').forEach(x => x.setAttribute('aria-pressed', x.dataset.tipo === k)); }; pon();
    const no = t => { mal.textContent = t; mal.hidden = false; b.disabled = false; f.querySelector('[data-copiar]').hidden = false; };
    ficha.onclick = async e => {
      const i = e.target.closest('[data-tipo]')?.dataset.tipo; if (i) { k = i; return pon(); }
      if (e.target.closest('[data-copiar]')) { try { await navigator.clipboard.writeText(`${f.t.value.trim()}\n\n---\n${tec}`); avisar(contacto ? `Copiado. Mándalo a ${contacto}` : 'Copiado'); } catch { avisar('No se ha podido copiar'); } return; }
      comunes(e);
    };
    f.onsubmit = async e => {
      e.preventDefault(); const x = f.t.value.trim(); if (!x) return; mal.hidden = true; if (hoy().length >= 5) return no('Hoy ya nos has escrito varias veces. Prueba mañana.'); b.disabled = true;
      try { await manda({ k, x, d: tec, c: f.c.value.trim() }); if (f.isConnected) ficha.close(); avisar('Recibido. ¡Gracias por ayudar!'); } catch { no('No se ha podido enviar. Mira tu conexión y vuelve a intentarlo.'); }
    };
    mostrar(); f.t.focus();
  };
}
