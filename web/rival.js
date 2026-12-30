// Rival automático: decide mirando solo lo que vería un jugador (su mano y la mesa)
// nivel: 'facil', 'normal' o 'dificil' · ms: lo que puede pensar cada jugada la difícil
export function ia(ver, lado, espera = () => {}, nivel = 'normal', ms = 480) {
  const fn = async pet => {
    if (nivel === 'dificil' && ['turno', 'counter', 'bloquear'].includes(pet.k)) { const t = performance.now(), r = pet.k === 'turno' ? await piensa(ver(), lado, pet, ms) : await defensa(ver(), lado, pet, ms * .7); await espera(pet, performance.now() - t); return r; }
    await espera(pet, 0); return nivel === 'facil' ? torpe(ver(), lado, pet) : decide(ver(), lado, pet);
  }; fn.ia = true; return fn;
}
/* ---------- Fácil: se deja jugadas, regala DON!! y defiende poco ---------- */
const suerte = p => Math.random() < p;
function torpe(P, l, q) {
  if (q.k === 'turno') {
    if (P.torpeT !== P.turno) { P.torpeT = P.turno; P.torpeNo = new Set(); } const no = P.torpeNo, ve = (u, p) => { if (no.has(u)) return false; if (P.torpeV?.has(P.turno + ':' + u)) return true; if (suerte(p)) { no.add(u); return false; } (P.torpeV ||= new Set()).add(P.turno + ':' + u); return true; };
    return decide(P, l, { ...q, jugar: q.jugar.filter(u => ve(u, .4)), act: q.act.filter(([u]) => ve('a' + u, .5)), atacar: Object.fromEntries(Object.entries(q.atacar).filter(([u]) => ve('t' + u, .25))) });
  }
  if (q.k === 'counter' && suerte(P.j[l].vida.length ? .8 : .35)) return null; if (q.k === 'bloquear' && suerte(.5)) return null; if (q.k === 'mulligan') return false; return decide(P, l, q);
}
/* ---------- Difícil: prueba cada jugada en copias de la partida y se queda con la que mejor acaba ---------- */
// Lo que no puede saber (tu mano, tus vidas y el orden de los mazos) se baraja en cada copia: no hace trampas
function copia(P, l, tal) {
  const { j, cartas, alFin, cola, sinBloq } = P, d = structuredClone({ j, cartas, alFin, cola, sinBloq }), S = Object.assign(Object.create(Object.getPrototypeOf(P)), P, d, { aire: new Set(), log: [], memo: P.memo, dichas: [], batalla: null, espera: null, iaAct: { ...P.iaAct } });
  S.di = () => { S.dichas.length = 0; }; S.cambia = async () => {}; S.alCambiar = () => {}; S.max = 0; S.azar = n => Math.random() * n | 0;
  const mezcla = (p, zonas) => { const hueco = [], cs = []; for (const z of zonas) p[z].forEach((c, i) => { if (!c.v) { hueco.push([z, i]); cs.push(c); } }); for (let i = cs.length - 1; i > 0; i--) { const k = Math.random() * (i + 1) | 0; [cs[i], cs[k]] = [cs[k], cs[i]]; } hueco.forEach(([z, i], k) => { p[z][i] = cs[k]; }); };
  if (tal) return S; mezcla(S.j[l], ['mazo', 'vida']); mezcla(S.j[1 - l], ['mazo', 'vida', 'mano']); return S;
}
function balance(P, l) {
  if (P.fin) return P.fin.gana === l ? 60 : -60; const v = i => { const p = P.j[i], n = p.vida.length; return n * 2.2 - (n === 0 ? 4 : n === 1 ? 1.5 : 0) + Math.min(p.mano.length, 9) * 1.1 + p.mano.reduce((s, c) => s + (P.dat(c)[4] || 0) * .12, 0) + p.campo.reduce((s, c) => s + 1 + P.dat(c)[2] * .75 + (P.tiene(c, 'bloqueador') ? .8 : 0), 0) + (p.esc ? 1 : 0) + P.donDe(i) * .5; };
  return v(l) - v(1 - l);
}
// B: copia ya barajada, la misma para todas las jugadas que se comparan
async function prueba(B, l, pasos, turnos, prepara) {
  const S = copia(B, l, true), cola = [...pasos], normal = i => { const f = async q => q.k === 'turno' && i === l && cola.length ? cola.shift() : decide(S, i, q); f.ia = true; return f; }; S.jug = [normal(0), normal(1)];
  const tope = S.turno + turnos; try { if (prepara && prepara(S) === false) return -60; await S.juegaTurno(true); while (S.turno < tope) await S.juegaTurno(); } catch { if (!S.fin) return null; } return balance(S, l);
}
function opciones(P, l, a) {
  const C = u => P.cartas.get(u), r = [], ya = new Set(), mete = (k, x) => { if (!ya.has(k)) { ya.add(k); r.push(x); } };
  for (const u of a.jugar) mete('j' + C(u).n, [{ t: 'jugar', u }]); for (const [u, i] of a.act) if ((P.iaAct?.[u + '.' + i] || 0) < 2) mete('a' + C(u).n + i, [{ t: 'act', u, i }]);
  for (const [x, ts] of Object.entries(a.atacar)) { const u = +x, c = C(u); for (const t of ts) { const f = Math.max(0, P.poder(C(t)) - P.poder(c)); for (const n of new Set([f, f + 1, f + 2, a.don])) if (n >= f && n <= a.don && (n < 7 || n === f)) mete(`t${c.n}${P.poder(c)}>${t}+${n}`, n ? [{ t: 'don', u, n }, { t: 'atacar', u, a: t }] : [{ t: 'atacar', u, a: t }]); } }
  mete('fin', [{ t: 'fin' }]); return r;
}
// Defender: compara encajar el golpe, pararlo con counters o bloquear, y mira cómo sigue el turno del rival
async function defensa(P, l, q, ms) {
  const falta = q.at - q.df + 1, p = P.j[l], C = u => P.cartas.get(u); if (P.iaDef?.b === P.batalla && q.k === 'counter' && P.iaDef.us.length) { const u = P.iaDef.us[0]; if (falta <= 0) return null; if (q.ops.includes(u)) { P.iaDef.us.shift(); return u; } } if (falta <= 0) return null;
  const lid = q.a === p.lider.u, de = P.batalla.de, n = lid ? P.tiene(de, 'doble') ? 2 : 1 : 0, fuera = P.tiene(de, 'destierro');
  const encaja = (S, u) => { const j = S.j[l]; if (u === j.lider.u) { for (let i = 0; i < n; i++) { if (!j.vida.length) { S.fin = { gana: 1 - l }; return false; } (fuera ? j.basura : j.mano).push(j.vida.shift()); } } else { const c = S.cartas.get(u); if (S.sitio(c) === 'campo') S.pon(c, 'basura'); } };
  const paga = us => S => { for (const u of us) { const c = S.cartas.get(u); if (S.clase(c) === 'E') { const k = S.costeMano(c); S.j[l].donA -= k; S.j[l].donG += k; } S.pon(c, 'basura'); } };
  const mano = q.k === 'counter' ? q.ops : p.mano.filter(c => P.clase(c) === 'E' ? P.jugable(c, 'counter') : P.counterDe(c)).map(c => c.u), ops = [{ r: null, f: S => encaja(S, q.a) }];
  for (const us of conjuntos(P, l, mano, falta).slice(0, 3)) ops.push({ r: q.k === 'counter' ? us : null, f: paga(us) });
  if (q.k === 'bloquear') for (const u of q.ops) { const b = C(u); ops.push({ r: u, f: S => { S.cartas.get(u).g = 1; if (q.at >= P.poder(b)) encaja(S, u); } }); }
  if (ops.length < 2) return null; for (const o of ops) o.s = o.n = 0; const t0 = performance.now(); let pausa = t0;
  for (let k = 0; k < 24 && performance.now() - t0 < ms; k++) { const B = copia(P, l); for (const o of ops) { const v = await prueba(B, l, [], 2, S => { const r = o.f(S); S.limpia(m => m.d === 'b'); return r; }); if (v != null) { o.s += v; o.n++; } if (performance.now() - pausa > 12) { await new Promise(r => setTimeout(r)); pausa = performance.now(); } } }
  const nota = o => o.n ? o.s / o.n : -99, m = ops.reduce((x, y) => nota(y) > nota(x) + .15 ? y : x); if (Array.isArray(m.r)) { P.iaDef = { b: P.batalla, us: [...m.r] }; return P.iaDef.us.shift(); } return m.r;
}
// Las combinaciones de counters más baratas que paran el golpe
function conjuntos(P, l, us, falta) {
  const cs = us.map(u => { const c = P.cartas.get(u); if (P.clase(c) !== 'E') return { u, n: P.counterDe(c), v: .6 + peor(P, c) * .12 }; const e = P.ef(c)[3].find(a => a.k.includes('counter')), o = e?.l.find(x => x.o === 'poder' && x.n > 0); return { u, n: o && costeOk(P, l, e.c) ? o.n : 0, v: 1 }; }).filter(x => x.n > 0).sort((a, b) => a.v - b.v).slice(0, 10), r = [];
  for (let m = 1; m < 1 << cs.length; m++) { const x = cs.filter((_, i) => m >> i & 1), n = x.reduce((s, c) => s + c.n, 0); if (n >= falta && x.every(c => n - c.n < falta)) r.push([x.reduce((s, c) => s + c.v, 0), x.map(c => c.u)]); }
  return r.sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
export async function piensa(P, l, a, ms = 480, turnos = 2) {
  if (P.iaPlan?.t === P.turno) { const x = P.iaPlan.x; P.iaPlan = null; if (a.atacar[x.u]?.includes(x.a)) return x; }
  const t0 = performance.now(), base = [decide({ __proto__: P, iaAct: { ...P.iaAct }, iaT: P.iaT }, l, a)]; let ops = [base, ...opciones(P, l, a).filter(x => JSON.stringify(x) !== JSON.stringify(base))].map((x, i) => ({ x, i, s: 0, n: 0 })); if (ops.length < 2) return base[0]; let pausa = t0;
  // Rondas: todas las jugadas una vez y luego solo la mejor mitad, cada vez con más pruebas
  for (let ronda = 0; ops.length > 1 && performance.now() - t0 < ms; ronda++) {
    for (let k = 0; k < 2 + ronda * 2; k++) { const B = copia(P, l); for (const o of ops) { if (performance.now() - t0 > ms) break; const v = await prueba(B, l, o.x, turnos); if (v == null) { o.s -= 99; o.n++; } else { o.s += v; o.n++; } if (performance.now() - pausa > 12) { await new Promise(r => setTimeout(r)); pausa = performance.now(); } } }
    const nota = o => o.n ? o.s / o.n + (o.i ? 0 : .3) : -999; ops.sort((x, y) => nota(y) - nota(x)); ops = ops.slice(0, Math.max(1, ronda ? Math.ceil(ops.length / 2) : Math.ceil(ops.length * .6)));
  }
  const [x, sigue] = ops[0].x; if (sigue) P.iaPlan = { t: P.turno, x: sigue }; if (x.t === 'act') { if (P.iaT !== P.turno) { P.iaT = P.turno; P.iaAct = {}; } P.iaAct[x.u + '.' + x.i] = (P.iaAct[x.u + '.' + x.i] || 0) + 1; } return x;
}
const peor = (P, c) => { const k = P.dat(c); return k[2] + k[3] / 4 - (k[4] || 0) * .3 + (P.ef(c)[3].length ? .5 : 0); };
const vale = (P, c) => (P.sitio(c) === 'lider' ? 6 : P.dat(c)[2] * 1.1) + P.poder(c) / 4 + (P.tiene(c, 'bloqueador') ? 1 : 0);
const pon = (o, k) => (o || []).some(x => k.includes(x.o) || pon(x.l?.[0]?.o ? x.l : null, k));
function costeOk(P, l, cs = []) { // ¿compensa pagar esto?
  const p = P.j[l]; return cs.every(k => { switch (k.o) { case 'descartar': return p.mano.length > 2 + k.f.n; case 'donMenos': return k.n <= 2 || k.n >= 10 && P.donDe(l) >= 10 && p.campo.length < 4; case 'vidaMano': return k.n < 9 && p.vida.length > 2; case 'vidaFuera': return k.n < 9 && p.vida.length > 3; case 'manoFondo': return p.mano.length > 3 + k.n; case 'girarCualq': return P.j[l].donA >= k.n; case 'koMe': return false; case 'koC': case 'tirarC': case 'fondoC': return p.campo.length > 2; case 'volverC': return p.campo.length > 3; case 'poderLider': return false; default: return true; } });
}
// ¿El efecto hace algo ahora mismo?
function util(P, c, l) {
  const yo = c.d, R = P.j[1 - yo], p = P.j[yo], hay = o => (o.l || []).some(f => P.enMesa(1 - yo).concat(P.enMesa(yo)).some(x => x !== P.j[x.d].lider && P.vale(x, f, c) && x.d !== yo));
  return l.some(o => { switch (o.o) { case 'si': return P.cumple(o.c, c) && util(P, c, o.l); case 'hecho': return false; case 'ko': case 'volver': case 'fondo': case 'tirar': case 'dormir': return hay(o); case 'girar': return (o.l || []).some(f => R.campo.some(x => !x.g && P.vale(x, f, c))); case 'poder': return o.n < 0 ? hay(o) : P.turno > 2 && !o.yo; case 'enderezar': return P.enMesa(yo).some(x => x.g && o.l.some(f => P.vale(x, f, c))); case 'activarme': return !!c.g; case 'donActivo': return p.donG > 0; case 'donDar': return p.donG > 0; case 'donMas': return p.donMazo > 0; case 'basuraMano': return p.basura.some(x => P.vale(x, o.f, c)); case 'jugar': return true; case 'descartar': case 'moler': case 'nojugar': case 'vidaFuera': case 'luego': case 'noRoba': case 'noDonAct': case 'manoA': return false; case 'dano': return o.q !== 'y'; case 'desvia': return false; default: return true; } });
}
function turno(P, l, a) {
  const p = P.j[l], R = P.j[1 - l], C = u => P.cartas.get(u);
  // 1. Efectos que se activan
  if (P.iaT !== P.turno) { P.iaT = P.turno; P.iaAct = {}; }
  for (const [u, i] of a.act) { if (P.iaAct[u + '.' + i] > 1) continue; const c = C(u), e = P.ef(c)[3][i], cs = e.c || []; if (cs.some(k => /^(?:descartarme|fondome|volverme)$/.test(k.o)) && !(pon(e.l, ['ko', 'fondo']) && util(P, c, e.l))) continue; if (cs.some(k => k.o === 'girarme') && c === p.lider && P.turno > 2) continue; if (cs.some(k => k.o === 'girarDon') && a.jugar.some(x => P.dat(C(x))[2] >= 3)) continue; if (pon(e.l, ['activarme', 'enderezar']) && !util(P, c, e.l)) continue; if (costeOk(P, l, cs) && util(P, c, e.l)) { P.iaAct[u + '.' + i] = (P.iaAct[u + '.' + i] || 0) + 1; return { t: 'act', u, i }; } }
  // 2. Jugar cartas: lo más caro que se pueda, sin llenar la mesa de más
  const js = a.jugar.map(C).filter(c => { const k = P.clase(c); if (k === 'E') return util(P, c, P.ef(c)[3].filter(x => x.k.includes('main')).flatMap(x => x.l)) && P.ef(c)[3].filter(x => x.k.includes('main')).every(x => costeOk(P, l, x.c)); if (k === 'S') return !p.esc || P.dat(p.esc)[2] < P.dat(c)[2]; if (p.campo.length >= 5) return P.dat(c)[2] >= 5 && Math.min(...p.campo.map(x => vale(P, x))) + 3 < vale(P, c); return !(P.dat(c)[2] <= 1 && P.dat(c)[4] && P.turno > 6 && !P.ef(c)[3].length); }).sort((x, y) => P.costeMano(y) - P.costeMano(x) || P.dat(y)[3] - P.dat(x)[3]);
  if (js.length) return { t: 'jugar', u: js[0].u };
  // 3. Atacar
  const at = Object.entries(a.atacar).map(([u, ts]) => ({ c: C(+u), ts: ts.map(C) })); if (!at.length) return { t: 'fin' };
  const letal = at.length > R.vida.length + R.campo.filter(c => !c.g && P.tiene(c, 'bloqueador')).length; let mejor = null;
  for (const { c, ts } of at) for (const t of ts) {
    const falta = Math.max(0, P.poder(t) - P.poder(c)); if (falta > a.don) continue; let v = t === R.lider ? 4 + Math.max(0, 4 - R.vida.length) * .9 + (letal ? 6 : 0) : vale(P, t) * .62; v -= falta * .55;
    if (c !== p.lider && !letal && p.vida.length <= 2 && P.tiene(c, 'bloqueador')) v -= 5; if (c !== p.lider && t === R.lider && !letal && P.dat(c)[2] >= 5 && R.campo.some(x => P.poder(x) >= P.dat(c)[3])) v -= .8;
    if (v > .8 && (!mejor || v > mejor.v || v === mejor.v && P.poder(c) < P.poder(mejor.c))) mejor = { c, t, v, falta };
  }
  if (!mejor) return { t: 'fin' }; const extra = Math.floor((a.don - mejor.falta) / at.length), n = Math.min(a.don, mejor.falta + Math.min(extra, 4)), k = `${P.turno}:${mejor.c.u}:${mejor.c.g}`;
  if (n > 0 && P.iaDon !== k) { P.iaDon = k; return { t: 'don', u: mejor.c.u, n }; } if (P.poder(mejor.c) < P.poder(mejor.t)) return { t: 'fin' }; P.iaDon = null; return { t: 'atacar', u: mejor.c.u, a: mejor.t.u };
}
function defiende(P, l, q) { // cuánto aguantaría perder este ataque
  const p = P.j[l], t = P.cartas.get(q.a); if (t === p.lider) return p.vida.length <= (q.doble ? 1 : 0) ? 99 : p.vida.length <= 1 ? 3 : p.vida.length <= 3 ? 1.6 : p.mano.length > 6 ? 1 : 0; return vale(P, t) > 7 ? 2 : vale(P, t) > 4 ? 1 : 0;
}
function counter(P, l, q) {
  const falta = q.at - q.df + 1; if (falta <= 0) return null; const quiere = defiende(P, l, q); if (!quiere) return null;
  const de = u => { const c = P.cartas.get(u); if (P.clase(c) !== 'E') return { u, n: P.counterDe(c), v: .6 + peor(P, c) * .12 }; const e = P.ef(c)[3].find(a => a.k.includes('counter')), o = e?.l.find(x => x.o === 'poder' && x.n > 0); return { u, n: o && costeOk(P, l, e.c) ? o.n : 0, v: 1 }; };
  const cs = q.ops.map(de).filter(x => x.n > 0).sort((a, b) => a.v - b.v).slice(0, 12); let mejor = null;
  for (let m = 1; m < 1 << cs.length; m++) { let n = 0, v = 0; for (let i = 0; i < cs.length; i++) if (m >> i & 1) { n += cs[i].n; v += cs[i].v; } if (n >= falta && (!mejor || v < mejor.v)) mejor = { m, v }; }
  if (!mejor || mejor.v > quiere * 1.15) return null; return cs.filter((_, i) => mejor.m >> i & 1).sort((a, b) => a.n - b.n)[0].u;
}
export function decide(P, l, q) {
  if (q.k !== 'elegir') return decide1(P, l, q); const lim = q.dif || q.tot, r = [], n = new Set(); let t = 0; // nombres distintos o coste total: se queda con lo que cabe
  for (const u of decide1(P, l, lim ? { ...q, max: q.ops.length } : q)) { const nom = P.nom(P.cartas.get(u)), k = q.cs?.[u] || 0; if (r.length >= q.max || q.dif && n.has(nom) || q.tot && t + k > q.tot) continue; r.push(u); n.add(nom); t += k; }
  for (const u of q.ops) if (r.length < q.min && !r.includes(u)) r.push(u); return r;
}
function decide1(P, l, q) {
  const p = P.j[l], C = u => P.cartas.get(u);
  switch (q.k) {
    case 'turno': return turno(P, l, q); case 'mulligan': return p.mano.filter(c => P.clase(c) === 'C' && P.dat(c)[2] <= 4).length < 2; case 'counter': return counter(P, l, q);
    case 'bloquear': { const falta = q.at - q.df + 1; if (falta <= 0 || !q.ops.length) return null; const quiere = defiende(P, l, { ...q, doble: P.tiene(P.batalla.de, 'doble') }), bs = q.ops.map(C).sort((a, b) => vale(P, a) - vale(P, b)), ok = bs.find(c => P.poder(c) > q.at); if (ok) return ok.u; return quiere >= 3 || quiere >= 1.5 && vale(P, bs[0]) < 4 ? bs[0].u : null; }
    case 'si': if (q.p === 'evitar') { const k = q.c[0]; return k.o === 'donA' || k.o === 'mano' && p.mano.length >= k.n + 3; } if (q.p === 'salvar') return q.v >= 4 && costeOk(P, l, q.c); if (q.p === 'descartar') return p.mano.length >= 4; if (q.p === 'vida') return p.vida.length > 2; if (q.p === 'efecto') return costeOk(P, l, q.c) && !(q.c && q.l && q.de && !util(P, C(q.de), q.l)); return true;
    case 'opcion': return q.p === 'coste' ? 4 : 0; case 'elegir': {
      const cs = q.ops.map(C); let l2; if (q.p === 'malo') { const r = cs.filter(c => c.d !== l), m = cs.filter(c => c.d === l); l2 = [...r.sort((a, b) => (a === P.j[1 - l].lider && !P.batalla ? 1 : 0) - (b === P.j[1 - l].lider && !P.batalla ? 1 : 0) || vale(P, b) - vale(P, a)), ...m.sort((a, b) => vale(P, a) - vale(P, b)).slice(0, Math.max(0, q.min - r.length))]; if (P.batalla?.de.d === 1 - l && r.includes(P.batalla.de)) l2 = [P.batalla.de, ...l2.filter(c => c !== P.batalla.de)]; }
      else if (q.p === 'coste') { const ord = [...cs].sort((a, b) => peor(P, a) - peor(P, b)); return ord.slice(0, q.min).map(c => c.u); } else if (q.p === 'bueno') { l2 = cs.filter(c => c.d === l || !q.min).filter(c => c.d === l).sort((a, b) => (P.batalla?.a === b ? 9 : 0) - (P.batalla?.a === a ? 9 : 0) || (P.batalla?.de === b ? 9 : 0) - (P.batalla?.de === a ? 9 : 0) || (a.g - b.g) || vale(P, b) - vale(P, a)); if (l2.length < q.min) l2 = cs; }
      else if (q.p === 'arriba') return cs.filter(c => P.dat(c)[2] >= 2).sort((a, b) => peor(P, b) - peor(P, a)).slice(0, q.max).map(c => c.u); else l2 = [...cs].sort((a, b) => peor(P, b) - peor(P, a)); return l2.slice(0, q.max).map(c => c.u);
    } default: return true;
  }
}
