// Avisos en el móvil cuando te escriben en el mercado. Hace falta el servicio de avisos/ (config.avisos); sin él, no sale nada.
// En la nube se guarda la dirección de avisos de cada dispositivo (hasta 5). El aviso no lleva nombre ni texto.
const DE = 'op-push', TOPE = 5;
export function iniciarPush({ config, cuenta, en }) {
  const hay = !!(cuenta && config?.url && config?.clave), puede = () => 'PushManager' in window && 'serviceWorker' in navigator && 'Notification' in window, yo = () => cuenta.quien?.uid;
  const clave = () => Uint8Array.from(atob(config.clave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), activo = () => hay && !!yo() && localStorage.getItem(DE) === yo() && globalThis.Notification?.permission === 'granted';
  async function apunta(url) { const { F, db, uid, traducir } = await cuenta.nube(), r = F.doc(db, 'avisos', uid); try { const s = await F.getDoc(r), l = s.exists() ? s.data().l : []; if (l.at(-1) === url || l.includes(url)) return; await F.setDoc(r, { l: [...l, url].slice(-TOPE), t: F.serverTimestamp() }); } catch (e) { throw traducir(e); } }
  async function borra(url) { const { F, db, uid } = await cuenta.nube(), r = F.doc(db, 'avisos', uid), s = await F.getDoc(r); if (!s.exists()) return; const l = s.data().l.filter(e => e !== url); if (l.length) await F.setDoc(r, { l, t: F.serverTimestamp() }); else await F.deleteDoc(r); }
  // El navegador se registra con Google, Apple o Mozilla, y a veces no contesta nunca
  const conTope = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('tarda')), 60e3))]);
  async function direccion() { const reg = await conTope(navigator.serviceWorker.ready), k = clave(); let s = await reg.pushManager.getSubscription(); const v = s?.options.applicationServerKey; if (s && v && new Uint8Array(v).some((b, i) => b !== k[i])) { await s.unsubscribe(); s = null; } s ||= await conTope(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k })); const c = await caches.open('op-avisos'); await c.put('./_push', new Response(JSON.stringify({ en }))); return s.endpoint; }
  async function activar() {
    if (!puede()) throw new Error(/iPhone|iPad/.test(navigator.userAgent) ? 'En iPhone, primero instala CartDex: pulsa Compartir y «Añadir a pantalla de inicio». Ábrela desde su icono y activa esto otra vez' : 'Este navegador no puede recibir avisos. Prueba con Chrome, y no en modo incógnito');
    if (await Notification.requestPermission() !== 'granted') throw new Error('Las notificaciones están bloqueadas. Permítelas en los ajustes del navegador para esta página');
    let u; try { u = await direccion(); } catch (e) { throw new Error(e.message === 'tarda' ? 'El navegador no contesta. Cierra CartDex del todo, ábrela otra vez y repítelo. Si usas Brave u Opera, prueba con Chrome' : 'El navegador no ha podido activar los avisos. Prueba otra vez en un momento'); } await apunta(u); localStorage.setItem(DE, yo());
  }
  // Al salir de la cuenta, este dispositivo deja de recibir los avisos de esa persona
  async function quitar() { if (!localStorage.getItem(DE)) return; localStorage.removeItem(DE); const s = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); if (!s) return; if (yo()) await borra(s.endpoint).catch(() => {}); await s.unsubscribe().catch(() => {}); }
  // Al abrir la app: si el navegador ha cambiado la dirección, se apunta la nueva; si ha entrado otra persona, se quita
  async function repasa() { if (!hay) return; const de = localStorage.getItem(DE); if (!de) return; try { if (yo() && de !== yo()) return await quitar(); if (activo()) await apunta(await direccion()); } catch { /* sin conexión: otro día */ } }
  async function avisa(a) { if (!hay) return; try { const { auth } = await cuenta.preparar(); await fetch(config.url, { method: 'POST', headers: { authorization: `Bearer ${await auth.currentUser.getIdToken()}`, 'content-type': 'application/json' }, body: JSON.stringify({ a }), keepalive: true }); } catch { /* el mensaje ya está enviado: sin aviso no pasa nada */ } }
  // Un aviso a uno mismo, para saber si llega sin depender de nadie
  async function probar() {
    const u = await direccion(); await apunta(u); await (await caches.open('op-avisos')).put('./_push', new Response(JSON.stringify({ en, prueba: Date.now() })));
    const { auth } = await cuenta.preparar();
    // Recién dada de alta, la dirección puede tardar unos segundos en funcionar: se insiste un poco
    for (let i = 0; i < 6; i++) {
      if (i) await new Promise(r => setTimeout(r, 4000)); let r;
      try { r = await fetch(config.url, { method: 'POST', headers: { authorization: `Bearer ${await auth.currentUser.getIdToken()}`, 'content-type': 'application/json' }, body: JSON.stringify({ a: yo() }) }); } catch { throw new Error('No se ha podido conectar con el servicio de avisos. Mira tu conexión y si tienes un bloqueador de anuncios'); }
      if (r.ok && (await r.json()).n > 0) return;
    }
    throw new Error('El servicio no ha podido enviar el aviso. Quita los avisos, actívalos otra vez y repite la prueba');
  }
  return { hay, activo, activar, probar, quitar, repasa, avisa };
}
