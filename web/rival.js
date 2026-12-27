// Rival automático: decide mirando solo lo que vería un jugador (su mano y la mesa)
export function ia(ver, lado, espera = () => {}) {
  const fn = async pet => { await espera(pet); return decide(ver(), lado, pet); }; fn.ia = true; return fn;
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
    case 'bloquear': { const falta = q.at - q.df + 1; if (falta <= 0) return null; const quiere = defiende(P, l, { ...q, doble: P.tiene(P.batalla.de, 'doble') }), bs = q.ops.map(C).sort((a, b) => vale(P, a) - vale(P, b)), ok = bs.find(c => P.poder(c) > q.at); if (ok) return ok.u; return quiere >= 3 || quiere >= 1.5 && vale(P, bs[0]) < 4 ? bs[0].u : null; }
    case 'si': if (q.p === 'salvar') return q.v >= 4 && costeOk(P, l, q.c); if (q.p === 'descartar') return p.mano.length >= 4; if (q.p === 'vida') return p.vida.length > 2; if (q.p === 'efecto') return costeOk(P, l, q.c) && !(q.c && q.l && q.de && !util(P, C(q.de), q.l)); return true;
    case 'opcion': return q.p === 'coste' ? 4 : 0; case 'elegir': {
      const cs = q.ops.map(C); let l2; if (q.p === 'malo') { const r = cs.filter(c => c.d !== l), m = cs.filter(c => c.d === l); l2 = [...r.sort((a, b) => (a === P.j[1 - l].lider && !P.batalla ? 1 : 0) - (b === P.j[1 - l].lider && !P.batalla ? 1 : 0) || vale(P, b) - vale(P, a)), ...m.sort((a, b) => vale(P, a) - vale(P, b)).slice(0, Math.max(0, q.min - r.length))]; if (P.batalla?.de.d === 1 - l && r.includes(P.batalla.de)) l2 = [P.batalla.de, ...l2.filter(c => c !== P.batalla.de)]; }
      else if (q.p === 'coste') { const ord = [...cs].sort((a, b) => peor(P, a) - peor(P, b)); return ord.slice(0, q.min).map(c => c.u); } else if (q.p === 'bueno') { l2 = cs.filter(c => c.d === l || !q.min).filter(c => c.d === l).sort((a, b) => (P.batalla?.a === b ? 9 : 0) - (P.batalla?.a === a ? 9 : 0) || (P.batalla?.de === b ? 9 : 0) - (P.batalla?.de === a ? 9 : 0) || (a.g - b.g) || vale(P, b) - vale(P, a)); if (l2.length < q.min) l2 = cs; }
      else if (q.p === 'arriba') return cs.filter(c => P.dat(c)[2] >= 2).sort((a, b) => peor(P, b) - peor(P, a)).slice(0, q.max).map(c => c.u); else l2 = [...cs].sort((a, b) => peor(P, b) - peor(P, a)); return l2.slice(0, q.max).map(c => c.u);
    } default: return true;
  }
}
