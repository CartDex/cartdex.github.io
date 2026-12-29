// Avisos en el móvil cuando te escriben en el mercado. Hace falta el servicio de avisos/ (config.avisos); sin él, no sale nada.
// En la nube se guarda la dirección de avisos de cada dispositivo (hasta 5). El aviso no lleva nombre ni texto.
const LLEGA = '_llega', DE = 'op-push', TOPE = 5;
export function iniciarPush({ config, cuenta, en }) {
  const hay = !!(cuenta && config?.url && config?.clave), puede = () => 'PushManager' in window && 'serviceWorker' in navigator && 'Notification' in window, yo = () => cuenta.quien?.uid;
  const clave = () => Uint8Array.from(atob(config.clave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), activo = () => hay && !!yo() && localStorage.getItem(DE) === yo() && globalThis.Notification?.permission === 'granted';
  async function apunta(url) { const { F, db, uid, traducir } = await cuenta.nube(), r = F.doc(db, 'avisos', uid); try { const s = await F.getDoc(r), l = s.exists() ? s.data().l : []; if (l.at(-1) === url || l.includes(url)) return; await F.setDoc(r, { l: [...l, url].slice(-TOPE), t: F.serverTimestamp() }); } catch (e) { throw traducir(e); } }
  async function borra(url) { const { F, db, uid } = await cuenta.nube(), r = F.doc(db, 'avisos', uid), s = await F.getDoc(r); if (!s.exists()) return; const l = s.data().l.filter(e => e !== url); if (l.length) await F.setDoc(r, { l, t: F.serverTimestamp() }); else await F.deleteDoc(r); }
  // El navegador se registra con Google, Apple o Mozilla, y a veces no contesta nunca
  const conTope = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('tarda')), 120e3))]);
  async function direccion() { const reg = await conTope(navigator.serviceWorker.ready), k = clave(); let s = await reg.pushManager.getSubscription(); const v = s?.options.applicationServerKey; if (s && v && new Uint8Array(v).some((b, i) => b !== k[i])) { await s.unsubscribe(); s = null; } s ||= await conTope(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k })); const c = await caches.open('op-avisos'); await c.put('./_push', new Response(JSON.stringify({ en }))); return s.endpoint; }
  // Si alguna vez se dijo que no, el navegador ya no vuelve a preguntar: hay que permitirlo a mano
  const bloqueados = () => globalThis.Notification?.permission === 'denied';
  const pasos = () => { const u = navigator.userAgent, app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    return /iPhone|iPad/.test(u) ? ['Abre los Ajustes del iPhone', 'Entra en Notificaciones y busca CartDex', 'Activa «Permitir notificaciones»'] : /Android/.test(u) ? app ? ['Sal de CartDex y mantén pulsado su icono', 'Toca «Información de la aplicación» y luego «Notificaciones»', 'Actívalas y vuelve aquí'] : ['Toca el icono que hay a la izquierda de la dirección, arriba', 'Entra en «Permisos» y luego en «Notificaciones»', 'Elige «Permitir» y vuelve aquí'] : ['Pulsa el icono que hay a la izquierda de la dirección, arriba', 'Busca «Notificaciones» y elige «Permitir»', 'Vuelve aquí']; };
  async function activar() {
    if (!puede()) throw new Error(/iPhone|iPad/.test(navigator.userAgent) ? 'En iPhone, primero instala CartDex: pulsa Compartir y «Añadir a pantalla de inicio». Ábrela desde su icono y activa esto otra vez' : 'Este navegador no puede recibir avisos. Prueba con Chrome, y no en modo incógnito');
    if (await Notification.requestPermission() !== 'granted') throw new Error(bloqueados() ? '' : 'Has cerrado la pregunta sin elegir. Pulsa otra vez y elige «Permitir»');
    let u; try { u = await direccion(); } catch (e) { throw new Error(e.message === 'tarda' ? 'El navegador no contesta. Cierra CartDex del todo, ábrela otra vez y repítelo. Si usas Brave u Opera, prueba con Chrome' : 'El navegador no ha podido activar los avisos. Prueba otra vez en un momento'); } await apunta(u); localStorage.setItem(DE, yo());
  }
  // Al salir de la cuenta, este dispositivo deja de recibir los avisos de esa persona
  async function quitar() { if (!localStorage.getItem(DE)) return; localStorage.removeItem(DE); localStorage.removeItem(DE + '-u'); const s = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); if (!s) return; if (yo()) await borra(s.endpoint).catch(() => {}); await s.unsubscribe().catch(() => {}); }
  // Al abrir la app: si el navegador ha cambiado la dirección, se apunta la nueva; si ha entrado otra persona, se quita
  async function repasa() { if (!hay) return; const de = localStorage.getItem(DE); if (!de) return; try { if (yo() && de !== yo()) return await quitar(); if (!activo()) return; const u = await direccion(), s = `${yo()} ${Math.floor(Date.now() / 6048e5)} ${u}`; if (localStorage.getItem(DE + '-u') === s) return; await apunta(u); localStorage.setItem(DE + '-u', s); } catch { /* sin conexión: otro día */ } }
  async function avisa(a) { if (!hay) return; try { const { auth } = await cuenta.preparar(); await fetch(config.url, { method: 'POST', headers: { authorization: `Bearer ${await auth.currentUser.getIdToken()}`, 'content-type': 'application/json' }, body: JSON.stringify({ a }), keepalive: true }); } catch { /* el mensaje ya está enviado: sin aviso no pasa nada */ } }
  // Un aviso a uno mismo, para saber si llega sin depender de nadie. Cuenta en qué punto se queda
  async function probar() {
    const u = await direccion(), k = await caches.open('op-avisos'); await apunta(u); await k.delete(LLEGA); await k.put('./_push', new Response(JSON.stringify({ en, prueba: Date.now() })));
    const { auth } = await cuenta.preparar(), sitio = new URL(u).hostname; let da = 0;
    // Recién dada de alta, la dirección puede tardar unos segundos en funcionar: se insiste un poco
    for (let i = 0; i < 6 && !(da >= 200 && da < 300); i++) {
      if (i) await new Promise(r => setTimeout(r, 4000)); let r;
      try { r = await fetch(config.url, { method: 'POST', headers: { authorization: `Bearer ${await auth.currentUser.getIdToken()}`, 'content-type': 'application/json' }, body: JSON.stringify({ a: yo() }) }); } catch { throw new Error('No se ha podido conectar con el servicio de avisos. Mira tu conexión y si tienes un bloqueador de anuncios'); }
      const d = r.ok ? await r.json() : null, l = d?.r || []; da = d ? (l.filter(y => y[0] === sitio).map(y => y[1]).sort((a, b) => a - b)[0] ?? -1) : r.status;
    }
    const dato = `${sitio.split('.').slice(-2).join('.')} ${da}`; if (!(da >= 200 && da < 300)) throw new Error(`El servicio no ha podido enviar el aviso (${dato}). Quita los avisos, actívalos otra vez y repite la prueba`);
    for (let i = 0; i < 90; i++) { const r = await k.match(LLEGA); if (r) return { llega: true, sale: await r.text() === 'si', dato }; await new Promise(z => setTimeout(z, 500)); }
    return { llega: false, sale: false, dato };
  }
  return { hay, bloqueados, pasos, activo, activar, probar, quitar, repasa, avisa };
}
