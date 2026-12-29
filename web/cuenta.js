// Cuenta con usuario y contraseña, con Google o con las dos cosas, y copia en la nube (Firebase). Un documento por persona, con todos sus datos comprimidos.
import { mezclar, iguales } from './sync.js';
const SDK = 'https://www.gstatic.com/firebasejs/12.8.0/', YO = 'op-cuenta', TOPE = 950000, RECIENTE = 4 * 60e3;
// Firebase identifica las contraseñas por correo: cada usuario tiene uno interno que no existe como buzón
export const limpiarUsuario = t => String(t || '').trim().toLowerCase();
export const usuarioMal = u => u.includes('@') ? 'Escribe tu usuario, no el correo' : !/^[a-z0-9._-]{3,20}$/.test(u) ? 'El usuario debe tener entre 3 y 20 caracteres: letras sin acentos, números, puntos o guiones' : '';

// Requisitos de una contraseña nueva. Al entrar no se miran, para no dejar fuera a quien ya tenía una
export const REGLAS = [['8 caracteres', t => t.length >= 8], ['Una mayúscula', t => /\p{Lu}/u.test(t)], ['Una minúscula', t => /\p{Ll}/u.test(t)], ['Un número', t => /\d/.test(t)], ['Un símbolo (!?@#)', t => /[^\p{L}\p{N}\s]/u.test(t)]];
export const claveMal = t => { const f = REGLAS.filter(r => !r[1](t)).map(r => r[0].replace(/ \(.*/, '').toLowerCase()); return f.length ? 'A la contraseña le falta: ' + f.join(', ') : ''; };

const flujo = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
export async function comprimir(d) {
  const t = JSON.stringify(d); if (typeof CompressionStream === 'undefined') return 'j' + t;
  const u = await flujo(new TextEncoder().encode(t), new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return 'z' + btoa(s);
}
// Con tope: lo que escriben otros podría ocupar muchísimo al descomprimirse
async function inflar(u, tope) {
  const r = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), l = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > tope) { r.cancel(); throw new Error('Los datos no son válidos'); } l.push(value); }
  return new Uint8Array(await new Blob(l).arrayBuffer());
}
export async function abrir(s, tope = 6e7) {
  if (s[0] === 'j') return JSON.parse(s.slice(1)); if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador es demasiado antiguo');
  return JSON.parse(new TextDecoder().decode(await inflar(Uint8Array.from(atob(s.slice(1)), c => c.charCodeAt(0)), tope)));
}
const TEXTOS = { 'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/user-cancelled': '', 'auth/popup-blocked': 'El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes y prueba otra vez', 'auth/network-request-failed': 'Sin conexión',
  'auth/unauthorized-domain': 'Desde esta dirección no se puede entrar con Google', 'auth/operation-not-supported-in-this-environment': 'Abre CartDex en Chrome o Safari para entrar con Google', 'auth/web-storage-unsupported': 'El navegador bloquea las cookies y no se puede entrar', 'auth/user-mismatch': 'Has elegido otra cuenta de Google',
  'auth/invalid-credential': 'Usuario o contraseña incorrectos', 'auth/wrong-password': 'Usuario o contraseña incorrectos', 'auth/user-not-found': 'Usuario o contraseña incorrectos', 'auth/invalid-login-credentials': 'Usuario o contraseña incorrectos', 'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos', 'auth/requires-recent-login': 'Por seguridad, sal de tu cuenta, vuelve a entrar y prueba otra vez', 'auth/user-disabled': 'Esta cuenta está desactivada',
  'auth/email-already-in-use': 'Ese usuario ya está cogido, prueba otro', 'auth/credential-already-in-use': 'Ese usuario ya está cogido, prueba otro', 'auth/provider-already-linked': 'Tu cuenta ya tiene usuario', 'auth/weak-password': 'La contraseña es demasiado fácil', 'auth/password-does-not-meet-requirements': 'La contraseña es demasiado fácil', 'auth/operation-not-allowed': 'La entrada con usuario no está disponible ahora mismo',
  'permission-denied': 'la nube no deja guardar', 'resource-exhausted': 'hoy se ha llegado al límite de la nube, se guardará más tarde' };
