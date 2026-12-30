// Partidas privadas. La partida la lleva quien crea la sala; el otro recibe solo lo que puede ver y manda sus decisiones.
// Primero se hablan por Firestore y, en cuanto pueden, directamente (WebRTC). Si la conexión directa falla, siguen por Firestore.
// Siempre se manda el último estado completo, así que da igual si un mensaje se pierde o llega dos veces.
// Van numerados: al pasar a la conexión directa puede llegar tarde uno viejo por Firestore y no debe pisar al nuevo.
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', HIELO = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
export const nuevoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n => LETRAS[n % LETRAS.length]).join('');
export const limpiarCodigo = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export async function abrirSala(cuenta, codigo, crea, alRecibir, alEstado) {
  const { F, db, uid } = await cuenta.vivo(), ref = F.doc(db, 'salas', codigo), yo = crea ? 'a' : 'b', el = crea ? 'b' : 'a'; let cerrada = false, pc = null, canal = null, ultimo = null, extra = '', trozos = [], visto = '', hay = false, sucio = 0, sdp = '', reloj = null, escrito = 0, num = 0, orden = 0, fin = () => {}, oido = 0, late = false, callado = false, pulso = 0, tic = Date.now(), fuera = 0;
  if (crea) await F.setDoc(ref, { a: uid, b: null, t: F.serverTimestamp() });
  else {
    const s = await F.getDoc(ref).catch(e => { if (e.code === 'permission-denied') throw new Error('Esa partida ya está completa'); throw e; }); if (!s.exists()) throw new Error('No hay ninguna partida con ese código');
    const d = s.data(); if (d.a === uid) throw new Error('Esta partida la has creado tú. Entra desde otra cuenta'); if (d.b && d.b !== uid) throw new Error('Esa partida ya está completa'); if (!d.b) await F.updateDoc(ref, { b: uid, t: F.serverTimestamp() });
  }
  const directo = () => canal?.readyState === 'open';
  // Cada lado da señales de vida: así se sabe si el otro se ha quedado sin conexión. Las versiones antiguas no las dan y entonces no se avisa
  // «tarde»: quien faltó fue este dispositivo (dormido o sin red) y más de un minuto; el rival ya podía darse por ganador
  const mido = () => { const t = Date.now(); if (navigator.onLine === false || t - tic > 20e3) fuera = t; tic = t; }, falte = () => { mido(); if (late && fuera > oido && Date.now() - oido > 70e3) alEstado('tarde'); };
  const oigo = senal => { falte(); oido = Date.now(); if (senal) late = true; if (callado) { callado = false; alEstado('vuelve'); } };
  const recibe = t => { if (!t || t === visto || cerrada) return; visto = t; oigo(t.endsWith(' ')); try { const o = JSON.parse(t); if (o?._) { if (o._ <= orden) return; orden = o._; } alRecibir(o); } catch (e) { if (!(e instanceof SyntaxError)) throw e; } };
  // Por Firestore se manda como mucho una vez por segundo: solo importa lo último
  const relevo = () => { if (cerrada || reloj || !sucio) return; reloj = setTimeout(async () => { reloj = null; if (cerrada || directo() || !sucio) return; sucio = 0; escrito = Date.now(); try { await F.updateDoc(ref, { ['m' + yo]: ultimo + ' '.repeat(pulso), t: F.serverTimestamp() }); } catch (e) { if (cerrada) return; if (e.code === 'not-found') return alEstado('cerrada'); sucio = 1; setTimeout(relevo, 3000); } }, Math.max(150, 1000 - (Date.now() - escrito))); };
  // Las imágenes del diseño pesan mucho: van aparte, en trozos y solo por la conexión directa
  const mandaExtra = () => { if (!extra || !directo()) return; const t = Math.ceil(extra.length / 12000); try { for (let i = 0; i < t; i++) canal.send(`~${i}/${t}|${extra.slice(i * 12000, (i + 1) * 12000)}`); } catch { /* se queda con el diseño sencillo */ } };
  const llega = d => { if (d === '.') return oigo(true); if (typeof d !== 'string' || d[0] !== '~') return recibe(d); const m = /^~(\d{1,2})\/(\d{1,2})\|/.exec(d); if (!m || cerrada) return; const i = +m[1], t = +m[2]; if (i === 0) trozos = []; if (i !== trozos.length || t > 30) return; trozos.push(d.slice(m[0].length)); if (trozos.length === t) { const x = trozos.join(''); trozos = []; try { alRecibir({ diseno: JSON.parse(x) }); } catch (e) { if (!(e instanceof SyntaxError)) throw e; } } };
  const vida = setInterval(() => {
    if (cerrada) return clearInterval(vida); mido();
    if (directo()) try { canal.send('.'); } catch { /* se está cortando */ } else if (hay && ultimo && !document.hidden && Date.now() - escrito > 25e3) { pulso = pulso === 1 ? 2 : 1; sucio = 1; relevo(); }
    if (late && !callado && Date.now() - oido > (directo() ? 13e3 : 65e3)) { callado = true; alEstado('callado'); }
  }, 4000);
  const s = { directo, extra(o) { extra = JSON.stringify(o); mandaExtra(); }, enviar(o) { num = Math.max(Date.now(), num + 1); ultimo = JSON.stringify({ ...o, _: num }); if (directo()) { try { canal.send(ultimo); return; } catch { /* se cae al relevo */ } } sucio = 1; relevo(); },
    async cerrar(borrar) { if (cerrada) return; cerrada = true; clearTimeout(reloj); fin(); setTimeout(() => { canal?.close(); pc?.close(); }, 600); if (borrar) await F.deleteDoc(ref).catch(() => {}); } };
  const escuchar = c => { canal = c; c.onopen = () => { alEstado('directo'); if (ultimo) c.send(ultimo); mandaExtra(); }; c.onmessage = e => llega(e.data); c.onclose = () => { if (cerrada) return; alEstado('relevo'); if (ultimo) { sucio = 1; relevo(); } }; };
  const nueva = () => { const p = new RTCPeerConnection({ iceServers: HIELO }); p.onconnectionstatechange = () => { if (p.connectionState === 'failed') { canal?.close(); } }; return p; };
  const listo = p => new Promise(r => { if (p.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 3500); p.onicegatheringstatechange = () => { if (p.iceGatheringState === 'complete') { clearTimeout(t); r(); } }; });
  const ofrecer = async () => { try { pc = nueva(); escuchar(pc.createDataChannel('partida')); await pc.setLocalDescription(await pc.createOffer()); await listo(pc); await F.updateDoc(ref, { sa: pc.localDescription.sdp, t: F.serverTimestamp() }); } catch { /* seguimos por Firestore */ } };
  const responder = async o => { try { pc?.close(); pc = nueva(); pc.ondatachannel = e => escuchar(e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: o }); await pc.setLocalDescription(await pc.createAnswer()); await listo(pc); await F.updateDoc(ref, { sb: pc.localDescription.sdp, t: F.serverTimestamp() }); } catch { /* seguimos por Firestore */ } };
  fin = F.onSnapshot(ref, x => {
    if (cerrada) return; const d = x.data(); if (!d) { if (!x.metadata.fromCache) { falte(); alEstado('cerrada'); } return; }
    if (d.b && !hay) { hay = true; alEstado('dentro'); if (crea) ofrecer(); }
    const o = d['s' + el]; if (o && o !== sdp) { sdp = o; if (crea) pc?.signalingState === 'have-local-offer' && pc.setRemoteDescription({ type: 'answer', sdp: o }).catch(() => {}); else responder(o); }
    recibe(d['m' + el]);
  }, () => { if (!cerrada) alEstado('cerrada'); });
  return s;
}
