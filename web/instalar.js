// Instalar CartDex como app: aviso en el móvil, botón en Ajustes y en la portada, y los pasos de cada navegador
const K = 'op-no-instalar', DIAS = 14;
export const puesta = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
// Qué navegador es, para explicar sus pasos
export function donde(ua = navigator.userAgent, toques = navigator.maxTouchPoints) {
  const ios = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && toques > 1, android = /Android/.test(ua);
  if ((ios || android) && /Instagram|FBAN|FBAV|Bytedance|musical_ly|TikTok|Snapchat|; wv\)/i.test(ua)) return ios ? 'dentro-ios' : 'dentro';
  return ios ? 'ios' : android ? /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox/.test(ua) ? 'firefox' : 'chrome' : 'pc';
}
const PASOS = {
  ios: ['Toca el botón <b>Compartir</b> del navegador (un cuadrado con una flecha hacia arriba).', 'Baja y elige <b>Añadir a pantalla de inicio</b>.', 'Pulsa <b>Añadir</b> y abre CartDex desde su icono.'],
  chrome: ['Abre el menú <b>⋮</b> de arriba a la derecha.', 'Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.', 'Confirma y abre CartDex desde su icono.'],
  samsung: ['Abre el menú <b>≡</b> de abajo a la derecha.', 'Elige <b>Añadir página a</b> y después <b>Pantalla de inicio</b>.', 'Confirma y abre CartDex desde su icono.'],
  firefox: ['Abre el menú <b>⋮</b>.', 'Elige <b>Instalar</b> o <b>Añadir a pantalla de inicio</b>.', 'Confirma y abre CartDex desde su icono.'],
  dentro: ['Estás viendo CartDex dentro de otra aplicación, y desde aquí no se puede instalar.', 'Abre el menú <b>⋮</b> y elige <b>Abrir en el navegador</b>.', 'Ya en el navegador, pulsa otra vez <b>Instalar</b>.'],
  'dentro-ios': ['Estás viendo CartDex dentro de otra aplicación, y desde aquí no se puede instalar.', 'Abre el menú <b>···</b> y elige <b>Abrir en el navegador</b>.', 'Ya en Safari, pulsa otra vez <b>Instalar</b>.'],
  pc: ['En el móvil, entra en <b>cartdex.github.io</b> y pulsa <b>Instalar</b>.', 'En el ordenador, con Chrome o Edge, pulsa el icono de instalar que sale a la derecha de la dirección.', 'Si no sale, puedes guardar la página en favoritos: funciona igual.']
};
export function iniciarInstalar({ $, ico, avisar }) {
  const caja = $('#instalar'), aviso = $('#aviso-app'), botones = document.querySelectorAll('[data-instalar]'), movil = donde() !== 'pc';
  const hace = () => (Date.now() - (Number(localStorage.getItem(K)) || 0)) / 864e5;
  function pinta() { const si = puesta(); botones.forEach(b => { b.hidden = si; }); aviso.hidden = si || !movil || hace() < DIAS; }
  function pasos() {
    const d = donde();
    caja.innerHTML = `<div class="cab"><h2>Instalar CartDex</h2><button data-fuera aria-label="Cerrar">${ico('cerrar')}</button></div><div class="ins-icono"><img src="icono-192.png" alt="" width="64" height="64"><p>Se abre con un toque, a pantalla completa y como cualquier app. Es gratis y casi no ocupa.</p></div><ol class="ins-pasos">${PASOS[d].map(p => `<li><span>${p}</span></li>`).join('')}</ol>${d === 'ios' ? '<p class="suave">La primera vez tendrás que volver a entrar en tu cuenta. Tus cartas estarán ahí.</p>' : ''}<button class="pri" data-fuera>Entendido</button>`;
    caja.showModal();
  }
  async function instala() {
    const p = window.opInstala; if (!p) return pasos();
    window.opInstala = null; try { await p.prompt(); if ((await p.userChoice).outcome === 'accepted') { aviso.hidden = true; } } catch { pasos(); }
  }
  caja.onclick = e => { if (e.target === caja || e.target.closest('[data-fuera]')) caja.close(); };
  botones.forEach(b => { b.addEventListener('click', () => { $('#ajustes').close(); instala(); }); });
  $('#no-instalar').onclick = () => { localStorage.setItem(K, String(Date.now())); aviso.hidden = true; };
  addEventListener('appinstalled', () => { avisar('CartDex instalada: busca su icono en tu móvil'); botones.forEach(b => { b.hidden = true; }); aviso.hidden = true; });
  pinta();
}
