// Torneos entre amigos: cuadro de eliminación de 3 a 8 personas con partidas privadas. Se entra con un código.
// Cada jugador escribe solo su resultado y el cuadro se calcula en cada dispositivo; quien organiza puede decidir una partida atascada.
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', CABEZAS = { 4: [0, 3, 1, 2], 8: [0, 7, 3, 4, 1, 6, 2, 5] };
// Reparte a los jugadores: si faltan para llenar el cuadro, los primeros del sorteo pasan la primera ronda
export function sorteo(p, azar = Math.random) { const l = [...p]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return CABEZAS[l.length > 4 ? 8 : 4].map(i => l[i] || ''); }
// Una derrota reconocida basta. Si solo lo dice quien gana, falta que el otro lo confirme; si los dos dicen lo mismo, hay lío
export function cuadro(o, res = {}, d = {}) {
  const R = []; let l = o; for (let r = 0; l.length > 1; r++) {
    const f = []; for (let i = 0; i < l.length; i += 2) {
      const m = `r${r}m${i / 2}`, [x, y] = [l[i], l[i + 1]], q = { m, x, y, g: null, est: 'espera' };
      if (r === 0 && (!x || !y)) { q.g = x || y; q.est = 'pasa'; } else if (x && y) { const a = res[x]?.[m], b = res[y]?.[m]; q.est = 'juega'; if (d[m] === x || d[m] === y) { q.g = d[m]; q.est = 'hecha'; } else if (a !== undefined && a === b) q.est = 'lio'; else if (a === 0) { q.g = y; q.est = 'hecha'; } else if (b === 0) { q.g = x; q.est = 'hecha'; } else if (a === 1 || b === 1) { q.est = 'falta'; q.dice = a === 1 ? x : y; } }
      f.push(q);
    } R.push(f); l = f.map(q => q.g);
  } return R;
}
// La mesa de cada partida sale del código del torneo: los dos llegan a la misma sin pasarse nada
export async function mesaDe(cod, m) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`cartdex ${cod} ${m}`))); return [...h.slice(0, 6)].map(n => LETRAS[n % LETRAS.length]).join(''); }
export const nombreRonda = (r, n) => n - r === 1 ? 'Final' : n - r === 2 ? 'Semifinales' : 'Cuartos de final';

