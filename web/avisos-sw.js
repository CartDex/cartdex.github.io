// Avisos de precio con la app cerrada. Lo carga sw.js; el navegador despierta el servicio de vez en cuando (Android y Chrome, con la app instalada).
const NOTAS = 'op-avisos', SITIO = './_avisos';
const cumple = (a, p) => p > 0 && (a.d === 'b' ? p <= a.p : p >= a.p);
async function mirarPrecios() {
  const k = await caches.open(NOTAS), r = await k.match(SITIO); if (!r) return; const d = await r.json(); if (!d.l?.length) return;
  const w = await fetch('datos/cartas.json', { cache: 'no-cache' }); if (!w.ok) throw new Error('precios'); const hoy = new Map((await w.json()).cartas.map(c => [c[0], c[4] || c[7] || c[5]]));
  const ok = d.l.filter(a => cumple(a, hoy.get(a.id))), nuevos = ok.filter(a => !d.vistos.includes(a.id + a.d + a.p)); const euros = n => n.toLocaleString(d.en ? 'en-GB' : 'es-ES', { style: 'currency', currency: 'EUR' });
  // Se vuelve a leer: la app puede haber cambiado los avisos mientras tanto
  const y = await (await k.match(SITIO))?.json(); if (!y) return; y.vistos = ok.map(a => a.id + a.d + a.p); await k.put(SITIO, new Response(JSON.stringify(y)));
  if (!nuevos.length) return; const linea = a => `${a.n} ${d.en ? (a.d === 'b' ? 'has fallen to' : 'has risen to') : a.d === 'b' ? 'ha bajado a' : 'ha subido a'} ${euros(hoy.get(a.id))}`;
  await self.registration.showNotification(nuevos.length === 1 ? (d.en ? 'Price alert' : 'Aviso de precio') : `${nuevos.length} ${d.en ? 'price alerts' : 'avisos de precio'}`, { body: nuevos.slice(0, 4).map(linea).join('\n'), icon: 'icono-192.png', badge: 'icono-192.png', tag: 'precios', data: './#avisos' });
}
self.addEventListener('periodicsync', e => { if (e.tag === 'precios') e.waitUntil(mirarPrecios()); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async l => { const c = l[0]; if (c) { await c.focus(); return c.postMessage('avisos'); } return self.clients.openWindow(e.notification.data || './'); })); });
