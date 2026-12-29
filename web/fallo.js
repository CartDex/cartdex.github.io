// «Avisar de un fallo»: prepara un correo con lo que pasó. No se envía nada sin que la persona lo vea y lo mande
const errores = [];
const apunta = t => { t = String(t || '').slice(0, 220); if (t && errores.at(-1) !== t && errores.push(t) > 5) errores.shift(); };
addEventListener('error', e => apunta(e.message && `${e.message} (${String(e.filename || '').split('/').pop()}:${e.lineno})`));
addEventListener('unhandledrejection', e => apunta(e.reason?.message || e.reason));
export function iniciarFallo({ $, esc, avisar, contacto, version, ficha, mostrar, comunes, donde }) {
  const datos = () => [`Pantalla: ${donde()}`, `Versión: ${version()}`, `Tamaño: ${innerWidth}×${innerHeight}`, `Idioma: ${document.documentElement.lang}`, `Navegador: ${navigator.userAgent}`, ...(errores.length ? ['Errores: ' + errores.join(' | ')] : [])].join('\n');
  return function avisarFallo() {
    const tec = datos(), correo = /^[^\s@]+@[^\s@]+$/.test(contacto || '');
    ficha.innerHTML = `<div class="cab"><div><h2>Avisar de un fallo</h2><small>Nos ayuda mucho a mejorar</small></div><button data-cerrar aria-label="Cerrar">✕</button></div>
      <form class="fallo"><label class="ancho">¿Qué ha pasado?<textarea name="t" rows="5" maxlength="1200" required placeholder="Por ejemplo: pulso Escanear y la cámara se queda en negro"></textarea></label>
      <p class="suave">Si puedes, añade una captura de pantalla al correo.</p><details><summary>Datos que se añaden</summary><pre>${esc(tec)}</pre><p class="suave">No llevan tu nombre, tu correo ni tus cartas.</p></details>
      <div class="acc varias">${correo ? '<button class="pri">Escribir el correo</button>' : ''}<button type="button" data-copiar>Copiar el texto</button></div>${correo ? `<p class="suave">Se abre tu correo con el mensaje escrito para ${esc(contacto)}. Tú decides si lo mandas, y se verá tu dirección.</p>` : ''}</form>`;
    const f = ficha.querySelector('form'), texto = () => `${f.t.value.trim()}\n\n---\n${tec}`, copia = async () => { try { await navigator.clipboard.writeText(texto()); return true; } catch { return false; } };
    ficha.onclick = async e => { if (e.target.closest('[data-copiar]')) { if (!f.reportValidity()) return; return avisar(await copia() ? correo ? `Copiado. Mándalo a ${contacto}` : 'Copiado' : 'No se ha podido copiar'); } comunes(e); };
    f.onsubmit = e => { e.preventDefault(); const a = document.createElement('a'); a.href = `mailto:${contacto}?subject=${encodeURIComponent('Fallo en CartDex')}&body=${encodeURIComponent(texto().slice(0, 1800))}`; a.click(); avisar('Si no se abre tu correo, pulsa «Copiar el texto»'); };
    mostrar(); f.t.focus();
  };
}