export function iniciarTorneos(x) {
  const { esc, ico, avisar } = x; let T = null, cod = '', oir = null, mal = '', lista = null, vez = 0;
  const yo = () => x.cuenta().quien?.uid, nube = () => x.cuenta().vivo(), jug = u => T.n[u] && T.n[u] !== '-' ? T.n[u] : 'Jugador borrado', error = e => e?.code === 'permission-denied' ? 'No se ha podido: puede que el torneo ya haya empezado o esté lleno' : e?.code ? 'No hay conexión con la nube. Prueba más tarde' : e.message;
  const enlace = () => `${location.origin}${location.pathname}#torneo=${cod}`, ref = n => n.F.doc(n.db, 'torneos', cod);
  function deja() { vez++; oir?.(); oir = null; }
  async function abre(c) {
    deja(); cod = c; T = null; mal = ''; const v = vez; x.pinta(); if (!yo()) return;
    try { const n = await nube(); if (v !== vez) return; oir = n.F.onSnapshot(ref(n), s => { if (v !== vez) return; const d = s.data(); if (!d) { if (s.metadata.fromCache) return; T = null; mal = 'No hay ningún torneo con ese código. Puede que lo hayan borrado'; } else { T = d; mal = ''; } x.pinta(true); }, e => { mal = error(e); x.pinta(true); }); } catch (e) { mal = error(e); x.pinta(true); }
  }
  async function trae() { const u = yo(); if (!u) return; try { const n = await nube(), s = await n.F.getDocs(n.F.query(n.F.collection(n.db, 'torneos'), n.F.where('p', 'array-contains', u))); lista = s.docs.map(d => ({ c: d.id, ...d.data() })).sort((a, b) => (b.t?.seconds || 0) - (a.t?.seconds || 0)); } catch (e) { lista = []; mal = error(e); } x.pinta(true); }
  function entrada() { deja(); cod = ''; T = null; mal = ''; lista = null; trae(); }
  const pon = async c => { const n = await nube(); await n.F.updateDoc(ref(n), { ...c(n), t: n.F.serverTimestamp() }); }, haz = async f => { try { await f(); } catch (e) { avisar(error(e)); } };
  const inicial = () => esc(x.nombre().slice(0, 20));
  /* ---------- Páginas ---------- */
  function html() {
    const atras = `<button class="cz-atras" ${cod ? 'data-to="lista"' : 'data-z="inicio"'}>${ico('volver')} ${cod ? 'Torneos' : 'Modalidades'}</button>`, aviso = mal ? `<p class="cz-error" role="alert">${esc(mal)}.</p>` : '';
    if (!yo()) return `${atras}<h1>Torneo entre amigos</h1><p class="cz-nota">Para jugar un torneo hace falta una cuenta. Es gratis y no pide correo.</p><div class="cz-fila"><button class="pri" data-z="crear-cuenta">Crear cuenta</button><button data-z="cuenta">Iniciar sesión</button></div>`;
    if (!cod) return `${atras}<h1>Torneo entre amigos</h1><p class="cz-nota">De 3 a 8 personas. Quien pierde queda fuera, y el cuadro avanza solo con cada partida.</p>${aviso}<div class="cz-modos">
      <article class="cz-modo torneo">${ico('medalla')}<h2>Crear un torneo</h2><form data-tf="crea" class="cz-tform"><label>Nombre del torneo<input name="nom" maxlength="30" required placeholder="Por ejemplo: Copa del sábado"></label><label>Tu nombre<input name="n" maxlength="20" required value="${inicial()}"></label><label>Máximo de jugadores<select name="tam"><option value="4">4</option><option value="8" selected>8</option></select></label><button class="pri">Crear torneo</button></form></article>
      <article class="cz-modo ia"><h2>Entrar con un código</h2><form data-tf="busca"><input name="c" maxlength="9" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234" aria-label="Código del torneo"><button class="pri">Ver</button></form></article></div>
      <h2>Mis torneos</h2>${lista ? lista.length ? `<div class="cz-lista">${lista.map(t => { const R = t.o.length ? cuadro(t.o, t.res, t.d) : null, g = R?.at(-1)[0].g; return `<button data-to="abre" data-c="${t.c}">${ico('medalla')}<span><b>${esc(t.nom)}</b><small>${g ? `Ha ganado ${esc(t.n[g] || '')}` : R ? 'En juego' : `${t.p.length} de ${t.tam} jugadores`}</small></span></button>`; }).join('')}</div>` : '<p class="cz-nota">Todavía no estás en ninguno.</p>' : '<p class="cz-esperando"><i></i>Cargando…</p>'}`;
    if (!T) return `${atras}<h1>${esc(cod)}</h1>${aviso || '<p class="cz-esperando"><i></i>Cargando…</p>'}`;
    const dentro = T.p.includes(yo()), jefe = T.a === yo(), cab = `${atras}<h1>${esc(T.nom)}</h1>${aviso}`;
    if (!T.o.length) return `${cab}<p class="cz-nota">Pasa este código o el enlace a tus amigos. ${jefe ? 'Cuando estéis todos, empieza tú el torneo.' : `Empieza cuando lo diga ${esc(jug(T.a))}.`}</p><p class="cz-cod" aria-label="Código">${esc(cod)}</p><div class="cz-fila"><button data-to="comparte">${ico('compartir')} Compartir enlace</button></div>
      <h2>Jugadores <small>${T.p.length} de ${T.tam}</small></h2><ul class="cz-jug">${T.p.map(u => `<li>${esc(jug(u))}${u === T.a ? ' <small>organiza</small>' : ''}${u === yo() ? ' <small>tú</small>' : ''}</li>`).join('')}</ul>
      ${dentro ? jefe ? `<div class="cz-fila"><button class="pri" data-to="empieza"${T.p.length < 3 ? ' disabled' : ''}>Empezar el torneo</button><button data-to="borra">Borrar torneo</button></div>${T.p.length < 3 ? '<p class="cz-nota">Hacen falta al menos 3 jugadores.</p>' : ''}` : '<div class="cz-fila"><button data-to="sale">Salir del torneo</button></div>' : T.p.length < T.tam ? `<form data-tf="entra" class="cz-tform cz-apunta"><label>Tu nombre<input name="n" maxlength="20" required value="${inicial()}"></label><button class="pri">Apuntarme</button></form>` : '<p class="cz-nota">El torneo está completo.</p>'}`;
    const R = cuadro(T.o, T.res, T.d), gana = R.at(-1)[0].g, mia = R.flat().find(q => (q.x === yo() || q.y === yo()) && ['juega', 'falta', 'lio'].includes(q.est)), rival = mia && (mia.x === yo() ? mia.y : mia.x), dije = mia && T.res[yo()]?.[mia.m];
    const mi = !dentro ? '' : gana ? '' : mia ? `<div class="cz-mia">${ico('combate')}<h2>Te toca contra ${esc(jug(rival))}</h2>${mia.est === 'lio' ? `<p>Los dos habéis apuntado lo mismo. Lo decide ${esc(jug(T.a))}, o cambia tu resultado si te has equivocado.</p>` : dije === 1 ? `<p>Has apuntado que ganaste. Falta que ${esc(jug(rival))} lo confirme o que lo decida quien organiza.</p>` : mia.est === 'falta' ? `<p>${esc(jug(rival))} dice que ha ganado. ¿Es así?</p>` : '<p>Pulsad los dos «Jugar» y la partida empieza sola. Se usa el mazo que tengas equipado.</p>'}
      ${mia.est === 'juega' ? `<button class="pri" data-to="juega" data-m="${mia.m}">Jugar</button>` : ''}<div class="cz-fila">${mia.est === 'falta' && dije !== 1 ? `<button class="pri" data-to="di" data-m="${mia.m}" data-g="0">Sí, ha ganado</button>` : ''}${mia.est === 'juega' || mia.est === 'lio' || dije !== 1 ? `<details><summary>Apuntar el resultado a mano</summary><p>Si habéis jugado con cartas o la partida se cortó.</p><div class="cz-fila"><button data-to="di" data-m="${mia.m}" data-g="1">He ganado</button><button data-to="di" data-m="${mia.m}" data-g="0">He perdido</button></div></details>` : ''}</div></div>` : R.flat().some(q => q.g && q.est === 'hecha' && [q.x, q.y].includes(yo()) && q.g !== yo()) ? '<p class="cz-nota">Has quedado fuera. Puedes seguir el cuadro aquí.</p>' : '<p class="cz-nota">Ya has pasado de ronda. Falta que se decida tu próximo rival.</p>';
    const lado = (q, u, r) => `<span class="${q.g && q.g === u ? 'gana' : q.g && u ? 'cae' : ''}">${u ? esc(jug(u)) : r === 0 ? '<em>Descansa</em>' : '<em>Por decidir</em>'}${q.g && q.g === u && q.est === 'hecha' ? ico('ok') : ''}</span>`;
    return `${cab}${gana ? `<div class="cz-campeon">${ico('medalla')}<small>Ha ganado el torneo</small><b>${esc(jug(gana))}</b></div>` : ''}${mi}<div class="cz-cuadro">${R.map((f, r) => `<section><h3>${nombreRonda(r, R.length)}</h3>${f.map(q => `<div class="cz-cruce">${lado(q, q.x, r)}${lado(q, q.y, r)}${q.est === 'falta' ? '<small>Falta confirmar</small>' : q.est === 'lio' ? '<small>Resultados distintos</small>' : ''}${jefe && q.x && q.y && !gana && q.est !== 'pasa' ? `<details><summary>Decidir</summary><div class="cz-fila">${[q.x, q.y].map(u => `<button data-to="decide" data-m="${q.m}" data-u="${u}">Gana ${esc(jug(u))}</button>`).join('')}</div></details>` : ''}</div>`).join('')}</section>`).join('')}</div>
      <div class="cz-fila"><button data-to="comparte">${ico('compartir')} Compartir enlace</button>${jefe ? '<button data-to="borra">Borrar torneo</button>' : ''}</div>`;
  }
  async function accion(d) {
    const n = d.to; if (n === 'lista') { entrada(); return x.pinta(); } if (n === 'abre') return abre(d.c);
    if (n === 'comparte') { const url = enlace(); if (navigator.share) return navigator.share({ title: T.nom, text: `Únete a mi torneo en CartDex. Código: ${cod}`, url }).catch(() => {}); try { await navigator.clipboard.writeText(url); avisar('Enlace copiado'); } catch { prompt('Copia el enlace', url); } return; }
    if (n === 'empieza') { if (!confirm('¿Empezar? Ya no se podrá apuntar nadie más.')) return; return haz(() => pon(() => ({ o: sorteo(T.p) }))); }
    if (n === 'borra') { if (!confirm('¿Borrar el torneo? Desaparece para todos.')) return; return haz(async () => { const c = await nube(), r = ref(c); deja(); await c.F.deleteDoc(r); entrada(); x.pinta(); avisar('Torneo borrado'); }); }
    if (n === 'sale') { const u = yo(); return haz(async () => { await pon(c => ({ p: c.F.arrayRemove(u), ['n.' + u]: c.F.deleteField() })); entrada(); x.pinta(); }); }
    if (n === 'di') return haz(() => pon(() => ({ [`res.${yo()}.${d.m}`]: Number(d.g) }))); if (n === 'decide') return haz(() => pon(() => ({ ['d.' + d.m]: d.u })));
    if (n === 'juega') { const R = cuadro(T.o, T.res, T.d).flat().find(q => q.m === d.m); if (R) x.jugar({ cod, m: d.m, sala: await mesaDe(cod, d.m), rival: jug(R.x === yo() ? R.y : R.x) }); }
  }
  async function formulario(f) {
    const b = f.querySelector('.pri'), k = f.dataset.tf; if (k === 'busca') { const c = x.limpiar(f.c.value); return c.length === 6 ? abre(c) : avisar('El código tiene 6 letras o números'); }
    const quien = f.n.value.trim(); if (!quien) return f.n.focus(); b.disabled = true;
    await haz(async () => { const n = await nube(), u = n.uid;
      if (k === 'crea') { const nom = f.nom.value.trim(); if (!nom) return f.nom.focus(); const c = x.nuevo(); await n.F.setDoc(n.F.doc(n.db, 'torneos', c), { a: u, p: [u], n: { [u]: quien }, nom, tam: Number(f.tam.value), o: [], res: {}, d: {}, t: n.F.serverTimestamp() }); x.usa(); return abre(c); }
      await n.F.runTransaction(n.db, async t => { const s = await t.get(ref(n)), d = s.data(); if (!d) throw new Error('El torneo ya no existe'); if (d.o.length) throw new Error('El torneo ya ha empezado'); if (d.p.includes(u)) return; if (d.p.length >= d.tam) throw new Error('El torneo está completo'); t.update(ref(n), { p: [...d.p, u], ['n.' + u]: quien, t: n.F.serverTimestamp() }); });
    }); b.disabled = false;
  }
  // Al acabar una partida del torneo. Si ya había un resultado mío, no se toca
  async function resultado(t, gane) { try { const n = await nube(), r = n.F.doc(n.db, 'torneos', t.cod), s = await n.F.getDoc(r); if (!s.exists() || s.data().res?.[n.uid]?.[t.m] !== undefined) return; await n.F.updateDoc(r, { [`res.${n.uid}.${t.m}`]: gane ? 1 : 0, t: n.F.serverTimestamp() }); } catch { avisar('No se ha podido apuntar en el torneo: hazlo a mano desde el cuadro'); } }
  return { html, accion, formulario, abre, entrada, deja, resultado, vuelve: () => { if (cod) abre(cod); } };
}
