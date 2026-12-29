// Intermediario de los avisos del chat (Cloudflare Workers, plan gratuito). La web no puede mandar avisos directamente a Google, Apple o Windows.
// No guarda nada. Mira la base de datos con la sesión de quien escribe, así que mandan las reglas de firestore.rules: solo se avisa a un amigo mutuo.
// El aviso va vacío: ni nombres ni mensajes pasan por aquí hacia el servicio de notificaciones.
const WEB = 'https://cartdex.github.io', SITIOS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/], RATO = 120e3;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), de64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), texto = t => b64(new TextEncoder().encode(t));
const clave = env => { try { const k = JSON.parse(env.CLAVE_PRIVADA); return k.d && k.x && k.y ? k : null; } catch { return null; } };
export const publica = k => b64(new Uint8Array([4, ...de64(k.x), ...de64(k.y)]));
async function firma(k, destino) {
  const c = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: k.x, y: k.y, d: k.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const t = `${texto('{"typ":"JWT","alg":"ES256"}')}.${texto(JSON.stringify({ aud: destino, exp: Math.floor(Date.now() / 1000) + 3600, sub: WEB }))}`;
  return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, c, new TextEncoder().encode(t)))}, k=${publica(k)}`;
}
export const sirve = e => { try { const u = new URL(e); return u.protocol === 'https:' && !u.port && !u.username && SITIOS.some(s => s.test(u.hostname)); } catch { return false; } };
export default {
  async fetch(r, env) {
    const cab = { 'access-control-allow-origin': WEB, vary: 'origin', 'cache-control': 'no-store' }, di = (n, d) => new Response(JSON.stringify(d), { status: n, headers: { ...cab, 'content-type': 'application/json' } }), k = clave(env);
    if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cab, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'authorization,content-type', 'access-control-max-age': '86400' } });
    if (r.method === 'GET') return di(200, { cartdex: 'avisos', clave: k ? publica(k) : '' });
    if (r.method !== 'POST') return di(405, { mal: 'metodo' }); if (!k) return di(503, { mal: 'sin clave' }); if (r.headers.get('origin') !== WEB) return di(403, { mal: 'origen' });
    const sesion = r.headers.get('authorization') || ''; let a, yo;
    try { ({ a } = await r.json()); yo = JSON.parse(new TextDecoder().decode(de64(sesion.split('.')[1]))).user_id; } catch { return di(400, { mal: 'datos' }); }
    if (![a, yo].every(u => typeof u === 'string' && /^[A-Za-z0-9]{1,128}$/.test(u)) ) return di(400, { mal: 'datos' });
    // Firebase comprueba la sesión: si es falsa, o no son amigos, responde que no
    // Avisarse a uno mismo es el botón «Probar aviso»: no hace falta chat, y solo llega a sus propios dispositivos
    const prueba = a === yo, p = [yo, a].sort(), lee = s => fetch(`https://firestore.googleapis.com/v1/projects/${env.PROYECTO}/databases/(default)/documents/${s}`, { headers: { authorization: sesion } });
    const [chat, avisos] = await Promise.all([prueba ? null : lee(`chats/${p.join('_')}`), lee(`avisos/${a}`)]); if (avisos.status === 404) return di(200, { n: 0 }); if ((!prueba && !chat.ok) || !avisos.ok) return di(403, { mal: 'permiso' });
    // Solo si acaba de escribir de verdad
    const c = prueba ? {} : (await chat.json()).fields || {}; if (!prueba && (!c[p[0] === yo ? 'ma' : 'mb']?.stringValue || !(Date.now() - Date.parse(c.t?.timestampValue) < RATO))) return di(409, { mal: 'sin mensaje' });
    const l = ((await avisos.json()).fields?.l?.arrayValue?.values || []).map(v => v.stringValue).filter(sirve).slice(0, 5);
    const n = await Promise.all(l.map(async e => { try { return (await fetch(e, { method: 'POST', headers: { authorization: await firma(k, new URL(e).origin), ttl: '86400', urgency: 'high', topic: 'mensajes' }, body: new Uint8Array(0) })).status; } catch { return 0; } }));
    const bien = n.filter(s => s >= 200 && s < 300).length;
    // En la prueba se dice qué ha contestado cada sitio, para saber dónde se pierde
    return di(200, prueba ? { n: bien, r: l.map((e, i) => [new URL(e).hostname, n[i]]) } : { n: bien });
  }
};
