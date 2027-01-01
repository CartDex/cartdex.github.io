// Red primero (precios y app al día); si no hay conexión, lo último guardado. El OCR no cambia: caché primero.
importScripts('avisos-sw.js');
const CACHE = 'op-83';
const BASE = ['./', 'app.js', 'moneda.js', 'panel.js', 'misiones.js', 'interfaz.css', 'logo.webp', 'nombre.webp', 'nombre-placa.webp', 'heroe.webp', 'favicon.ico', 'ocr.js', 'lector.js', 'lector-w.js', 'ojo.js', 'nucleo.js', 'detector.bin', 'varias.js', 'reto.js', 'liga.js', 'postal.js', 'filtros.js', 'nuevo.js', 'qr.js', 'mercado.js', 'push.js', 'instalar.js', 'uso.js', 'torneo.js', 'sync.js', 'mazos.js', 'inicios.js', 'simulador.js', 'extras.js', 'juego.js', 'vision.js', 'cuenta.js', 'copias.js', 'eventos.js', 'packs.js', 'perfil.js', 'adornos.js', 'imagenes.js', 'inicio.js', 'empezar.js', 'social.js', 'comun.js', 'novedades.js', 'colector.js', 'listas.js', 'centrado.js', 'motor.js', 'rival.js', 'sonido.js', 'sala.js', 'guiada.js', 'metas.js', 'fallo.js', 'mesa.js', 'combate.js', 'taller.js', 'combate.css', 'sobres.js', 'sobres.css', 'avisos-sw.js', 'firebase-config.js', 'privacidad.html', 'legal.html', 'estilo.css', 'lib/archivo.woff2', 'manifest.webmanifest', 'icono-192.png', 'datos/cartas.json', 'datos/mazos.json', 'datos/efectos.json', 'datos/meta.json', 'datos/calendario.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE && x !== 'op-avisos').map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // «no-cache»: se pregunta siempre si hay algo nuevo, para no mezclar archivos de dos versiones
  const red = () => fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r; });
  e.respondWith(u.pathname.includes('/lib/') ? caches.match(e.request).then(r => r || red()) : red().catch(() => caches.match(e.request).then(r => r || Response.error())));
});
