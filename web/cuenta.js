// Cuenta con Google y copia en la nube (Firebase). Un documento por persona, con todos sus datos comprimidos.
import { mezclar, iguales } from './sync.js';
const SDK = 'https://www.gstatic.com/firebasejs/12.8.0/', YO = 'op-cuenta', TOPE = 950000;

const flujo = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
export async function comprimir(d) {
  const t = JSON.stringify(d); if (typeof CompressionStream === 'undefined') return 'j' + t;
  const u = await flujo(new TextEncoder().encode(t), new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return 'z' + btoa(s);
}
export async function abrir(s) {
  if (s[0] === 'j') return JSON.parse(s.slice(1)); if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador es demasiado antiguo');
  return JSON.parse(new TextDecoder().decode(await flujo(Uint8Array.from(atob(s.slice(1)), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw'))));
}
const TEXTOS = { 'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/user-cancelled': '', 'auth/popup-blocked': 'El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes y prueba otra vez', 'auth/network-request-failed': 'Sin conexión',
  'auth/unauthorized-domain': 'Esta dirección no está autorizada en Firebase', 'auth/operation-not-supported-in-this-environment': 'Abre CartDex en Chrome o Safari para entrar con Google', 'auth/web-storage-unsupported': 'El navegador bloquea las cookies y no se puede entrar', 'auth/user-mismatch': 'Has elegido otra cuenta de Google',
  'permission-denied': 'la nube no deja guardar', 'resource-exhausted': 'hoy se ha llegado al límite de la nube, se guardará más tarde' };
const traducir = e => { const c = String(e?.code || '').replace(/^firestore\//, ''); return Object.assign(new Error(TEXTOS[c] ?? (e?.message || 'Error desconocido')), { red: c === 'unavailable' || c === 'auth/network-request-failed' || e instanceof TypeError, nada: TEXTOS[c] === '' }); };

export function crearCuenta(config, alCambiar, almacen = localStorage) {
  const c = { quien: (() => { try { const q = JSON.parse(almacen.getItem(YO)); return q?.uid ? q : null; } catch { return null; } })() }; let motor = null;
  const poner = u => {
    const q = u ? { uid: u.uid, nombre: u.displayName || '', correo: u.email || '' } : null, otro = q?.uid !== c.quien?.uid; c.quien = q;
    q ? almacen.setItem(YO, JSON.stringify(q)) : almacen.removeItem(YO); if (otro) alCambiar(q);
  };
  // Se carga solo cuando hace falta: quien solo mira no se conecta con Firebase
  c.preparar = () => motor ??= (async () => {
    const base = config.sdk || SDK, [A, U, F] = await Promise.all(['app', 'auth', 'firestore-lite'].map(x => import(/* @vite-ignore */ `${base}firebase-${x}.js`)));
    const app = A.initializeApp(config), auth = U.getAuth(app); auth.languageCode = 'es'; await auth.authStateReady(); poner(auth.currentUser); U.onAuthStateChanged(auth, poner);
    return { U, F, auth, db: F.getFirestore(app) };
  })().catch(e => { motor = null; throw traducir(e); });
  const google = U => { const p = new U.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
  c.entrar = async () => { const { U, auth } = await c.preparar(); try { poner((await U.signInWithPopup(auth, google(U))).user); } catch (e) { throw traducir(e); } };
  c.salir = async () => { const { U, auth } = await c.preparar(); await U.signOut(auth); poner(null); };
  // Google pide entrar otra vez antes de borrar; los datos se borran antes que la cuenta
  c.borrar = async () => { const { U, F, auth, db } = await c.preparar(); try { const u = auth.currentUser; await U.reauthenticateWithPopup(u, google(U)); await F.deleteDoc(F.doc(db, 'usuarios', u.uid)); await U.deleteUser(u); poner(null); } catch (e) { throw traducir(e); } };
  // Una vuelta de sincronización: mezcla lo de aquí con la nube sin perder cambios de ningún lado
  c.vuelta = async (st, { leer, poner: aplicar, limpiar, guardarEstado }) => {
    const { F, db } = await c.preparar(), sigue = () => c.quien?.uid === st.uid; if (!sigue()) return false;
    const l = leer(); if (!l) return false; const antes = JSON.parse(JSON.stringify(l)), ref = F.doc(db, 'usuarios', st.uid); let final, v;
    try {
      await F.runTransaction(db, async t => {
        const s = await t.get(ref), d = s.exists() ? s.data() : null, nube = d && limpiar(await abrir(d.z)); final = nube ? limpiar(mezclar(st.base && limpiar(st.base), antes, nube)) : antes; v = d?.v || 0;
        if (nube && iguales(final, nube)) return;
        const z = await comprimir(final); if (z.length > TOPE) throw new Error('Tienes demasiadas cartas para guardarlas en la nube'); t.set(ref, { v: ++v, z, t: F.serverTimestamp() });
      });
    } catch (e) { throw traducir(e); }
    // Mientras tanto se puede haber cambiado algo aquí, o haber salido de la cuenta
    if (!sigue()) return false; const ahora = leer(); if (!ahora) return false;
    const m = iguales(ahora, antes) ? final : limpiar(mezclar(antes, ahora, final)); if (!iguales(m, ahora)) aplicar(m);
    st.v = v; st.base = JSON.parse(JSON.stringify(final)); guardarEstado(st); return true;
  };
  return c;
}