const traducir = e => { const c = String(e?.code || '').replace(/^firestore\//, ''); return Object.assign(new Error(TEXTOS[c] ?? (e?.message || 'Error desconocido')), { red: c === 'unavailable' || c === 'auth/network-request-failed' || e instanceof TypeError, nada: TEXTOS[c] === '', fuera: c === 'auth/unauthorized-domain', lleno: c === 'resource-exhausted' }); };

export function crearCuenta(config, alCambiar, almacen = localStorage) {
  const c = { quien: (() => { try { const q = JSON.parse(almacen.getItem(YO)); return q?.uid ? q : null; } catch { return null; } })() }; let motor = null;
  const BUZON = '@' + config.authDomain, deClave = u => u.providerData.find(p => p.providerId === 'password' && p.email?.endsWith(BUZON)), deGoogle = u => u.providerData.find(p => p.providerId === 'google.com');
  const poner = u => {
    const q = u ? { uid: u.uid, nombre: u.displayName || u.providerData.find(p => p.displayName)?.displayName || '', correo: deGoogle(u)?.email || (u.email?.endsWith(BUZON) ? '' : u.email) || '', usuario: deClave(u)?.email.slice(0, -BUZON.length) || '', google: !!deGoogle(u) } : null, otro = q?.uid !== c.quien?.uid; c.quien = q;
    q ? almacen.setItem(YO, JSON.stringify(q)) : almacen.removeItem(YO); if (otro) alCambiar(q);
  };
  // Se carga solo cuando hace falta: quien solo mira no se conecta con Firebase
  c.preparar = () => motor ??= (async () => {
    const base = config.sdk || SDK, [A, U, F] = await Promise.all(['app', 'auth', 'firestore-lite'].map(x => import(/* @vite-ignore */ `${base}firebase-${x}.js`)));
    const app = A.initializeApp(config), auth = U.getAuth(app); auth.languageCode = 'es'; await auth.authStateReady(); poner(auth.currentUser); U.onAuthStateChanged(auth, poner);
    return { U, F, auth, app, base, db: F.getFirestore(app) };
  })().catch(e => { motor = null; throw traducir(e); });
  // Firestore con avisos al momento: solo para las partidas privadas
  c.vivo = async () => { const { auth, app, base } = await c.preparar(); if (!auth.currentUser) throw new Error('Vuelve a entrar en tu cuenta'); try { const F = await import(/* @vite-ignore */ `${base}firebase-firestore.js`); return { F, db: F.getFirestore(app), uid: auth.currentUser.uid }; } catch (e) { throw traducir(e); } };
  const google = U => { const p = new U.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
  c.entrar = async () => { const { U, auth } = await c.preparar(); try { poner((await U.signInWithPopup(auth, google(U))).user); } catch (e) { throw traducir(e); } };
  c.entrarUsuario = async (nombre, clave) => {
    const n = limpiarUsuario(nombre), mal = usuarioMal(n); if (mal) throw new Error(mal);
    const { U, auth } = await c.preparar(); try { poner((await U.signInWithEmailAndPassword(auth, n + BUZON, clave)).user); } catch (e) { throw traducir(e); }
  };
  // Registro solo con usuario y contraseña. Google es opcional y se puede vincular después
  c.registrar = async (nombre, clave) => {
    const n = limpiarUsuario(nombre), mal = usuarioMal(n) || claveMal(clave); if (mal) throw new Error(mal);
    const { U, auth } = await c.preparar(); try { poner((await U.createUserWithEmailAndPassword(auth, n + BUZON, clave)).user); } catch (e) { throw traducir(e); }
  };
  // Antes de algo delicado hay que demostrar quién eres: con Google si está vinculado y, si no, con la contraseña
  const confirmar = async (U, u, actual) => {
    if (deGoogle(u)) return U.reauthenticateWithPopup(u, google(U));
    try { await U.reauthenticateWithCredential(u, U.EmailAuthProvider.credential(deClave(u)?.email || u.email, actual || '')); } catch (e) { if (['auth/invalid-credential', 'auth/wrong-password', 'auth/missing-password'].includes(e?.code)) throw new Error('La contraseña actual no es correcta'); throw e; }
  };
  c.vincular = async () => {
    const { U, auth } = await c.preparar(), u = auth.currentUser; if (!u) throw new Error('Vuelve a entrar en tu cuenta');
    try { await U.linkWithPopup(u, google(U)); poner(auth.currentUser); }
    catch (e) { if (['auth/credential-already-in-use', 'auth/email-already-in-use'].includes(e?.code)) throw new Error('Esa cuenta de Google ya se usa en otra cuenta de CartDex'); throw traducir(e); }
  };
  // Quita el correo. Hay que poner la contraseña: sin el correo será la única forma de entrar
  c.desvincular = async actual => {
    const { U, auth } = await c.preparar(), u = auth.currentUser; if (!u) throw new Error('Vuelve a entrar en tu cuenta'); if (!deClave(u)) throw new Error('Antes crea tu usuario y contraseña');
    try { await U.reauthenticateWithCredential(u, U.EmailAuthProvider.credential(deClave(u).email, actual || '')); await U.unlink(u, 'google.com'); await u.reload(); poner(auth.currentUser); }
    catch (e) { if (['auth/invalid-credential', 'auth/wrong-password', 'auth/missing-password'].includes(e?.code)) throw new Error('La contraseña no es correcta'); throw traducir(e); }
  };
  // Crea el usuario de una cuenta abierta con Google o, si ya lo tiene, le cambia la contraseña
  c.ponerClave = async (nombre, clave, actual) => {
    const { U, auth } = await c.preparar(), u = auth.currentUser; if (!u) throw new Error('Vuelve a entrar en tu cuenta');
    const n = limpiarUsuario(nombre), tenia = deClave(u), mal = (tenia ? '' : usuarioMal(n)) || claveMal(clave); if (mal) throw new Error(mal);
    const hacer = () => tenia ? U.updatePassword(u, clave) : U.linkWithCredential(u, U.EmailAuthProvider.credential(n + BUZON, clave));
    try {
      if (!deGoogle(u) || Date.now() - Date.parse(u.metadata.lastSignInTime) > RECIENTE) await confirmar(U, u, actual);
      try { await hacer(); } catch (e) { if (e?.code !== 'auth/requires-recent-login') throw e; await confirmar(U, u, actual); await hacer(); }
      await u.reload(); if (!deClave(auth.currentUser)) throw new Error('No se ha podido crear el usuario'); poner(auth.currentUser);
    } catch (e) { throw traducir(e); }
  };
  c.salir = async () => { const { U, auth } = await c.preparar(); await U.signOut(auth); poner(null); };
  // Se confirma quién es antes de borrar; los datos se borran antes que la cuenta
  // Perfil público: un documento por nombre, que cualquiera puede abrir si lo conoce
  c.verPublico = async a => { const { F, db } = await c.preparar(); let s; try { s = await F.getDoc(F.doc(db, 'publicos', a)); } catch (e) { throw traducir(e); } return s.exists() ? abrir(String(s.data().z || ''), 4e6) : null; };
  c.publicar = async (a, datos, mio) => {
    const { F, db } = await c.preparar(), uid = c.quien?.uid; if (!uid) throw new Error('Entra en tu cuenta'); const ref = F.doc(db, 'publicos', a), z = await comprimir(datos); if (z.length > 390000) throw new Error('Tienes demasiadas cartas para publicarlas');
    try { const s = mio ? null : await F.getDoc(ref); if (s?.exists() && s.data().uid !== uid) throw new Error('Ese nombre ya está cogido, prueba otro'); await F.setDoc(ref, { uid, v: 1, z, t: F.serverTimestamp() }); } catch (e) { throw traducir(e); }
  };
  // Mercado entre amigos (mercado.js)
  c.nube = async () => { const { F, db, auth } = await c.preparar(); if (!auth.currentUser) throw new Error('Vuelve a entrar en tu cuenta'); return { F, db, uid: auth.currentUser.uid, traducir }; };
  c.uidDe = async a => { const { F, db } = await c.preparar(); const s = await F.getDoc(F.doc(db, 'publicos', a)); return s.exists() ? String(s.data().uid) : ''; };
  // Señal de que la cuenta existe y se usa, para el panel de administrador: nombre, fecha de alta, último día y si usa perfil público y mercado. Una vez al día
  c.marcar = async f => {
    const uid = c.quien?.uid, d = Math.floor(Date.now() / 864e5), s = JSON.stringify([uid, d, f.p, f.m, f.a, f.u, f.g]); if (!uid || almacen.getItem('op-alta') === s) return;
    try { const { F, db, auth } = await c.preparar(), u = auth.currentUser; if (u?.uid !== uid) return; almacen.setItem('op-alta', s); await F.setDoc(F.doc(db, 'altas', uid), { ...f, c: Math.min(d, Math.floor(Date.parse(u.metadata.creationTime) / 864e5) || d), t: F.serverTimestamp() }); } catch { /* no es importante */ }
  };
  const adm = new Map(); // solo quien tenga un documento admin/{uid}, que se crea a mano en la consola
  c.esAdmin = async () => { const uid = c.quien?.uid; if (!uid) return false; if (!adm.has(uid)) { const { F, db } = await c.preparar(); adm.set(uid, (await F.getDoc(F.doc(db, 'admin', uid))).exists()); } return adm.get(uid); };
  c.borrarInvitaciones = async () => { const { F, db, uid } = await c.nube(); for (const k of ['a', 'b']) for (const d of (await F.getDocs(F.query(F.collection(db, 'invitaciones'), F.where(k, '==', uid)))).docs) await F.deleteDoc(d.ref); };
  c.borrarMercado = async () => {
    const { F, db, uid } = await c.nube(); try {
      await F.deleteDoc(F.doc(db, 'avisos', uid)); await F.deleteDoc(F.doc(db, 'mercado', uid)); for (const d of (await F.getDocs(F.collection(db, 'sigue', uid, 'a'))).docs) await F.deleteDoc(d.ref);
      for (const d of (await F.getDocs(F.query(F.collection(db, 'chats'), F.where('p', 'array-contains', uid)))).docs) { const [mio, suyo] = d.data().p[0] === uid ? ['ma', 'mb'] : ['mb', 'ma']; if (!d.data()[suyo]) await F.deleteDoc(d.ref); else if (d.data()[mio]) await F.updateDoc(d.ref, { [mio]: '', t: F.serverTimestamp() }); }
    } catch (e) { throw traducir(e); }
  };
  // Torneos: los que organizo se borran; en los demás, salgo si no han empezado y, si ya han empezado, se quita mi nombre
  c.borrarTorneos = async () => {
    const { F, db, uid } = await c.nube(); try { for (const d of (await F.getDocs(F.query(F.collection(db, 'torneos'), F.where('p', 'array-contains', uid)))).docs) { const t = d.data(); if (t.a === uid) await F.deleteDoc(d.ref); else await F.updateDoc(d.ref, { ...(t.o.length ? { ['n.' + uid]: '-' } : { p: F.arrayRemove(uid), ['n.' + uid]: F.deleteField() }), t: F.serverTimestamp() }); } } catch (e) { throw traducir(e); }
  };
  c.despublicar = async a => { const { F, db } = await c.preparar(); try { await F.deleteDoc(F.doc(db, 'publicos', a)); } catch (e) { throw traducir(e); } };
  c.borrar = async (actual, alias) => { const { U, F, auth, db } = await c.preparar(); try { const u = auth.currentUser; await confirmar(U, u, actual); await c.borrarMercado(); await c.borrarTorneos(); await c.borrarInvitaciones(); if (alias) await F.deleteDoc(F.doc(db, 'publicos', alias)); await F.deleteDoc(F.doc(db, 'usuarios', u.uid)); await F.deleteDoc(F.doc(db, 'altas', u.uid)); await U.deleteUser(u); poner(null); } catch (e) { throw traducir(e); } };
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
