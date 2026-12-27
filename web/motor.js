// Reglas del juego para la zona de combate. No sabe nada de pantallas ni de red: pregunta a cada jugador con una función y avisa cuando algo cambia.
// Los efectos vienen ya traducidos en datos/efectos.json: [nombre, atributos, palabras clave, habilidades, hay parte a mano]
export const MIL = n => (n * 1000).toLocaleString('es-ES', { useGrouping: 'always' });
class Fin extends Error {}
const azar = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
export const barajar = l => { for (let i = l.length - 1; i > 0; i--) { const j = azar(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const norma = t => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export class Partida {
  // mazos: [{ nombre, l, c: [[número, copias]] }] · jug: [función(petición) -> respuesta] · alCambiar: tras cada cambio
  constructor({ D, EF, mazos, jug, alCambiar = () => {}, max = 0 }) {
    Object.assign(this, { D, EF, jug, alCambiar, max }); this.sig = 1; this.prof = 0; this.log = []; this.nlog = 0; this.turno = 0; this.activo = 0; this.batalla = null; this.fin = null; this.alFin = []; this.aire = new Set(); this.fase = ''; this.cartas = new Map();
    this.j = mazos.map((m, i) => { const r = EF[m.l]?.[3].find(a => a.donMax)?.donMax || 10; return { nombre: m.nombre, lider: this.nueva(m.l, i), mazo: barajar(m.c.flatMap(([n, k]) => Array.from({ length: k }, () => this.nueva(n, i)))), mano: [], vida: [], campo: [], esc: null, basura: [], donA: 0, donG: 0, donMazo: r, no: {} }; });
  }
  nueva(n, d) { const c = { u: this.sig++, n, d, g: 0, don: 0, t: 0, mods: [], us: {}, v: 0 }; this.cartas.set(c.u, c); return c; }
  /* ---------- Datos de una carta ---------- */
  dat(c) { return this.D.cartas[c.n] || ['', 'C', 0, 0, 0, [], [], '', 0]; } ef(c) { return this.EF[c.n] || [c.n, '', [], [], 1]; } nom(c) { return this.ef(c)[0]; }
  clase(c) { return this.dat(c)[1]; } nombres(c) { return [this.nom(c), ...this.ef(c)[3].flatMap(a => a.alias || [])]; }
  enMesa(l) { const p = this.j[l]; return [p.lider, ...p.campo, ...(p.esc ? [p.esc] : [])]; } mesa() { return [...this.enMesa(this.activo), ...this.enMesa(1 - this.activo)]; }
  sitio(c) { const p = this.j[c.d]; return p.lider === c ? 'lider' : p.esc === c ? 'esc' : ['campo', 'mano', 'vida', 'mazo', 'basura'].find(z => p[z].includes(c)) || ''; }
  negada(c) { return c.mods.some(m => m.k === 'negada'); }
  // Suma lo que dan los efectos continuos de la mesa a una carta: tipo 'poder', 'coste' o 'clave'
  // Qué habilidades continuas de una carta tocan cada cosa (se mira una sola vez por carta)
  fijas(n, tipo) { const k = n + tipo, m = this.memo ||= new Map(); let r = m.get(k); if (!r) { const tiene = l => l.some(o => o.o === tipo || o.o === 'si' && tiene(o.l)); m.set(k, r = (this.EF[n]?.[3] || []).filter(a => a.k[0] === 'cont' && tiene(a.l))); } return r; }
  cont(c, tipo) {
    if (this.prof > 1) return []; let hay = 0; for (const j of this.j) { if (this.fijas(j.lider.n, tipo).length || j.esc && this.fijas(j.esc.n, tipo).length) hay = 1; for (const x of j.campo) if (this.fijas(x.n, tipo).length) hay = 1; } if (!hay) return []; this.prof++; const r = [];
    try {
      for (const s of this.mesa()) if (!this.negada(s)) for (const a of this.fijas(s.n, tipo)) if (this.puede(s, a)) {
        const ver = l => { for (const o of l) { if (o.o === 'si') { if (this.cumple(o.c, s)) ver(o.l); } else if (o.o === tipo) { if (o.yo ? s === c : o.l.some(f => this.vale(c, f, s))) r.push(o.por ? { ...o, s: s.d } : o); } } }; ver(a.l);
      }
    } finally { this.prof--; } return r;
  }
  poderBase(c) { let b = this.dat(c)[3]; for (const o of this.cont(c, 'base')) b = o.n; for (const m of c.mods) if (m.b != null) b = m.b; return b; }
  counterDe(c) { let n = this.dat(c)[4]; for (const s of this.enMesa(c.d)) for (const a of this.ef(s)[3]) if (a.k[0] === 'counterDe' && this.vale(c, a.f, s)) n += a.n; return n; }
  // Algo ha pasado en la mesa: miran las cartas que reaccionan a ello
  async avisa(ev, c, l, x = {}) { for (const s of this.enMesa(l)) if (s !== c || ev === 'alKo') for (const [i, a] of this.ef(s)[3].entries()) if (a.k[0] === ev && (!a.f || c && this.vale(c, a.f, s)) && (!a.de || a.de === x.de)) await this.hace(s, a, i); }
  poder(c) { const b = c.mods.some(m => m.p0) ? 0 : this.poderBase(c); let p = b + (this.activo === c.d ? c.don : 0); for (const m of c.mods) p += m.p || 0; for (const o of this.cont(c, 'poder')) p += o.n * (o.por ? Math.floor(this.cuenta(o.por[0], o.s) / o.por[1]) : 1); return p; }
  coste(c) { let p = this.dat(c)[2]; for (const m of c.mods) p += m.c || 0; if (this.sitio(c) !== 'mano') for (const o of this.cont(c, 'coste')) p += o.n; return Math.max(0, p); }
  costeMano(c) { let p = this.dat(c)[2]; for (const a of this.ef(c)[3]) if (a.k[0] === 'mano' && this.cumple(a.si, c)) p += a.n; for (const s of this.enMesa(c.d)) if (!this.negada(s)) for (const a of this.ef(s)[3]) if (a.k[0] === 'manoDe' && this.puede(s, a) && this.cumple(a.si, s) && this.vale(c, a.f, s)) p += a.n; for (const m of this.j[c.d].no.rebaja || []) if (this.vale(c, m.f, c)) p += m.n; return Math.max(0, p); }
  claves(c) { const s = new Set(this.negada(c) ? [] : this.ef(c)[2]); for (const m of c.mods) if (m.k) s.add(m.k); for (const o of this.cont(c, 'clave')) s.add(o.k); return s; }
  tiene(c, k) { return this.claves(c).has(k); }
  /* ---------- Filtros y condiciones ---------- */
  vale(c, f, s) {
    if (!f) return true; const d = this.dat(c), z = d[1], yo = s?.d;
    if (f.alt) return (!f.q || (f.q === 'y') === (c.d === yo)) && f.alt.some(x => this.vale(c, { ...x, q: undefined }, s));
    if (f.q && (f.q === 'y') !== (c.d === yo)) return false; if (f.otro && c === s) return false;
    const ok = { C: 'C', L: 'L', S: 'S', E: 'E', LC: 'LC', CS: 'CS', LS: 'LS', X: 'LCSE' }[f.z] || 'LCSE'; if (!ok.includes(z)) return false; if (f.ln && z === 'L' && !this.llama(c, f.ln)) return false;
    if (f.nom && !this.llama(c, f.nom)) return false; if (f.no && this.llama(c, f.no)) return false; if (f.t && !this.esTipo(c, f.t) && !this.llama(c, f.t)) return false; if (f.ti && !this.esTipo(c, f.ti, true)) return false; if (f.t2 && !this.esTipo(c, f.t2)) return false; if (f.sk && this.tiene(c, f.sk)) return false;
    if (f.at && !f.at.split('|').some(x => this.ef(c)[1].includes(x))) return false; if (f.co && ![...f.co].some(x => d[0].includes(x))) return false; if (f.e && !!c.g !== (f.e === 'g')) return false;
    if (f.tr && !this.ef(c)[3].some(a => a.k.includes('trig'))) return false; if (f.kw && !this.tiene(c, f.kw)) return false; if (f.sinEf && (this.ef(c)[3].length || this.ef(c)[2].length)) return false;
    if (f.ca != null || f.ci != null || f.cd) { const k = f.cb ? d[2] : this.coste(c); if (f.ca != null && k > f.ca || f.ci != null && k < f.ci) return false; if (f.cd && k > this.cuenta(f.cd, yo)) return false; }
    if (f.pa != null || f.pi != null) { const k = f.pb || !this.sitio(c).match(/lider|campo/) ? d[3] : this.poder(c); if (f.pa != null && k > f.pa || f.pi != null && k < f.pi) return false; } return true;
  }
  llama(c, l) { const n = this.nombres(c).map(norma); return l.some(x => n.includes(norma(x))); }
  esTipo(c, l, parte) { const t = this.dat(c)[5].map(i => this.D.tipos[i]); return l.some(x => t.some(y => parte ? y.toLowerCase().includes(x.toLowerCase()) : norma(y) === norma(x))); }
  donDe(l) { const p = this.j[l]; return p.donA + p.donG + this.enMesa(l).reduce((s, c) => s + c.don, 0); }
  cuenta(k, yo) { const a = this.j[yo], b = this.j[1 - yo]; return { vidaY: () => a.vida.length, vidaR: () => b.vida.length, vidas: () => a.vida.length + b.vida.length, manoY: () => a.mano.length, manoR: () => b.mano.length, donY: () => this.donDe(yo), donR: () => this.donDe(1 - yo), basura: () => a.basura.length, basuraE: () => a.basura.filter(c => this.clase(c) === 'E').length, mazo: () => a.mazo.length, donG: () => a.donG, donA: () => a.donA, donDado: () => this.enMesa(yo).reduce((s, c) => s + c.don, 0) }[k](); }
  cumple(cs, s) {
    return !cs || cs.every(c => {
      const yo = s.d, L = this.j[yo].lider, en = v => (c.e == null || v === c.e) && (c.a == null || v <= c.a) && (c.i == null || v >= c.i);
      switch (c.k) {
        case 'liderT': return this.esTipo(L, c.v, true); case 'liderN': return this.llama(L, c.v) || this.esTipo(L, c.v); case 'liderA': return this.ef(L)[1].includes(c.v); case 'liderM': return this.dat(L)[0].length > 1;
        case 'donMenos': return this.donDe(yo) + (c.d || 0) <= this.donDe(1 - yo); case 'vidaMenos': return this.j[yo].vida.length < this.j[1 - yo].vida.length; case 'yoG': return !!s.g; case 'peleo': return s.peleo === this.turno; case 'don08': { const n = this.donDe(yo); return !n || n >= 8; } case 'turno2': return this.turno > 2; case 'yoN': return s.t === this.turno; case 'yoP': return this.poder(s) >= c.i;
        case 'hay': return en([0, 1].flatMap(l => this.enMesa(l)).filter(x => this.vale(x, c.f, s)).length); case 'solo': return this.j[yo].campo.every(x => this.vale(x, { ...c.f, n: 0 }, s)); case 'don10': return this.donDe(yo) === 10 || this.donDe(1 - yo) === 10; case 'cero': return (c.q ? [1 - yo] : [0, 1]).flatMap(l => this.j[l].campo).some(x => { const k = this.coste(x); return !k || k >= c.i; });
        default: return en(this.cuenta(c.k, yo));
      }
    });
  }
  // ¿Se dan ahora las condiciones de la etiqueta? (DON!! xN, tu turno…)
  puede(c, a) { return c.don >= (a.don || 0) && (a.tu == null || (this.activo === c.d) === !!a.tu); }
  /* ---------- Conversación con los jugadores ---------- */
  di(t, l = this.activo) { this.log.push([++this.nlog, l, t]); if (this.log.length > 80) this.log.shift(); }
  async cambia() { await this.alCambiar(this); }
  acaba(gana, porque) { this.fin = { gana, porque }; throw new Fin(); }
  // Pregunta hasta tener una respuesta válida. En cualquier pregunta se puede aplicar algo a mano o rendirse
  async pide(l, pet, valida = () => true) {
    for (let i = 0; i < 400; i++) { const p = typeof pet === 'function' ? pet() : pet; this.espera = l; await this.cambia(); const r = await this.jug[l](p); this.espera = null; if (r?.rendirse) this.acaba(1 - l, 'rendido'); if (r?.mano) { await this.aMano(l, r.mano); continue; } if (valida(r, p)) return r; }
    this.acaba(1 - l, 'error');
  }
  async elige(l, cs, { texto, min = 0, max = 1, p = 'malo', de = null, ver = false, orden = false } = {}) {
    min = Math.min(min, cs.length); max = Math.min(max, cs.length); if (!max) return []; const ok = new Set(cs.map(c => c.u));
    const r = await this.pide(l, { k: 'elegir', texto, min, max, p, de: de?.u, ops: [...ok], ...(orden && { orden: 1 }), ...(ver && { cartas: (Array.isArray(ver) ? ver : cs).map(c => ({ u: c.u, n: c.n })) }) }, x => Array.isArray(x) && x.length >= min && x.length <= max && new Set(x).size === x.length && x.every(u => ok.has(u)));
    return r.map(u => this.cartas.get(u));
  }
  si(l, texto, de, x = {}) { return this.pide(l, { k: 'si', texto, de: de?.u, ...x }, r => typeof r === 'boolean'); }
  /* ---------- Movimientos ---------- */
  saca(c) { const p = this.j[c.d], z = this.sitio(c); if (z === 'esc') p.esc = null; else if (z && z !== 'lider') p[z].splice(p[z].indexOf(c), 1); if (z === 'campo' || z === 'esc') p.donG += c.don; c.don = 0; c.g = 0; c.mods = []; c.us = {}; c.v = 0; return z; }
  pon(c, z, arriba) { this.saca(c); const l = this.j[c.d][z]; arriba ? l.unshift(c) : l.push(c); }
  roba(l, n = 1) { const p = this.j[l]; for (let i = 0; i < n; i++) { if (!p.mazo.length) this.acaba(1 - l, 'mazo'); p.mano.push(p.mazo.shift()); } if (!p.mazo.length) this.acaba(1 - l, 'mazo'); }
  muele(l, n) { const p = this.j[l]; for (let i = 0; i < n && p.mazo.length; i++) this.pon(p.mazo[0], 'basura'); if (!p.mazo.length) this.acaba(1 - l, 'mazo'); }
  // Quita DON!! de la mesa: primero los girados, luego los activos y al final los que llevan las cartas
  quitaDon(l, n) { const p = this.j[l]; for (; n > 0; n--) { if (p.donG) p.donG--; else if (p.donA) p.donA--; else { const c = this.enMesa(l).find(x => x.don); if (!c) return; c.don--; } p.donMazo++; } }
  masDon(l, n, g) { const p = this.j[l], k = Math.min(n, p.donMazo); p.donMazo -= k; p[g ? 'donG' : 'donA'] += k; return k; }
  mod(c, m, d, q) { c.mods.push({ ...m, d, q }); }
  limpia(f) { for (const c of this.cartas.values()) if (c.mods.length) c.mods = c.mods.filter(m => !f(m)); }
  /* ---------- Salir de la mesa ---------- */
  async salva(c, tipo) {
    for (const s of [c, ...this.enMesa(c.d).filter(x => x !== c)]) if (!this.negada(s)) for (const [i, a] of this.ef(s)[3].entries()) {
      if (a.k[0] !== 'salvar' || (a.s && a.s !== tipo) || (s === c ? a.f : !a.f || !this.vale(c, a.f, s)) || !this.puede(s, a) || (a.una && s.us[i] === this.turno) || !this.pagable(a.c, s, c)) continue;
      if (await this.si(c.d, `¿Salvar a ${this.nom(c)}? ${dilo(a.c)}`, s, { p: 'salvar', c: a.c, v: this.coste(c) })) { if (a.una) s.us[i] = this.turno; if (await this.paga(a.c, s)) { this.di(`salva a ${this.nom(c)}`, c.d); return true; } }
    } return false;
  }
  async ko(c, tipo, por) { // tipo: 'b' en batalla, 'e' por un efecto
    if (this.sitio(c) !== 'campo' && this.sitio(c) !== 'esc') return false; const k = this.claves(c);
    if (k.has('noko') || k.has(tipo === 'b' ? 'nokoB' : 'nokoE') || tipo === 'b' && por && ((this.ef(por)[1] && k.has('nokoA' + this.ef(por)[1])) || k.has('nokoL') && this.clase(por) === 'L') || tipo === 'e' && por?.d !== c.d && k.has('nofuera')) { this.di(`${this.nom(c)} no puede ser derrotado`, c.d); return false; }
    if (await this.salva(c, tipo)) return false; const don = c.don, neg = this.negada(c); this.pon(c, 'basura'); this.di(`${this.nom(c)} es derrotado`, c.d); await this.cambia();
    if (!neg) { c.don = don; await this.lanza(c, 'ko'); c.don = 0; } await this.avisa('alKo', c, c.d); return true;
  }
  async fuera(c, z, por, arriba) { if (por && por.d !== c.d) { if (this.tiene(c, 'nofuera')) { this.di(`${this.nom(c)} no puede salir de la mesa`, c.d); return false; } if (await this.salva(c, 'e')) return false; } if (!['campo', 'esc'].includes(this.sitio(c))) return false; this.pon(c, z, arriba); this.di(`${this.nom(c)} ${z === 'mano' ? 'vuelve a la mano' : z === 'mazo' ? 'va al fondo del mazo' : z === 'vida' ? 'va a las vidas' : 'va al descarte'}`, c.d); return true; }
  /* ---------- Jugar cartas ---------- */
  async baja(c, { g = 0 } = {}) { // pone en mesa un personaje o escenario, sin cobrar
    const de = this.sitio(c);    const p = this.j[c.d]; if (this.clase(c) === 'S') { if (p.esc) this.pon(p.esc, 'basura'); this.saca(c); p.esc = c; } else {
      if (p.campo.length >= 5) { const [x] = await this.elige(c.d, p.campo, { texto: 'Tienes 5 personajes: elige cuál descartas', min: 1, p: 'coste', de: c }); this.pon(x, 'basura'); this.di(`descarta a ${this.nom(x)}`, c.d); } this.saca(c); p.campo.push(c);
    }
    c.g = g ? 1 : 0; c.t = this.turno; await this.cambia(); if (!this.ef(p.lider)[3].some(a => a.sinEntrada) && !(p.sinEnt >= this.turno)) await this.lanza(c, 'jugar'); if (this.clase(c) === 'C') await this.avisa('alBajar', c, c.d, { de });
  }
  async juega(c) { const p = this.j[c.d], k = this.costeMano(c); p.donA -= k; p.donG += k; if (p.no.rebaja) p.no.rebaja = p.no.rebaja.filter(m => !this.vale(c, m.f, c)); this.di(`juega ${this.nom(c)}${k ? ` (${k} DON!!)` : ''}`, c.d); if (this.clase(c) === 'E') { this.saca(c); this.aire.add(c); await this.cambia(); await this.lanza(c, 'main', { limbo: 1 }); if (!this.sitio(c)) this.pon(c, 'basura'); this.aire.delete(c); await this.avisa('alEvento', c, c.d); await this.avisa('alEventoR', c, 1 - c.d); } else await this.baja(c); }
  jugable(c, evento = 'main') { const p = this.j[c.d], z = this.clase(c); if (this.costeMano(c) > p.donA) return false; if (z === 'C') { const n = p.no.nojugar; return !(n && this.dat(c)[2] >= (n.ci || 0)); } return z === 'S' || this.ef(c)[3].some(a => a.k.includes(evento) && this.cumple(a.si, c)) && z === 'E'; }
  /* ---------- Habilidades ---------- */
  async lanza(c, k, x = {}) { for (const [i, a] of this.ef(c)[3].entries()) if (a.k.includes(k)) await this.hace(c, a, i, x); }
  disponible(c, a, i) { return !this.negada(c) && this.puede(c, a) && !(a.una && c.us[a.una === 'a' ? 'a' : i] === this.turno) && this.cumple(a.si, c) && (!a.c || this.pagable(a.c, c)); }
  async hace(c, a, i, x = {}) {
    if (!this.disponible(c, a, i)) return false; const l = c.d, vacio = !a.l.length, hum = !this.jug[l].ia; if (a.m && vacio && !hum) return false;
    if ((a.c || (x.pregunta && !vacio)) && !x.ya && !(await this.si(l, `¿Usar el efecto de ${this.nom(c)}? ${dilo(a.c)}${vacio ? '' : (a.c ? ' → ' : '') + dilo(a.l)}`, c, { p: 'efecto', c: a.c, l: a.l }))) return false;
    if (a.una) c.us[a.una === 'a' ? 'a' : i] = this.turno; if (a.c && !(await this.paga(a.c, c))) return false; if (a.c || a.k[0] === 'act') this.di(`usa el efecto de ${this.nom(c)}`, l);
    const ctx = { c, hecho: true, limbo: x.limbo }; await this.ops(a.l, ctx); if (a.m && hum) await this.pide(l, { k: 'mano', texto: `${vacio ? 'Este efecto' : 'Una parte de este efecto'} se aplica a mano. Lee la carta y usa «A mano».`, de: c.u, n: c.n }, r => r === true); await this.cambia(); return true;
  }
  /* ---------- Costes ---------- */
  pagable(cs, c, quien) {
    const p = this.j[c.d], m = p.mano.filter(x => x !== c);
    return cs.every(k => { switch (k.o) {
      case 'donMenos': return this.donDe(c.d) >= k.n; case 'girarDon': return p.donA >= k.n; case 'girarme': return !c.g && !this.tiene(c, 'nogira'); case 'descartarme': case 'volverme': case 'fondome': return /campo|esc/.test(this.sitio(c)); case 'vidaMano': return p.vida.length >= k.n && !p.no.noVida; case 'vidaFuera': return p.vida.length >= k.n; case 'vidaGirar': return p.vida.filter(x => !!x.v !== !!k.v).length >= k.n; case 'moler': return p.mazo.length > k.n;
      case 'descartar': case 'ensenar': return m.filter(x => this.vale(x, k.f, c)).length >= k.f.n; case 'basuraFondo': return p.basura.filter(x => this.vale(x, k.f, c)).length >= k.f.n; case 'donDarA': return p.donA >= k.n && this.enMesa(c.d).some(x => this.vale(x, k.f, c)); case 'donRival': return this.j[1 - c.d].donG >= k.n && this.enMesa(1 - c.d).some(x => this.vale(x, k.f, c));
      case 'girarC': return this.enMesa(c.d).filter(x => !x.g && this.vale(x, k.f, c)).length >= k.f.n; case 'volverC': case 'koC': case 'tirarC': case 'fondoC': return this.enMesa(c.d).filter(x => x !== p.lider && x !== quien && this.vale(x, k.f, c)).length >= k.f.n; default: return true; } });
  }
  async paga(cs, c) {
    const l = c.d, p = this.j[l];
    for (const k of cs) { const de = (z, t, f = k.f) => this.elige(l, z.filter(x => x !== c && this.vale(x, f, c)), { texto: t, min: f.n, max: f.n, p: 'coste', de: c, ver: z === p.basura }), mesa = t => this.elige(l, this.enMesa(l).filter(x => (k.o === 'girarC' ? !x.g : x !== p.lider) && this.vale(x, k.f, c)), { texto: t, min: k.f.n, max: k.f.n, p: 'coste', de: c });
      switch (k.o) {
        case 'donMenos': this.quitaDon(l, k.n); break; case 'girarDon': p.donA -= k.n; p.donG += k.n; break; case 'girarme': c.g = 1; break; case 'descartarme': this.pon(c, 'basura'); break; case 'volverme': this.pon(c, 'mano'); break; case 'fondome': this.pon(c, 'mazo'); break; case 'moler': this.muele(l, k.n); break; case 'poderLider': this.mod(p.lider, { p: k.n }, 't', l); break;
        case 'vidaMano': for (let i = 0; i < k.n; i++) { const ab = k.b && p.vida.length > 1 && await this.pide(l, { k: 'opcion', texto: '¿Qué vida coges?', ops: ['La de arriba', 'La de abajo'], de: c.u }, r => r === 0 || r === 1); this.pon(p.vida[ab ? p.vida.length - 1 : 0], 'mano'); }; break;
        case 'vidaFuera': for (let i = 0; i < k.n; i++) this.pon(p.vida[0], 'basura'); break; case 'vidaGirar': p.vida.filter(x => !!x.v !== !!k.v).slice(0, k.n).forEach(x => { x.v = k.v; }); break;
        case 'descartar': for (const x of await de(p.mano, `Elige ${k.f.n > 1 ? `${k.f.n} cartas` : 'una carta'} de tu mano para descartar`)) this.pon(x, 'basura'); break; case 'ensenar': { const x = await de(p.mano, 'Elige qué enseñas de tu mano'); this.di(`enseña ${x.map(y => this.nom(y)).join(', ')}`, l); break; } case 'basuraFondo': for (const x of await de(p.basura, `Elige ${k.f.n} de tu descarte para el fondo del mazo`)) this.pon(x, 'mazo'); break;
        case 'girarC': for (const x of await mesa('Elige qué giras')) x.g = 1; break; case 'volverC': for (const x of await mesa('Elige cuál vuelve a tu mano')) this.pon(x, 'mano'); break; case 'fondoC': for (const x of await mesa('Elige cuál va al fondo del mazo')) this.pon(x, 'mazo'); break; case 'tirarC': for (const x of await mesa('Elige cuál descartas de la mesa')) this.pon(x, 'basura'); break; case 'koC': for (const x of await mesa('Elige cuál derrotas de los tuyos')) await this.ko(x, 'c', c); break;
        case 'donDarA': { const [x] = await this.elige(l, this.enMesa(l).filter(y => this.vale(y, k.f, c)), { texto: 'Elige a quién das el DON!!', min: 1, p: 'bueno', de: c }); p.donA -= k.n; x.don += k.n; break; } case 'donRival': await this.op(k, { c }); break;
      } } await this.cambia(); return true;
  }
  /* ---------- Efectos ---------- */
  async ops(l, x) { for (const o of l) { if (o.o === 'si') { if (this.cumple(o.c, x.c)) await this.ops(o.l, x); } else if (o.o === 'hecho') { if (x.hecho) await this.ops(o.l, x); } else x.hecho = await this.op(o, x) !== false; await this.cambia(); } }
  // Elige objetivos de la mesa. Sin «hasta» y con todos, no pregunta
  async blancos(o, x, texto, p, cual = () => true) {
    if (o.yo) return ['campo', 'lider', 'esc'].includes(this.sitio(x.c)) ? [x.c] : []; const r = [], l = x.rival ? 1 - x.c.d : x.c.d;
    for (const f of o.l) { const cs = [0, 1].flatMap(i => this.enMesa(i)).filter(c => this.vale(c, f, x.c) && cual(c) && !r.includes(c)); if (f.n >= 99 && !f.h) r.push(...cs); else r.push(...await this.elige(l, cs, { texto: `${this.nom(x.c)}: ${texto}`, min: f.h ? 0 : f.n, max: f.n, p, de: x.c })); } return r;
  }
  async op(o, x) {
    const c = x.c, l = c.d, p = this.j[l], R = this.j[1 - l], nm = this.nom(c); let r;
    switch (o.o) {
      case 'robar': this.roba(l, o.n); this.di(`roba ${o.n}`, l); return true;
      case 'descartar': { if (o.si && !(await this.si(l, `${nm}: ¿descartar ${o.n} de tu mano?`, c, { p: 'descartar' }))) return false; r = await this.elige(l, p.mano.filter(y => this.vale(y, o.f, c)), { texto: `${nm}: elige ${o.n > 1 ? `${o.n} cartas` : 'una carta'} para descartar`, min: o.h ? 0 : o.n, max: o.n, p: 'coste', de: c }); r.forEach(y => this.pon(y, 'basura')); if (r.length) this.di(`descarta ${r.map(y => this.nom(y)).join(', ')}`, l); return r.length > 0; }
      case 'manoFondo': r = await this.elige(l, p.mano, { texto: `Elige ${o.n} de tu mano para el fondo del mazo`, min: o.n, max: o.n, p: 'coste', de: c }); r.forEach(y => this.pon(y, 'mazo')); return r.length > 0;
      case 'rivalDescarta': case 'rivalFondo': r = await this.elige(1 - l, R.mano, { texto: `${nm} del rival: elige ${o.n} de tu mano para ${o.o === 'rivalFondo' ? 'el fondo del mazo' : 'descartar'}`, min: o.n, max: o.n, p: 'coste', de: c }); r.forEach(y => this.pon(y, o.o === 'rivalFondo' ? 'mazo' : 'basura')); return r.length > 0;
      case 'rivalAzar': for (let i = 0; i < o.n && R.mano.length; i++) { const y = R.mano[azar(R.mano.length)]; this.pon(y, 'basura'); this.di(`pierde ${this.nom(y)} de la mano`, 1 - l); } return true; case 'rivalDon': this.quitaDon(1 - l, o.n); this.di(`devuelve ${o.n} DON!!`, 1 - l); return true;
      case 'ko': case 'tirar': r = await this.blancos(o, x, 'elige a quién derrotas', 'malo', y => this.sitio(y) !== 'lider'); { let n = 0; for (const y of r) n += o.o === 'ko' ? await this.ko(y, 'e', c) : await this.fuera(y, 'basura', c); return n > 0; }
      case 'volver': case 'fondo': case 'aVida': r = await this.blancos(o, x, { volver: 'elige quién vuelve a la mano', fondo: 'elige quién va al fondo del mazo', aVida: 'elige quién va a las vidas' }[o.o], 'malo', y => this.sitio(y) !== 'lider'); { let n = 0; for (const y of r) n += await this.fuera(y, { volver: 'mano', fondo: 'mazo', aVida: 'vida' }[o.o], c, o.o === 'aVida'); return n > 0; }
      case 'girar': r = await this.blancos(o, x, 'elige a quién giras', 'malo', y => !y.g && !this.tiene(y, 'nogira')); r.forEach(y => { y.g = 1; this.di(`gira a ${this.nom(y)}`, l); }); return r.length > 0; case 'girarme': c.g = 1; return true; case 'girarDonR': { const q = o.q === 'r' ? R : p, k = Math.min(o.n, q.donA); q.donA -= k; q.donG += k; return k > 0; }
      case 'enderezar': r = await this.blancos(o, x, 'elige a quién activas', 'bueno', y => y.g); r.forEach(y => { y.g = 0; this.di(`activa a ${this.nom(y)}`, l); }); return r.length > 0; case 'activarme': c.g = 0; return true;
      case 'donActivo': if (o.fin) { this.alFin.push([l, o.n]); return true; } r = Math.min(o.n, p.donG); p.donG -= r; p.donA += r; return r > 0; case 'donMas': r = this.masDon(l, o.n, o.g); if (r) this.di(`añade ${r} DON!!`, l); return r > 0;
      case 'donDar': { const k = Math.min(o.n, p.donG); if (!k) return false; const [y] = o.yo ? [c] : await this.elige(l, this.enMesa(l).filter(z => this.vale(z, o.f, c)), { texto: `${nm}: elige a quién das ${k} DON!!`, p: 'bueno', de: c }); if (!y) return false; p.donG -= k; y.don += k; this.di(`da ${k} DON!! a ${this.nom(y)}`, l); return true; }
      case 'donRival': { const k = Math.min(o.n, R.donG); if (!k) return false; const [y] = await this.elige(l, this.enMesa(1 - l).filter(z => this.vale(z, o.f, c)), { texto: `${nm}: elige qué carta del rival recibe el DON!!`, p: 'coste', de: c, min: o.f.h ? 0 : 1 }); if (!y) return false; R.donG -= k; y.don += k; return true; }
      case 'vidaMas': for (let i = 0; i < o.n && p.mazo.length; i++) this.pon(p.mazo[0], 'vida', true); this.di(`añade ${o.n} a sus vidas`, l); if (!p.mazo.length) this.acaba(1 - l, 'mazo'); return true;
      case 'vidaMano': { const q = o.q === 'r' ? R : p; if (!q.vida.length || q === p && p.no.noVida) return false; if (o.h && q === p && !(await this.si(l, `${nm}: ¿coger ${o.n} de tus vidas?`, c, { p: 'vida' }))) return false; for (let i = 0; i < o.n && q.vida.length; i++) this.pon(q.vida[0], 'mano'); return true; }
      case 'vidaFuera': { const q = o.q === 'r' ? R : p; if (!q.vida.length) return false; for (let i = 0; i < o.n && q.vida.length; i++) { this.di(`pierde una vida: ${this.nom(q.vida[0])}`, o.q === 'r' ? 1 - l : l); this.pon(q.vida[0], 'basura'); } return true; } case 'vidaHasta': while (p.vida.length > o.n) this.pon(p.vida[0], 'basura'); return true;
      case 'vidaGirar': p.vida.filter(y => !!y.v !== !!o.v).slice(0, o.n).forEach(y => { y.v = o.v; }); return true; case 'manoVida': r = await this.elige(l, p.mano.filter(y => this.vale(y, o.f, c)), { texto: 'Elige qué pones en tus vidas', max: o.f.n, p: 'coste', de: c }); r.forEach(y => this.pon(y, 'vida', true)); return r.length > 0;
      case 'ojearVida': { const qs = o.q === '*' ? [l, 1 - l] : [o.q === 'r' ? 1 - l : l], q = qs.length > 1 ? qs[await this.pide(l, { k: 'opcion', texto: '¿Qué vidas miras?', ops: ['Las mías', 'Las del rival'], de: c.u }, z => z === 0 || z === 1)] : qs[0], v = this.j[q].vida; if (!v.length) return false; const y = v[0]; if (await this.pide(l, { k: 'opcion', texto: `Es ${this.nom(y)}. ¿Dónde la dejas?`, ops: ['Arriba', 'Abajo'], de: c.u, cartas: [{ u: y.u, n: y.n }] }, z => z === 0 || z === 1)) { v.shift(); v.push(y); } return true; }
      case 'moler': this.muele(l, o.n); return true; case 'barajar': barajar(p.mazo); return true; case 'basuraMano': r = await this.elige(l, p.basura.filter(y => y !== c && this.vale(y, o.f, c)), { texto: `${nm}: elige qué recuperas del descarte`, max: o.f.n, min: o.f.h ? 0 : o.f.n, p: 'mejor', de: c, ver: true }); r.forEach(y => { this.pon(y, 'mano'); this.di(`recupera ${this.nom(y)}`, l); }); return r.length > 0;
      case 'yoMano': this.pon(c, 'mano'); return true; case 'yoJugar': if (this.clase(c) === 'E') return false; await this.baja(c, o); return true; case 'yoEfecto': await this.lanza(c, o.k, { limbo: x.limbo }); return true;
      case 'jugar': { const z = [...(o.de.includes('m') ? p.mano : []), ...(o.de.includes('b') ? p.basura : []), ...(o.de === 'd' ? p.mazo : [])].filter(y => y !== c && 'CS'.includes(this.clase(y)) && this.vale(y, o.f, c)); r = await this.elige(l, z, { texto: `${nm}: elige qué juegas gratis`, max: o.f.n, p: 'mejor', de: c, ver: o.de !== 'm' }); if (o.de === 'd') barajar(p.mazo); for (const y of r) { this.di(`juega ${this.nom(y)} gratis`, l); await this.baja(y, o); } return r.length > 0; }
      case 'mirar': { const v = p.mazo.slice(0, o.n); r = await this.elige(l, v.filter(y => (o.a !== 'j' || 'CS'.includes(this.clase(y))) && this.vale(y, o.f, c)), { texto: `${nm}: elige ${o.a === 'j' ? 'qué juegas' : o.a === 'v' ? 'qué pones en tus vidas' : 'qué te llevas a la mano'}`, max: o.f.n, min: 0, p: 'mejor', de: c, ver: v }); if (!r.length && !v.some(y => this.vale(y, o.f, c))) await this.pide(l, { k: 'ver', texto: `${nm}: ninguna de estas cartas sirve`, cartas: v.map(y => ({ u: y.u, n: y.n })) }, z => z === true); for (const y of r) if (o.a !== 'j') { this.pon(y, o.a === 'v' ? 'vida' : 'mano', o.a === 'v'); this.di(o.a === 'v' ? 'añade una vida' : `se lleva ${this.nom(y)}`, l); } for (const y of v) if (!r.includes(y)) this.pon(y, o.r === 'f' ? 'mazo' : 'basura'); if (o.a === 'j') for (const y of r) { this.di(`juega ${this.nom(y)} gratis`, l); await this.baja(y, o); } if (!p.mazo.length) this.acaba(1 - l, 'mazo'); return r.length > 0; }
      case 'ojear': { const v = p.mazo.slice(0, o.n); r = await this.elige(l, v, { texto: `${nm}: toca, en orden, las que quieres arriba. Las demás van al fondo`, max: v.length, p: 'arriba', de: c, ver: v, orden: true }); for (const y of v) if (!r.includes(y)) this.pon(y, 'mazo'); [...r].reverse().forEach(y => this.pon(y, 'mazo', true)); return true; }
      case 'revelar': { const y = p.mazo[0]; if (!y) return false; this.di(`revela ${this.nom(y)}`, l); await this.pide(l, { k: 'ver', texto: `${nm} revela esta carta`, cartas: [{ u: y.u, n: y.n }] }, z => z === true); const ok = this.vale(y, o.f, c); if (ok && o.j) { if (await this.si(l, `¿Jugar ${this.nom(y)}?`, c, { p: 'efecto' })) { await this.baja(y, o); return true; } } else if (ok) await this.ops(o.l, x); if (o.fo && p.mazo[0] === y) this.pon(y, 'mazo'); return ok; }
      case 'poder': r = await this.blancos(o, x, `elige quién ${o.n > 0 ? 'gana' : 'pierde'} ${MIL(Math.abs(o.n))} de poder`, o.n > 0 ? 'bueno' : 'malo'); r.forEach(y => { this.mod(y, { p: o.n }, o.d || 't', l); this.di(`${this.nom(y)} ${o.n > 0 ? '+' : '−'}${MIL(Math.abs(o.n))}`, y.d); }); return r.length > 0; case 'poder0': r = await this.blancos(o, x, 'elige quién se queda con 0 de poder', 'malo'); r.forEach(y => this.mod(y, { p0: 1 }, 't', l)); return r.length > 0;
      case 'coste': r = await this.blancos(o, x, `elige a quién le cambias el coste (${o.n > 0 ? '+' : '−'}${Math.abs(o.n)})`, o.n > 0 ? 'bueno' : 'malo'); r.forEach(y => this.mod(y, { c: o.n }, o.d || 't', l)); return r.length > 0;
      case 'clave': r = await this.blancos(o, x, `elige quién ${/^no|negada/.test(o.k) && !/^noko|nofuera/.test(o.k) ? 'queda afectado' : 'gana la habilidad'}`, /^(?:noataca|negada|nogira)$/.test(o.k) ? 'malo' : 'bueno'); r.forEach(y => this.mod(y, { k: o.k }, o.d || 't', l)); return r.length > 0; case 'dormir': r = await this.blancos(o, x, 'elige quién no se activará', 'malo'); r.forEach(y => { y.dormida = 1; }); return r.length > 0;
      case 'base': r = await this.blancos(o, x, `elige quién pasa a ${MIL(o.n)} de poder base`, 'bueno'); r.forEach(y => { this.mod(y, { b: o.n }, o.d || 't', l); }); return r.length > 0;
      case 'cambiaBase': r = await this.blancos({ l: [o.f] }, x, 'elige dos para cambiar su poder base', 'bueno'); if (r.length < 2) return false; { const [a, b] = r.map(y => this.poderBase(y)); this.mod(r[0], { b }, 't', l); this.mod(r[1], { b: a }, 't', l); } return true;
      case 'copiaPoder': r = await this.blancos({ l: [o.f] }, x, 'elige de quién copias el poder', 'mejor'); if (!r.length) return false; this.mod(c, { b: this.poder(r[0]) }, 't', l); return true;
      case 'donPoder': { if (!p.donA) return false; const n = await this.pide(l, { k: 'opcion', texto: `${nm}: ¿cuántos DON!! giras? Cada uno da +2.000`, ops: Array.from({ length: p.donA + 1 }, (_, i) => String(i)), de: c.u }, z => Number.isInteger(z) && z >= 0 && z <= p.donA); if (!n) return false; r = await this.blancos({ l: [o.f] }, x, 'elige quién gana el poder', 'bueno'); if (!r.length) return false; p.donA -= n; p.donG += n; this.mod(r[0], { p: 2 * n }, 'b', l); return true; }
      case 'manoHasta': p.no.manoHasta = o.n; return true; case 'sinEntrada': R.sinEnt = this.turno + 1; return true;
      case 'sinBloq': this.sinBloq = { l: 1 - l, p: o.p, d: o.d }; return true; case 'nojugar': p.no.nojugar = { ci: o.ci || 0 }; return true; case 'noVida': p.no.noVida = 1; return true; case 'turnoExtra': this.extra = l; return true; case 'rebaja': (p.no.rebaja ||= []).push({ f: o.f, n: o.n }); return true;
      case 'elige': case 'eligeR': { const q = o.o === 'eligeR' ? 1 - l : l, i = await this.pide(q, { k: 'opcion', texto: `${nm}: elige una opción`, ops: o.ops.map(y => dilo(y)), de: c.u }, z => Number.isInteger(z) && z >= 0 && z < o.ops.length); await this.ops(o.ops[i], x); return true; }
    } return false;
  }
  /* ---------- A mano: para lo que la mesa no sabe hacer sola ---------- */
  async aMano(l, m) {
    const p = this.j[l], c = m.u ? this.cartas.get(m.u) : null, z = c && this.sitio(c), mesa = /lider|campo|esc/.test(z || ''), mia = c && c.d === l, di = t => this.di(`(a mano) ${t}`, l), n = Math.max(1, Math.min(10, m.n | 0));
    switch (m.m) {
      case 'robar': this.roba(l, 1); di('roba 1'); break; case 'don+': this.masDon(l, 1, m.g); di('añade 1 DON!!'); break; case 'don-': this.quitaDon(l, 1); di('devuelve 1 DON!!'); break; case 'donA': if (p.donG) { p.donG--; p.donA++; di('activa 1 DON!!'); } break; case 'donG': if (p.donA) { p.donA--; p.donG++; di('gira 1 DON!!'); } break;
      case 'vida+': if (p.mazo.length > 1) { this.pon(p.mazo[0], 'vida', true); di('añade una vida'); } break; case 'vida-': if (p.vida.length) { this.pon(p.vida[0], 'mano'); di('coge una vida'); } break; case 'moler': this.muele(l, 1); di('descarta la carta de arriba del mazo'); break;
      case 'buscar': { const [y] = await this.elige(l, p.mazo, { texto: 'Busca una carta en tu mazo', p: 'mejor', ver: [...p.mazo].sort((a, b) => a.n < b.n ? -1 : 1) }); if (y) { this.pon(y, 'mano'); di(`busca ${this.nom(y)}`); } barajar(p.mazo); break; } case 'arriba': { const v = p.mazo.slice(0, n), y = await this.elige(l, v, { texto: 'Elige cuáles van a tu mano. Las demás van al fondo', max: v.length, ver: v, p: 'mejor' }); y.forEach(q => this.pon(q, 'mano')); v.filter(q => !y.includes(q)).forEach(q => this.pon(q, 'mazo')); di(`mira ${v.length} y se lleva ${y.length}`); break; }
      case 'poder': if (mesa) { this.mod(c, { p: m.n > 0 ? 1 : -1 }, 't', l); di(`${this.nom(c)} ${m.n > 0 ? '+' : '−'}1.000`); } break; case 'coste': if (mesa) { this.mod(c, { c: m.n > 0 ? 1 : -1 }, 't', l); di(`${this.nom(c)}: coste ${m.n > 0 ? '+' : '−'}1`); } break; case 'girar': if (mesa) { c.g = c.g ? 0 : 1; di(`${c.g ? 'gira' : 'activa'} a ${this.nom(c)}`); } break;
      case 'ko': if (/campo|esc/.test(z)) { di(`derrota a ${this.nom(c)}`); await this.ko(c, 'm'); } break; case 'volver': if (/campo|esc/.test(z) || mia && z === 'basura') { this.pon(c, 'mano'); di(`${this.nom(c)} a la mano`); } break; case 'fondo': if (/campo|esc/.test(z) || mia && /basura|mano/.test(z)) { this.pon(c, 'mazo'); di(z === 'mano' ? 'una carta de la mano al fondo del mazo' : `${this.nom(c)} al fondo del mazo`); } break;
      case 'descartar': if (mia && z === 'mano') { this.pon(c, 'basura'); di(`descarta ${this.nom(c)}`); } break; case 'gratis': if (mia && /mano|basura/.test(z) && 'CS'.includes(this.clase(c))) { di(`juega ${this.nom(c)}`); await this.baja(c); } break; case 'dar': if (mesa && mia && p.donG + p.donA) { p.donG ? p.donG-- : p.donA--; c.don++; di(`da 1 DON!! a ${this.nom(c)}`); } break;
    }
  }
  /* ---------- Batalla ---------- */
  objetivos(a) { if (a.g || this.tiene(a, 'noataca') || this.tiene(a, 'nogira')) return []; const nuevo = this.clase(a) === 'C' && a.t === this.turno, k = this.claves(a); if (this.turno <= 2 || nuevo && !k.has('prisa') && !k.has('prisaP')) return []; const R = this.j[1 - a.d], pr = R.campo.filter(c => c.g && this.tiene(c, 'provoca')); if (pr.length) return pr; return [...(nuevo && !k.has('prisa') ? [] : [R.lider]), ...R.campo.filter(c => (c.g || k.has('activos')) && !(k.has('noataca7') && this.dat(c)[2] <= 7))]; }
  async ataca(a, t) {
    const l = a.d, r = 1 - l, R = this.j[r], b = this.batalla = { de: a, a: t, paso: 'ataque' }; a.g = 1; if (this.clase(t) === 'C') a.peleo = this.turno; this.di(`${this.nom(a)} (${MIL(this.poder(a))}) ataca a ${this.nom(t)}`, l); await this.cambia();
    const sigue = () => /lider|campo/.test(this.sitio(a)) && /lider|campo/.test(this.sitio(b.a)), fin = async () => { this.batalla = null; if (this.sinBloq?.d === 'b') this.sinBloq = null; this.limpia(m => m.d === 'b'); await this.cambia(); };
    await this.lanza(a, 'atacar'); for (const c of this.enMesa(r)) if (sigue()) await this.lanza(c, 'rival', { pregunta: true }); if (!sigue()) return fin();
    // Bloqueo
    const bl = R.campo.filter(c => c !== b.a && !c.g && this.tiene(c, 'bloqueador') && !this.tiene(c, 'nogira') && !(this.sinBloq?.l === r && (this.sinBloq.p == null || this.poder(c) <= this.sinBloq.p))); b.paso = 'bloqueo';
    if (bl.length && !this.tiene(a, 'imbloqueable')) { const u = await this.pide(r, () => ({ k: 'bloquear', texto: '¿Bloqueas el ataque?', ops: bl.map(c => c.u), at: this.poder(a), df: this.poder(b.a), a: b.a.u }), x => x === null || bl.some(c => c.u === x)); if (u) { const c = this.cartas.get(u); c.g = 1; b.a = c; this.di(`${this.nom(c)} bloquea`, r); await this.cambia(); await this.lanza(c, 'bloq'); if (!sigue()) return fin(); } }
    // Counter
    b.paso = 'counter'; for (let i = 0; i < 60 && sigue(); i++) {
      const cs = R.mano.filter(c => this.counterDe(c) && this.clase(c) !== 'E' || this.clase(c) === 'E' && this.jugable(c, 'counter')); if (!cs.length && this.jug[r].ia) break;
      const u = await this.pide(r, () => ({ k: 'counter', texto: '¿Usas algún counter?', ops: cs.filter(c => R.mano.includes(c)).map(c => c.u), at: this.poder(a), df: this.poder(b.a), a: b.a.u, doble: this.tiene(a, 'doble') }), (x, p) => x === null || p.ops.includes(x)); if (u === null) break; const c = this.cartas.get(u);
      if (this.clase(c) === 'E') { const k = this.costeMano(c); R.donA -= k; R.donG += k; this.di(`usa el counter ${this.nom(c)}`, r); this.saca(c); this.aire.add(c); await this.lanza(c, 'counter', { limbo: 1 }); if (!this.sitio(c)) this.pon(c, 'basura'); this.aire.delete(c); } else { const n = this.counterDe(c); this.pon(c, 'basura'); this.mod(b.a, { p: n }, 'b', r); this.di(`counter +${MIL(n)} con ${this.nom(c)}`, r); } await this.cambia();
    }
    if (!sigue()) return fin(); const at = this.poder(a), df = this.poder(b.a), t2 = b.a; b.paso = 'daño'; await this.cambia();
    if (at < df) this.di(`el ataque falla (${MIL(at)} contra ${MIL(df)})`, l); else if (t2 === R.lider) await this.dano(r, this.tiene(a, 'doble') ? 2 : 1, this.tiene(a, 'destierro'), a); else await this.ko(t2, 'b', a); await fin();
  }
  async dano(l, n, destierro, por) {
    const p = this.j[l]; for (let i = 0; i < n; i++) { if (!p.vida.length) this.acaba(1 - l, 'vidas'); const c = p.vida[0];
      if (destierro) { this.pon(c, 'basura'); this.di(`pierde una vida desterrada: ${this.nom(c)}`, l); } else {
        const tr = this.ef(c)[3].some(a => a.k.includes('trig') && (a.l.length || !this.jug[l].ia)); this.di('pierde una vida', l); await this.avisa('alDano', null, l);
        if (tr && await this.si(l, `¡Trigger! ${this.nom(c)}: ${dilo(this.ef(c)[3].filter(a => a.k.includes('trig')).flatMap(a => [...(a.c || []), ...a.l])) || 'lee la carta'}. ¿Lo usas o te la quedas en la mano?`, c, { p: 'trigger', cartas: [{ u: c.u, n: c.n }], bot: ['Usar', 'A la mano'] })) { this.di(`usa el Trigger de ${this.nom(c)}`, l); this.saca(c); this.aire.add(c); await this.lanza(c, 'trig', { limbo: 1 }); if (!this.sitio(c)) this.pon(c, 'basura'); this.aire.delete(c); } else this.pon(c, 'mano');
      } await this.cambia(); if (por && this.sitio(por)) await this.lanza(por, 'dano', { pregunta: true }); }
  }
  /* ---------- Turnos ---------- */
  acciones(l) {
    const p = this.j[l]; const act = this.enMesa(l).flatMap(c => this.ef(c)[3].flatMap((a, i) => a.k.includes('act') && (a.l.length || !this.jug[l].ia) && this.disponible(c, a, i) ? [[c.u, i, `${dilo(a.c)}${a.c && a.l.length ? ' → ' : ''}${dilo(a.l)}` || 'Efecto a mano']] : []));
    return { k: 'turno', jugar: p.mano.filter(c => this.jugable(c)).map(c => c.u), act, atacar: Object.fromEntries([p.lider, ...p.campo].map(c => [c.u, this.objetivos(c).map(x => x.u)]).filter(x => x[1].length)), don: p.donA };
  }
  async juegaTurno() {
    const l = this.activo, p = this.j[l]; this.turno++; this.fase = 'refresco'; p.no = {}; this.limpia(m => m.d === 'i' && m.q === l);
    for (const c of this.enMesa(l)) { p.donA += c.don; c.don = 0; if (c.dormida) c.dormida = 0; else c.g = 0; } p.donA += p.donG; p.donG = 0; this.di(`Turno ${this.turno}: ${p.nombre}`, l); if (this.max && this.turno > this.max) this.acaba(this.j[0].vida.length >= this.j[1].vida.length ? 0 : 1, 'turnos');
    for (const c of this.enMesa(l)) await this.lanza(c, 'inicio', { pregunta: true }); if (this.turno > 1) this.roba(l, 1); this.masDon(l, this.turno === 1 ? 1 : 2); this.fase = 'principal'; await this.cambia();
    for (let i = 0; i < 500; i++) {
      const r = await this.pide(l, () => this.acciones(l), (x, a) => x && (x.t === 'fin' || x.t === 'jugar' && a.jugar.includes(x.u) || x.t === 'act' && a.act.some(y => y[0] === x.u && y[1] === x.i) || x.t === 'atacar' && a.atacar[x.u]?.includes(x.a) || x.t === 'don' && Number.isInteger(x.n) && x.n > 0 && x.n <= a.don && this.enMesa(l).some(c => c.u === x.u && this.clase(c) !== 'S'))); if (r.t === 'fin') break; const c = this.cartas.get(r.u);
      if (r.t === 'jugar') await this.juega(c); else if (r.t === 'don') { p.donA -= r.n; c.don += r.n; this.di(`da ${r.n} DON!! a ${this.nom(c)}`, l); } else if (r.t === 'atacar') await this.ataca(c, this.cartas.get(r.a)); else await this.hace(c, this.ef(c)[3][r.i], r.i, { ya: true });
    }
    this.fase = 'final'; if (p.no.manoHasta && p.mano.length > p.no.manoHasta) for (const y of await this.elige(l, p.mano, { texto: `Descarta hasta quedarte con ${p.no.manoHasta} cartas`, min: p.mano.length - p.no.manoHasta, max: p.mano.length - p.no.manoHasta, p: 'coste' })) this.pon(y, 'basura'); for (const c of this.enMesa(l)) await this.lanza(c, 'fin'); for (const c of this.enMesa(1 - l)) await this.lanza(c, 'finrival'); for (const [q, n] of this.alFin) { const k = Math.min(n, this.j[q].donG); this.j[q].donG -= k; this.j[q].donA += k; } this.alFin = [];
    this.limpia(m => m.d === 't' || m.d === 'b' || m.d === 'f' && m.q !== l); this.sinBloq = null; p.no = {}; if (this.extra === l) this.extra = null; else this.activo = 1 - l; await this.cambia();
  }
  async jugar() {
    try {
      const s = azar(2); this.di(`${this.j[s].nombre} gana el sorteo`, s); this.activo = await this.pide(s, { k: 'opcion', texto: 'Has ganado el sorteo. ¿Empiezas tú?', ops: ['Empezar yo', 'Que empiece el rival'], p: 'primero' }, r => r === 0 || r === 1) ? 1 - s : s;
      for (const l of [this.activo, 1 - this.activo]) for (const n of this.ef(this.j[l].lider)[3]) if (n.k[0] === 'inicioPartida') await this.ops(n.l, { c: this.j[l].lider });
      for (const l of [this.activo, 1 - this.activo]) { this.roba(l, 5); if (await this.pide(l, { k: 'mulligan', texto: '¿Cambias la mano? Solo se puede una vez' }, r => typeof r === 'boolean')) { const p = this.j[l]; p.mazo.push(...p.mano.splice(0)); barajar(p.mazo); this.roba(l, 5); this.di('cambia la mano', l); } }
      for (const p of this.j) for (let i = this.dat(p.lider)[2]; i > 0; i--) p.vida.push(p.mazo.shift()); for (;;) await this.juegaTurno();
    } catch (e) { if (!(e instanceof Fin)) { console.error(e); this.fin ||= { gana: null, porque: 'error' }; } } this.batalla = null; await this.cambia(); return this.fin;
  }
  /* ---------- Lo que ve cada jugador: la mano, el mazo y las vidas del otro no salen ---------- */
  vista(l) {
    const c1 = c => c && { u: c.u, n: c.n, g: c.g, don: c.don, p: 'LC'.includes(this.clase(c)) ? this.poder(c) : 0, c: this.coste(c), k: [...this.claves(c)], ...(c.t === this.turno && this.clase(c) === 'C' && { nv: 1 }) };
    const j = this.j.map((p, i) => ({ nombre: p.nombre, lider: c1(p.lider), campo: p.campo.map(c1), esc: c1(p.esc), mano: i === l ? p.mano.map(c => ({ u: c.u, n: c.n, c: this.costeMano(c) })) : p.mano.length, vida: p.vida.map(c => c.v ? { n: c.n } : 0), mazo: p.mazo.length, basura: p.basura.map(c => ({ u: c.u, n: c.n })), donA: p.donA, donG: p.donG, donMazo: p.donMazo }));
    return { yo: l, j, turno: this.turno, activo: this.activo, fase: this.fase, espera: this.espera, batalla: this.batalla && { de: this.batalla.de.u, a: this.batalla.a.u, paso: this.batalla.paso, at: this.poder(this.batalla.de), df: this.poder(this.batalla.a) }, limbo: [...this.aire].filter(c => !this.sitio(c)).map(c => ({ u: c.u, n: c.n })).at(-1) || null, log: this.log.slice(-40), fin: this.fin };
  }
}
/* ---------- Efectos en español, para que se entienda qué se pregunta ---------- */
const KW = { bloqueador: 'Blocker', prisa: 'Rush', prisaP: 'Rush contra personajes', doble: 'Double Attack', destierro: 'Banish', imbloqueable: 'Unblockable', noataca: 'no poder atacar', activos: 'poder atacar a personajes activos', noko: 'no poder ser derrotado', nokoB: 'no ser derrotado en batalla', nokoE: 'no ser derrotado por efectos', nofuera: 'no salir de la mesa por efectos', negada: 'no tener efecto', nogira: 'no poder girarse', provoca: 'obligar a que le ataquen' };
export const claveTxt = k => KW[k] || (k === 'noataca7' ? 'no poder atacar a personajes de coste 7 o menos' : '') || (/^nokoA/.test(k) ? 'no ser derrotado por ' + k.slice(5) : k);
const T = l => l.map(x => `«${x}»`).join(' o ');
export function dqn(f) {
  if (!f) return 'cartas'; if (f.alt) return f.alt.map((x, i) => i ? dqn({ ...x, n: 1, h: 0 }).replace(/^1 /, '') : dqn({ ...x, q: f.q })).join(' o '); const z = { C: ['personaje', 'personajes'], L: ['líder', 'líderes'], S: ['escenario', 'escenarios'], E: ['evento', 'eventos'], LC: ['líder o personaje', 'líderes o personajes'], CS: ['personaje o escenario', 'personajes o escenarios'], LS: ['líder o escenario', 'líderes o escenarios'], X: ['carta', 'cartas'], D: ['DON!!', 'DON!!'] }[f.z] || ['carta', 'cartas'], m = f.n > 1;
  const r = [f.n >= 99 ? 'todos:' : f.h ? `hasta ${f.n}` : f.n, z[m ? 1 : 0]]; if (f.nom) r.push(T(f.nom)); if (f.t || f.ti) r.push('de tipo ' + T(f.t || f.ti)); if (f.at) r.push(`de atributo ${f.at.replace('|', ' o ')}`); if (f.co) r.push([...f.co].map(x => ({ R: 'rojo', G: 'verde', B: 'azul', P: 'morado', K: 'negro', Y: 'amarillo' })[x]).join(' o ')); if (f.e) r.push(f.e === 'g' ? 'girado' : 'activo'); if (f.q === 'r') r.push('del rival');
  if (f.ca != null && f.ci == null) r.push(`de coste ${f.ca} o menos`); else if (f.ci != null) r.push(f.ca == null ? `de coste ${f.ci} o más` : f.ca === f.ci ? `de coste ${f.ca}` : `de coste ${f.ci} a ${f.ca}`); if (f.cd) r.push('con coste según ' + ({ donY: 'tus DON!!', donR: 'los DON!! del rival', vidaR: 'las vidas del rival', vidaY: 'tus vidas', vidas: 'las vidas de los dos' })[f.cd]); if (f.pa != null) r.push(`con ${MIL(f.pa)} de poder${f.pi === f.pa ? '' : ' o menos'}`); else if (f.pi != null) r.push(`con ${MIL(f.pi)} de poder o más`); if (f.tr) r.push('con Trigger'); if (f.no) r.push(`que no sea ${T(f.no)}`); return r.join(' ');
}
const tope = (c, x, y = x + 's') => c.e != null ? `${c.e} ${c.e === 1 ? x : y}` : c.a === 0 ? `0 ${y}` : c.a != null ? `${c.a} ${c.a === 1 ? x : y} o menos` : `${c.i} ${c.i === 1 ? x : y} o más`;
export function dicond(c) { const f = { vidaY: () => `tienes ${tope(c, 'vida')}`, vidaR: () => `el rival tiene ${tope(c, 'vida')}`, vidas: () => `entre los dos tenéis ${tope(c, 'vida')}`, manoY: () => `tienes ${tope(c, 'carta')} en la mano`, manoR: () => `el rival tiene ${tope(c, 'carta')} en la mano`, donY: () => `tienes ${tope(c, 'DON!!', 'DON!!')}`, donR: () => `el rival tiene ${tope(c, 'DON!!', 'DON!!')}`, donA: () => `tienes ${tope(c, 'DON!! activo', 'DON!! activos')}`, donG: () => `tienes ${tope(c, 'DON!! girado', 'DON!! girados')}`, donDado: () => `tienes ${tope(c, 'DON!! dado', 'DON!! dados')} a tus cartas`, basura: () => `tienes ${tope(c, 'carta')} en el descarte`, basuraE: () => `tienes ${tope(c, 'evento')} en el descarte`, mazo: () => `te quedan ${tope(c, 'carta')} en el mazo`, liderT: () => `tu líder es de tipo ${T(c.v)}`, liderN: () => `tu líder es ${T(c.v)}`, liderA: () => `tu líder es de atributo ${c.v}`, liderM: () => 'tu líder tiene varios colores', donMenos: () => c.d ? `tienes al menos ${c.d} DON!! menos que el rival` : 'no tienes más DON!! que el rival', vidaMenos: () => 'tienes menos vidas que el rival', yoG: () => 'esta carta está girada', yoN: () => 'la has jugado este turno', yoP: () => `esta carta tiene ${MIL(c.i)} de poder o más`, solo: () => `solo tienes personajes así: ${dqn({ ...c.f, n: 99 }).replace(/^todos: /, '')}`, don10: () => 'alguno de los dos tiene 10 DON!!', don08: () => 'tienes 0 DON!!, o 8 o más', turno2: () => 'no es tu primer turno', peleo: () => 'este líder ya ha luchado contra un personaje este turno', cero: () => `hay un personaje de coste 0, o de coste ${c.i} o más`,
  hay: () => { const g = { ...c.f }, r = g.q === 'r'; delete g.q; const q = c.a != null, n = q ? c.a + 1 : c.i || 1; return `${r ? 'el rival' : ''} ${c.f.q ? (r ? (q ? 'no tiene' : 'tiene') : q ? 'no tienes' : 'tienes') : q ? 'no hay' : 'hay'} ${dqn({ ...g, n, h: 0 })}${!q && n > 1 ? ' o más' : ''}`.trim(); } }[c.k]; return f ? f() : 'se cumple lo que dice la carta'; }
const L = o => (o.l || []).map(dqn).join(' y '), DUR = { t: ' este turno', b: ' esta batalla', i: ' hasta tu próximo turno', f: ' hasta el final del próximo turno rival' };
export function dilo(l) { return (l || []).map(o => { const n = o.n, d = DUR[o.d] || ''; return ({
  robar: () => `roba ${n}`, descartar: () => `descarta ${o.f ? dqn(o.f) : n} de tu mano`, manoFondo: () => `pon ${n} de tu mano al fondo del mazo`, rivalDescarta: () => `el rival descarta ${n}`, rivalFondo: () => `el rival pone ${n} de su mano al fondo`, rivalAzar: () => `el rival pierde ${n} de la mano`, rivalDon: () => `el rival devuelve ${n} DON!!`, ko: () => `derrota ${L(o)}`, tirar: () => `descarta ${L(o)}`, volver: () => `devuelve a la mano ${L(o)}`, fondo: () => `pon al fondo del mazo ${L(o)}`, aVida: () => `pon en las vidas ${L(o)}`, girar: () => `gira ${L(o)}`, girarme: () => 'gira esta carta', girarDonR: () => `gira ${n} DON!! del rival`, enderezar: () => `activa ${L(o)}`, activarme: () => 'activa esta carta', donActivo: () => `activa ${n > 9 ? 'todos tus' : `hasta ${n}`} DON!!${o.fin ? ' al final del turno' : ''}`, donMas: () => `añade ${n} DON!! ${o.g ? 'girado' : 'activo'}`, donDar: () => `da ${n} DON!! girado a ${o.yo ? 'esta carta' : dqn(o.f)}`, donRival: () => `da ${n} DON!! girado del rival a ${dqn(o.f)}`, donDarA: () => `da ${n} DON!! activo a ${dqn(o.f)}`,
  vidaMas: () => `añade ${n} a tus vidas`, vidaMano: () => `coge ${n} de ${o.q === 'r' ? 'las vidas del rival' : 'tus vidas'}`, vidaFuera: () => `descarta ${n} de ${o.q === 'r' ? 'las vidas del rival' : 'tus vidas'}`, vidaHasta: () => `quédate con ${n} vida`, vidaGirar: () => `pon ${n > 9 ? 'tus vidas' : `${n} vida`} boca ${o.v ? 'arriba' : 'abajo'}`, manoVida: () => 'pon una carta de la mano en tus vidas', ojearVida: () => 'mira una vida', moler: () => `descarta ${n} de tu mazo`, barajar: () => 'baraja', basuraMano: () => `recupera del descarte ${dqn(o.f)}`, basuraFondo: () => `pon ${dqn(o.f)} del descarte al fondo del mazo`, ensenar: () => `enseña ${dqn(o.f)} de tu mano`, yoMano: () => 'esta carta va a tu mano', yoJugar: () => 'juega esta carta', yoEfecto: () => 'usa el efecto de esta carta', jugar: () => `juega gratis ${dqn(o.f)} ${{ m: 'de tu mano', b: 'del descarte', d: 'del mazo', mb: 'de tu mano o descarte' }[o.de]}`, mirar: () => `mira ${n} cartas del mazo y ${o.a === 'j' ? 'juega' : 'quédate'} ${dqn(o.f)}`, ojear: () => `mira ${n} cartas del mazo y ordénalas`, revelar: () => 'revela la carta de arriba del mazo',
  poder: () => `${o.yo ? 'esta carta' : L(o)} ${n > 0 ? '+' : '−'}${MIL(Math.abs(n))}${o.por ? ` por cada ${o.por[1]} ${{ manoY: 'en tu mano', basuraE: 'eventos en tu descarte', basura: 'cartas en tu descarte' }[o.por[0]]}` : ''}${d}`, base: () => `${o.yo ? 'esta carta' : L(o)} pasa a ${MIL(n)} de poder base${d}`, cambiaBase: () => 'intercambia el poder base de dos personajes', copiaPoder: () => 'copia el poder de un personaje del rival', donPoder: () => 'gira DON!! para dar +2.000 por cada uno', manoHasta: () => `al final del turno, quédate con ${n} cartas en la mano`, sinEntrada: () => 'los personajes que juegue el rival no usarán su efecto [On Play] en su próximo turno', poder0: () => `deja a 0 el poder de ${L(o)}`, coste: () => `${o.yo ? 'esta carta' : L(o)} ${n > 0 ? '+' : '−'}${Math.abs(n)} de coste${d}`, clave: () => `${o.yo ? 'esta carta' : L(o)} gana ${claveTxt(o.k)}${d}`, dormir: () => `${o.yo ? 'esta carta' : L(o)} no se activará en el próximo refresco`, sinBloq: () => 'el rival no puede bloquear', nojugar: () => 'no podrás jugar personajes este turno', noVida: () => 'no podrás coger vidas este turno', turnoExtra: () => 'juega un turno extra', rebaja: () => `tu próxima carta cuesta ${Math.abs(n)} menos`, elige: () => 'elige una opción', eligeR: () => 'el rival elige', si: () => `si ${o.c.map(dicond).join(' y ')}, ${dilo(o.l)}`, hecho: () => `y si lo haces, ${dilo(o.l)}`,
  donMenos: () => `devuelve ${n} DON!!`, girarDon: () => `gira ${n} DON!!`, descartarme: () => 'descarta esta carta', volverme: () => 'devuelve esta carta a la mano', fondome: () => 'pon esta carta al fondo del mazo', poderLider: () => `tu líder ${MIL(n)} este turno`, girarC: () => `gira ${dqn(o.f)}`, volverC: () => `devuelve a tu mano ${dqn(o.f)}`, koC: () => `derrota ${dqn(o.f)} tuyo`, tirarC: () => `descarta ${dqn(o.f)} tuyo`, fondoC: () => `pon al fondo del mazo ${dqn(o.f)}`,
}[o.o] || (() => ''))(); }).filter(Boolean).join(', '); }
