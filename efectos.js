// Traduce el texto de cada carta (TCGplayer) a instrucciones para la mesa de combate -> web/datos/efectos.json
// Solo se guardan las instrucciones, no el texto. Lo que no se entiende queda marcado (m: 1) y se aplica a mano en la mesa.
// Se ejecuta después de actualizar.js, que deja .productos.json
import fs from 'node:fs';
const NUM = /^(?:OP|ST|EB|PRB)\d\d-\d{3}$|^P-\d{3}$/, COLOR = { red: 'R', green: 'G', blue: 'B', purple: 'P', black: 'K', yellow: 'Y' };
const TIEMPO = { 'on play': 'jugar', 'when attacking': 'atacar', 'on k.o.': 'ko', 'activate: main': 'act', main: 'main', counter: 'counter', trigger: 'trig', 'on block': 'bloq', "on your opponent's attack": 'rival', 'end of your turn': 'fin', "end of your opponent's turn": 'finrival' };
const CLAVE = { blocker: 'bloqueador', rush: 'prisa', 'rush: character': 'prisaP', 'double attack': 'doble', banish: 'destierro', unblockable: 'imbloqueable' };
export function limpiar(t) {
  return String(t || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(?:strong|em|b|i|p|span|u)[^>]*>/gi, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|[’‘]/g, "'").replace(/[“”]/g, '"').replace(/&\w+;/g, ' ')
    .replace(/[−–—]/g, '-').replace(/×/g, 'x').replace(/\r/g, '').replace(/Disclaimer:[\s\S]*/i, '').replace(/^.*(?:officially errata'd|number on the card you receive|main difference between|reprint of|Listing with Photo|"EN" on the right).*$/gim, '')
    .replace(/\((?!Slash|Strike|Ranged|Special|Wisdom|\d+\))[^()]*(?:\([^()]*\)[^()]*)*\)/g, ' ').replace(/\[Activate:\s*Main\]/gi, '[Activate: Main]').replace(/\[Rush:\s*Character\]/gi, '[Rush: Character]').replace(/\bDON!!\s+X/g, 'DON!! x').replace(/[ \t]+/g, ' ').replace(/([a-z,]) ?\n ?(?=[a-z])/g, '$1 ').replace(/‚Ä¢/g, '•').replace(/If your have/g, 'If you have').replace(/ 1ith /g, ' with ').replace(/from your rom your/g, 'from your').replace(/more-1000/g, 'more -1000').replace(/cost or (\d)/g, 'cost of $1').trim();
}
const dur = t => /during this turn/i.test(t) ? 't' : /during this battle/i.test(t) ? 'b' : /until the start of your next turn/i.test(t) ? 'i' : /until the end of your opponent's next (?:turn|End Phase)/i.test(t) ? 'f' : '';
const sinDur = t => t.replace(/,? ?(?:during this turn|during this battle|until the start of your next turn|until the end of your opponent's next (?:turn|End Phase))/gi, '').trim();
const lista = t => [...t.matchAll(/\{([^}]+)\}|\[([^\]]+)\]|"([^"]+)"/g)].map(m => (m[1] || m[2] || m[3]).trim());
const VARIAS = String.raw`(?:(?:\{[^}]+\}|\[[^\]]+\]|"[^"]+")(?:, or | or |, | and )?)+`;

/* ---------- Qué cartas: «up to 1 of your opponent's Characters with a cost of 4 or less» ---------- */
export function quien(t) {
  const u = quien1(t); if (u) return u; const p = t.split(/ or (?=up to|card|Character|Event|Stage|\[|\{|"|red |blue |green |black |purple |yellow )/i); if (p.length < 2) return null;
  const l = p.map(quien1); if (!l.every(Boolean)) return null; const a = l[0]; return { n: a.n, ...(a.h && { h: 1 }), ...(a.q && { q: a.q }), z: a.z === l[1].z ? a.z : 'X', alt: l };
}
function quien1(t) {
  let s = ' ' + t.trim().replace(/your Leader or (?:up to )?1 of your Characters?(?: cards)?/i, '1 of your Leader or Character cards').replace(/^your Leader and all of your Characters/i, 'all of your Leader or Character cards').replace(new RegExp(`^(up to 1 of your Leader) (with a type including ${VARIAS})or up to 1 of your Characters? with a type including ${VARIAS}`, 'i'), 'up to 1 of your Leader or Character cards $2') + ' '; const f = {};
  s = s.replace(new RegExp(` (of your|up to \\d+ of your) Characters? or (\\[[^\\]]+\\])(?= $)`, 'i'), (_, a, b) => { f.ln = lista(b); return ` ${a} Leader or Character cards`; }); const quita = (re, fn) => { let ok = 0; s = s.replace(re, (...m) => { ok = 1; fn(...m); return ' '; }); return ok; };
  quita(/ up to (?:a total of )?(\d+)/i, (_, n) => { f.n = +n; f.h = 1; }) || quita(/ (?:any number) of/i, () => { f.n = 99; f.h = 1; }) || quita(/ all(?: of)?(?= )/i, () => { f.n = 99; }) || quita(/ (?:a total of )?(\d+)(?= (?:of|or more of|card|Char|Event|Stage|Leader|DON|rested|active|red|green|blue|purple|black|yellow|\{|\[|"|type|\())/i, (_, n) => { f.n = +n; });
  quita(/ or more(?= of your| cards)/i, () => { f.mas = 1; });
  quita(/ (?:of )?your opponent's/i, () => { f.q = 'r'; }) || quita(/ (?:of )?your(?= )/i, () => { f.q = 'y'; });
  quita(/ other than this (?:Character|card|Leader|Stage)/i, () => { f.otro = 1; }); quita(new RegExp(` other than (${VARIAS})`, 'i'), (_, x) => { f.no = lista(x); }); quita(/ other(?= )/i, () => { f.otro = 1; });
  quita(/ (?:with a|and a|a) (base )?cost equal to or less than (?:the number of )?(DON!! cards on your field|DON!! cards on your opponent's field|your opponent's Life cards|your Life cards|(?:the )?total (?:number )?of (?:your and your opponent's|you and your opponent's) Life cards)/i, (_, b, x) => { if (b) f.cb = 1; f.cd = /DON.*opponent/.test(x) ? 'donR' : /DON/.test(x) ? 'donY' : /total/.test(x) ? 'vidas' : /opponent/.test(x) ? 'vidaR' : 'vidaY'; });
  quita(/ (?:with|and) (?:a |an )?(?:(base) |original )?cost of (\d+)( or less| or more| to (\d+))?/i, (_, b, n, o, m) => { if (b) f.cb = 1; if (!o) f.ci = f.ca = +n; else if (/less/.test(o)) f.ca = +n; else if (/more/.test(o)) f.ci = +n; else f.ci = +n, f.ca = +m; });
  quita(/ (?:with|and) (?:a )?(\d+) (base )?power( or less| or more)?/i, (_, n, b, o) => { if (b) f.pb = 1; n = n / 1000; if (!o) f.pi = f.pa = n; else if (/less/.test(o)) f.pa = n; else f.pi = n; }) || quita(/ (?:with|and) (?:a )?(base )?power of (\d+)( or less| or more)?/i, (_, b, n, o) => { if (b) f.pb = 1; n = n / 1000; if (!o) f.pi = f.pa = n; else if (/less/.test(o)) f.pa = n; else f.pi = n; });
  quita(/ (\d+) (base )?power or (less|more)(?= )/i, (_, n, b, o) => { if (b) f.pb = 1; f[o === 'less' ? 'pa' : 'pi'] = n / 1000; }); quita(/ (?:with|and) a \[Trigger\]/i, () => { f.tr = 1; }); quita(/ with (?:a|an) \[(Blocker|Rush|Double Attack)\]/i, (_, k) => { f.kw = CLAVE[k.toLowerCase()]; });
  quita(/ (?:with|and) the "?(Slash|Strike|Ranged|Wisdom|Special)"? or "?(Slash|Strike|Ranged|Wisdom|Special)"? attribute/i, (_, a, b) => { f.at = `${a}|${b}`; });
  quita(/ (?:with|and) the "?(Slash|Strike|Ranged|Wisdom|Special)"? attribute(?: and(?= (?:\d|a )))?/i, (_, a) => { f.at = a; }); quita(/ [(<"[]*(Slash|Strike|Ranged|Wisdom|Special)[)>"\]]* attribute/i, (_, a) => { f.at = a; }); quita(/ and without \[(Blocker)\]/i, () => { f.sk = 'bloqueador'; });
  quita(/ with both the (\{[^}]+\}|\[[^\]]+\]|"[^"]+") and (\{[^}]+\}|\[[^\]]+\]|"[^"]+") types/i, (_, a, b) => { f.t = lista(a); f.t2 = lista(b); });
  quita(new RegExp(` (?:with a )?type(?:s)? including (${VARIAS})`, 'i'), (_, x) => { f.ti = lista(x); }); quita(new RegExp(` (${VARIAS}) ?type`, 'i'), (_, x) => { f.t = lista(x); });
  quita(/ (red|green|blue|purple|black|yellow)(?: or (red|green|blue|purple|black|yellow))?(?= )/i, (_, a, b) => { f.co = COLOR[a.toLowerCase()] + (b ? COLOR[b.toLowerCase()] : ''); });
  quita(new RegExp(` (${VARIAS})(?= |$)`), (_, x) => { f.nom = lista(x); });
  quita(/ with no base effect/i, () => { f.sinEf = 1; }); quita(/ rested(?= )/i, () => { f.e = 'g'; }) || quita(/ active(?= )/i, () => { f.e = 'a'; });
  quita(/ Leaders?(?: cards?)? (?:or|and)(?: up to \d+| all)?(?: of your)?(?: opponent's)? Characters?(?: cards?)?/i, () => { f.z = 'LC'; }) || quita(/ Characters?(?: cards?)? or Leaders?(?: cards?)?/i, () => { f.z = 'LC'; }) || quita(/ Characters? or Stages?(?: cards?)?/i, () => { f.z = 'CS'; }) || quita(/ Leader or Stages?(?: cards?)?/i, () => { f.z = 'LS'; }) || quita(/ Characters?(?: cards?)?(?= )/i, () => { f.z = 'C'; }) || quita(/ Leaders?(?: cards?)?(?= )/i, () => { f.z = 'L'; }) || quita(/ Stages?(?: cards?)?(?= )/i, () => { f.z = 'S'; }) || quita(/ Events?(?: cards?)?(?= )/i, () => { f.z = 'E'; }) || quita(/ DON!! cards?/i, () => { f.z = 'D'; }) || quita(/ cards?(?= )/i, () => { f.z = 'X'; });
  if (!f.z && f.nom) f.z = 'X'; if (!f.z && (f.t || f.ti)) f.z = 'X'; if (!f.z) return null; f.n ??= 1;
  return /^[\s,]*(?:(?:of|the|a|an|cards?|type|with|and|your)[\s,]*)*$/i.test(s) ? f : null;
}
const manoDe = t => { const f = quien(t); if (f) delete f.q; return f; };

/* ---------- Condiciones: «If your Leader has the {X} type» ---------- */
function cond1(t) {
  t = t.trim().replace(/^and /, ''); let m; const cmp = x => /less|fewer/.test(x) ? 'a' : 'i';
  if (m = t.match(new RegExp(`^your Leader (?:has the|has a|is|has) (${VARIAS}) ?(type)?$`, 'i')) || t.match(new RegExp(`^your Leader's type includes (${VARIAS})()$`, 'i')) || t.match(new RegExp(`^your Leader has a type including (${VARIAS})()$`, 'i'))) return /type/i.test(t) ? { k: 'liderT', v: lista(m[1]) } : { k: 'liderN', v: lista(m[1]) };
  if (m = t.match(/^your Leader has the \(?<?(\w+)>?\)? attribute$/i)) return { k: 'liderA', v: m[1] }; if (/^your Leader is multicolored$/i.test(t)) return { k: 'liderM' };
  if (m = t.match(/^(you have|your opponent has) (\d+)( or less| or fewer| or more)? Life cards?$/i)) return { k: /^you /i.test(t) ? 'vidaY' : 'vidaR', [m[3] ? cmp(m[3]) : 'e']: +m[2] };
  if (m = t.match(/^you and your opponent have a total of (\d+)( or less| or more) Life cards$/i)) return { k: 'vidas', [cmp(m[2])]: +m[1] };
  if (m = t.match(/^(you have|your opponent has) (\d+)( or less| or fewer| or more)? cards? in (?:your|their) hand$/i)) return { k: /^you /i.test(t) ? 'manoY' : 'manoR', [m[3] ? cmp(m[3]) : 'e']: +m[2] };
  if (m = t.match(/^(you have|your opponent has) (\d+)( or less| or fewer| or more)? DON!! cards on (?:your|their) field$/i)) return { k: /^you /i.test(t) ? 'donY' : 'donR', [m[3] ? cmp(m[3]) : 'e']: +m[2] };
  if (/^the number of DON!! cards on your field is equal to or less than the number on your opponent's field$/i.test(t)) return { k: 'donMenos' }; if (m = t.match(/^the number of DON!! cards on your field is at least (\d+) less than/i)) return { k: 'donMenos', d: +m[1] };
  if (m = t.match(/^you have (\d+) or more cards in your trash$/i)) return { k: 'basura', i: +m[1] }; if (m = t.match(/^you have (\d+) or more rested DON!! cards$/i)) return { k: 'donG', i: +m[1] };
  if (m = t.match(/^you have (\d+) or (more|less) (Events )?(?:cards )?in your (trash|deck)$/i)) return { k: m[4] === 'deck' ? 'mazo' : m[3] ? 'basuraE' : 'basura', [m[2] === 'less' ? 'a' : 'i']: +m[1] }; if (m = t.match(/^you have (?:any|a total of (\d+) or more|(\d+) or more) (?:given DON!! cards|DON!! cards given)$/i)) return { k: 'donDado', i: +(m[1] || m[2] || 1) };
  if (m = t.match(/^(there (?:is|are)|your opponent has) (?:a |an )?Characters? with a cost of 0 or with a cost of (\d+) or more$/i)) return { k: 'cero', i: +m[2], ...(/^your/i.test(m[1]) && { q: 'r' }) };
  if (/^this Character is rested$/i.test(t)) return { k: 'yoG' }; if (/^this Character was played on this turn$/i.test(t)) return { k: 'yoN' };
  if (/^your Leader is active$/i.test(t)) return { k: 'hay', f: { q: 'y', z: 'L', e: 'a', n: 1 }, i: 1 }; if (/^either you or your opponent has 10 DON!! cards on the field$/i.test(t)) return { k: 'don10' };
  if (m = t.match(/^this Character has (\d+) power or more$/i)) return { k: 'yoP', i: m[1] / 1000 };
  if (/^you have (?:less|fewer) Life cards than your opponent$/i.test(t)) return { k: 'vidaMenos' };
  if (m = t.match(/^(?:you|your opponent) (?:don't|doesn't|do not|does not) have (?:any )?(.+)$/i)) { const f = quien(m[1]); if (f && 'LCSX'.includes(f.z)) { f.q = /^you /i.test(t) ? 'y' : 'r'; return { k: 'hay', f, a: 0 }; } return null; }
  if (m = t.match(/^the only Characters on your field are (.+)$/i)) { const f = quien(m[1]); return f ? { k: 'solo', f: { ...f, q: 'y', z: 'C' } } : null; }
  if (m = t.match(/^(you have|your opponent has|there is|there are) (?:a |an )?(?:(\d+)( or more| or less)? )?(.+)$/i)) { if (/trash|hand|deck|Life|DON|given/i.test(m[4])) return null; const f = quien(m[4]); if (!f || f.z === 'E') return null; if (f.z === 'X') f.z = 'CS'; f.q = /^you /i.test(t) ? 'y' : /^your/i.test(t) ? 'r' : undefined; if (!f.q) delete f.q; return { k: 'hay', f, [m[3] && /less/.test(m[3]) ? 'a' : 'i']: +(m[2] || 1) }; }
  return null;
}
export function condicion(t) { const u = cond1(t); if (u) return [u]; const p = t.replace(/you and your/gi, 'you&your').split(/ and (?=you |you&|your |the |there |this )/).map(x => x.replace('you&your', 'you and your')); if (p.length < 2) return null; const l = p.map(cond1); return l.every(Boolean) ? l : null; }

/* ---------- Costes: «You may trash 1 card from your hand:» ---------- */
function coste1(t) {
  t = t.trim().replace(/^(?:you may|and) /i, '').replace(/^you may /i, ''); let m; if (/^this (?:Character|Stage|Leader)$/i.test(t)) return { o: 'girarme' };
  if (/^place (.+) at the bottom of the owner's deck$/i.test(t)) { const f = quien(t.slice(6, t.indexOf(' at the bottom'))); return f && !f.h ? { o: 'fondoC', f: { ...f, q: 'y' } } : null; }
  if (m = t.match(/^return (\d+) of your active DON!! cards to your DON!! deck$/i)) return { o: 'donMenos', n: +m[1] }; if (m = t.match(/^add (\d+) cards? from your Life area to your hand$/i)) return { o: 'vidaMano', n: +m[1] };
  if (m = t.match(/^DON!!\s*-?\s*(\d+)$/i) || t.match(/^return (\d+)(?: or more)? DON!! cards? from your field to your DON!! deck$/i)) return { o: 'donMenos', n: +m[1] };
  if (m = t.match(/^\(?(\d)\)?$/) || t.match(/^rest (\d+) of your(?: active)? DON!! cards?$/i)) return { o: 'girarDon', n: +m[1] };
  if (/^rest this (?:Character|Leader|Stage|card)$/i.test(t)) return { o: 'girarme' }; if (/^trash this (?:Character|Stage|card)$/i.test(t)) return { o: 'descartarme' }; if (/^return this (?:Character|card) to (?:the owner's|your) hand$/i.test(t)) return { o: 'volverme' }; if (/^place this (?:Character|Stage|card) at the bottom of (?:the owner's|your) deck$/i.test(t)) return { o: 'fondome' };
  if (m = t.match(/^give (\d+) of your opponent's rested DON!! cards to (.+)$/i)) { const f = quien(m[2]); return f ? { o: 'donRival', n: +m[1], f } : null; } if (m = t.match(/^give (\d+) active DON!! cards? to (.+)$/i)) { const f = quien(m[2]); return f ? { o: 'donDarA', n: +m[1], f } : null; }
  if (/^rest your Leader$/i.test(t)) return { o: 'girarC', f: { q: 'y', z: 'L', n: 1 } };
  if (m = t.match(/^trash (.+) from your hand$/i)) { const f = manoDe(m[1]); return f && !f.h ? { o: 'descartar', f } : null; }
  if (m = t.match(/^add (\d+) cards? from the top( or bottom)? of your Life cards to your hand$/i)) return { o: 'vidaMano', n: +m[1], ...(m[2] && { b: 1 }) };
  if (m = t.match(/^trash (\d+) cards? from the top( or bottom)? of your Life cards$/i)) return { o: 'vidaFuera', n: +m[1] };
  if (m = t.match(/^turn (\d+) cards? from the top of your Life cards face-(up|down)$/i)) return { o: 'vidaGirar', n: +m[1], v: m[2] === 'up' ? 1 : 0 };
  if (m = t.match(/^trash (\d+) cards? from the top of your deck$/i)) return { o: 'moler', n: +m[1] };
  if (m = t.match(/^(?:place|return) (.+) from your trash (?:at|to) the bottom of your deck(?: in any order)?$/i)) { const f = manoDe(m[1]); return f && !f.h ? { o: 'basuraFondo', f } : null; }
  if (m = t.match(/^reveal (.+) from your hand$/i)) { const f = manoDe(m[1]); return f && !f.h ? { o: 'ensenar', f } : null; }
  if (m = t.match(/^return (.+) to (?:the owner's|your) hand$/i)) { const f = quien(m[1]); return f?.q === 'y' ? { o: 'volverC', f } : null; }
  if (m = t.match(/^(rest|trash|K\.O\.) (.+)$/i)) { const f = quien(m[2]); if (f && f.q === 'y' && !f.h && f.z !== 'E' && !/hand|deck|trash/.test(m[2])) return f.z === 'D' ? { o: 'girarDon', n: f.n } : { o: /rest/i.test(m[1]) ? 'girarC' : /K/.test(m[1]) ? 'koC' : 'tirarC', f }; }
  if (m = t.match(/^give your (?:1 )?(?:active )?Leader -?(\d+) power during this turn$/i)) return { o: 'poderLider', n: -m[1] / 1000 };
  return null;
}
export function costes(t) { const u = coste1(t); if (u) return [u]; for (const re of [/, (?=you may)|, and |(?<=^\(\d\)|^DON!! ?-?\d+),? (?=you may)/i, / and (?=rest|trash|return|place|turn|add|this|you may|\d)/i]) { const p = t.split(re).filter(Boolean); if (p.length > 1) { const l = p.map(x => costes(x.trim())); if (l.every(Boolean)) return l.flat(); } } return null; }

/* ---------- Efectos: una frase cada vez ---------- */
function op1(t0) {
  let t = t0.trim().replace(/\.$/, '').replace(/^Then, /i, '').replace(/^you may /i, '').trim(), m; const d = dur(t), s = sinDur(t); const signo = (x, dar) => (x[0] === '-' || dar ? -1 : 1) * Math.abs(+x.replace(/^[+-]\s*/, '')) / 1000;
  const op = !/^you may /i.test(t0.trim().replace(/^Then, /i, '')) ? {} : { si: 1 };
  if (m = t.match(/^draw (\d+) cards?$/i)) return { o: 'robar', n: +m[1], ...op };
  if (m = t.match(/^trash (up to )?(\d+) cards? from your hand$/i)) return { o: 'descartar', n: +m[2], ...(m[1] && { h: 1 }), ...op }; if (m = t.match(/^trash (.+) from your hand$/i)) { const f = manoDe(m[1]); return f ? { o: 'descartar', n: f.n, f, ...(f.h && { h: 1 }), ...op } : null; }
  if (m = t.match(/^place (\d+) cards? from your hand at the (top or )?bottom of your deck(?: in any order)?$/i)) return { o: 'manoFondo', n: +m[1] };
  if (m = t.match(/^your opponent trashes (\d+) cards? from their hand$/i)) return { o: 'rivalDescarta', n: +m[1] }; if (m = t.match(/^your opponent (?:returns|must return) (\d+) DON!! cards? from their field to their DON!! deck$/i)) return { o: 'rivalDon', n: +m[1] }; if (m = t.match(/^your opponent places? (\d+) cards? from their hand at the bottom of their deck(?: in any order)?$/i)) return { o: 'rivalFondo', n: +m[1] };
  if (/^trash (\d+) cards? from your opponent's hand$/i.test(t)) return { o: 'rivalAzar', n: +t.match(/\d+/)[0] };
  if (m = t.match(/^look at (?:up to )?1 card from the top of (your or your opponent's|your opponent's|your) Life cards,? and place it at the top or bottom of the Life cards$/i)) return { o: 'ojearVida', q: /or/.test(m[1]) ? '*' : /opp/.test(m[1]) ? 'r' : 'y' };
  if (m = t.match(/^negate the effects? of (.+?)(?: and that (?:card|character) cannot attack)?(?: during this turn| until .+)$/i)) { const f = quien(m[1]); return f ? [{ o: 'clave', l: [f], k: 'negada', d: d || 't' }] : null; }
  if (m = s.match(/^(up to .+?) cannot be rested$/i)) { const f = quien(m[1]); return f ? { o: 'clave', l: [f], k: 'nogira', d: d || 'f' } : null; } if (m = s.match(/^(up to .+?) can(?: also)? attack (?:your opponent's )?active Characters$/i)) { const f = quien(m[1]); return f ? { o: 'clave', l: [f], k: 'activos', d: d || 't' } : null; }
  if (m = s.match(/^this Character cannot be K\.O\.'d in battle by (?:"|\(|<)*(Slash|Strike|Ranged|Special|Wisdom)(?:"|\)|>)* attribute (?:cards|Characters)$/i)) return { o: 'clave', yo: 1, k: 'nokoA' + m[1], ...(d && { d }) }; if (/^this Character cannot be K\.O\.'d in battle by Leaders$/i.test(s)) return { o: 'clave', yo: 1, k: 'nokoL' };
  if (/^this Character cannot be removed from the field by your opponent's effects$/i.test(s)) return { o: 'clave', yo: 1, k: 'nofuera', ...(d && { d }) }; if (/^your opponent cannot attack any (?:card|Character) other than (?:the Character )?\[[^\]]+\]$/i.test(t)) return { o: 'clave', yo: 1, k: 'provoca' };
  if (/^you cannot add Life cards to your hand using your own effects during this turn$/i.test(t)) return { o: 'noVida' }; if (m = t.match(/^you cannot play (?:any )?Character cards with a base cost of (\d+) or more during this turn$/i)) return { o: 'nojugar', ci: +m[1] }; if (/^this Character will not become active in your next Refresh Phase$/i.test(t)) return { o: 'dormir', yo: 1 };
  if (m = t.match(/^set the power of (.+?) to 0 during this turn$/i)) { const f = quien(m[1]); return f ? { o: 'poder0', l: [f] } : null; }
  if (/^this Character gains? all|would be/i.test(t)) return null;
  if (m = t.match(/^(K\.O\.|trash) (.+)$/i)) { if (/from the top|from your/.test(m[2])) { if (m = t.match(/^trash (up to )?(\d+) cards? from the top of your deck$/i)) return { o: 'moler', n: +m[2] }; if (m = t.match(/^trash (up to )?(\d+) cards? from the top( or bottom)? of (your opponent's|your) Life cards$/i)) return { o: 'vidaFuera', n: +m[2], ...(/opp/.test(m[4]) && { q: 'r' }), ...(m[1] && { h: 1 }) }; return null; } const l = m[2].split(/ and (?=up to)/i).map(quien); return l.every(f => f && /C|S/.test(f.z)) ? { o: /K/.test(m[1]) ? 'ko' : 'tirar', l } : null; }
  if (m = t.match(/^return (.+) to (?:the owner's|your|their owner's|its owner's) hand$/i)) { const f = quien(m[1]); return f && /C|S/.test(f.z) ? { o: 'volver', l: [f], ...op } : null; }
  if (m = t.match(/^place (.+) at the bottom of (?:the|its|their) owner's deck(?: in any order)?$/i)) { const f = quien(m[1]); return f && /C|S/.test(f.z) ? { o: 'fondo', l: [f], ...op } : null; }
  if (m = t.match(/^(?:rest) (.+)$/i)) { if (/^this/i.test(m[1])) return { o: 'girarme' }; const l = m[1].split(/ and (?=up to)/i).map(quien); return l.every(Boolean) ? l.length === 1 && l[0].z === 'D' ? { o: 'girarDonR', n: l[0].n, q: l[0].q } : { o: 'girar', l } : null; }
  if (m = t.match(/^set (up to \d+ of your (?!DON).+?) and up to (\d+) of your DON!! cards as active$/i)) { const f = quien(m[1]); return f ? [{ o: 'enderezar', l: [f] }, { o: 'donActivo', n: +m[2] }] : null; }
  if (m = t.match(/^set (?:up to (\d+)|all) of your (?:rested )?DON!! cards as active( at the end of this turn)?$/i)) return { o: 'donActivo', n: +(m[1] || 99), ...(m[2] && { fin: 1 }) };
  if (/^set this (?:Character|Leader|card) as active$/i.test(t)) return { o: 'activarme', ...op }; if (/^set your Leader as active$/i.test(t)) return { o: 'enderezar', l: [{ q: 'y', z: 'L', n: 1 }], ...op }; if (m = t.match(/^set (.+) as active$/i)) { const f = quien(m[1]); return f && f.z !== 'D' ? { o: 'enderezar', l: [f] } : null; }
  if (m = t.match(/^add (?:up to )?(\d+) DON!! cards? from your DON!! deck and (set it as active|set them as active|rest it|rest them)$/i) || t.match(/^add up to (\d+) DON!! cards? as (rested|active) from your DON!! deck$/i)) return { o: 'donMas', n: +m[1], ...(/rest/i.test(m[2]) && { g: 1 }) };
  if (/^add up to (\d+) DON!! cards? from your DON!! deck and set it as active, and add up to (\d+) additional DON!! cards? and rest it$/i.test(t)) return [{ o: 'donMas', n: 1 }, { o: 'donMas', n: 1, g: 1 }];
  if (m = t.match(/^give (?:up to )?(\d+) rested DON!! cards? to (?:each of )?(.+)$/i)) { if (/^this/i.test(m[2])) return { o: 'donDar', n: +m[1], yo: 1 }; const f = quien(m[2]); return f && f.q === 'y' ? { o: 'donDar', n: +m[1], f: { ...f, n: 1 } } : null; }
  if (m = t.match(/^add (?:up to )?(\d+) cards? from the top of your deck to the (?:top|bottom) of your Life cards$/i)) return { o: 'vidaMas', n: +m[1] };
  if (m = t.match(/^add (up to )?(\d+) cards? from the top( or bottom)? of your Life cards to your hand$/i)) return { o: 'vidaMano', n: +m[2], ...(m[1] && { h: 1 }), ...(m[3] && { b: 1 }) }; if (m = t.match(/^add (?:up to )?(\d+) cards? from the top of your opponent's Life cards to the owner's hand$/i)) return { o: 'vidaMano', n: +m[1], q: 'r' };
  if (m = t.match(/^add (.+) from your hand to the top of your Life cards(?: face-(?:up|down))?$/i)) { const f = manoDe(m[1]); return f ? { o: 'manoVida', f } : null; }
  if (m = t.match(/^turn (?:up to )?(\d+|all)(?: of your| cards?)? ?(?:from the top of )?(?:your )?Life cards face-(up|down)$/i)) return { o: 'vidaGirar', n: m[1] === 'all' ? 99 : +m[1], v: m[2] === 'up' ? 1 : 0 };
  if (m = t.match(/^add (.+) from your trash to your hand$/i)) { const f = manoDe(m[1]); return f ? { o: 'basuraMano', f } : null; }
  if (m = t.match(/^add (.+) from your opponent's trash/i)) return null; if (m = t.match(/^give (?:up to )?(\d+) of your opponent's rested DON!! cards to (.+)$/i)) { const f = quien(m[2]); return f ? { o: 'donRival', n: +m[1], f } : null; }
  if (m = t.match(/^add (up to \d+ (?:of your opponent's )?Characters? .*?) to the top or bottom of (?:the owner's|your opponent's) Life cards(?: face-up)?$/i)) { const f = quien(m[1]); return f ? { o: 'aVida', l: [f] } : null; }
  if (/^trash cards from the top of your Life cards until you have (\d+) Life cards?$/i.test(t)) return { o: 'vidaHasta', n: +t.match(/\d+/)[0] };
  if (/^add this card to your hand$/i.test(t)) return { o: 'yoMano' }; if (/^play this (?:card|Character card from your trash)( rested)?$/i.test(t)) return { o: 'yoJugar', ...(/rested/.test(t) && { g: 1 }) }; if (/^shuffle your deck$/i.test(t)) return { o: 'barajar' };
  if (m = t.match(/^activate this card's \[(Main|Counter|On Play|On K\.O\.)\] effect$/i)) return { o: 'yoEfecto', k: { main: 'main', counter: 'counter', 'on play': 'jugar', 'on k.o.': 'ko' }[m[1].toLowerCase()] };
  if (m = t.match(/^play (.+?) from your (hand|trash|deck|hand or trash)( rested)?$/i)) { const f = manoDe(m[1].replace(/ cards?$/, ' card')); if (!f || f.z === 'E') return null; if (f.z === 'X') f.z = 'CS'; return { o: 'jugar', f, de: m[2] === 'hand' ? 'm' : m[2] === 'trash' ? 'b' : m[2] === 'deck' ? 'd' : 'mb', ...(m[3] && { g: 1 }) }; }
  // Poder, coste y habilidades
  if (m = s.match(/^give this (?:Leader|Character) -?(\d+) power$/i)) return { o: 'poder', yo: 1, n: -m[1] / 1000, ...(d && { d }) }; if (/^this (?:Leader|Character) will not become active in your next Refresh Phase$/i.test(t)) return { o: 'dormir', yo: 1 };
  if (m = s.match(/^the base power of (.+?) becomes? (\d+)$/i) || s.match(/^(.+?)(?:'s|s') base power becomes? (\d+)$/i)) { if (/^this (?:Character|Leader)$/i.test(m[1])) return { o: 'base', yo: 1, n: m[2] / 1000, ...(d && { d }) }; const f = quien(m[1]); return f ? { o: 'base', l: [f], n: m[2] / 1000, ...(d && { d }) } : null; }
  if (m = s.match(/^this (?:Character|Leader) gains? \+(\d+) power for every (\d+ )?(Events|cards) in your (trash|hand)$/i)) return { o: 'poder', yo: 1, n: m[1] / 1000, por: [m[4] === 'hand' ? 'manoY' : m[3] === 'Events' ? 'basuraE' : 'basura', +(m[2] || 1)], ...(d && { d }) };
  if (m = t.match(/^add (.+) from your hand to the top or bottom of your Life cards(?: face-(?:up|down))?$/i)) { const f = manoDe(m[1]); return f ? { o: 'manoVida', f } : null; }
  if (m = t.match(/^look at (\d+) cards from the top of your deck, reorganize them in any order and place them at the top or bottom of your deck$/i)) return { o: 'ojear', n: +m[1] };
  if (m = s.match(/^give (.+?) (-?\d{4,5}) power$/i)) { const f = quien(m[1]); return f && d ? { o: 'poder', l: [f], n: signo(m[2], 1), d } : f ? { o: 'poder', l: [f], n: signo(m[2], 1) } : null; }
  if (m = s.match(/^give (.+?) (-?\d{1,2}) cost$/i)) { const f = quien(m[1]); return f ? { o: 'coste', l: [f], n: -Math.abs(+m[2]), ...(d && { d }) } : null; }
  if (m = s.match(/^this (Character|Leader|card)(?: also)? gains? \+(\d+) power$/i)) return { o: 'poder', yo: 1, n: m[2] / 1000, ...(d && { d }) }; if (m = s.match(/^this (?:Character|card) gains? \+(\d+) cost$/i)) return { o: 'coste', yo: 1, n: +m[1], ...(d && { d }) };
  if (m = s.match(/^this (?:Character|Leader|card) gains? \[([^\]]+)\]$/i)) { const k = CLAVE[m[1].toLowerCase()]; return k ? { o: 'clave', yo: 1, k, ...(d && { d }) } : null; }
  if (m = s.match(/^(.+?) gains? \[([^\]]+)\]$/i)) { const f = quien(m[1]), k = CLAVE[m[2].toLowerCase()]; return f && k ? { o: 'clave', l: [f], k, ...(d && { d }) } : null; }
  if (m = s.match(/^(.+?) gains? \+(\d+) power$/i)) { const f = quien(m[1]); return f ? { o: 'poder', l: [f], n: m[2] / 1000, ...(d && { d }) } : null; }
  if (m = s.match(/^(.+?) gains? \+(\d+) cost$/i)) { const f = quien(m[1]); return f ? { o: 'coste', l: [f], n: +m[2], ...(d && { d }) } : null; }
  if (m = t.match(/^(.+?) will not become active in your opponent's next Refresh Phase$/i)) { const f = quien(m[1]); return f && f.z !== 'D' ? { o: 'dormir', l: [f] } : null; }
  if (m = s.match(/^this (?:Leader|Character) cannot attack$/i)) return { o: 'clave', yo: 1, k: 'noataca', ...(d && { d }) }; if (m = s.match(/^(up to .+?) cannot attack$/i)) { const f = quien(m[1]); return f ? { o: 'clave', l: [f], k: 'noataca', d: d || 'f' } : null; }
  if (/^this Character can also attack (?:your opponent's )?active Characters$/i.test(s)) return { o: 'clave', yo: 1, k: 'activos', ...(d && { d }) };
  if (/^this Character cannot be K\.O\.'d in battle$/i.test(s)) return { o: 'clave', yo: 1, k: 'nokoB', ...(d && { d }) }; if (/^this Character cannot be K\.O\.'d by (?:your opponent's )?effects$/i.test(s)) return { o: 'clave', yo: 1, k: 'nokoE', ...(d && { d }) }; if (/^this Character cannot be K\.O\.'d$/i.test(s)) return { o: 'clave', yo: 1, k: 'noko', ...(d && { d }) };
  if (/^you cannot play (?:any )?Character cards(?: on your field)? during this turn$/i.test(t)) return { o: 'nojugar' };
  if (m = t.match(/^your opponent cannot activate (?:up to 1 )?\[Blocker\](?: Character)?(?: that has (\d+) or less power)? during this (turn|battle)$/i)) return { o: 'sinBloq', ...(m[1] && { p: m[1] / 1000 }), d: m[2] === 'turn' ? 't' : 'b' };
  if (m = t.match(/^look at (?:up to )?(\d+) cards? from the top of your deck and place (?:them|it) at the top or bottom of (?:the|your) deck(?: in any order)?$/i)) return { o: 'ojear', n: +m[1] };
  return null;
}
function frase(t) {
  t = t.trim().replace(/\.$/, ''); let m; if (!t) return [];
  if (m = t.match(/^(?:Then, )?If (.+?), (.+)$/i)) { for (let i = t.indexOf(', '); i > 0; i = t.indexOf(', ', i + 2)) { const ini = t.match(/^(?:Then, )?If /i)[0].length; if (i < ini) continue; const c = condicion(t.slice(ini, i)); if (c) { const r = frase(t.slice(i + 2)); return r && [{ o: 'si', c, l: r }]; } } if (!/^(?:Then, )?If you do,/i.test(t)) return null; }
  if (m = t.match(/^(?:Then, )?If you do, (.+)$/i)) { const r = frase(m[1]); return r && [{ o: 'hecho', l: r }]; }
  if (m = t.match(/^(draw .+?) if (.+)$/i)) { const c = condicion(m[2]), r = c && frase(m[1]); return r ? [{ o: 'si', c, l: r }] : null; }
  const u = op1(t); if (u) return [u].flat();
  for (const re of [/,? and (?=(?:up to|draw|trash|place|rest|give|set|K\.O\.|this|your|play|add|return|you |gains?|cannot|deal|look at)\b|K\.O\. |\[|\+\d)/i, /, then,? /i, /, and /i]) for (let x, r = new RegExp(re.source, 'gi'); x = r.exec(t);) { const a = frase(t.slice(0, x.index)); if (!a) continue; let q = t.slice(x.index + x[0].length); const suj = t.match(/^(?:Then, )?(this (?:Character|Leader|card)|(?:up to|all|your) .+?) gains? /i)?.[1]; if (/^(?:gains?|cannot|can) /i.test(q) && suj) q = `${suj} ${q}`; if (/^\[|^\+/.test(q) && suj) q = `${suj} gains ${q}`; const b = frase(q); if (b) { const dd = b.find(y => y.d)?.d; if (dd) for (const y of a) if (/poder|clave|coste/.test(y.o) && !y.d) y.d = dd; return [...a, ...b]; } }
  return null;
}
// «Look at 5 cards from the top of your deck; reveal up to 1 … and add it to your hand. Then, place the rest…»
function mirar(t) {
  const m = t.match(/look at (?:up to |the top )?(\d+) cards? (?:from the top )?of your deck(?:;|,| and) (?:(reveal|play|trash|add) )?((?:a total of )?(?:up to |\d+ ).+?)( rested)?(?: to your hand)? ?(?:and add (?:it|them) to your hand)?\. ?(?:Then, )?(?:place|trash) the rest( at the bottom of (?:the|your) deck| at the top or bottom of (?:the|your) deck)?(?: in any order)?\.?/i); if (!m) return null; const vid = / to the top of your Life cards(?: face-up)?$/; if (/Life/.test(m[3].replace(vid, ''))) return null; const f = manoDe(m[3].replace(vid, '').replace(/^a total of (\d)/, '$1').replace(/^a total of /, '')); if (!f) return null;
  return { txt: t.replace(m[0], '§'), op: { o: 'mirar', n: +m[1], f, a: /play/i.test(m[2] || '') ? 'j' : vid.test(m[3]) ? 'v' : 'm', ...(m[4] && { g: 1 }), r: m[5] ? 'f' : 'b' } };
}
export function cuerpo(t) { // -> { l, mal }
  const l = []; let mal = 0, mir = null; const x = mirar(t); if (x) { t = x.txt.replace(/§(?:,? and |, )(\w)/, (_, a) => '§ ' + a.toUpperCase()); mir = x.op; }
  // «Revela la de arriba. Si es de tal tipo…»
  const rv = t.match(/^([\s\S]*?)Reveal 1 card from the top of your deck(?:\.|,? and) ?(?:If (?:that card|the revealed card)(?: is (.+?)|'s type includes (.+?)), ((?:you may play that card|[^.]+?)( rested)?)|play up to (1 .+?)( rested)?)\.(?: Then, (?:place the (?:revealed card|rest)|return the revealed card) (?:at|to) the (?:top or )?bottom of your deck\.?)?$/i);
  if (rv) { const antes = rv[1].trim() ? cuerpo(rv[1]) : { l: [], mal: 0 }, f = manoDe((rv[2] || rv[6] || `card with a type including ${rv[3]}`)), j = rv[6] || /^you may play that card/i.test(rv[4]), q = j ? [] : frase(rv[4]); if (f && q && !antes.mal) return { l: [...antes.l, { o: 'revelar', f, l: q, ...(j && { j: 1 }), ...((rv[5] || rv[7]) && { g: 1 }), ...(/Then,[^.]+$/.test(t.replace(/\.$/, '')) && { fo: 1 }) }], mal: 0 }; }
  t = t.replace(/K\.O\.(?='d)/g, 'KOd').replace(/\s*\n\s*(?!•)/g, ' ').trim();
  const e = t.match(/^(.*?)(your opponent )?chooses? one:\s*•?([\s\S]+)$/i); if (e) { if (e[1].trim()) { const a = cuerpo(e[1].replace(/, then\s*$/i, '.')), b = cuerpo(t.slice(e[1].length)); return { l: [...a.l, ...b.l], mal: a.mal || b.mal }; } const op = e[3].split('•').map(y => cuerpo(y.trim())); return op.some(o => o.mal) ? { l, mal: 1 } : { l: [{ o: e[2] ? 'eligeR' : 'elige', ops: op.map(o => o.l) }], mal: 0 }; }
  const fr = t.split(/(?<=[^.]{2}\.) +(?=[A-Z§])|(?<=§)/).map(y => y.trim()).filter(y => y && y !== '.'), juntas = []; for (const y of fr) /^K\.O\.$|(?:, | and |^Then, |^)K\.O\.$/.test(juntas.at(-1) || '') ? juntas[juntas.length - 1] += ' ' + y : juntas.push(y);
  for (let y of juntas) { y = y.replace(/KOd/g, 'K.O.'); if (/§/.test(y)) { const c = y.match(/If (.+), §/i); if (c) { const k = condicion(c[1]); if (!k) mal = 1; else l.push({ o: 'si', c: k, l: [mir] }); } else l.push(mir); continue; } const r = frase(y); if (r) l.push(...r); else { mal = 1; fallos.push(y); } }
  return { l, mal };
}
export const fallos = [];
export function habilidades(texto) {
  const t = limpiar(texto), ab = []; let kw = [], mano = 0, m;
  const trozos = t.split(/\n+(?=\s*\[)|(?<=[.)\]]) +(?=\[(?:On Play|When Attacking|On K\.O\.|Activate: Main|Main|Counter|Trigger|On Block|On Your Opponent's Attack|End of Your Turn|DON!! x\d|Blocker|Rush|Banish|Double Attack|Unblockable|Your Turn|Opponent's Turn|Once Per Turn)\](?! effect| type))|\n+(?!\s*•)/i).map(x => x.trim()).filter(Boolean), juntos = [];
  for (const x of trozos) { const u = juntos.at(-1); if (u && /^(?:\s*\/?\s*\[[^\]]+\])+$/.test(u)) juntos[juntos.length - 1] += ' ' + x; else juntos.push(x); }
  for (let x of juntos) {
    const k = [], a = {}; let r = x; while (m = r.match(/^\s*\/?\s*\[([^\]]+)\]/)) { const e = m[1].trim().toLowerCase().replace(/\s+/g, ' '); if (TIEMPO[e]) k.push(TIEMPO[e]); else if (CLAVE[e]) kw.push(CLAVE[e]); else if (e === 'once per turn') a.una = 1; else if (e === 'your turn') a.tu = 1; else if (e === "opponent's turn") a.tu = 0; else if (/^don!! ?x ?\d+$/.test(e)) a.don = +e.match(/\d+/)[0]; else break; r = r.slice(m[0].length); }
    r = r.trim().replace(/^[:/]\s*/, ''); if (!r || r === '.') continue; if (/^Under the rules|^Also treat this card's name|^According to the rules|any number of this card/i.test(r)) { const n = r.match(/DON!! deck (?:consists of|has|is) (\d+)/i); if (n) ab.push({ k: ['regla'], donMax: +n[1], l: [] }); else if (/at the start of the game/.test(r)) mano = 1; const al = r.match(/treat this card's name as (.+?) according/i); if (al) ab.push({ k: ['regla'], alias: lista(al[1]), l: [] }); continue; }
    if (!k.length && (m = r.match(/^If (this Character|(?:one of )?your (.+?)|(.+?)) would be (?:K\.O\.'d|removed from the field)( in battle)?(?: or K\.O\.'d)?(?: by your opponent's effects?| by an effect)?, you may (.+?) instead\.?$/i))) { m[2] = m[2] && m[2].replace(/^(?=[^\d])/, 'your '); const f = m[2] ? quien(m[2]) : m[3] ? quien(m[3]) : null, cs = costes(m[5]); if (cs && (f || /^this/i.test(m[1]))) { ab.push({ k: ['salvar'], ...a, c: cs, ...(f && { f: { ...f, q: 'y' } }), ...(/in battle/.test(r) && { s: 'b' }), ...(/effect/.test(r.split(', you may')[0]) && { s: 'e' }), l: [] }); continue; } }
    if (!k.length && (m = r.match(/^When this (?:Character|Leader)'s attack deals damage to your opponent's Life, (.+)$/i))) { k.push('dano'); r = m[1]; }
    // «Cuando…»: algo que pasa en la mesa
    if (!k.length && (m = r.match(/^When (?:one of )?(your .+?|a Character|you play a Character|you activate an Event|your opponent activates an Event|you take damage)(?: (?:is|are) (K\.O\.'d|played from your trash))?,? (?=add|draw|play|set|give|this|your|up to|if|rest|K\.O|look|trash)(.+)$/is))) {
      const f = m[2] ? quien(m[1].replace(/^a /, '')) : null, ev = /^K/.test(m[2] || '') ? 'alKo' : m[2] ? 'alBajar' : /play a Ch/.test(m[1]) ? 'alBajar' : /you activate/.test(m[1]) ? 'alEvento' : /opponent activates/.test(m[1]) ? 'alEventoR' : /damage/.test(m[1]) ? 'alDano' : '';
      if (ev && (f || !m[2])) { const b = cuerpo(m[3][0].toUpperCase() + m[3].slice(1)); ab.push({ k: [ev], ...a, ...(f && { f: { ...f, q: 'y' } }), ...(/trash/.test(m[2] || '') && { de: 'basura' }), l: b.l, ...(b.mal && { m: 1 }) }); if (b.mal) mano = 1; continue; }
    }
    // Coste: lo que va antes de los dos puntos
    const c = r.match(/^((?:(?!: )[^.\n]|DON!!|K\.O\.)+?):(?! Character\])\s+([\s\S]+)$/); let cs = null, si = null, resto = r;
    if (c && !/choose one$/i.test(c[1])) { let q = c[1].trim(); const i = q.match(/^If (.+?), (you may .+)$/i); if (i) { si = condicion(i[1]); q = i[2]; if (!si) { ab.push({ k, ...a, m: 1, l: [] }); mano = 1; fallos.push('C: ' + i[1]); continue; } } cs = costes(q); resto = c[2]; if (!cs) { ab.push({ k: k.length ? k : ['cont'], ...a, m: 1, l: [] }); mano = 1; fallos.push('$: ' + q); continue; } }
    const b = cuerpo(resto), o = { k: k.length ? k : ['cont'], ...a, ...(cs && { c: cs }), ...(si && { si }), l: b.l, ...(b.mal && { m: 1 }) };
    if (!k.length) { // continuo: solo vale lo que se puede calcular en cada momento
      const plano = l => l.flatMap(y => y.o === 'si' ? plano(y.l) : [y]); if (!b.mal && !cs && b.l.length && plano(b.l).every(y => /^(?:poder|coste|clave|base)$/.test(y.o) && !y.d)) ab.push(o); else { mano = 1; ab.push({ k: ['cont'], m: 1, l: [] }); } continue;
    }
    if (b.mal) mano = 1; ab.push(o);
  }
  return { kw: [...new Set(kw)], ab, m: mano };
}
// Líderes muy jugados con efectos que no se parecen a los de nadie más
const Y1 = { q: 'y', z: 'C', n: 1 }, R1 = { o: 'robar', n: 1 }, D1 = { o: 'donMas', n: 1 };
const PROPIAS = {
  'OP12-020': [{ k: ['act'], don: 3, una: 1, si: [{ k: 'peleo' }], l: [{ o: 'activarme' }, { o: 'clave', yo: 1, k: 'noataca7', d: 't' }] }],
  'OP18-021': [{ k: ['counterDe'], f: { z: 'S' }, n: 3, l: [] }, { k: ['act'], una: 1, c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'S', ca: 5 }, de: 'm' }] }],
  'ST10-002': [{ k: ['act'], una: 1, si: [{ k: 'don08' }], l: [D1] }],
  'OP15-058': [{ k: ['regla'], donMax: 6, l: [] }, { k: ['act'], una: 1, si: [{ k: 'turno2' }], l: [D1, { o: 'donMas', n: 4, g: 1 }, { o: 'donDar', n: 4, f: Y1 }] }],
  'OP14-001': [{ k: ['act'], una: 1, l: [{ o: 'cambiaBase', f: { q: 'y', z: 'C', n: 2, t: ['Supernovas', 'Heart Pirates'] } }] }],
  'OP13-001': [{ k: ['rival'], don: 1, si: [{ k: 'donA', a: 5 }], l: [{ o: 'donPoder', f: { q: 'y', z: 'LC', n: 1, h: 1, alt: [{ z: 'L' }, { z: 'C', t: ['Straw Hat Crew'] }] } }] }],
  'OP12-061': [{ k: ['salvar'], una: 1, c: [{ o: 'vidaMano', n: 1 }], f: { q: 'y', z: 'C', n: 1, nom: ['Trafalgar Law'] }, l: [] }, { k: ['act'], una: 1, c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'rebaja', n: -2, f: { z: 'C', nom: ['Trafalgar Law'], ci: 4, cb: 1 } }] }],
  'OP09-081': [{ k: ['regla'], sinEntrada: 1, l: [] }, { k: ['act'], c: [{ o: 'descartar', f: { n: 1, z: 'X' } }], l: [{ o: 'sinEntrada' }] }],
  'OP13-079': [{ k: ['inicioPartida'], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'S', t: ['Mary Geoise'] }, de: 'd' }] }, { k: ['act'], una: 'a', c: [{ o: 'descartar', f: { n: 1, z: 'X' } }], l: [R1] }, { k: ['act'], una: 'a', c: [{ o: 'tirarC', f: { n: 1, z: 'C', q: 'y', t: ['Celestial Dragons'] } }], l: [R1] }],
  'ST37-001': [{ k: ['atacar'], l: [{ o: 'robar', n: 2 }, { o: 'manoHasta', n: 7 }] }],
  'OP05-119': [{ k: ['jugar'], c: [{ o: 'donMenos', n: 10 }], l: [{ o: 'fondo', l: [{ q: 'y', z: 'C', n: 99, otro: 1 }] }, { o: 'turnoExtra' }] }, { k: ['act'], una: 1, c: [{ o: 'girarDon', n: 1 }], l: [D1] }],
  'EB01-061': [{ k: ['jugar'], l: [D1] }, { k: ['atacar'], l: [{ o: 'copiaPoder', f: { q: 'r', z: 'C', n: 1, h: 1 } }] }],
};
export function compilar(productos) {
  const mejor = new Map(); for (const p of productos) { const e = Object.fromEntries((p.extendedData || []).map(x => [x.name, x.value])), n = (e.Number || '').trim(); if (!NUM.test(n) || !e.CardType) continue; const t = limpiar(e.Description), a = mejor.get(n); if (!a || t.length > a.t.length) mejor.set(n, { t, nombre: a?.nombre || p.name.replace(/\s*\(.*/, '').replace(/\s+-\s+\S+$/, '').trim(), at: e.Attribute || a?.at || '' }); }
  const r = {}; for (const [n, x] of mejor) { const h = habilidades(x.t); r[n] = [x.nombre, (x.at.match(/Slash|Strike|Ranged|Wisdom|Special/g) || []).join(';'), h.kw, h.ab, h.m]; } for (const n in PROPIAS) if (r[n]) { r[n][3] = PROPIAS[n]; r[n][4] = 0; } return r;
}
if (process.argv[1]?.endsWith('efectos.js')) {
  const r = compilar(JSON.parse(fs.readFileSync(process.argv[2] || '.productos.json', 'utf8'))); if (Object.keys(r).length < 2500) throw new Error('Faltan cartas en los efectos'); fs.writeFileSync('web/datos/efectos.json', JSON.stringify(r));
  const v = Object.values(r), con = v.filter(x => x[3].length || x[4]); console.log(`efectos: ${v.length} cartas, ${con.length} con efectos, ${con.filter(x => !x[4]).length} automáticas (${Math.round(100 * con.filter(x => !x[4]).length / con.length)} %)`);
}
