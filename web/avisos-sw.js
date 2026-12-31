// Avisos de precio con la app cerrada. Lo carga sw.js; el navegador despierta el servicio de vez en cuando (Android y Chrome, con la app instalada).
const NOTAS = 'op-avisos', SITIO = './_avisos';
const cumple = (a, p) => p > 0 && (a.d === 'b' ? p <= a.p : p >= a.p);
async function mirarPrecios() {
  const k = await caches.open(NOTAS), r = await k.match(SITIO); if (!r) return; const d = await r.json(); if (!d.l?.length) return;
  const w = await fetch('datos/cartas.json', { cache: 'no-cache' }); if (!w.ok) throw new Error('precios'); const hoy = new Map((await w.json()).cartas.map(c => [c[0], c[4] || c[7] || c[5]]));
  // En dólares: K es la misma de moneda.js
  const K = 1.06; if (d.usd) { const v = await fetch('datos/usd.json', { cache: 'no-cache' }); if (!v.ok) throw new Error('precios'); const u = await v.json(); for (const [i, p] of hoy) hoy.set(i, p * u.cambio / K); for (const [i, q] of Object.entries(u.c)) hoy.set(Number(i), q[0] / K); }
  const ok = d.l.filter(a => cumple(a, hoy.get(a.id))), nuevos = ok.filter(a => !d.vistos.includes(a.id + a.d + a.p)); const euros = n => d.usd ? `US$ ${(n * K).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : n.toLocaleString(d.en ? 'en-GB' : 'es-ES', { style: 'currency', currency: 'EUR' });
  // Se vuelve a leer: la app puede haber cambiado los avisos mientras tanto
  const y = await (await k.match(SITIO))?.json(); if (!y) return; y.vistos = ok.map(a => a.id + a.d + a.p); await k.put(SITIO, new Response(JSON.stringify(y)));
  if (!nuevos.length) return; const linea = a => `${a.n} ${d.en ? (a.d === 'b' ? 'has fallen to' : 'has risen to') : a.d === 'b' ? 'ha bajado a' : 'ha subido a'} ${euros(hoy.get(a.id))}`;
  await self.registration.showNotification(nuevos.length === 1 ? (d.en ? 'Price alert' : 'Aviso de precio') : `${nuevos.length} ${d.en ? 'price alerts' : 'avisos de precio'}`, { body: nuevos.slice(0, 4).map(linea).join('\n'), icon: 'icono-192.png', badge: 'icono-192.png', tag: 'precios', data: './#avisos' });
}
self.addEventListener('periodicsync', e => { if (e.tag === 'precios') e.waitUntil(mirarPrecios()); });
// Mensaje nuevo en el chat del mercado: llega vacío, sin nombre ni texto. Con CartDex a la vista no hace falta avisar (en iPhone hay que enseñarlo siempre)
self.addEventListener('push', e => e.waitUntil((async () => {
  let nota; try { nota = await (await (await caches.open(NOTAS)).match('./_push'))?.json(); } catch { /* sin nota */ } const en = !!nota?.en;
  // Con el botón «Probar aviso» se enseña siempre, también con CartDex a la vista
  const prueba = Date.now() - (nota?.prueba || 0) < 3e5, l = await self.clients.matchAll({ type: 'window' }); if (!prueba && l.some(c => c.visibilityState === 'visible') && !/iPhone|iPad|Macintosh(?!.*Chrome)/.test(navigator.userAgent)) return;
  await self.registration.showNotification(prueba ? (en ? 'Alerts are working' : 'Los avisos funcionan') : en ? 'New message' : 'Mensaje nuevo', { body: prueba ? (en ? 'You will get one like this when a friend writes to you' : 'Te llegará uno así cuando te escriba un amigo') : en ? 'A friend has written to you on the CartDex market' : 'Un amigo te ha escrito en el mercado de CartDex', icon: 'icono-192.png', badge: 'icono-192.png', tag: 'mensajes', renotify: true, data: './#mensajes' }).then(() => 'si', () => 'no').then(async v => { if (!prueba) return; const k = await caches.open(NOTAS); await k.put('./_push', new Response(JSON.stringify({ en }))); await k.put('_llega', new Response(v)); });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async l => { const c = l[0]; if (c) { await c.focus(); return c.postMessage(e.notification.tag === 'mensajes' ? 'mensajes' : 'avisos'); } return self.clients.openWindow(e.notification.data || './'); })); });
