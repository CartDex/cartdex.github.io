// Traduce el texto de cada carta (TCGplayer) a instrucciones para la mesa de combate -> web/datos/efectos.json
// Solo se guardan las instrucciones, no el texto. Lo que no se entiende queda marcado (m: 1): esa parte no se aplica y la carta lo avisa.
// Se ejecuta después de actualizar.js, que deja .productos.json
import fs from 'node:fs';
const NUM = /^(?:OP|ST|EB|PRB)\d\d-\d{3}$|^P-\d{3}$/, COLOR = { red: 'R', green: 'G', blue: 'B', purple: 'P', black: 'K', yellow: 'Y' };
const TIEMPO = { 'on play': 'jugar', 'when attacking': 'atacar', 'on k.o.': 'ko', 'activate: main': 'act', main: 'main', counter: 'counter', trigger: 'trig', 'on block': 'bloq', "on your opponent's attack": 'rival', 'end of your turn': 'fin', "end of your opponent's turn": 'finrival', 'start of your turn': 'inicio' };
const CLAVE = { blocker: 'bloqueador', rush: 'prisa', 'rush: character': 'prisaP', 'double attack': 'doble', banish: 'destierro', unblockable: 'imbloqueable' };
export function limpiar(t) {
  return String(t || '').replace(/(?:<|&lt;)(Slash|Strike|Ranged|Special|Wisdom)(?:>|&gt;)/gi, '($1)').replace(/\(\((\w+)\)\)/g, '($1)').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(?:strong|em|b|i|p|span|u)[^>]*>/gi, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|[’‘]/g, "'").replace(/[“”]/g, '"').replace(/&\w+;/g, ' ')
    .replace(/[−–—]/g, '-').replace(/×/g, 'x').replace(/\r/g, '').replace(/Disclaimer:[\s\S]*/i, '').replace(/^.*(?:officially errata'd|number on the card you receive|main difference between|reprint of|Listing with Photo|"EN" on the right).*$/gim, '')
    .replace(/\((?!<?(?:Slash|Strike|Ranged|Special|Wisdom)|\d+\))[^()]*(?:\([^()]*\)[^()]*)*\)/g, ' ').replace(/\[Activate:\s*Main\]/gi, '[Activate: Main]').replace(/\[Rush:\s*Character\]/gi, '[Rush: Character]').replace(/\bDON!!\s+X/g, 'DON!! x').replace(/[ \t]+/g, ' ').replace(/([a-z,]) ?\n ?(?=[a-z])/g, '$1 ').replace(/‚Ä¢/g, '•').replace(/If your have/g, 'If you have').replace(/ 1ith /g, ' with ').replace(/from your rom your/g, 'from your').replace(/more-1000/g, 'more -1000').replace(/cost or (\d)/g, 'cost of $1').trim();
}
// Frases con el mismo sentido escritas de otra forma: se pasan a la que ya se entiende
const mayus = t => t[0].toUpperCase() + t.slice(1);
export function igualar(t) {
  return t.replace(/\btour opponent/g, 'your opponent').replace(/K\.O'd/g, "K.O.'d").replace(/Life Cards/g, 'Life cards').replace(/^\s*Trigger (?=Play this card)/gm, '[Trigger] ').replace(/(\d) ?\n ?(?=cards?\b)/g, '$1 ').replace(/(\d+) or (more|less) power/g, '$1 power or $2').replace(/\[This Character gains/g, 'This Character gains').replace(/\b1 cards\b/g, '1 card').replace(/(\d+) or less life from/g, '$1 or less from').replace(/\[Usopp from/g, '[Usopp] from').replace(/Draw (\d) cards? if (you have [^.]+)\./gi, (_, n, c) => `If ${c}, draw ${n} card${n > 1 ? 's' : ''}.`).replace(/(If you have [^.,]+?) on your field,/g, (m, a) => /DON!!/.test(a) ? m : a + ',').replace(/draw up to (\d) cards/g, 'draw $1 cards')
    .replace(/\b(Dr|Ms|Mr|St)\. ?(?=\w)/g, '$1 ').replace(/^.*(?:features the errata|Please Note:).*$/gim, '').replace(/([a-z])-(\d{4})/g, '$1 -$2').replace(/the rest a the/g, 'the rest at the').replace(/ in any order of the owner's choosing/gi, '').replace(/DON!! Card/g, 'DON!! card').replace(/from your, DON/g, 'from your DON').replace(/Set your\s+Leader/g, 'Set your Leader')
    .replace(/:\s*\n\s*(?=[A-Z])/g, ': ').replace(/Life cards; /g, 'Life cards, ').replace(/Piratess/g, 'Pirates').replace(/cost (\d+) or less/g, 'cost of $1 or less').replace(/cost of of/g, 'cost of').replace(/(\d+) cost Characters/g, 'Characters with a cost of $1')
    .replace(/, add it to your hand and place the rest/gi, ' and add it to your hand. Then, place the rest').replace(/gains Rush\b/g, 'gains [Rush]').replace(/they trash (\d+ cards? from their hand)/gi, 'your opponent trashes $1').replace(/your opponent must place/gi, m => m[0] + 'our opponent places').replace(/ and have (\d+)/g, ' and you have $1').replace(/you can discard/gi, 'you may trash')
    .replace(/(rest this (?:card|Stage|Character|Leader)) and (\d+) of your/gi, '$1 and rest $2 of your').replace(/If you have an? (.+?) that would be/g, 'If your $1 would be')
    .replace(/, add them to your hand and place the rest|and add (?:it|them) to your hand, then place the rest/gi, ' and add it to your hand. Then, place the rest').replace(/(more|"|\}) (?=give this (?:Character|card))/g, '$1, ').replace(/give (-\d+ power) (during this turn|during this battle) to (up to [^.]+)/gi, 'give $3 $1 $2').replace(/The Character played (?:with|by) this effect/gi, 'That Character').replace(/When you only have (.+?), Up/g, 'If you only have $1, up').replace(/with a Trigger\b/g, 'with a [Trigger]').replace(/this card's (Main|Counter) effect/g, "this card's [$1] effect")
    .replace(/'(Slash|Strike|Ranged|Special|Wisdom)' attribute/g, '($1) attribute').replace(/(in your hand) and a Character/g, '$1 and you have a Character').replace(/rest your Leader or 1 of your Stage cards/gi, 'rest 1 of your Leader or Stage cards').replace(/^K\.O up/gm, 'K.O. up').replace(/^Ad up/gm, 'Add up').replace(/at the top or bottom of your opponent's Life cards/g, "to the top or bottom of the owner's Life cards").replace(/Place (up to 1 of your opponent's [^.]+?) to the top/g, 'Add $1 to the top').replace(/opponent's Leader and all of their Characters/g, "opponent's Leader and all of your opponent's Characters").replace(/this Characters gains/g, 'this Character gains').replace(/"Big\s+Mom/g, '"Big Mom').replace(/to the bottom of the owner's deck/g, "at the bottom of the owner's deck").replace(/Return (up to [^.]+? at the bottom)/g, 'Place $1').replace(/from your hand:(?=[A-Z])/g, 'from your hand: ')
    .replace(/(^|\s)K\.O up/g, '$1K.O. up').replace(/(^|\s)Ad up/g, '$1Add up').replace(/Draw a card\b(?! for)/g, 'Draw 1 card').replace(/You can trash/g, 'You may trash').replace(/chooses 1 card from their hand and trashes it/g, 'trashes 1 card from their hand').replace(/1 card from their Life area to their hand/g, '1 card from the top of their Life cards to their hand').replace(/up to 1-rested/g, 'up to 1 rested').replace(/Character-gains/g, 'Character gains').replace(/, they place (\d)/g, ', your opponent places $1').replace(/, and this Character was played/g, ' and this Character was played').replace(/this Character has played on/g, 'this Character was played on')
    .replace(/your opponent has more DON!! cards on their field than you/g, 'the number of DON!! cards on your field is at least 1 less than the number on').replace(/This Character gains (\[[^\]]+\]) if (you have [^.]+)\./g, 'If $2, this Character gains $1.').replace(/^<You may/gm, 'You may').replace(/<\/strong/g, '').replace(/^\[This Character/gm, 'This Character').replace(/fron from/g, 'from').replace(/Play-up/g, 'Play up')
    .replace(/that is either (\[[^\]]+\]) or has the (\(\w+\)) attribute from your hand/g, 'or up to 1 $1 or up to 1 $2 attribute Character card from your hand')
    .replace(/This effect can be activated at the start of your turn\.\s*/gi, '[Start of Your Turn] ').replace(/This effect can be activated when (.+?)\.\s+(?=[A-Z])/gi, 'When $1, ')
    .replace(/Select (up to 1 [^.]+?)\. If the selected (?:Character|card) attacks during this turn, your opponent cannot activate \[Blocker\]/gi, (_, a) => mayus(a) + ' gains [Unblockable] during this turn').replace(/Select (up to 1 [^.]+?) and that (?:card|Character) gains/gi, (_, a) => mayus(a) + ' gains')
    .replace(/(?:Then, )?if the selected (?:card|Character) attacks during this turn, your opponent cannot activate \[Blocker\]/gi, 'That card gains [Unblockable] during this turn').replace(/Your opponent cannot activate \[Blocker\] when the card given these DON!! cards attacks during this turn/gi, 'That card gains [Unblockable] during this turn')
    .replace(/Select ([^.]+?)\. Swap the base power of the selected \w+ with each other during this (turn|battle)/gi, 'Swap the base power of $1 during this $2').replace(/Select ([^.]+?)\. This Character's base power becomes the same as the selected Character's power/gi, "This Character's base power becomes the same as the power of $1").replace(/base power becomes the same as your opponent's Leader(?:'s power)?/gi, "base power becomes the same as the power of your opponent's Leader")
    .replace(/Choose a cost and reveal 1 card from the top of your opponent's deck\. If the revealed card has the chosen cost, /gi, 'Guess, ').replace(/Reveal up to 1 (.+?) from your hand and add it to the top of your Life cards(?: face-(?:up|down))?/gi, 'Add up to 1 $1 from your hand to the top of your Life cards').replace(/Reveal 1 card from the top of your Life cards\. If that card is an? (.+?), you may play that card/gi, 'Liferev 1 $1');
}
const dur = t => /during this turn/i.test(t) ? 't' : /during this battle/i.test(t) ? 'b' : /until the start of your next turn/i.test(t) ? 'i' : /until the end of your opponent's next (?:turn|End Phase)/i.test(t) ? 'f' : /until the end of your next turn/i.test(t) ? 'n' : '';
const sinDur = t => t.replace(/,? ?(?:during this turn|during this battle|until the start of your next turn|until the end of your next turn|until the end of your opponent's next (?:turn|End Phase))/gi, '').trim();
const lista = t => [...t.matchAll(/\{([^}]+)\}|\[([^\]]+)\]|"([^"]+)"/g)].map(m => (m[1] || m[2] || m[3]).trim());
const VARIAS = String.raw`(?:(?:\{[^}]+\}|\[[^\]]+\]|"[^"]+")(?:, or | or |, | and )?)+`;

/* ---------- Qué cartas: «up to 1 of your opponent's Characters with a cost of 4 or less» ---------- */
export function quien(t) {
  const u = quien1(t); if (u) return u; const p = t.split(/ or (?=up to|card|Character|Event|Stage|\[|\{|"|\d |red |blue |green |black |purple |yellow )/i); if (p.length < 2) return null;
  const l = p.map(quien1); if (!l.every(Boolean)) return null; const a = l[0]; return { n: a.n, ...(a.h && { h: 1 }), ...(a.q && { q: a.q }), z: a.z === l[1].z ? a.z : 'X', alt: l };
}
function quien1(t) {
  let s = ' ' + t.trim().replace(/your Leader or (?:up to )?1 of your Characters?(?: cards)?/i, '1 of your Leader or Character cards').replace(/^your Leader and all of your Characters/i, 'all of your Leader or Character cards').replace(new RegExp(`^(up to 1 of your Leader) (with a type including ${VARIAS})or up to 1 of your Characters? with a type including ${VARIAS}`, 'i'), 'up to 1 of your Leader or Character cards $2') + ' '; const f = {}; if (/^ (?:that|the selected) (?:card|Character)s? $|^ it $/i.test(s)) return { ref: 1, n: 99, z: 'X' };
  s = s.replace(new RegExp(` (of your|up to \\d+ of your) Characters? or (\\[[^\\]]+\\])(?= $)`, 'i'), (_, a, b) => { f.ln = lista(b); return ` ${a} Leader or Character cards`; }); const quita = (re, fn) => { let ok = 0; s = s.replace(re, (...m) => { ok = 1; fn(...m); return ' '; }); return ok; };
  quita(/ (?:with a|and a|a) (base )?cost equal to or less than (?:the number of )?(DON!! cards on your field|DON!! cards on your opponent's field|your opponent's Life cards|your Life cards|(?:the )?total (?:number )?of (?:your and your opponent's|you and your opponent's) Life cards)/i, (_, b, x) => { if (b) f.cb = 1; f.cd = /DON.*opponent/.test(x) ? 'donR' : /DON/.test(x) ? 'donY' : /total/.test(x) ? 'vidas' : /opponent/.test(x) ? 'vidaR' : 'vidaY'; });
  quita(/ (?:with )?(\d+) to (\d+) power(?= )/i, (_, a, b) => { f.pi = a / 1000; f.pa = b / 1000; });
  quita(/ up to (?:a total of )?(\d+)/i, (_, n) => { f.n = +n; f.h = 1; }) || quita(/ (?:any number) of/i, () => { f.n = 99; f.h = 1; }) || quita(/ all(?: of)?(?= )/i, () => { f.n = 99; }) || quita(/ (?:a total of )?(\d+)(?= (?:of|or more of|card|Char|Event|Stage|Leader|DON|rested|active|red|green|blue|purple|black|yellow|\{|\[|"|type|\())/i, (_, n) => { f.n = +n; });
  quita(/ with (\d+) or more DON!! cards given/i, (_, n) => { f.dg = +n; }) || quita(/ (?:with|that has) (?:a|an|(\d+) or more) DON!! cards? given/i, (_, n) => { f.dg = +(n || 1); }); quita(/ monocolored/i, () => { f.mono = 1; }); quita(/ without a Counter/i, () => { f.sc = 1; });
  quita(/ (?:with|and) different (?:card )?names(?: and)?/i, () => { f.dif = 1; }); quita(/ (?:with |and )?a total cost of (\d+) or less/i, (_, n) => { f.tot = +n; if (f.n === undefined || !f.h) { f.n = 99; f.h = 1; } });
  quita(new RegExp(` with the (${VARIAS}) ?type or a type including (${VARIAS})`, 'i'), (_, a, b) => { f.ti = [...lista(a), ...lista(b)]; }); quita(/ with (?:a )?(?:base )?cost of (\d+) or (\d+)(?= )/i, (_, a, b) => { f.ci = +a; f.ca = +b; });
  quita(/ or more(?= of your| cards)/i, () => { f.mas = 1; });
  quita(/ (?:of )?your opponent's/i, () => { f.q = 'r'; }) || quita(/ (?:of )?your(?= )/i, () => { f.q = 'y'; });
  quita(/ other than this (?:Character|card|Leader|Stage)/i, () => { f.otro = 1; }); quita(new RegExp(` other than (${VARIAS})`, 'i'), (_, x) => { f.no = lista(x); }); quita(/ other(?= )/i, () => { f.otro = 1; });
  quita(/ (?:with|and) (?:a |an )?(?:(base) |original )?cost of (\d+)( or less| or more| to (\d+))?/i, (_, b, n, o, m) => { if (b) f.cb = 1; if (!o) f.ci = f.ca = +n; else if (/less/.test(o)) f.ca = +n; else if (/more/.test(o)) f.ci = +n; else f.ci = +n, f.ca = +m; });
  quita(/ (?:with|and) (?:a )?(\d+) (base )?power( or less| or more)?/i, (_, n, b, o) => { if (b) f.pb = 1; n = n / 1000; if (!o) f.pi = f.pa = n; else if (/less/.test(o)) f.pa = n; else f.pi = n; }) || quita(/ (?:with|and) (?:a )?(base )?power of (\d+)( or less| or more)?/i, (_, b, n, o) => { if (b) f.pb = 1; n = n / 1000; if (!o) f.pi = f.pa = n; else if (/less/.test(o)) f.pa = n; else f.pi = n; });
  quita(/ (\d+) (base )?power or (less|more)(?= )/i, (_, n, b, o) => { if (b) f.pb = 1; f[o === 'less' ? 'pa' : 'pi'] = n / 1000; }); quita(/ (?:with|and) a \[Trigger\]/i, () => { f.tr = 1; }); quita(/ with (?:a|an) \[(Blocker|Rush|Double Attack)\]/i, (_, k) => { f.kw = CLAVE[k.toLowerCase()]; });
  quita(/ (?:with|and) the "?(Slash|Strike|Ranged|Wisdom|Special)"? or "?(Slash|Strike|Ranged|Wisdom|Special)"? attribute/i, (_, a, b) => { f.at = `${a}|${b}`; });
  quita(/ (?:with|and) the "?(Slash|Strike|Ranged|Wisdom|Special)"? attribute(?: and(?= (?:\d|a )))?/i, (_, a) => { f.at = a; }); quita(/ [(<"[]*(Slash|Strike|Ranged|Wisdom|Special)[)>"\]]* attribute/i, (_, a) => { f.at = a; }); quita(/ and without \[(Blocker)\]/i, () => { f.sk = 'bloqueador'; });
  quita(/ with both the (\{[^}]+\}|\[[^\]]+\]|"[^"]+") and (\{[^}]+\}|\[[^\]]+\]|"[^"]+") types/i, (_, a, b) => { f.t = lista(a); f.t2 = lista(b); });
  quita(new RegExp(` (?:with a )?type(?:s)? including (${VARIAS})`, 'i'), (_, x) => { f.ti = lista(x); }); quita(new RegExp(` (${VARIAS}) ?type`, 'i'), (_, x) => { f.t = lista(x); });
  quita(/ (red|green|blue|purple|black|yellow)(?: or (red|green|blue|purple|black|yellow))?(?= )/i, (_, a, b) => { f.co = COLOR[a.toLowerCase()] + (b ? COLOR[b.toLowerCase()] : ''); });
  quita(new RegExp(` (${VARIAS})(?= |$)`), (_, x) => { f.nom = lista(x); });
  quita(/ (?:with|and) no base effect/i, () => { f.sinEf = 1; });quita(/ rested(?= )/i, () => { f.e = 'g'; }) || quita(/ active(?= )/i, () => { f.e = 'a'; });
  quita(/ Leaders?(?: cards?)? (?:or|and)(?: up to \d+| all)?(?: of your)?(?: opponent's)? Characters?(?: cards?)?/i, () => { f.z = 'LC'; }) || quita(/ Characters?(?: cards?)? or Leaders?(?: cards?)?/i, () => { f.z = 'LC'; }) || quita(/ Characters? or Stages?(?: cards?)?/i, () => { f.z = 'CS'; }) || quita(/ Leader or Stages?(?: cards?)?/i, () => { f.z = 'LS'; }) || quita(/ Characters?(?: cards?)?(?= )/i, () => { f.z = 'C'; }) || quita(/ Leaders?(?: cards?)?(?= )/i, () => { f.z = 'L'; }) || quita(/ Stages?(?: cards?)?(?= )/i, () => { f.z = 'S'; }) || quita(/ Events?(?: cards?)?(?= )/i, () => { f.z = 'E'; }) || quita(/ DON!! cards?/i, () => { f.z = 'D'; }) || quita(/ cards?(?= )/i, () => { f.z = 'X'; });
  if (!f.z && f.nom) f.z = 'X'; if (!f.z && (f.t || f.ti)) f.z = 'X'; if (!f.z) return null; f.n ??= 1;
  return /^[\s,]*(?:(?:of|the|a|an|cards?|type|with|and|your)[\s,]*)*$/i.test(s) ? f : null;
}
// Varias a la vez: «tu líder y hasta 2 de tus personajes»
const quienes = t => { t = t.trim(); const uno = x => /^this (?:Character|Leader|card|Stage)$/i.test(x) ? { yo: 1, n: 99, z: 'X' } : quien(x), u = uno(t); if (u) return [u]; const l = t.split(/ and (?=up to|all |your |this |\d )/i).map(x => uno(x.trim())); return l.length > 1 && l.every(Boolean) ? l : null; };
const manoDe = t => { const f = quien(t); if (f) delete f.q; return f; };

/* ---------- Condiciones: «If your Leader has the {X} type» ---------- */
function cond1(t) {
  t = t.trim().replace(/^and /, '').replace(/"(Slash|Strike|Ranged|Special|Wisdom)" attribute/, '($1) attribute'); let m; const cmp = x => /less|fewer/.test(x) ? 'a' : 'i';
  if (m = t.match(new RegExp(`^your Leader (?:has the|has a|is|has) (${VARIAS}) ?(type)?$`, 'i')) || t.match(new RegExp(`^your Leader's type includes (${VARIAS})()$`, 'i')) || t.match(new RegExp(`^your Leader has a type including (${VARIAS})()$`, 'i'))) return /type/i.test(t) ? { k: 'liderT', v: lista(m[1]) } : { k: 'liderN', v: lista(m[1]) };
  if (m = t.match(/^your Leader has the \(?<?(\w+)>?\)? attribute$/i)) return { k: 'liderA', v: m[1] }; if (/^your Leader is multicolored$/i.test(t)) return { k: 'liderM' };
  if (m = t.match(/^you have (any|(\d+) or more) active DON!! cards$/i)) return { k: 'donA', i: +(m[2] || 1) }; if (/^this Character is active$/i.test(t)) return { k: 'yoA' }; if (m = t.match(/^your opponent's Leader has (\d+) power or more$/i)) return { k: 'hay', f: { q: 'r', z: 'L', n: 1, pi: m[1] / 1000 }, i: 1 }; if (m = t.match(/^your opponent's Leader has the \((\w+)\) attribute$/i)) return { k: 'hay', f: { q: 'r', z: 'L', n: 1, at: m[1] }, i: 1 }; if (m = t.match(/^(your Leader is .+?) or multicolored$/i)) { const a = cond1(m[1]); return a && { k: 'o', l: [[a], [{ k: 'liderM' }]] }; }
  if (m = t.match(/^your opponent has any DON!! cards given$/i)) return { k: 'donDadoR', i: 1 }; if (/^it is your opponent's turn$/i.test(t)) return { k: 'turnoR' }; if (/^the number of your Life cards is equal to or less than the number of your opponent's Life cards$/i.test(t)) return { k: 'vidaIg' }; if (/^you have (?:less|fewer) Characters than your opponent$/i.test(t)) return { k: 'menosPj' }; if (/^you have a face-up Life card$/i.test(t)) return { k: 'cara' };
  if (m = t.match(/^your Leader's colors include (\w+)$/i) || t.match(/^your Leader is (red|green|blue|purple|black|yellow)$/i)) return { k: 'liderC', v: COLOR[m[1].toLowerCase()] }; if (m = t.match(/^your Leader's card name includes "([^"]+)"$/i)) return { k: 'liderI', v: m[1] };
  if (m = t.match(/^that (?:Character|card) has (?:a )?(.+)$/i)) { const f = quien('1 card with a ' + m[1]); return f ? { k: 'ref', f } : null; } if (m = t.match(/^(you have|your opponent has) (\d+) or more rested cards$/i)) return { k: /^you /i.test(t) ? 'girY' : 'girR', i: +m[2] };
  if (/^either you or your opponent has 0 Life cards$/i.test(t)) return { k: 'o', l: [[{ k: 'vidaY', a: 0 }], [{ k: 'vidaR', a: 0 }]] }; if (m = t.match(/^your Leader has (\d+) power or less$/i)) return { k: 'hay', f: { q: 'y', z: 'L', n: 1, pa: m[1] / 1000 }, i: 1 };
  if (m = t.match(/^(your Leader) ((?:is|has).+?) or ((?:is|has) .+)$/i)) { const a = cond1(`${m[1]} ${m[2]}`), b = cond1(`${m[1]} ${m[3]}`); if (a && b) return { k: 'o', l: [[a], [b]] }; }
  if (m = t.match(/^you (?:only have|have only) (.+)$/i)) { const f = quien(m[1]); return f ? { k: 'solo', f: { ...f, q: 'y', z: 'C' } } : null; }
  if (m = t.match(/^(you have|your opponent has|there are) no (.+)$/i)) { const f = quien(m[2]); if (f && 'LCSX'.includes(f.z) && !/trash|hand|deck|Life|DON/i.test(m[2])) { if (/^you /i.test(t)) f.q = 'y'; else if (/^your/i.test(t)) f.q = 'r'; return { k: 'hay', f, a: 0 }; } return null; }
  if (m = t.match(/^you do(?:n't| not) have (\d+) (.+)$/i)) { const f = quien(m[2]); return f ? { k: 'hay', f: { ...f, q: 'y' }, a: m[1] - 1 } : null; }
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
  if (/^K\.O\. this Character$/i.test(t)) return { o: 'koMe' }; if (m = t.match(/^rest (\d+) of your cards$/i)) return { o: 'girarCualq', n: +m[1], f: { q: 'y', z: 'LCS', n: +m[1] } }; if (m = t.match(/^rest your (.*?)Leader or 1 of your DON!! cards$/i)) { const f = quien(`1 of your ${m[1]}Leader`); return f && { o: 'girarCualq', n: 1, f }; } if (/^add all of your Life cards to your hand$/i.test(t)) return { o: 'vidaMano', n: 99 }; if (m = t.match(/^give this (?:Character|Leader) -?(\d+) power during this turn$/i)) return { o: 'poderYo', n: -m[1] / 1000 }; if (m = t.match(/^trash this Character with a cost of (\d+) or more$/i)) return { o: 'descartarme', ci: +m[1] }; if (/^trash all of your Life cards$/i.test(t)) return { o: 'vidaFuera', n: 99 };
  if (m = t.match(/^place (\d+) cards? from your hand at the bottom of your deck(?: in any order)?$/i)) return { o: 'manoFondo', n: +m[1] }; if (m = t.match(/^return (\d+) total of your currently given DON!! cards to your cost area rested$/i)) return { o: 'donRecoge', n: +m[1] }; if (m = t.match(/^give (\d+) of your active DON!! cards to (.+)$/i)) { const f = quien(m[2]); return f ? { o: 'donDarA', n: +m[1], f } : null; }
  if (/^place (.+) at the bottom of the owner's deck$/i.test(t) && !/^place this/i.test(t)) { const f = quien(t.slice(6, t.indexOf(' at the bottom'))); return f && !f.h ? { o: 'fondoC', f: { ...f, q: 'y' } } : null; }
  if (m = t.match(/^return (\d+) of your active DON!! cards to your DON!! deck$/i)) return { o: 'donMenos', n: +m[1] }; if (m = t.match(/^add (\d+) cards? from your Life area to your hand$/i)) return { o: 'vidaMano', n: +m[1] };
  if (m = t.match(/^DON!!\s*-?\s*(\d+)$/i) || t.match(/^return (\d+)(?: or more)? DON!! cards? from your field to your DON!! deck$/i)) return { o: 'donMenos', n: +m[1] };
  if (m = t.match(/^\(?(\d)\)?$/) || t.match(/^rest (\d+) of your(?: active)? DON!! cards?$/i)) return { o: 'girarDon', n: +m[1] };
  if (/^rest this (?:Character|Leader|Stage|card)$/i.test(t)) return { o: 'girarme' }; if (/^trash this (?:Character|Stage|card)$/i.test(t)) return { o: 'descartarme' }; if (/^return this (?:Character|card) to (?:the owner's|your) hand$/i.test(t)) return { o: 'volverme' }; if (/^place this (?:Character|Stage|card) at the bottom of (?:the owner's|your) deck$/i.test(t)) return { o: 'fondome' };
  if (m = t.match(/^give (\d+) of your opponent's rested DON!! cards to (.+)$/i)) { const f = quien(m[2]); return f ? { o: 'donRival', n: +m[1], f } : null; } if (m = t.match(/^give (\d+) active DON!! cards? to (.+)$/i)) { const f = quien(m[2]); return f ? { o: 'donDarA', n: +m[1], f } : null; }
  if (/^rest your Leader$/i.test(t)) return { o: 'girarC', f: { q: 'y', z: 'L', n: 1 } };
  if (m = t.match(/^trash (.+) from your hand$/i)) { const f = manoDe(m[1]); return f && !f.h ? { o: 'descartar', f } : null; }
  if (m = t.match(/^add (\d+) cards? from the top( or bottom)? of your Life cards to your hand$/i)) return { o: 'vidaMano', n: +m[1], ...(m[2] && { b: 1 }) };
  if (m = t.match(/^trash (\d+) cards? from the top( or bottom)? of your Life cards$/i)) return { o: 'vidaFuera', n: +m[1] };
  if (m = t.match(/^turn (\d+) cards? from the top of your Life cards face-(up|down)$/i) || t.match(/^turn (\d+) cards? from the top or bottom of your Life cards face-(up|down)$/i)) return { o: 'vidaGirar', n: +m[1], v: m[2] === 'up' ? 1 : 0 };
  if (m = t.match(/^trash (\d+) cards? from the top of your deck$/i)) return { o: 'moler', n: +m[1] };
  if (m = t.match(/^(?:place|return) (.+) from your trash (?:at|to) the bottom of your deck(?: in any order)?$/i)) { const f = manoDe(m[1]); return f && !f.h ? { o: 'basuraFondo', f } : null; }
  if (m = t.match(/^reveal (.+) from your hand$/i)) { const f = manoDe(m[1]); return f && !f.h ? { o: 'ensenar', f } : null; }
  if (m = t.match(/^return (.+) to (?:the owner's|your) hand$/i)) { const f = quien(m[1]); return f?.q === 'y' ? { o: 'volverC', f } : null; }
  if (m = t.match(/^(rest|trash|K\.O\.) (.+)$/i)) { const f = quien(m[2]); if (f && f.q === 'y' && !f.h && f.z !== 'E' && !/hand|deck|trash/.test(m[2])) return f.z === 'D' ? { o: 'girarDon', n: f.n } : { o: /rest/i.test(m[1]) ? 'girarC' : /K/.test(m[1]) ? 'koC' : 'tirarC', f }; }
  if (m = t.match(/^give your (?:1 )?(?:active )?Leader -?(\d+) power during this turn$/i)) return { o: 'poderLider', n: -m[1] / 1000 };
  return null;
}
export function costes(t) { const u = coste1(t); if (u) return [u]; for (const re of [/, (?=you may)|, and |(?<=^\(\d\)|^DON!! ?-?\d+),? (?=you may)/i, / and (?=rest|trash|return|place|turn|add|this|you may|reveal|give|K\.O\.|\d)/i]) { const p = t.split(re).filter(Boolean); if (p.length > 1) { const l = p.map(x => costes(x.trim())); if (l.every(Boolean)) return l.flat(); } } return null; }

/* ---------- Efectos: una frase cada vez ---------- */
function op1(t0) {
  let t = t0.trim().replace(/\.$/, '').replace(/^Then, /i, '').replace(/^you may /i, '').replace(/gains an additional/i, 'gains').replace(/their (Characters?)/, "your opponent's $1").trim(), m; const d = dur(t), s = sinDur(t); const signo = (x, dar) => (x[0] === '-' || dar ? -1 : 1) * Math.abs(+x.replace(/^[+-]\s*/, '')) / 1000;
  const op = !/^you may /i.test(t0.trim().replace(/^Then, /i, '')) ? {} : { si: 1 };
  if (m = t.match(/^(.+) at the end of this turn$/i)) { const l = frase(m[1]); if (l) return { o: 'luego', l }; }
  if (m = t.match(/^Guess, (.+)$/i)) { const l = frase(m[1]); return l && { o: 'adivina', l }; } if (m = t.match(/^Liferev (.+)$/i)) { const f = manoDe(m[1]); return f && { o: 'revVida', f }; }
  if (m = t.match(/^trash cards from the top of your Life cards until you have (\d+) Life cards?$/i)) return { o: 'vidaHasta', n: +m[1] }; if (m = t.match(/^trash cards from your hand until you have (\d+) cards in your hand$/i)) return { o: 'manoA', n: +m[1] }; if (m = t.match(/^you take (\d+) damage$/i)) return { o: 'dano', n: +m[1], q: 'y' };
  if (/^this Character's effect is negated$/i.test(s)) return { o: 'clave', yo: 1, k: 'negada', d: d || 't' }; if (m = t.match(/^negate the effects? of (.+?)$/i)) { const l = quienes(m[1].replace(/ (?:during this turn|until .+)$/i, '')); return l ? { o: 'clave', l, k: 'negada', ...(d && { d }) } : null; }
  if (m = t.match(/^(?:K\.O\.?) or rest (.+)$/i)) { const f = quien(m[1]); return f && { o: 'elige', ops: [[{ o: 'ko', l: [f] }], [{ o: 'girar', l: [f] }]] }; } if (m = t.match(/^return (.+) to the owner's hand or place it at the bottom of the owner's deck$/i)) { const f = quien(m[1]); return f && { o: 'elige', ops: [[{ o: 'volver', l: [f] }], [{ o: 'fondo', l: [f] }]] }; }
  if (m = t.match(/^play (up to .+?) and (up to .+?) from your (hand or trash|hand|trash|deck)$/i)) { const a = op1(`play ${m[1]} from your ${m[3]}`), b = op1(`play ${m[2]} from your ${m[3]}`); return a && b ? [a, b] : null; } if (m = t.match(/^look at (\d+) cards from the top of your deck and place them at the top of your deck in any order$/i)) return { o: 'ojear', n: +m[1], arr: 1 };
  if (/^give up to 1 (?:rested )?DON!! card (?:from its owner's cost area )?to its owner's Leader or 1 of (?:their|your opponent's) Characters$/i.test(t)) return { o: 'donCualq', n: 1, ...(!/rested/.test(t) && { cu: 1 }) }; if (m = t.match(/^give up to (\d+) DON!! cards? from your opponent's cost area to (.+)$/i)) { const f = quien(m[2]); return f ? { o: 'donRival', n: +m[1], f, cu: 1 } : null; }
  if (m = t.match(/^change the (?:target of that attack|attack target) to this Leader or to (?:one|1) of your (.+)$/i)) { const f = quien('1 of your ' + m[1]); return f && { o: 'desvia', f }; } if (m = s.match(/^this Character gains \+(\d+) power for every (\d+) of your rested DON!! cards$/i)) return { o: 'poder', yo: 1, n: m[1] / 1000, por: ['donG', +m[2]] };
  if (m = t.match(/^(.+?) can attack Characters on the turn in which (?:it is|they are) played$/i)) { const l = quienes(m[1].replace(/^your /i, 'all of your ')); return l && { o: 'clave', l, k: 'prisaP' }; } if (m = s.match(/^(.+?) cannot be removed from the field by your opponent's effects$/i)) { const l = quienes(m[1]); return l && { o: 'clave', l, k: 'nofuera', ...(d && { d }) }; } if (m = s.match(/^(all .+?) cannot be K\.O\.'d in battle$/i)) { const l = quienes(m[1]); return l && { o: 'clave', l, k: 'nokoB', ...(d && { d }) }; }
  if (/^you win the game$/i.test(t)) return { o: 'gana' }; if (m = t.match(/^deal (\d+) damage to your opponent$/i)) return { o: 'dano', n: +m[1], ...op }; if (/^make this Character the new target of the attack$/i.test(t)) return { o: 'desvia' };
  if (/^look at all (?:of )?your Life cards and place them back in your Life area in any order$/i.test(t)) return { o: 'ordenVida' }; if (/^you cannot draw cards using your own effects during this turn$/i.test(t)) return { o: 'noRoba' }; if (/^you cannot set DON!! cards as active using Character effects during this turn$/i.test(t)) return { o: 'noDonAct' }; if (/^you cannot play cards from your hand during this turn$/i.test(t)) return { o: 'nojugar', todo: 1 };
  if (/^your opponent returns all cards in their hand to their deck and shuffles their deck$/i.test(t)) return { o: 'rivalBaraja' }; if (m = t.match(/^your opponent draws (\d+) cards?$/i)) return { o: 'rivalRoba', n: +m[1] }; if (/^(?:your opponent )?reveals their hand$/i.test(t)) return { o: 'verMano' }; if (m = t.match(/^your opponent adds (\d+) cards? from the top of their Life cards to their hand$/i)) return { o: 'vidaMano', n: +m[1], q: 'r' };
  if (m = t.match(/^your opponent rests (\d+) of their active DON!! cards at the start of their next Main Phase$/i)) return { o: 'rivalGiraDon', n: +m[1] }; if (m = t.match(/^(?:up to )?(\d+) of your opponent's rested (DON!! cards?|cards|Characters? or DON!! cards) will not become active in your opponent's next Refresh Phase$/i)) return /^DON/.test(m[2]) ? { o: 'donDormir', n: +m[1] } : { o: 'dormirMix', n: +m[1], z: /Char/.test(m[2]) ? 'C' : 'LCS' };
  if (m = t.match(/^your opponent (returns|places|trashes|K\.O\.'?s) (\d+ of (?:your opponent's|their) (?:active |rested )?Characters?.*?)(?: to the owner's hand| at the bottom of the owner's deck)?$/i)) { const f = quien(m[2].replace(/their/, "your opponent's")); return f ? { o: { r: 'volver', p: 'fondo', t: 'tirar', K: 'ko', k: 'ko' }[m[1][0]], l: [f], el: 1 } : null; }
  if (m = t.match(/^rest up to a total of (\d+) of your opponent's Characters? or DON!! cards$/i)) return { o: 'girarMix', n: +m[1] };
  if (m = t.match(/^give (?:up to a total of )?(.+?) (?:up to )?(\d+) rested DON!! cards? each$/i)) { const l = quienes(m[1].replace(/Leader or Characters?/i, 'Leader or Character cards')); return l ? { o: 'donCada', n: +m[2], l } : null; } if (m = t.match(/^give this (?:Character|Leader) up to (\d+) rested DON!! cards?$/i)) return { o: 'donDar', n: +m[1], yo: 1 };
  if (m = s.match(/^swap the base power of (.+)$/i)) { const l = quienes(m[1]); return l ? { o: 'cambiaBase', l, d: d || 't' } : null; } if (m = s.match(/^this (?:Character|Leader)'s base power becomes the same as the power of (.+)$/i)) { const f = quien(m[1]); return f ? { o: 'copiaPoder', f, ...(d && { d }) } : null; }
  if (m = t.match(/^activate (?:the \[Main\] effect of )?up to 1 (.+?) (?:from|in) your (hand|trash)$/i)) { const f = manoDe('up to 1 ' + m[1]); return f?.z === 'E' ? { o: 'evento', f, de: m[2] === 'hand' ? 'm' : 'b' } : null; }
  if (m = t.match(/^add (.+) from your trash to the (?:top|bottom) of your Life cards(?: face-(?:up|down))?$/i)) { const f = manoDe(m[1]); return f ? { o: 'basuraVida', f, ...(/face-up/.test(t) && { v: 1 }) } : null; } if (/^add this Character card from your trash to your hand$/i.test(t)) return { o: 'yoMano' };
  if (m = t.match(/^place (\d+) cards? from your hand at the top of your deck$/i)) return { o: 'manoFondo', n: +m[1], arr: 1 }; if (m = t.match(/^look at 1 card from the top of your opponent's deck$/i)) return { o: 'espiar' };
  if ((m = s.match(/^(.+?) gains? (\[[^\]]+\](?:,? (?:or )?\[[^\]]+\])+)$/i)) && / or /.test(m[2])) { const l = quienes(m[1]), ks = lista(m[2]).map(x => CLAVE[x.toLowerCase()]); return l && ks.every(Boolean) ? { o: 'claveElige', l, ks, d: d || 't' } : null; }
  if (m = s.match(/^this Character can attack Characters on the turn in which it is played$/i)) return { o: 'clave', yo: 1, k: 'prisaP' }; if (m = s.match(/^(.+?) cannot activate \[Blocker\]$/i)) { const l = !/^your opponent$/i.test(m[1]) && quienes(m[1]); if (l) return { o: 'clave', l, k: 'nobloquea', d: d || 't' }; } if (m = t.match(/^your opponent cannot activate up to 1 \[Blocker\] Character that has (\d+) power or less during this turn$/i)) return { o: 'clave', l: [{ n: 1, h: 1, q: 'r', z: 'C', kw: 'bloqueador', pa: m[1] / 1000 }], k: 'nobloquea', d: 't' };
  if (/^none of your Characters can be K\.O\.'d$/i.test(s)) return { o: 'clave', l: [{ q: 'y', z: 'C', n: 99 }], k: 'noko', d: d || 't' }; if (m = s.match(/^this Character gains \+(\d+) power for every card in your hand$/i)) return { o: 'poder', yo: 1, n: m[1] / 1000, por: ['manoY', 1] };
  if (m = s.match(/^none of your Characters can be K\.O\.'d by effects$/i)) return { o: 'clave', l: [{ q: 'y', z: 'C', n: 99 }], k: 'nokoE', d: d || 't' };
  if (m = s.match(/^this Character gains \+(\d+) power and -(\d+) cost for every (\d+) cards in your trash$/i)) return [{ o: 'poder', yo: 1, n: m[1] / 1000, por: ['basura', +m[3]] }, { o: 'coste', yo: 1, n: -m[2], por: ['basura', +m[3]] }]; if (m = s.match(/^this Character gains \+(\d+) power for each of your Characters with a different card name$/i)) return { o: 'poder', yo: 1, n: m[1] / 1000, por: ['difY', 1] };
  if (m = t.match(/^For every (.+?) on your field, (.+)$/i)) { const f = quien('1 ' + m[1]), l = frase(m[2]); if (f && l?.length === 1 && l[0].o === 'poder') return { ...l[0], por: ['hayY', 1, f] }; return null; } if (m = t.match(/^this Character cannot attack unless (.+)$/i)) { const c = condicion(m[1]); return c?.length === 1 && c[0].i ? { o: 'si', c: [{ ...c[0], i: undefined, a: c[0].i - 1 }], l: [{ o: 'clave', yo: 1, k: 'noataca' }] } : null; }
  if (m = t.match(/^draw (\d+) cards?$/i)) return { o: 'robar', n: +m[1], ...op };
  if (m = t.match(/^trash (up to )?(\d+) cards? from your hand$/i)) return { o: 'descartar', n: +m[2], ...(m[1] && { h: 1 }), ...op }; if (m = t.match(/^trash (.+) from your hand$/i)) { const f = manoDe(m[1]); return f ? { o: 'descartar', n: f.n, f, ...(f.h && { h: 1 }), ...op } : null; }
  if (m = t.match(/^place (\d+) cards? from your hand at the (top or )?bottom of your deck(?: in any order)?$/i)) return { o: 'manoFondo', n: +m[1] };
  if (m = t.match(/^your opponent trashes (\d+) cards? from their hand$/i)) return { o: 'rivalDescarta', n: +m[1] }; if (m = t.match(/^your opponent (?:returns|must return) (\d+) DON!! cards? from their field to their DON!! deck$/i)) return { o: 'rivalDon', n: +m[1] }; if (m = t.match(/^your opponent places? (\d+) cards? from (?:their|your) hand at the bottom of their deck(?: in any order)?$/i)) return { o: 'rivalFondo', n: +m[1] };
  if (/^trash (\d+) cards? from your opponent's hand$/i.test(t)) return { o: 'rivalAzar', n: +t.match(/\d+/)[0] };
  if (m = t.match(/^look at (?:up to )?1 card from the top of (your or your opponent's|your opponent's|your) Life cards,? and place it at the top or bottom of the Life cards$/i)) return { o: 'ojearVida', q: /or/.test(m[1]) ? '*' : /opp/.test(m[1]) ? 'r' : 'y' };
  if (m = t.match(/^negate the effects? of (.+?)(?: and that (?:card|character) cannot attack)?(?: during this turn| until .+)$/i)) { const f = quien(m[1]); return f ? [{ o: 'clave', l: [f], k: 'negada', d: d || 't' }] : null; }
  if (m = s.match(/^(up to .+?) cannot be rested$/i)) { const f = quien(m[1]); return f ? { o: 'clave', l: [f], k: 'nogira', d: d || 'f' } : null; } if (m = s.match(/^(up to .+?) can(?: also)? attack (?:your opponent's )?active Characters$/i)) { const f = quien(m[1]); return f ? { o: 'clave', l: [f], k: 'activos', d: d || 't' } : null; }
  if (m = s.match(/^this Character cannot be K\.O\.'d in battle by (?:"|\(|<)*(Slash|Strike|Ranged|Special|Wisdom)(?:"|\)|>)* attribute (?:cards|Characters)$/i)) return { o: 'clave', yo: 1, k: 'nokoA' + m[1], ...(d && { d }) }; if (/^this Character cannot be K\.O\.'d in battle by Leaders$/i.test(s)) return { o: 'clave', yo: 1, k: 'nokoL' };
  if (/^this Character cannot be removed from the field by your opponent's effects$/i.test(s)) return { o: 'clave', yo: 1, k: 'nofuera', ...(d && { d }) }; if (/^your opponent cannot attack any (?:card|Character) other than (?:the Character )?\[[^\]]+\]$/i.test(t)) return { o: 'clave', yo: 1, k: 'provoca' };
  if (/^you cannot add Life cards to your hand using your own effects during this turn$/i.test(t)) return { o: 'noVida' }; if (m = t.match(/^you cannot play (?:any )?Character cards with a base cost of (\d+) or more during this turn$/i)) return { o: 'nojugar', ci: +m[1] }; if (/^this Character will not become active in your next Refresh Phase$/i.test(t)) return { o: 'dormir', yo: 1 };
  if (m = t.match(/^set the power of (.+?) to 0 during this turn$/i)) { const f = quien(m[1]); return f ? { o: 'poder0', l: [f] } : null; }
  if (/^this Character gains? all|would be/i.test(t)) return null;
  if (m = t.match(/^(K\.O\.|trash) (.+)$/i)) { if (/from the top|from your/.test(m[2])) { if (m = t.match(/^trash (up to )?(\d+) cards? from the top of your deck$/i)) return { o: 'moler', n: +m[2] }; if (m = t.match(/^trash (up to )?(\d+) cards? from the top( or bottom)? of (your opponent's|your) Life cards$/i)) return { o: 'vidaFuera', n: +m[2], ...(/opp/.test(m[4]) && { q: 'r' }), ...(m[1] && { h: 1 }) }; return null; } const l = quienes(m[2]); return l && l.every(f => /C|S|X/.test(f.z)) ? { o: /K/.test(m[1]) ? 'ko' : 'tirar', l } : null; }
  if (m = t.match(/^return (.+) to (?:the owner's|your|their owner's|its owner's) hand$/i)) { const l = quienes(m[1]); return l && l.every(f => /C|S|X/.test(f.z)) ? { o: 'volver', l, ...op } : null; }
  if (m = t.match(/^place (.+) at the bottom of (?:the|its|their) owner's deck(?: in any order)?$/i)) { const l = quienes(m[1].replace(/^the 1 Character played by this effect$/i, 'that Character')); return l && l.every(f => /C|S|X/.test(f.z)) ? { o: 'fondo', l, ...op } : null; }
  if (m = t.match(/^(?:rest) (.+)$/i)) { if (/^this/i.test(m[1])) return { o: 'girarme' }; const l = m[1].split(/ and (?=up to)/i).map(quien); return l.every(Boolean) ? l.length === 1 && l[0].z === 'D' ? { o: 'girarDonR', n: l[0].n, q: l[0].q } : { o: 'girar', l } : null; }
  if (m = t.match(/^set (up to \d+ of your (?!DON).+?) and up to (\d+) of your DON!! cards as active$/i)) { const f = quien(m[1]); return f ? [{ o: 'enderezar', l: [f] }, { o: 'donActivo', n: +m[2] }] : null; }
  if (m = t.match(/^set (?:up to (\d+)|all) of your (?:rested )?DON!! cards as active( at the end of this turn)?$/i)) return { o: 'donActivo', n: +(m[1] || 99), ...(m[2] && { fin: 1 }) };
  if (/^set this (?:Character|Leader|card) as active$/i.test(t)) return { o: 'activarme', ...op }; if (/^set your Leader as active$/i.test(t)) return { o: 'enderezar', l: [{ q: 'y', z: 'L', n: 1 }], ...op }; if (m = t.match(/^set (.+) as active$/i)) { const l = quienes(m[1]); return l && l.every(f => f.z !== 'D') ? { o: 'enderezar', l } : null; }
  if (m = t.match(/^add (?:up to )?(\d+) DON!! cards? from your DON!! deck and (set it as active|set them as active|rest it|rest them)$/i) || t.match(/^add up to (\d+) DON!! cards? as (rested|active) from your DON!! deck$/i)) return { o: 'donMas', n: +m[1], ...(/rest/i.test(m[2]) && { g: 1 }) };
  if (/^add up to (\d+) DON!! cards? from your DON!! deck and set it as active, and add up to (\d+) additional DON!! cards? and rest it$/i.test(t)) return [{ o: 'donMas', n: 1 }, { o: 'donMas', n: 1, g: 1 }];
  if (m = t.match(/^give (?:up to )?(\d+) rested DON!! cards? to (?:each of )?(.+)$/i)) { if (/^this/i.test(m[2])) return { o: 'donDar', n: +m[1], yo: 1 }; const f = quien(m[2]); return f && f.q === 'y' ? { o: 'donDar', n: +m[1], f: { ...f, n: 1 } } : null; }
  if (m = t.match(/^add (?:up to )?(\d+) cards? from the top of your deck to the (?:top|bottom) of your Life cards$/i)) return { o: 'vidaMas', n: +m[1] };
  if (m = t.match(/^add (up to )?(\d+) cards? from the top( or bottom)? of your Life cards to your hand$/i)) return { o: 'vidaMano', n: +m[2], ...(m[1] && { h: 1 }), ...(m[3] && { b: 1 }) }; if (m = t.match(/^add (?:up to )?(\d+) cards? from the top of your opponent's Life cards to the owner's hand$/i)) return { o: 'vidaMano', n: +m[1], q: 'r' };
  if (m = t.match(/^add (.+) from your hand to the top of your Life cards(?: face-(?:up|down))?$/i)) { const f = manoDe(m[1]); return f ? { o: 'manoVida', f } : null; }
  if (m = t.match(/^turn (?:up to )?(\d+|all)(?: of your| cards?)? ?(?:from the top of )?(?:your )?Life cards face-(up|down)$/i)) return { o: 'vidaGirar', n: m[1] === 'all' ? 99 : +m[1], v: m[2] === 'up' ? 1 : 0 };
  if (m = t.match(/^add (.+) from your trash to your hand$/i)) { const f = manoDe(m[1]); return f ? { o: 'basuraMano', f } : null; }
  if (m = t.match(/^add (.+) from your opponent's trash/i)) return null; if (m = t.match(/^give (?:up to )?(\d+) of your opponent's rested DON!! cards to (.+)$/i)) { const f = quien(m[2]); return f ? { o: 'donRival', n: +m[1], f } : null; }
  if (m = t.match(/^add (up to \d+ .*?Characters?.*?) to the top(?: or bottom)? of (?:the owner's|your opponent's) Life cards(?: face-(?:up|down))?$/i)) { const f = quien(m[1]); return f ? { o: 'aVida', l: [f] } : null; }
  if (/^trash cards from the top of your Life cards until you have (\d+) Life cards?$/i.test(t)) return { o: 'vidaHasta', n: +t.match(/\d+/)[0] };
  if (/^add this card to your hand$/i.test(t)) return { o: 'yoMano' }; if (/^play this (?:card|Character card from your trash)( rested)?$/i.test(t)) return { o: 'yoJugar', ...(/rested/.test(t) && { g: 1 }) }; if (/^shuffle your deck$/i.test(t)) return { o: 'barajar' };
  if (m = t.match(/^activate this card's \[(Main|Counter|On Play|On K\.O\.)\] effect$/i)) return { o: 'yoEfecto', k: { main: 'main', counter: 'counter', 'on play': 'jugar', 'on k.o.': 'ko' }[m[1].toLowerCase()] };
  if (m = t.match(/^play (.+?) from your (hand|trash|deck|hand or trash|deck or trash)( rested)?$/i)) { const f = manoDe(m[1].replace(/ cards?$/, ' card')); if (!f || f.z === 'E') return null; if (f.z === 'X') f.z = 'CS'; return { o: 'jugar', f, de: m[2] === 'hand' ? 'm' : m[2] === 'trash' ? 'b' : m[2] === 'deck' ? 'd' : m[2] === 'deck or trash' ? 'db' : 'mb', ...(m[3] && { g: 1 }) }; }
  // Poder, coste y habilidades
  if (m = s.match(/^give this (?:Leader|Character) -?(\d+) power$/i)) return { o: 'poder', yo: 1, n: -m[1] / 1000, ...(d && { d }) }; if (/^this (?:Leader|Character) will not become active in your next Refresh Phase$/i.test(t)) return { o: 'dormir', yo: 1 };
  if (m = s.match(/^the base power of (.+?) becomes? (\d+)$/i) || s.match(/^(.+?)(?:'s|s') base power becomes? (\d+)$/i)) { m[1] = m[1].replace(/' base power and/, ' and'); if (/^this (?:Character|Leader)$/i.test(m[1])) return { o: 'base', yo: 1, n: m[2] / 1000, ...(d && { d }) }; const l = quienes(m[1]); return l ? { o: 'base', l, n: m[2] / 1000, ...(d && { d }) } : null; }
  if (m = s.match(/^this (?:Character|Leader) gains? \+(\d+) power for every (\d+ )?(Events|cards) in your (trash|hand)$/i)) return { o: 'poder', yo: 1, n: m[1] / 1000, por: [m[4] === 'hand' ? 'manoY' : m[3] === 'Events' ? 'basuraE' : 'basura', +(m[2] || 1)], ...(d && { d }) };
  if (m = t.match(/^add (.+) from your hand to the top or bottom of your Life cards(?: face-(?:up|down))?$/i)) { const f = manoDe(m[1]); return f ? { o: 'manoVida', f } : null; }
  if (m = t.match(/^look at (\d+) cards from the top of your deck, reorganize them in any order and place them at the top or bottom of your deck$/i)) return { o: 'ojear', n: +m[1] };
  if (m = s.match(/^give (.+?) ([+-]?\d{4,5}) power$/i)) { const l = quienes(m[1]); return l ? { o: 'poder', l, n: signo(m[2], m[2][0] !== '+'), ...(d && { d }) } : null; }
  if (m = s.match(/^give (.+?) ([+-]?\d{1,2}) cost$/i)) { const f = quien(m[1]); return f ? { o: 'coste', l: [f], n: m[2][0] === '+' ? +m[2] : -Math.abs(+m[2]), ...(d && { d }) } : null; }
  if (m = s.match(/^this (Character|Leader|card)(?: also)? gains? \+(\d+) power$/i)) return { o: 'poder', yo: 1, n: m[2] / 1000, ...(d && { d }) }; if (m = s.match(/^this (?:Character|card) gains? \+(\d+) cost$/i)) return { o: 'coste', yo: 1, n: +m[1], ...(d && { d }) };
  if (m = s.match(/^this (?:Character|Leader|card) gains? \[([^\]]+)\]$/i)) { const k = CLAVE[m[1].toLowerCase()]; return k ? { o: 'clave', yo: 1, k, ...(d && { d }) } : null; }
  if (m = s.match(/^(.+?) gains? \[([^\]]+)\]$/i)) { const l = quienes(m[1]), k = CLAVE[m[2].toLowerCase()]; return l && k ? { o: 'clave', l, k, ...(d && { d }) } : null; }
  if (m = s.match(/^(.+?) gains? \+(\d+) power$/i)) { const l = quienes(m[1]); return l ? { o: 'poder', l, n: m[2] / 1000, ...(d && { d }) } : null; }
  if (m = s.match(/^(.+?) gains? \+(\d+) cost$/i)) { const f = quien(m[1]); return f ? { o: 'coste', l: [f], n: +m[2], ...(d && { d }) } : null; }
  if (m = t.match(/^(.+?) will not become active in (?:your opponent's|your|the) next Refresh Phase$/i)) { const l = quienes(m[1]); return l && l.every(f => f.z !== 'D') ? { o: 'dormir', l } : null; }
  if (m = s.match(/^this (?:Leader|Character) cannot attack$/i)) return { o: 'clave', yo: 1, k: 'noataca', ...(d && { d }) }; if (m = s.match(/^(.+?) cannot attack$/i)) { const l = quienes(m[1]); return l ? { o: 'clave', l, k: 'noataca', ...(d ? { d } : /^all /i.test(m[1]) ? {} : { d: 'f' }) } : null; }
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
  for (const re of [/,? and (?=(?:up to|draw|that|reveals|activate|trash|place|rest|give|set|K\.O\.|this|your|play|add|return|you |gains?|cannot|deal|look at)\b|K\.O\. |\[|\+\d)/i, /, then,? /i, /, and /i]) for (let x, r = new RegExp(re.source, 'gi'); x = r.exec(t);) { const a = frase(t.slice(0, x.index)); if (!a) continue; let q = t.slice(x.index + x[0].length); const suj = t.match(/^(?:Then, )?(this (?:Character|Leader|card)|that (?:Character|card)|(?:up to|all|your) .+?) (?:gains?|cannot|has) /i)?.[1]; if (/^(?:gains?|cannot|can) /i.test(q) && suj) q = `${suj} ${q}`; if (/^\[|^\+/.test(q) && suj) q = `${suj} gains ${q}`; const b = frase(q); if (b) { const dd = b.find(y => y.d)?.d; if (dd) for (const y of a) if (/poder|clave|coste/.test(y.o) && !y.d) y.d = dd; return [...a, ...b]; } }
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
  const rv = t.match(/^([\s\S]*?)Reveal 1 card from the top of your deck(?:\.|,? and) ?(?:If (?:that card|the revealed card)(?: is (?:a |an )?(.+?)|'s type includes (.+?)| has (?:a )?(cost of .+?)), ((?:you may play that card|[^.]+?)( rested)?)|play up to (1 .+?)( rested)?)\.(?: Then, (?:place the (?:revealed card|rest)|return the revealed card) (?:at|to) the (?:top or )?bottom of your deck\.?)?$/i); if (rv) { const k = rv.splice(4, 1)[0]; if (k) rv[2] = 'card with a ' + k; }
  if (rv) { const antes = rv[1].trim() ? cuerpo(rv[1]) : { l: [], mal: 0 }, f = manoDe((rv[2] || rv[6] || `card with a type including ${rv[3]}`)), j = rv[6] || /^you may play that card/i.test(rv[4]), q = j ? [] : frase(rv[4]); if (f && q && !antes.mal) return { l: [...antes.l, { o: 'revelar', f, l: q, ...(j && { j: 1 }), ...((rv[5] || rv[7]) && { g: 1 }), ...(/Then,[^.]+$/.test(t.replace(/\.$/, '')) && { fo: 1 }) }], mal: 0 }; }
  t = t.replace(/K\.O\.(?='d)/g, 'KOd').replace(/\s*\n\s*(?!•)/g, ' ').trim();
  const e = t.match(/^(.*?)(your opponent )?chooses? one:\s*•?([\s\S]+)$/i); if (e) { if (/^(?:Then, )?If .+,\s*$/i.test(e[1])) { const c = condicion(e[1].trim().replace(/^(?:Then, )?If /i, '').replace(/,$/, '')), b = cuerpo(t.slice(e[1].length)); return c && !b.mal ? { l: [{ o: 'si', c, l: b.l }], mal: 0 } : { l, mal: 1 }; } if (e[1].trim()) { const a = cuerpo(e[1].replace(/, then\s*$/i, '.')), b = cuerpo(t.slice(e[1].length)); return { l: [...a.l, ...b.l], mal: a.mal || b.mal }; } const op = e[3].split('•').map(y => cuerpo(y.trim())); return op.some(o => o.mal) ? { l, mal: 1 } : { l: [{ o: e[2] ? 'eligeR' : 'elige', ops: op.map(o => o.l) }], mal: 0 }; }
  const fr = t.split(/(?<=[^.]{2}\.) +(?=[A-Z§])|(?<=§)/).map(y => y.trim()).filter(y => y && y !== '.'), juntas = []; for (const y of fr) /^K\.O\.$|(?:, | and |^Then, |^)K\.O\.$/.test(juntas.at(-1) || '') ? juntas[juntas.length - 1] += ' ' + y : juntas.push(y);
  for (let y of juntas) { y = y.replace(/KOd/g, 'K.O.'); if (/§/.test(y)) { const c = y.match(/If (.+), §/i); if (c) { const k = condicion(c[1]); if (!k) mal = 1; else l.push({ o: 'si', c: k, l: [mir] }); } else l.push(mir); continue; } const r = frase(y); if (r) l.push(...r); else { mal = 1; fallos.push(y); } }
  return { l, mal };
}
// «When X…» -> qué suceso de la mesa es
function suceso(t) {
  let m; if (m = t.match(/^(?:a|(\d+) or more) DON!! cards? on your field (?:is|are) returned to your DON!! deck(?: by .+)?$/i)) return { k: ['alDonDev'], a: m[1] ? { i: +m[1] } : {} };
  if (m = t.match(/^a card is trashed from your hand by (?:an effect|your (.+?)'s effect)$/i)) { const por = m[1] && quien('your ' + m[1]); return m[1] && !por ? null : { k: ['alTirarMano'], a: por ? { por } : {} }; }
  if (m = t.match(/^a card is removed from (your or your opponent's|your opponent's|your) Life cards$/i)) return { k: ['alVida'], a: / or /.test(m[1]) ? {} : { de: /opp/.test(m[1]) ? 'r' : 'y' } }; if (/^this Character becomes rested$/i.test(t)) return { k: ['yoGirada'], a: {} };
  if (/^your opponent activates \[Blocker\]$/i.test(t)) return { k: ['alBloqR'], a: {} }; if (m = t.match(/^this Character is K\.O\.'d(?: by (your opponent's|an) effect)?$/i)) return { k: ['ko'], a: m[1] ? { s: m[1] === 'an' ? 'e' : 'r' } : {} }; if (/^your opponent plays a Character$/i.test(t)) return { k: ['alBajarR'], a: {} }; if (m = t.match(/^you play (a Character with .+)$/i)) { const f = quien(m[1].replace(/^a /, '1 ')); return f && { k: ['alBajar'], a: { f } }; } if (m = t.match(/^your (.+?) (?:card )?is (removed from the field|K\.O\.'d)$/i)) { const f = quien('your ' + m[1]); return f && { k: [/^K/.test(m[2]) ? 'alKo' : 'alSalir'], a: { f } }; } if (/^your opponent attacks$/i.test(t)) return { k: ['rival'], a: {} };
  if (m = t.match(/^(your Leader.*?) attacks or is attacked$/i)) { const f = quien(m[1]); return f && { k: ['alAtaqueL'], a: { f } }; } if (/^this Leader attacks your opponent's Leader$/i.test(t)) return { k: ['atacar'], a: { si: [{ k: 'atacaL' }] } }; return null;
}
export const fallos = [];
export function habilidades(texto) {
  const t = igualar(limpiar(texto)), ab = []; let kw = [], mano = 0, m;
  const trozos = t.split(/\n+(?=\s*\[)|(?<=[.)\]]) +(?=\[(?:On Play|When Attacking|On K\.O\.|Activate: Main|Main|Counter|Trigger|On Block|On Your Opponent's Attack|End of Your Turn|Start of Your Turn|DON!! x\d|Blocker|Rush|Banish|Double Attack|Unblockable|Your Turn|Opponent's Turn|Once Per Turn)\](?! effect| type))|\n+(?!\s*•)/i).map(x => x.trim()).filter(Boolean), juntos = [];
  for (const x of trozos) { const u = juntos.at(-1); if (u && /^(?:\s*\/?\s*\[[^\]]+\])+$/.test(u)) juntos[juntos.length - 1] += ' ' + x; else juntos.push(x); }
  for (let x of juntos) {
    const k = [], a = {}; let r = x; while (m = r.match(/^\s*\/?\s*\[([^\]]+)\]/)) { const e = m[1].trim().toLowerCase().replace(/\s+/g, ' '); if (TIEMPO[e]) k.push(TIEMPO[e]); else if (CLAVE[e]) kw.push(CLAVE[e]); else if (e === 'once per turn') a.una = 1; else if (e === 'your turn') a.tu = 1; else if (e === "opponent's turn") a.tu = 0; else if (/^don!! ?x ?\d+$/.test(e)) a.don = +e.match(/\d+/)[0]; else break; r = r.slice(m[0].length); }
    r = r.trim().replace(/^[:/]\s*/, ''); if (!r || r === '.') continue; if (/^Under the rules|^Also treat this card's name|^According to the rules|any number of this card/i.test(r)) { const n = r.match(/DON!! deck (?:consists of|has|is) (\d+)/i); if (n) ab.push({ k: ['regla'], donMax: +n[1], l: [] }); else if (/at the start of the game/.test(r)) mano = 1; const al = r.match(/treat this card's name as (.+?) according/i); if (al) ab.push({ k: ['regla'], alias: lista(al[1]), l: [] }); continue; }
    if (!k.length && (m = r.match(/^If (your Leader .+?) and (this Character would be [\s\S]+)$/i))) { const c = condicion(m[1]); if (c) { a.si = c; r = 'If ' + m[2]; } }
    if (!k.length && (m = r.match(/^If (this Character|(?:one of )?your (.+?)|(.+?)) would be (?:K\.O\.'d|removed from the field)( in battle)?(?: or K\.O\.'d)?(?: by your opponent(?:'s (?:Character's )?effects?)?| by an effect)?, you may (.+?) instead\.?$/i))) { m[2] = m[2] && m[2].replace(/^(?=[^\d])/, 'your '); const f = m[2] ? quien(m[2]) : m[3] ? quien(m[3]) : null, roba = m[5].match(/ and draw (\d+) cards?$/i), cs = costes(roba ? m[5].slice(0, roba.index) : m[5]); if (cs && (f || /^this/i.test(m[1]))) { ab.push({ k: ['salvar'], ...a, c: cs, ...(f && { f: { ...f, q: 'y' } }), ...(/in battle/.test(r) && { s: 'b' }), ...(/effect/.test(r.split(', you may')[0]) && { s: 'e' }), l: roba ? [{ o: 'robar', n: +roba[1] }] : [] }); continue; } }
    // Cartas que cambian lo que cuestan o su counter mientras están en la mano
    if (!k.length) { const con = x => x ? condicion(x) : [], mete = (cs, o) => { if (!cs) return 0; ab.push({ ...a, ...o, ...(cs.length && { si: cs }), l: [] }); return 1; }; let ok = 0, f;
      if (m = r.match(/^If (.+?), give this card in your hand -?(\d+) cost\.?$/i)) ok = mete(con(m[1]), { k: ['mano'], n: -m[2] }); else if ((m = r.match(/^(?:If (.+?), )?the cost of playing (.+?) from your hand will be reduced by (\d+)\.?$/i)) && (f = manoDe(m[2]))) ok = mete(con(m[1]), { k: ['manoDe'], f, n: -m[3] });
      else if (m = r.match(/^(?:If (.+?), )?this card in your hand has a \+(\d+) Counter\.?$/i)) ok = mete(con(m[1]), { k: ['counterYo'], n: m[2] / 1000 }); else if (m = r.match(/^All (?:of your )?Character cards in your hand without a Counter have a \+(\d+) Counter\.?$/i)) ok = mete([], { k: ['counterDe'], f: { z: 'C', sc: 1 }, n: m[1] / 1000 }); else if (m = r.match(/^The counter of all of your Character cards with (\d+) power in your hand becomes \+(\d+)\.?$/i)) ok = mete([], { k: ['counterDe'], f: { z: 'C', pb: 1, pi: m[1] / 1000, pa: m[1] / 1000 }, b: m[2] / 1000 });
      else if (/^If you would take damage, you may (.+?) instead\.?$/i.test(r)) { const c = costes(r.match(/you may (.+?) instead/i)[1]); if (c) { ab.push({ k: ['salvarVida'], ...a, c, l: [] }); ok = 1; } } else if (/^This card in your hand cannot be played by effects\.?$/i.test(r)) { ab.push({ k: ['regla'], nj: 1, l: [] }); ok = 1; } if (ok) continue; }
    // «Cuando…» que no dependen de un tipo de carta
    if (!k.length && /^When /i.test(r)) for (let i = r.indexOf(', '); i > 0; i = r.indexOf(', ', i + 2)) { const e = suceso(r.slice(5, i)); if (!e) continue; Object.assign(a, e.a); k.push(...e.k); r = mayus(r.slice(i + 2)); if (m = r.match(/^You may (.+?) to activate this effect\. ([\s\S]+)$/i)) r = `You may ${m[1]}: ${m[2]}`; break; }
    if (!k.length && (m = r.match(/^When this (?:Character|Leader)'s attack deals damage to your opponent's Life, (.+)$/i))) { k.push('dano'); r = m[1]; }
    // «Cuando…»: algo que pasa en la mesa
    if (!k.length && (m = r.match(/^When (?:one of )?(your .+?|a Character|you play a Character|you activate an Event|your opponent activates an Event|you take damage)(?: (?:is|are) (K\.O\.'d|played from your trash))?,? (?=add|draw|play|set|give|this|your|up to|if|rest|K\.O|look|trash)(.+)$/is))) {
      const f = m[2] ? quien(m[1].replace(/^a /, '')) : null, ev = /^K/.test(m[2] || '') ? 'alKo' : m[2] ? 'alBajar' : /play a Ch/.test(m[1]) ? 'alBajar' : /you activate/.test(m[1]) ? 'alEvento' : /opponent activates/.test(m[1]) ? 'alEventoR' : /damage/.test(m[1]) ? 'alDano' : '';
      if (ev && (f || !m[2])) { const b = cuerpo(m[3][0].toUpperCase() + m[3].slice(1)); ab.push({ k: [ev], ...a, ...(f && { f: ev === 'alKo' && /^a /.test(m[1]) ? f : { ...f, q: 'y' } }), ...(/trash/.test(m[2] || '') && { de: 'basura' }), l: b.l, ...(b.mal && { m: 1 }) }); if (b.mal) mano = 1; continue; }
    }
    // Coste: lo que va antes de los dos puntos
    const c = r.match(/^((?:(?!: )[^.\n]|DON!!|K\.O\.)+?):(?! Character\])\s+([\s\S]+)$/); let cs = null, si = null, resto = r;
    if (c && !/chooses? one$/i.test(c[1])) { let q = c[1].trim(); const i = q.match(/^If (.+?), (you may .+)$/i); if (i) { si = condicion(i[1]); q = i[2]; if (!si) { ab.push({ k, ...a, m: 1, l: [] }); mano = 1; fallos.push('C: ' + i[1]); continue; } } cs = costes(q); resto = c[2]; if (!cs) { ab.push({ k: k.length ? k : ['cont'], ...a, m: 1, l: [] }); mano = 1; fallos.push('$: ' + q); continue; } }
    const b = cuerpo(resto), o = { k: k.length ? k : ['cont'], ...a, ...(cs && { c: cs }), ...((si || a.si) && { si: [...(a.si || []), ...(si || [])] }), l: b.l, ...(b.mal && { m: 1 }) };
    if (!k.length) { // continuo: solo vale lo que se puede calcular en cada momento
      const plano = l => l.flatMap(y => y.o === 'si' ? plano(y.l) : [y]); if (!b.mal && !cs && b.l.length && plano(b.l).every(y => /^(?:poder|coste|clave|base)$/.test(y.o) && !y.d)) ab.push(o); else { mano = 1; ab.push({ k: ['cont'], m: 1, l: [] }); } continue;
    }
    if (b.mal) mano = 1; ab.push(o);
  }
  return { kw: [...new Set(kw)], ab, m: mano };
}
// Líderes muy jugados con efectos que no se parecen a los de nadie más
const Y1 = { q: 'y', z: 'C', n: 1 }, R1 = { o: 'robar', n: 1 }, D1 = { o: 'donMas', n: 1 }, R1C = { q: 'r', z: 'C', n: 1, h: 1 }, TIRA1 = { o: 'descartar', f: { n: 1, z: 'X' } }, TIRAES = { o: 'tiraPoder', f: { n: 99, z: 'X', alt: [{ z: 'E' }, { z: 'S' }] } };
const PROPIAS = {
  'OP12-020': [{ k: ['act'], don: 3, una: 1, si: [{ k: 'peleo' }], l: [{ o: 'activarme' }, { o: 'clave', yo: 1, k: 'noataca7', d: 't' }] }],
  'OP18-021': [{ k: ['counterDe'], f: { z: 'S' }, n: 3, l: [] }, { k: ['act'], una: 1, c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'S', ca: 5 }, de: 'm' }] }],
  'ST10-002': [{ k: ['act'], una: 1, si: [{ k: 'don08' }], l: [D1] }],
  'OP15-058': [{ k: ['regla'], donMax: 6, l: [] }, { k: ['act'], una: 1, si: [{ k: 'turno2' }], l: [D1, { o: 'donMas', n: 4, g: 1 }, { o: 'donDar', n: 4, f: Y1 }] }],
  'OP14-001': [{ k: ['act'], una: 1, l: [{ o: 'cambiaBase', f: { q: 'y', z: 'C', n: 2, t: ['Supernovas', 'Heart Pirates'] } }] }],
  'OP13-001': [{ k: ['rival'], don: 1, si: [{ k: 'donA', a: 5 }], l: [{ o: 'donPoder', f: { q: 'y', z: 'LC', n: 1, h: 1, alt: [{ z: 'L' }, { z: 'C', t: ['Straw Hat Crew'] }] } }] }],
  'OP12-061': [{ k: ['salvar'], una: 1, c: [{ o: 'vidaMano', n: 1 }], f: { q: 'y', z: 'C', n: 1, nom: ['Trafalgar Law'] }, l: [] }, { k: ['act'], una: 1, c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'rebaja', n: -2, f: { z: 'C', nom: ['Trafalgar Law'], ci: 4, cb: 1 } }] }],
  'OP18-004': [{ k: ['cont'], l: [5, 6, 7].map((i, j) => ({ o: 'si', c: [{ k: 'yoP', i }], l: [{ o: 'clave', yo: 1, k: ['prisa', 'destierro', 'imbloqueable'][j] }] })) }],
  'OP15-092': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'basura', i: 10 }], l: [{ o: 'base', yo: 1, n: 9 }, { o: 'coste', yo: 1, n: 10 }] }, { o: 'si', c: [{ k: 'basura', i: 20 }, { k: 'turnoR' }], l: [{ o: 'base', l: [{ q: 'y', z: 'L', n: 1 }], n: 7 }] }, { o: 'si', c: [{ k: 'basura', i: 30 }], l: [{ o: 'poder', yo: 1, n: 1 }] }] }],
  'OP15-119': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'donY', i: 6 }], l: [{ o: 'clave', yo: 1, k: 'prisa' }] }] }, { k: ['alEventoR', 'alBloqR'], l: [{ o: 'vidaPoder' }] }],
  'OP13-002': [{ k: ['rival'], una: 1, c: [{ o: 'descartar', f: { n: 1, z: 'X' } }], l: [{ o: 'poder', l: [{ q: 'r', z: 'LC', n: 1, h: 1 }], n: -2, d: 'b' }] }, { k: ['alDano'], don: 1, una: 'a', l: [R1] }, { k: ['alKo'], don: 1, una: 'a', f: { q: 'y', z: 'C', n: 1, pb: 1, pi: 6 }, l: [R1] }],
  'OP08-118': [{ k: ['jugar'], l: [{ o: 'poder', l: [{ q: 'r', z: 'C', n: 1, h: 1 }], n: -3, d: 'f' }, { o: 'poder', l: [{ q: 'r', z: 'C', n: 1, h: 1, noRef: 1 }], n: -2, d: 'f' }, { o: 'ko', l: [{ q: 'r', z: 'C', n: 1, h: 1, pa: 3 }] }] }],
  'OP08-074': [{ k: ['act'], una: 1, si: [{ k: 'hay', f: { q: 'y', z: 'C', n: 1, otro: 1, nom: ['Black Maria'] }, a: 0 }], l: [{ o: 'donMas', n: 5, g: 1 }, { o: 'luego', l: [{ o: 'donIgual' }] }] }],
  'OP14-104': [{ k: ['jugar'], l: [{ o: 'elige', ops: [[{ o: 'jugar', f: { n: 1, h: 1, z: 'C', t: ['Thriller Bark Pirates'], ca: 4 }, de: 'b' }], [{ o: 'basuraVida', v: 1, f: { n: 1, h: 1, z: 'C', t: ['Thriller Bark Pirates'], ca: 4 } }]] }] }, { k: ['trig'], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', ca: 4 }, de: 'b' }] }],
  'OP12-081': [{ k: ['atacar'], si: [{ k: 'atacaL' }, { k: 'hay', f: { q: 'y', z: 'C', n: 1, ci: 8 }, i: 2 }], l: [R1] }, { k: ['alBajarR'], una: 1, ci: 8, l: [{ o: 'vidaMano', n: 1, q: 'r' }] }],
  'OP08-062': [{ k: ['act'], c: [{ o: 'descartarme' }], si: [{ k: 'liderT', v: ['Big Mom Pirates'] }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ['Charlotte Katakuri'], ci: 3, cd: 'donR' }, de: 'm' }] }],
  'OP09-081': [{ k: ['regla'], sinEntrada: 1, l: [] }, { k: ['act'], c: [{ o: 'descartar', f: { n: 1, z: 'X' } }], l: [{ o: 'sinEntrada' }] }],
  'OP13-079': [{ k: ['inicioPartida'], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'S', t: ['Mary Geoise'] }, de: 'd' }] }, { k: ['act'], una: 'a', c: [{ o: 'descartar', f: { n: 1, z: 'X' } }], l: [R1] }, { k: ['act'], una: 'a', c: [{ o: 'tirarC', f: { n: 1, z: 'C', q: 'y', t: ['Celestial Dragons'] } }], l: [R1] }],
  'ST37-001': [{ k: ['atacar'], l: [{ o: 'robar', n: 2 }, { o: 'manoHasta', n: 7 }] }],
  'OP05-119': [{ k: ['jugar'], c: [{ o: 'donMenos', n: 10 }], l: [{ o: 'fondo', l: [{ q: 'y', z: 'C', n: 99, otro: 1 }] }, { o: 'turnoExtra' }] }, { k: ['act'], una: 1, c: [{ o: 'girarDon', n: 1 }], l: [D1] }],
  'EB01-061': [{ k: ['jugar'], l: [D1] }, { k: ['atacar'], l: [{ o: 'copiaPoder', f: { q: 'r', z: 'C', n: 1, h: 1 } }] }],
  /* Líderes y cartas de torneo hechos a mano (30-12-2026) */
  'EB06-001': [{ k: ['act'], c: [{ o: 'girarDon', n: 1 }], l: [{ o: 'si', c: [{ k: 'hay', f: { q: 'y', z: 'C', n: 1, dif: 1, t: ['East Blue'], t2: ['Straw Hat Crew'] }, i: 5 }], l: [{ o: 'baseRival' }] }] }],
  'EB03-001': [{ k: ['salvar'], una: 1, c: [TIRA1], f: { q: 'y', cb: 1, ci: 4, z: 'C', n: 1 }, l: [] }, { k: ['act'], c: [{ o: 'girarme' }], l: [{ o: 'poder', l: [R1C], n: -2, d: 't' }, { o: 'clave', k: 'prisa', d: 't', l: [{ ...Y1, h: 1, sinK: 'atacar' }] }] }],
  'OP17-020': [{ k: ['act'], una: 1, c: [{ o: 'cUno', ops: [[{ o: 'girarDon', n: 1 }], [TIRA1]] }], l: [{ o: 'dormir', l: [{ ...R1C, e: 'g' }] }] }],
  'OP12-040': [{ k: ['alTirarMano'], por: { q: 'y', t: ['Navy'], z: 'X', n: 1 }, l: [R1] }],
  'OP16-079': [{ k: ['alBajar'], f: { ...Y1, t: ['Land of Wano'] }, de: 'basura', l: [{ o: 'clave', k: 'prisa', d: 't', l: [{ ref: 1 }] }] }],
  'OP15-002': [{ k: ['atacar', 'rival'], l: [TIRAES] }, { k: ['act'], una: 1, si: [{ k: 'evento', i: 3 }], l: [R1] }],
  'OP03-001': [{ k: ['alAtaqueL'], f: { q: 'y', z: 'L', n: 1 }, l: [TIRAES] }],
  'OP15-022': [{ k: ['regla'], mazoFin: 1, l: [] }, { k: ['act'], una: 1, l: [{ o: 'moler', n: 4 }, { o: 'si', c: [{ k: 'mazo', a: 0 }], l: [{ o: 'enderezar', l: [{ ...Y1, h: 1 }] }] }] }],
  'OP14-060': [{ k: ['rival'], una: 1, c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'desvia', f: { q: 'y', z: 'LC', n: 1, alt: [{ z: 'L' }, { z: 'C', t: ['Donquixote Pirates'] }] } }] }],
  'OP14-079': [{ k: ['regla'], noQuita: 1, l: [] }, { k: ['act'], una: 1, c: [{ o: 'koC', f: { ...Y1, ti: ['Baroque Works'] } }], l: [{ o: 'coste', l: [R1C], n: -10, d: 't' }, { o: 'quiza', l: [{ o: 'moler', n: 2 }] }] }],
  'OP13-003': [{ k: ['regla'], donLider: 1, l: [] }, { k: ['cont'], l: [{ o: 'si', c: [{ k: 'donY', a: 9 }], l: [{ o: 'poder', yo: 1, n: -2 }] }] }],
  'ST22-001': [{ k: ['act'], una: 1, l: [{ o: 'manoArriba', f: { n: 1, z: 'X', ti: ['Whitebeard Pirates'] } }] }],
  'EB01-001': [{ k: ['counterDe'], f: { z: 'C', sc: 1, t: ['Land of Wano'] }, n: 1, l: [] }, { k: ['atacar'], don: 1, si: [{ k: 'hay', f: { ...Y1, ci: 5, t: ['Land of Wano'] }, i: 1 }], l: [{ o: 'poder', yo: 1, n: 1, d: 'i' }] }],
  'OP05-001': [{ k: ['salvar'], don: 1, tu: 0, una: 1, f: { ...Y1, pi: 5 }, c: [{ o: 'poderEse', n: -1 }], l: [] }],
  'OP05-060': [{ k: ['act'], una: 1, c: [{ o: 'vidaMano', n: 1 }], l: [{ o: 'si', c: [{ k: 'o', l: [[{ k: 'donY', a: 0 }], [{ k: 'donY', i: 3 }]] }], l: [D1] }] }],
  'OP05-098': [{ k: ['alVida'], de: 'y', tu: 0, una: 1, si: [{ k: 'vidaY', a: 0 }], l: [{ o: 'vidaMas', n: 1 }, { o: 'descartar', n: 1, f: { n: 1, z: 'X' } }] }],
  'OP06-021': [{ k: ['act'], una: 1, l: [{ o: 'elige', ops: [[{ o: 'girar', l: [{ ...R1C, ca: 4 }] }], [{ o: 'coste', l: [R1C], n: -1, d: 't' }]] }] }],
  'OP06-080': [{ k: ['atacar'], don: 1, c: [{ o: 'girarDon', n: 2 }, TIRA1], l: [{ o: 'moler', n: 2 }, { o: 'jugar', f: { n: 1, h: 1, z: 'C', t: ['Thriller Bark Pirates'], ca: 4 }, de: 'b' }] }],
  'OP07-001': [{ k: ['act'], una: 1, si: [{ k: 'donDado', i: 1 }], l: [{ o: 'donMueve', n: 2, f: Y1 }] }],
  'OP07-038': [{ k: ['alQuito'], tu: 1, una: 1, si: [{ k: 'manoY', a: 5 }], l: [R1] }],
  'OP07-059': [{ k: ['atacar'], c: [{ o: 'donMenos', n: 3 }], l: [{ o: 'si', c: [{ k: 'hay', f: { ...Y1, t: ['Foxy Pirates'] }, i: 3 }], l: [{ o: 'dormir', l: [{ q: 'r', z: 'L', e: 'g', n: 99 }, { ...R1C, e: 'g' }] }] }] }],
  'OP07-097': [{ k: ['cont'], l: [{ o: 'clave', yo: 1, k: 'noataca' }] }, { k: ['act'], una: 1, c: [{ o: 'girarDon', n: 1 }], l: [{ o: 'elige', ops: [[{ o: 'jugar', f: { n: 1, h: 1, z: 'X', t: ['Egghead'], ca: 5 }, de: 'm' }], [{ o: 'manoVida', v: 1, f: { n: 1, h: 1, z: 'X', t: ['Egghead'], ca: 5 } }]] }] }],
  'OP08-098': [{ k: ['atacar'], don: 1, l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', t: ['Shandian Warrior'], cd: 'donY' }, de: 'm' }, { o: 'hecho', l: [{ o: 'vidaMano', n: 1 }] }] }],
  'OP10-003': [{ k: ['fin'], si: [{ k: 'hay', f: { ...Y1, t: ['Donquixote Pirates'], pi: 6 }, i: 1 }], l: [{ o: 'donActivo', n: 1 }] }, { k: ['alEvento'], tu: 0, una: 1, l: [D1] }],
  'OP10-022': [{ k: ['act'], don: 1, una: 1, si: [{ k: 'sumaC', i: 5 }], c: [{ o: 'volverC', f: Y1 }], l: [{ o: 'revVida', f: { n: 1, z: 'C', t: ['Supernovas'], ca: 5 } }] }],
  'OP10-042': [{ k: ['cont'], l: [{ o: 'coste', l: [{ n: 99, q: 'y', cb: 1, ci: 2, t: ['Dressrosa'], z: 'C' }], n: 1 }] }, { k: ['alSalir'], ajeno: 1, tu: 0, una: 1, f: { ...Y1, t: ['Dressrosa'] }, si: [{ k: 'manoY', a: 5 }], l: [R1] }],
  'OP09-022': [{ k: ['regla'], entraG: 1, l: [] }, { k: ['act'], una: 1, c: [{ o: 'girarDon', n: 3 }], l: [{ o: 'donMas', n: 1, g: 1 }, { o: 'jugar', f: { n: 1, h: 1, ca: 5, t: ['ODYSSEY'], z: 'C' }, de: 'm' }] }],
  'ST01-001': [{ k: ['act'], una: 1, l: [{ o: 'donDar', n: 1, f: { q: 'y', z: 'LC', n: 1 } }] }],
  'ST04-001': [{ k: ['act'], una: 1, c: [{ o: 'donMenos', n: 7 }], l: [{ o: 'vidaFuera', n: 1, q: 'r' }] }],
  'PRB01-001': [{ k: ['act'], una: 1, l: [{ o: 'clave', k: 'prisa', d: 't', l: [{ ...Y1, h: 1, ca: 8, sinK: 'jugar' }] }] }],
  'ST11-001': [{ k: ['atacar'], don: 1, una: 1, l: [{ o: 'mirar', n: 1, f: { n: 1, h: 1, z: 'X', t: ['FILM'] }, r: 'f' }] }],
  'OP01-060': [{ k: ['atacar'], don: 2, c: [{ o: 'girarDon', n: 1 }], l: [{ o: 'revelar', f: { n: 1, z: 'C', t: ['The Seven Warlords of the Sea'], ca: 4 }, j: 1, g: 1 }] }],
  'OP02-093': [{ k: ['act'], don: 1, una: 1, l: [{ o: 'coste', l: [R1C], n: -1, d: 't' }, { o: 'si', c: [{ k: 'hay', f: { ca: 0, z: 'C', n: 1 }, i: 1 }], l: [{ o: 'poder', yo: 1, n: 1, d: 't' }] }] }],
  'ST13-001': [{ k: ['act'], don: 1, una: 1, c: [{ o: 'vidaC', f: { ...Y1, ci: 3, pi: 7 } }], l: [{ o: 'poder', l: [{ ...Y1, h: 1 }], n: 2, d: 'i' }] }],
  'ST13-002': [{ k: ['act'], don: 2, una: 1, l: [{ o: 'mirar', n: 5, f: { n: 1, h: 1, ca: 5, ci: 5, z: 'C' }, a: 'v', v: 1, r: 'f' }] }, { k: ['fin'], l: [{ o: 'tiraCara' }] }],
  'ST13-003': [{ k: ['regla'], caraFondo: 1, l: [] }, { k: ['act'], don: 2, una: 1, c: [TIRA1], si: [{ k: 'vidaY', a: 0 }], l: [{ o: 'basuraVida', de: 'mb', v: 1, f: { n: 2, h: 1, z: 'C', ca: 5, ci: 5 } }] }],
  'OP04-040': [{ k: ['atacar'], don: 1, si: [{ k: 'vidaMano', a: 4 }], l: [{ o: 'si', c: [{ k: 'hay', f: { ...Y1, ci: 8 }, i: 1 }], l: [{ o: 'elige', ops: [[{ o: 'vidaMas', n: 1 }], [R1]] }] }, { o: 'si', c: [{ k: 'hay', f: { ...Y1, ci: 8 }, a: 0 }], l: [R1] }] }],
  'OP03-022': [{ k: ['atacar'], don: 2, c: [{ o: 'girarDon', n: 1 }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', ca: 4, tr: 1 }, de: 'm' }] }],
  'OP03-040': [{ k: ['regla'], mazoGana: 1, l: [] }, { k: ['dano'], don: 1, l: [{ o: 'moler', n: 1 }] }],
  'OP03-076': [{ k: ['alKo'], tu: 1, una: 1, f: { q: 'r', z: 'C', n: 1 }, c: [{ o: 'descartar', f: { n: 2, z: 'X' } }], l: [{ o: 'activarme' }] }],
  'OP02-002': [{ k: ['alDarDon'], tu: 1, f: { q: 'y', z: 'LC', n: 1 }, l: [{ o: 'coste', l: [{ ...R1C, ca: 7 }], n: -1, d: 't' }] }],
  'OP02-026': [{ k: ['alBajar'], una: 1, de: 'mano', f: { ...Y1, sinEf: 1 }, si: [{ k: 'hay', f: Y1, a: 3 }], l: [{ o: 'donActivo', n: 2 }] }],
  'OP02-025': [{ k: ['act'], una: 1, si: [{ k: 'hay', f: Y1, a: 1 }], l: [{ o: 'rebaja', n: -1, f: { z: 'C', t: ['Land of Wano'], ci: 3, cb: 1 } }] }],
  'OP01-002': [{ k: ['act'], una: 1, c: [{ o: 'girarDon', n: 2 }], l: [{ o: 'si', c: [{ k: 'hay', f: Y1, i: 5 }], l: [{ o: 'volver', l: [Y1] }, { o: 'jugar', otroC: 1, f: { n: 1, h: 1, z: 'C', ca: 5 }, de: 'm' }] }] }],
  'OP01-062': [{ k: ['alEvento'], don: 1, una: 1, si: [{ k: 'manoY', a: 4 }], l: [{ o: 'quiza', l: [R1] }] }],
  'P-086': [{ k: ['act'], una: 1, c: [{ o: 'donMenos', n: 3 }, { o: 'fondoC', f: { ...Y1, pi: 3 } }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', t: ['Heart Pirates'], ca: 4 }, de: 'm' }] }],
  'ST33-004': [{ k: ['mano'], si: [{ k: 'tirado' }], n: -3, l: [] }],
  'OP13-119': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'vidaY', a: 3 }], l: [{ o: 'clave', yo: 1, k: 'prisa' }] }] }, { k: ['jugar'], l: [{ o: 'donDar', n: 1, f: { q: 'y', z: 'L', n: 1 } }, { o: 'volver', l: [{ ...R1C, ca: 5 }] }, { o: 'hecho', l: [{ o: 'rivalJuega', f: { n: 1, h: 1, z: 'C', ca: 4 } }] }] }],
  'EB02-030': [{ k: ['counter'], l: [{ o: 'escudo' }] }, { k: ['trig'], l: [R1] }],
  'OP06-033': [{ k: ['jugar'], c: [{ o: 'cUno', ops: [[{ o: 'descartar', f: { n: 1, z: 'X', alt: [{ z: 'X', t: ['Fish-Man'] }, { z: 'X', nom: ['The Ark Noah'] }] } }], [{ o: 'tirarC', f: { q: 'y', z: 'S', n: 1, nom: ['The Ark Noah'] } }]] }], l: [{ o: 'ko', l: [{ ...R1C, e: 'g' }] }] }],
  'OP08-045': [{ k: ['salvar'], c: [{ o: 'descartarme' }], l: [R1] }],
  'ST30-009': [{ k: ['salvar'], s: 'e', f: { ...Y1, pb: 1, pa: 6, pi: 6 }, c: [{ o: 'descartarme' }], l: [R1] }],
  'OP18-056': [{ k: ['cont'], don: 1, l: [{ o: 'poder', yo: 1, n: 1 }] }, { k: ['jugar'], c: [{ o: 'fondoC', f: { ...Y1, otro: 1, ti: ['Baroque Works'] } }], l: [{ o: 'rivalDescarta', n: 1 }] }],
  'OP17-072': [{ k: ['rival'], una: 1, c: [TIRA1], l: [{ o: 'poder', n: 1, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }] }],
  'OP16-043': [{ k: ['ko'], l: [{ o: 'volver', l: [{ ...R1C, ca: 5 }] }] }],
  'OP05-073': [{ k: ['jugar'], c: [TIRA1], l: [{ o: 'donMas', n: 1, g: 1 }] }, { k: ['trig'], c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'yoJugar' }] }],
  'OP05-056': [{ k: ['jugar'], c: [{ o: 'fondoC', f: { ...Y1, otro: 1 } }], l: [R1] }],
  'OP05-079': [{ k: ['jugar'], l: [{ o: 'basuraR', n: 3, el: 1 }] }],
  'OP15-091': [{ k: ['jugar'], l: [{ o: 'basuraR', n: 1, h: 1 }] }],
  'OP06-092': [{ k: ['jugar'], l: [{ o: 'elige', ops: [[{ o: 'tirar', l: [{ ...R1C, ca: 4 }] }], [{ o: 'basuraR', n: 3, el: 1 }]] }] }],
  'OP07-093': [{ k: ['jugar'], c: [{ o: 'basuraFondo', f: { n: 3, z: 'X' } }], l: [{ o: 'rivalDescarta', n: 1 }, { o: 'basuraR', n: 1, h: 1 }] }],
  'OP11-072': [{ k: ['act'], una: 1, c: [{ o: 'donMenos', n: 1 }, { o: 'girarme' }], l: [{ o: 'basuraR', n: 2, el: 1 }, { o: 'vidaMano', n: 1 }] }],
  'OP13-025': [{ k: ['jugar'], si: [{ k: 'o', l: [[{ k: 'liderT', v: ['FILM'] }], [{ k: 'liderA', v: 'Strike' }]] }], l: [{ o: 'donActivo', n: 1 }] }],
  'OP13-035': [{ k: ['fin'], l: [{ o: 'elige', ops: [[{ o: 'activarme' }], [{ o: 'donActivo', n: 1 }]] }] }],
  'OP13-078': [{ k: ['alSalir'], ajeno: 2, una: 1, f: { ...Y1, ti: ['Roger Pirates'] }, l: [{ o: 'donMas', n: 1, g: 1 }] }],
  'OP09-080': [{ k: ['alSalir'], ajeno: 2, tu: 0, c: [{ o: 'girarme' }], f: { ...Y1, t: ['Straw Hat Crew'] }, l: [{ o: 'donMas', n: 1, g: 1 }] }],
  'OP08-046': [{ k: ['alQuito'], tu: 1, una: 1, si: [{ k: 'manoR', i: 5 }], l: [{ o: 'rivalFondo', n: 1 }, { o: 'girarme' }] }],
  'OP07-031': [{ k: ['alGiro'], tu: 1, una: 1, l: [R1, { o: 'descartar', n: 1, f: { n: 1, z: 'X' } }] }],
  'OP10-036': [{ k: ['alGiro'], tu: 1, una: 1, l: [{ o: 'donActivo', n: 1 }] }],
  'ST17-005': [{ k: ['act'], una: 1, c: [{ o: 'manoFondo', n: 1, arr: 1 }], l: [{ o: 'donDar', n: 2, f: { q: 'y', z: 'LC', n: 1 } }] }],
  'ST13-004': [{ k: ['jugar'], l: [{ o: 'vidaMas', n: 1 }, { o: 'vidaMazo' }] }],
  'ST13-016': [{ k: ['jugar'], l: [{ o: 'vidaMazo' }] }],
  'P-074': [{ k: ['act'], c: [{ o: 'volverme' }], l: [{ o: 'ojear', n: 5 }] }],
  'ST03-010': [{ k: ['jugar'], l: [{ o: 'ojear', n: 3 }] }, { k: ['trig'], l: [{ o: 'yoJugar' }] }],
  'OP10-026': [{ k: ['act'], c: [{ o: 'basuraFondo', f: { n: 1, z: 'C', nom: ["Kin'emon"], pa: 0 } }, { o: 'fondome' }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ["Kin'emon"], ca: 6, ci: 6 }, de: 'm' }] }],
  'OP10-027': [{ k: ['act'], c: [{ o: 'basuraFondo', f: { n: 1, z: 'C', nom: ["Kin'emon"], pa: 1, pi: 1 } }, { o: 'fondome' }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ["Kin'emon"], ca: 6, ci: 6 }, de: 'm' }] }],
  'EB01-011': [{ k: ['act'], c: [{ o: 'girarme' }, { o: 'fondoC', f: { ...Y1, pb: 1, pa: 1, pi: 1 } }], l: [R1] }],
  'EB01-030': [{ k: ['act'], c: [{ o: 'manoFondo', n: 1 }, { o: 'fondome' }], l: [{ o: 'robar', n: 2 }] }, { k: ['trig'], l: [{ o: 'yoJugar' }] }],
  'OP04-073': [{ k: ['act'], c: [{ o: 'tirarC', f: { ...Y1, otro: 1, ti: ['Baroque Works'] } }, { o: 'descartarme' }], l: [D1] }, { k: ['trig'], l: [{ o: 'yoJugar' }] }],
  'OP09-058': [{ k: ['main'], l: [{ o: 'volver', el: 1, l: [{ q: 'r', z: 'C', n: 1, ca: 6 }] }] }, { k: ['trig'], l: [{ o: 'volver', l: [{ z: 'C', n: 1, h: 1, ca: 3 }] }] }],
  'ST13-009': [{ k: ['jugar'], c: [{ o: 'vidaGirar', n: 1, v: 0 }], si: [{ k: 'manoR', i: 7 }], l: [{ o: 'vidaFuera', n: 1, q: 'r' }] }],
  'ST04-003': [{ k: ['jugar'], c: [{ o: 'donMenos', n: 5 }], l: [{ o: 'ko', l: [{ ...R1C, ca: 6 }] }, { o: 'clave', yo: 1, k: 'prisa', d: 't' }] }],
  'OP01-120': [{ k: ['atacar'], l: [{ o: 'sinBloq', p: 2, d: 'b' }] }],
  'OP03-002': [{ k: ['atacar'], don: 1, l: [{ o: 'sinBloq', p: 2, d: 'b' }] }],
  'OP06-116': [{ k: ['main'], l: [{ o: 'elige', ops: [[{ o: 'ko', l: [{ ...R1C, ca: 5 }] }], [{ o: 'si', c: [{ k: 'vidaR', a: 1, i: 1 }], l: [{ o: 'dano', n: 1 }] }]] }, { o: 'vidaMano', n: 1 }] }, { k: ['trig'], l: [R1] }],
  'OP06-113': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'hay', f: { ...Y1, t: ['Shandian Warrior'], no: ['Raki'] }, i: 1 }], l: [{ o: 'clave', yo: 1, k: 'bloqueador' }] }] }],
  'OP06-014': [{ k: ['rival'], l: [{ o: 'tiraPoder', f: { n: 99, z: 'X', t: ['FILM'] }, l: [{ q: 'y', z: 'LC', n: 1 }] }] }],
  'ST16-002': [{ k: ['rival'], l: [{ o: 'tiraPoder', f: { n: 99, z: 'X', t: ['Music'] }, l: [{ q: 'y', z: 'LC', n: 1 }] }] }],
  'P-051': [{ k: ['atacar'], l: [{ o: 'tiraPoder', f: { n: 99, z: 'X' } }] }],
  'OP05-104': [{ k: ['jugar'], c: [{ o: 'fondoC', f: { q: 'y', z: 'S', n: 1 } }], l: [R1, { o: 'descartar', n: 1, f: { n: 1, z: 'X' } }] }],
  'OP04-048': [{ k: ['jugar'], l: [{ o: 'manoNueva' }] }],
  'P-002': [{ k: ['main', 'trig'], l: [{ o: 'manoNueva' }] }],
  'P-046': [{ k: ['jugar'], l: [{ o: 'quiza', l: [{ o: 'manoNueva', fondo: 1 }] }] }],
  'P-071': [{ k: ['ko'], l: [{ o: 'quiza', l: [{ o: 'yoMano' }] }] }],
  'P-007': [{ k: ['cont'], don: 1, l: [{ o: 'clave', yo: 1, k: 'nokoAStrike' }] }],
  'OP02-110': [{ k: ['bloq'], l: [{ o: 'clave', k: 'noataca', d: 't', l: [{ ...R1C, ca: 6 }] }] }],
  'OP01-085': [{ k: ['jugar'], si: [{ k: 'liderT', v: ['Baroque Works'] }], l: [{ o: 'clave', k: 'noataca', d: 'f', l: [{ ...R1C, ca: 4 }] }] }],
  'OP07-075': [{ k: ['counter'], c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'poder', n: -2, d: 't', l: [{ q: 'r', z: 'L', n: 1, h: 1 }, R1C] }] }],
  'EB01-038': [{ k: ['counter'], c: [{ o: 'donMenos', n: 1 }], si: [{ k: 'liderT', v: ['Baroque Works'] }], l: [{ o: 'desvia', f: Y1 }] }, { k: ['trig'], c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'robar', n: 2 }] }],
  'OP08-038': [{ k: ['main'], c: [{ o: 'girarC', f: { q: 'y', z: 'C', n: 2 } }], l: [{ o: 'clave', k: 'nokoE', d: 'f', l: [{ q: 'y', z: 'C', n: 99 }] }] }, { k: ['trig'], l: [{ o: 'girar', l: [{ ...R1C, ca: 3 }] }] }],
  'OP09-033': [{ k: ['jugar'], si: [{ k: 'hay', f: { ...Y1, e: 'g' }, i: 2 }], l: [{ o: 'clave', k: 'nokoE', d: 'f', l: [{ q: 'y', z: 'C', n: 99, t: ['ODYSSEY', 'Straw Hat Crew'] }] }] }],
  'OP10-070': [{ k: ['jugar'], l: [{ o: 'clave', k: 'nokoE', d: 'f', l: [{ q: 'y', z: 'C', n: 99, pb: 1, pa: 1 }] }] }],
  'OP07-033': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'hay', f: Y1, i: 3 }], l: [{ o: 'clave', k: 'nokoE', l: [{ q: 'y', z: 'C', n: 99, ca: 3, no: ['Monkey.D.Luffy'] }] }] }] }],
  'ST06-016': [{ k: ['counter'], l: [{ o: 'poder', n: 2, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }] }, { k: ['trig'], l: [R1, { o: 'clave', k: 'noko', d: 't', l: [{ q: 'y', z: 'C', n: 99 }] }] }],
  'OP18-005': [{ k: ['cont'], tu: 1, l: [{ o: 'poder', yo: 1, n: 1, por: ['hayY', 1, { z: 'C', nom: ['Kung Fu Jugon'] }] }] }],
  'EB05-005': [{ k: ['jugar'], l: [{ o: 'poder', n: 2, d: 't', l: [{ q: 'y', z: 'C', n: 3, h: 1, t: ['Revolutionary Army'], tr: 1 }] }] }, { k: ['act'], c: [{ o: 'descartarme' }], l: [{ o: 'poder', n: -2, d: 't', l: [R1C] }] }],
  'OP17-117': [{ k: ['counter'], l: [{ o: 'poder', n: 3, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1, nom: ['Charlotte Linlin'] }] }] }, { k: ['trig'], l: [{ o: 'rivalEvita', p: 'mano', n: 3, l: [{ o: 'ko', l: [{ ...R1C, ca: 6 }] }] }] }],
  'OP12-096': [{ k: ['main'], l: [{ o: 'si', c: [{ k: 'hay', f: { ...Y1, ci: 8 }, i: 1 }], l: [{ o: 'ko', l: [{ ...R1C, ca: 6 }] }] }, { o: 'si', c: [{ k: 'hay', f: { ...Y1, ci: 8 }, a: 0 }], l: [{ o: 'ko', l: [{ ...R1C, ca: 4 }] }] }] }, { k: ['trig'], l: [R1, { o: 'moler', n: 1 }] }],
  'OP12-075': [{ k: ['jugar'], l: [{ o: 'ko', l: [{ ...R1C, ca: 3 }] }, { o: 'rivalDonMas' }] }, { k: ['trig'], c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'yoJugar' }] }],
  'OP09-017': [{ k: ['cont'], don: 1, l: [{ o: 'si', c: [{ k: 'liderT', v: ['Kid Pirates'] }, { k: 'hay', f: { ...{ q: 'y', z: 'L', n: 1 }, pi: 7 }, i: 1 }], l: [{ o: 'clave', yo: 1, k: 'prisa' }] }] }],
  'OP09-018': [{ k: ['main'], l: [{ o: 'ko', l: [{ ...R1C, n: 2, totp: 4 }] }] }],
  'OP05-007': [{ k: ['jugar'], l: [{ o: 'ko', l: [{ ...R1C, n: 2, totp: 4 }] }] }],
  'OP08-006': [{ k: ['cont'], tu: 1, l: [{ o: 'si', c: [{ k: 'enBasura', f: { z: 'X', nom: ['Kuromarimo'] } }, { k: 'enBasura', f: { z: 'X', nom: ['Chess'] } }], l: [{ o: 'poder', yo: 1, n: 2 }] }] }],
  'OP08-102': [{ k: ['jugar'], c: [TIRA1], l: [{ o: 'ko', l: [{ ...R1C, cd: 'vidaY' }] }] }],
  'OP06-088': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'hay', f: { ...{ q: 'y', z: 'L', n: 1 }, t: ['Dressrosa'], e: 'a' }, i: 1 }], l: [{ o: 'poder', yo: 1, n: 2 }] }] }],
  'OP06-011': [{ k: ['act'], una: 1, c: [{ o: 'girarC', f: { q: 'y', z: 'X', n: 1, nom: ['Uta'] } }], l: [{ o: 'poder', yo: 1, n: 5, d: 't' }] }],
  'OP04-094': [{ k: ['main'], l: [{ o: 'si', c: [{ k: 'basura', i: 15 }], l: [{ o: 'ko', l: [{ ...R1C, ca: 6 }] }] }, { o: 'si', c: [{ k: 'basura', a: 14 }], l: [{ o: 'ko', l: [{ ...R1C, ca: 4 }] }] }] }, { k: ['trig'], c: [{ o: 'girarC', f: { q: 'y', z: 'L', n: 1 } }], l: [{ o: 'ko', l: [{ ...R1C, ca: 5 }] }] }],
  'OP04-118': [{ k: ['cont'], l: [{ o: 'clave', k: 'prisa', l: [{ q: 'y', z: 'C', n: 99, co: 'R', ci: 3, otro: 1 }] }] }],
  'ST01-002': [{ k: ['atacar'], don: 2, l: [{ o: 'sinBloq', i: 5, d: 'b' }] }, { k: ['trig'], l: [{ o: 'yoJugar' }] }],
  'ST01-004': [{ k: ['cont'], don: 2, l: [{ o: 'clave', yo: 1, k: 'prisa' }] }],
  'ST01-016': [{ k: ['main'], l: [{ o: 'clave', k: 'imbloqueable', d: 't', l: [{ q: 'y', z: 'LC', n: 1, h: 1, t: ['Straw Hat Crew'] }] }] }, { k: ['trig'], l: [{ o: 'ko', l: [{ ...R1C, ca: 3, kw: 'bloqueador' }] }] }],
  'ST01-017': [{ k: ['act'], c: [{ o: 'girarme' }], l: [{ o: 'poder', n: 1, d: 't', l: [{ q: 'y', z: 'LC', n: 1, h: 1, t: ['Straw Hat Crew'] }] }] }],
  'OP01-004': [{ k: ['alEventoR'], don: 1, tu: 1, una: 1, l: [R1] }],
  'OP01-098': [{ k: ['jugar'], l: [{ o: 'mirar', n: 99, f: { n: 1, h: 1, z: 'X', nom: ['Artificial Devil Fruit SMILE'] }, a: 'm', r: 'f' }, { o: 'barajar' }] }],
  'OP03-096': [{ k: ['main'], l: [{ o: 'ko', l: [{ q: 'r', n: 1, h: 1, alt: [{ z: 'C', ca: 0 }, { z: 'S', ca: 3 }] }] }] }, { k: ['trig'], l: [{ o: 'robar', n: 2 }] }],
  'OP02-069': [{ k: ['counter'], l: [{ o: 'poder', n: 6, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }, { o: 'robarHasta', n: 2 }] }, { k: ['trig'], l: [{ o: 'volver', l: [{ z: 'C', n: 1, h: 1, ca: 7 }] }] }],
  'OP10-080': [{ k: ['counter'], l: [{ o: 'poder', n: 4, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }, { o: 'si', c: [{ k: 'donY', i: 7 }, { k: 'manoY', a: 5 }], l: [R1] }] }, { k: ['trig'], l: [D1] }],
  'OP09-092': [{ k: ['act'], c: [{ o: 'girarme' }], si: [{ k: 'manoMenos', d: 3 }], l: [{ o: 'robar', n: 2 }, { o: 'descartar', n: 1, f: { n: 1, z: 'X' } }] }],
  'OP05-109': [{ k: ['alTrig'], una: 1, l: [{ o: 'robar', n: 2 }, { o: 'descartar', n: 2, f: { n: 2, z: 'X' } }] }],
  'OP13-106': [{ k: ['alTrig'], tu: 0, l: [{ o: 'clave', yo: 1, k: 'bloqueador', d: 't' }] }, { k: ['trig'], l: [{ o: 'yoJugar' }] }],
  'P-024': [{ k: ['main'], l: [{ o: 'poder', n: 1, d: 't', por: ['hayY', 1, { z: 'C' }], l: [{ q: 'y', z: 'L', n: 1 }] }] }, { k: ['trig'], l: [{ o: 'poder', n: 1, d: 't', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }] }],
  'P-160': [{ k: ['jugar'], l: [{ o: 'mirar', n: 5, f: { n: 1, h: 1, at: 'Wisdom', z: 'X' }, a: 'm', r: 'f' }, { o: 'descartar', n: 1, f: { n: 1, z: 'X' } }] }, { k: ['trig'], l: [{ o: 'si', c: [{ k: 'vidaY', a: 2 }], l: [{ o: 'yoJugar' }] }] }],
  'OP08-049': [{ k: ['jugar'], l: [{ o: 'revelar', f: { n: 1, z: 'X', ti: ['Whitebeard Pirates'] }, ab: 1, l: [{ o: 'clave', yo: 1, k: 'prisa', d: 't' }] }] }],
  'OP08-054': [{ k: ['counter'], l: [{ o: 'poder', n: 3, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }, { o: 'revelar', f: { n: 1, z: 'C', ti: ['Whitebeard Pirates'], ca: 3 }, j: 1, ab: 1 }] }],
  'ST12-017': [{ k: ['counter'], l: [{ o: 'poder', n: 2, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }, { o: 'revelar', f: { n: 1, z: 'C', ca: 2, ci: 2 }, j: 1, ab: 1 }] }],
  'OP06-057': [{ k: ['main'], l: [{ o: 'poder', n: 1, d: 't', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }, { o: 'revelar', f: { n: 1, z: 'C', ca: 2, ci: 2 }, j: 1, ab: 1 }] }, { k: ['trig'], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', ca: 2, ci: 2 }, de: 'm' }] }],
  'ST13-006': [{ k: ['jugar'], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ['Sabo'], ca: 2, ci: 2 }, de: 'm' }, { o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ['Portgas.D.Ace'], ca: 2, ci: 2 }, de: 'm' }, { o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ['Monkey.D.Luffy'], ca: 2, ci: 2 }, de: 'm' }] }],
  'OP16-105': [{ k: ['trig'], si: [{ k: 'vidaY', a: 1 }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ['Absalom'], ca: 4 }, de: 'b' }, { o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ['Dr. Hogback'], ca: 4 }, de: 'b' }, { o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ['Perona'], ca: 4 }, de: 'b' }] }],
  'OP02-051': [{ k: ['jugar'], l: [{ o: 'robarHasta', n: 3 }, { o: 'jugar', f: { n: 1, h: 1, z: 'C', co: 'B', t: ['Impel Down'], ca: 6 }, de: 'm' }] }],
  'OP11-091': [{ k: ['jugar'], l: [{ o: 'basuraR', n: 3, el: 1, f: { z: 'E' } }] }],
  'OP01-099': [{ k: ['cont'], l: [{ o: 'clave', k: 'nokoB', l: [{ q: 'y', z: 'C', n: 99, t: ['Kurozumi Clan'], no: ['Kurozumi Semimaru'] }] }] }],
  'OP02-027': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'donA', a: 0 }], l: [{ o: 'clave', yo: 1, k: 'nofuera' }] }] }],
  'OP11-046': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'solo', f: { z: 'C', ti: ['GERMA'] } }], l: [{ o: 'clave', yo: 1, k: 'nokoE' }, { o: 'clave', yo: 1, k: 'nogiraE' }] }] }],
  'OP07-069': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'donMenos' }], l: [{ o: 'clave', k: 'nokoE', l: [{ q: 'y', z: 'C', n: 99, t: ['Foxy Pirates'], no: ['Pickles'] }] }] }] }],
  'OP05-058': [{ k: ['main'], l: [{ o: 'fondo', l: [{ z: 'C', n: 99, ca: 3 }] }, { o: 'manoA', n: 5 }, { o: 'manoA', n: 5, q: 'r' }] }, { k: ['trig'], l: [{ o: 'fondo', l: [{ z: 'C', n: 99, ca: 2 }] }] }],
  'EB06-026': [{ k: ['jugar'], c: [{ o: 'volverC', f: { ...Y1, t: ['Dressrosa'], pb: 1, pi: 8 } }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ['Sabo'], cd: 'donY' }, de: 'm' }] }],
  'OP15-059': [{ k: ['rival'], c: [{ o: 'girarme' }], l: [{ o: 'rivalEvita', p: 'donA', n: 1, l: [{ o: 'poder', n: -2, d: 't', l: [{ q: 'r', z: 'LC', n: 1, h: 1 }] }] }] }],
  'OP05-099': [{ k: ['rival'], c: [{ o: 'girarme' }], l: [{ o: 'rivalEvita', p: 'vida', n: 1, l: [{ o: 'poder', n: -2, d: 't', l: [{ q: 'r', z: 'LC', n: 1, h: 1 }] }] }] }],
  'OP13-057': [{ k: ['main'], c: [{ o: 'girarDon', n: 1 }], l: [{ o: 'si', c: [{ k: 'vidaY', a: 1 }], l: [{ o: 'clave', k: 'imbloqueable', d: 't', l: [{ q: 'y', z: 'L', n: 1 }] }] }] }, { k: ['counter'], l: [{ o: 'poder', n: 3, d: 'b', l: [{ q: 'y', z: 'L', n: 1 }] }] }],
  'OP11-050': [{ k: ['atacar'], c: [{ o: 'descartar', f: { n: 1, z: 'X', t: ['Firetank Pirates'] } }], l: [{ o: 'elige', ops: [[{ o: 'volver', l: [{ z: 'C', n: 1, h: 1, ca: 1 }] }], [{ o: 'fondo', l: [{ z: 'C', n: 1, h: 1, ca: 1 }] }]] }] }],
  'OP04-043': [{ k: ['atacar'], don: 1, l: [{ o: 'elige', ops: [[{ o: 'volver', l: [{ z: 'C', n: 1, h: 1, ca: 2 }] }], [{ o: 'fondo', l: [{ z: 'C', n: 1, h: 1, ca: 2 }] }]] }] }],
  'P-082': [{ k: ['jugar'], tu: 1, si: [{ k: 'o', l: [[{ k: 'liderT', v: ['Cross Guild'] }], [{ k: 'liderT', v: ['Baroque Works'] }]] }], l: [{ o: 'fondo', l: [{ ...R1C, pa: 2 }] }] }],
  'OP11-023': [{ k: ['mano'], si: [{ k: 'liderT', v: ['Fish-Man'] }, { k: 'vidaY', a: 3 }, { k: 'girR', i: 5 }], n: -3, l: [] }, { k: ['trig'], l: [{ o: 'girar', l: [{ ...R1C, ca: 4 }] }] }],
  'ST27-004': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'liderT', v: ['Blackbeard Pirates'] }], l: [{ o: 'clave', yo: 1, k: 'bloqueador' }, { o: 'coste', yo: 1, n: 1, por: ['basura', 4] }] }] }, { k: ['jugar'], l: [{ o: 'descartar', n: 1, f: { n: 1, z: 'X' } }] }],
  'EB02-009': [{ k: ['act'], c: [{ o: 'girarme' }], l: [{ o: 'donMueve', n: 1, f: { ...Y1, t: ['Straw Hat Crew'] } }] }],
  'OP10-098': [{ k: ['main'], si: [{ k: 'menosPj', d: 2 }], l: [{ o: 'ko', l: [{ ...R1C, cb: 1, ca: 6 }, { ...R1C, cb: 1, ca: 4 }] }] }, { k: ['trig'], l: [{ o: 'clave', k: 'negada', d: 't', l: [{ q: 'r', z: 'L', n: 1, h: 1 }, R1C] }] }],
  'OP08-029': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'yoA' }], l: [{ o: 'clave', k: 'nokoE', l: [{ q: 'y', z: 'C', n: 99, t: ['Minks'], ca: 3, no: ['Pekoms'] }] }] }] }],
  'OP04-119': [{ k: ['cont'], tu: 0, l: [{ o: 'si', c: [{ k: 'yoG' }], l: [{ o: 'clave', k: 'nokoE', l: [{ q: 'y', z: 'C', n: 99, e: 'a', cb: 1, ca: 5, ci: 5 }] }] }] }, { k: ['jugar'], c: [{ o: 'girarme' }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', co: 'G', ca: 5, ci: 5 }, de: 'm' }] }],
  'OP06-096': [{ k: ['counter'], c: [{ o: 'vidaMano', n: 1 }], l: [{ o: 'clave', k: 'nokoB', d: 't', l: [{ q: 'y', z: 'C', n: 99, ca: 7 }] }] }, { k: ['trig'], l: [{ o: 'yoEfecto', k: 'counter' }] }],
  'OP04-084': [{ k: ['jugar'], l: [{ o: 'mirar', n: 3, f: { n: 1, h: 1, z: 'C', ti: ['CP'], no: ['Stussy'], ca: 2 }, a: 'j', r: 'b' }] }],
  'OP03-027': [{ k: ['jugar'], si: [{ k: 'liderT', v: ['East Blue'] }], l: [{ o: 'girar', l: [{ ...R1C, ca: 2 }] }, { o: 'si', c: [{ k: 'hay', f: { ...Y1, nom: ['Buchi'] }, a: 0 }], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'C', nom: ['Buchi'], ca: 99 }, de: 'm' }] }] }],
  'OP02-061': [{ k: ['atacar'], si: [{ k: 'manoY', a: 1 }], l: [{ o: 'sinBloq', ca: 5, d: 'b' }] }],
  'OP02-101': [{ k: ['atacar'], si: [{ k: 'hay', f: { z: 'C', n: 1, ca: 0 }, i: 1 }], l: [{ o: 'sinBloq', ca: 5, d: 'b' }] }],
  'OP02-118': [{ k: ['counter'], c: [TIRA1], l: [{ o: 'clave', k: 'noko', d: 'b', l: [{ ...Y1, h: 1 }] }] }, { k: ['trig'], l: [{ o: 'ko', l: [{ q: 'r', z: 'S', n: 1, h: 1, ca: 3 }] }] }],
  'ST05-017': [{ k: ['counter'], l: [{ o: 'poder', n: 4, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1, t: ['FILM'] }] }, { o: 'clave', k: 'noko', d: 't', l: [{ ref: 1 }] }] }, { k: ['trig'], l: [D1] }],
  'OP01-067': [{ k: ['manoDe'], don: 1, f: { z: 'E', co: 'B' }, n: -1, l: [] }],
  'OP15-024': [{ k: ['cont'], tu: 0, l: [{ o: 'clave', yo: 1, k: 'bloqueador' }, { o: 'clave', yo: 1, k: 'nogiraE' }] }, { k: ['ko'], l: [{ o: 'girar', l: [{ q: 'r', n: 1, h: 1, alt: [{ z: 'L' }, { z: 'C', ca: 7 }] }] }] }],
  'OP12-021': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'liderA', v: 'Slash' }, { k: 'donG', i: 6 }], l: [{ o: 'clave', yo: 1, k: 'nogiraE' }] }] }],
  /* Cartas que faltaban por completar (30-12-2026) */
  'EB06-024': [{ k: ['dano'], l: [{ o: 'molerQ', n: 3 }] }, { k: ['ko'], l: [{ o: 'molerQ', n: 4 }] }],
  'ST36-005': [{ k: ['rival'], una: 1, c: [{ o: 'vidaGirar', n: 1, v: 0 }], l: [{ o: 'desvia', f: { q: 'y', z: 'LC', n: 1, nom: ['Eustass"Captain"Kid'], pb: 1, pi: 5 } }] }, { k: ['act'], una: 1, c: [{ o: 'vidaGirar', n: 1, v: 1 }], l: [{ o: 'donDar', n: 1, f: { q: 'y', z: 'L', n: 1 } }] }],
  'OP16-100': [{ k: ['main'], c: [{ o: 'girarDon', n: 2 }], l: [{ o: 'si', c: [{ k: 'koR' }], l: [{ o: 'enderezar', l: [{ q: 'y', z: 'L', n: 1, nom: ['Yamato'] }] }] }] }, { k: ['counter'], l: [{ o: 'poder', l: [{ q: 'y', z: 'L', n: 1 }], n: 3, d: 'b' }] }],
  'OP15-008': [{ k: ['jugar'], l: [{ o: 'donRival', n: 3, f: { n: 1, q: 'r', z: 'C' } }, { o: 'clave', yo: 1, k: 'prisa', d: 't' }] }, { k: ['act'], una: 1, si: [{ k: 'yoN' }], l: [{ o: 'poderDonR' }] }],
  'OP15-025': [{ k: ['jugar'], l: [{ o: 'donRival', n: 2, f: { n: 1, q: 'r', z: 'C' }, cu: 1 }, { o: 'luego', l: [{ o: 'dormir', l: [{ ...R1C, e: 'g', dg: 3 }] }] }] }],
  'OP15-031': [{ k: ['jugar'], l: [{ o: 'ko', l: [{ ...R1C, e: 'g', cdn: 1 }] }] }],
  'OP15-080': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'hay', f: { q: 'y', z: 'LC', n: 1, nom: ['Gecko Moria'], pi: 10 }, i: 1 }, { k: 'hay', f: { ...Y1, otro: 1, nom: ['Oars'] }, a: 0 }], l: [{ o: 'poder', yo: 1, n: 7 }] }] }, { k: ['ko'], c: [{ o: 'basuraFondo', f: { n: 3, z: 'X' } }], l: [{ o: 'yoJugar' }] }],
  'OP15-093': [{ k: ['act'], si: [{ k: 'basura', i: 14 }], c: [{ o: 'descartarme' }], l: [{ o: 'si', c: [{ k: 'basura', i: 15 }], l: [{ o: 'clave', k: 'prisaP', d: 't', l: [{ ...Y1, h: 1, nom: ['Monkey.D.Luffy'] }] }, { o: 'atrib', at: 'Slash', d: 't', l: [{ ref: 1 }] }] }] }],
  'PRB02-006': [{ k: ['salvarGiro'], tu: 0, c: [{ o: 'girarC', f: { ...Y1, otro: 1 } }], l: [] }],
  'EB04-011': [],
  'OP14-003': [{ k: ['inmune'], f: { z: 'C', pb: 1, pa: 5 }, l: [] }],
  'OP14-053': [{ k: ['cont'], tu: 0, l: [{ o: 'si', c: [{ k: 'manoY', a: 7 }], l: [{ o: 'base', yo: 1, deL: 1 }] }] }],
  'OP14-070': [{ k: ['yoGiradaR'], por: { z: 'C' }, c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'activarme' }] }],
  'OP13-064': [{ k: ['regla'], niega: ['Roger Pirates'], l: [] }, { k: ['jugar'], c: [{ o: 'donMenos', n: 3 }], l: [{ o: 'poder', l: [{ q: 'y', z: 'L', n: 1 }], n: 2, d: 'f' }, { o: 'poder', l: [{ n: 99, q: 'r', z: 'C' }], n: -2, d: 'f' }] }],
  'PRB02-009': [{ k: ['yoGiradaR'], c: [{ o: 'descartarme' }], l: [{ o: 'robar', n: 2 }] }],
  'PRB02-017': [{ k: ['act'], una: 1, c: [{ o: 'descartar', f: { n: 1, z: 'X', tr: 1 } }], l: [{ o: 'elige', ops: [[{ o: 'clave', k: 'noataca', d: 'f', l: [{ ...R1C, no: ['Monkey.D.Luffy'] }] }], [{ o: 'clave', k: 'noataca', d: 'f', l: [{ q: 'r', z: 'L', n: 99, e: 'g' }] }]] }] }, { k: ['trig'], l: [{ o: 'ko', l: [{ ...R1C, ca: 4 }] }] }],
  'OP07-029': [{ k: ['cont'], l: [{ o: 'si', c: [{ k: 'liderT', v: ['Supernovas'] }], l: [{ o: 'clave', yo: 1, k: 'bloqueador' }] }] }, { k: ['salvar'], s: 'e', una: 1, c: [{ o: 'girarR', f: { q: 'r', z: 'C', n: 1 } }], l: [] }],
  'OP12-058': [{ k: ['main'], si: [{ k: 'liderT', v: ['Whitebeard Pirates'] }], l: [{ o: 'revelar', f: { n: 1, z: 'C', ti: ['Whitebeard Pirates'], ca: 9 }, j: 1 }, { o: 'hecho', l: [{ o: 'clave', l: [{ ref: 1, n: 99, z: 'X' }], k: 'prisa', d: 't' }] }] }, { k: ['trig'], l: [R1] }],
  'OP11-005': [{ k: ['inmune'], don: 1, f: { z: 'C', nat: 'Special' }, l: [] }],
  'OP11-043': [{ k: ['rival'], una: 1, si: [{ k: 'solo', f: { q: 'y', z: 'C', ti: ['GERMA'] } }], l: [{ o: 'poder', n: 1, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }, { o: 'moler', n: 2 }] }],
  'OP11-088': [{ k: ['rival'], una: 1, si: [{ k: 'atacante', f: { z: 'C', at: 'Slash' } }], l: [{ o: 'poder', yo: 1, n: 5, d: 'b' }] }],
  'OP11-101': [{ k: ['salvar'], s: 'e', una: 1, f: { ...Y1, t: ['Supernovas'], no: ['Capone"Gang"Bege'] }, c: [{ o: 'aVidaEse' }], l: [] }],
  'OP11-102': [{ k: ['alEventoR', 'alTrigR'], tu: 1, una: 1, si: [{ k: 'vidaR', i: 2 }], l: [{ o: 'vidaFuera', n: 1 }, { o: 'vidaFuera', n: 1, q: 'r' }] }],
  'OP11-110': [{ k: ['salvar'], ko: 1, c: [{ o: 'girarC', f: { q: 'y', n: 1, alt: [{ z: 'CS', nom: ['Fish-Man Island'] }, { z: 'L', nom: ['Shirahoshi'] }] } }], l: [] }, { k: ['jugar'], c: [{ o: 'vidaMano', n: 1, b: 1 }], l: [{ o: 'ko', l: [{ ...R1C, ca: 1 }] }] }],
  'EB02-023': [{ k: ['alQuito'], de: 'mano', tu: 1, una: 1, f: { q: 'r', z: 'C', n: 1 }, l: [{ o: 'ojear', n: 3 }] }],
  'EB02-039': [{ k: ['main'], c: [{ o: 'descartar', f: { n: 1, pa: 4, t: ['GERMA 66'], z: 'C' } }], l: [{ o: 'si', c: [{ k: 'donMenos' }], l: [{ o: 'jugar', mismo: 1, f: { n: 1, h: 1, z: 'C', pi: 5, pa: 7 }, de: 'b' }] }] }],
  'OP10-058': [{ k: ['jugar'], l: [{ o: 'si', c: [{ k: 'hay', f: { ci: 8, z: 'C', n: 1 }, i: 1 }], l: [R1] }, { o: 'jugarDos', de: 'm', ca2: 4, fs: [{ n: 1, h: 1, z: 'C', t: ['Dressrosa'], ca: 7, no: ['Rebecca'] }, { n: 1, h: 1, z: 'C', t: ['Dressrosa'], ca: 7, no: ['Rebecca'] }] }] }],
  'OP10-118': [{ k: ['inmune'], una: 1, l: [] }, { k: ['atacar'], c: [{ o: 'basuraFondo', f: { n: 3, z: 'X' } }], l: [{ o: 'si', c: [{ k: 'manoR', i: 5 }], l: [{ o: 'rivalDescarta', n: 1 }] }] }],
  'OP09-052': [{ k: ['ko'], s: 'r', tu: 0, c: [TIRA1], l: [{ o: 'yoJugar', g: 1 }] }],
  'OP09-059': [{ k: ['counter'], l: [{ o: 'poder', l: [{ n: 1, h: 1, q: 'y', z: 'LC' }], n: 3, d: 'b' }, { o: 'descartar', n: 2, h: 1, mu: 1 }] }, { k: ['trig'], l: [R1] }],
  'OP09-101': [{ k: ['jugar'], l: [{ o: 'aVida', v: 1, ab: 1, l: [{ ...R1C, ca: 3 }] }, { o: 'hecho', l: [{ o: 'rivalDescarta', n: 1 }] }] }],
  'OP06-086': [{ k: ['jugar'], l: [{ o: 'jugarDos', de: 'b', fs: [{ n: 1, h: 1, z: 'C', ca: 4 }, { n: 1, h: 1, z: 'C', ca: 2 }] }] }],
  'P-059': [{ k: ['counter'], si: [{ k: 'liderN', v: ['Uta'] }], l: [{ o: 'volver', l: [{ q: 'y', z: 'C', n: 99, h: 1 }] }, { o: 'poder', xu: 1, n: 2, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }] }],
  'OP08-043': [{ k: ['jugar'], si: [{ k: 'liderT', v: ['Whitebeard Pirates'] }, { k: 'vidaY', a: 2 }], l: [{ o: 'clave', k: 'peaje', d: 'f', l: [{ q: 'r', z: 'C', n: 99 }] }] }],
  'OP08-056': [{ k: ['alSalir'], ajeno: 3, tu: 1, una: 1, f: { ...Y1, ti: ['Whitebeard Pirates'] }, l: [R1, { o: 'manoFondo', n: 1, ab: 1 }] }, { k: ['trig'], l: [{ o: 'yoJugar' }] }],
  'OP08-096': [{ k: ['counter'], l: [{ o: 'moler', n: 1 }, { o: 'si', c: [{ k: 'molida', i: 6 }], l: [{ o: 'poder', n: 5, d: 'b', l: [{ q: 'y', z: 'LC', n: 1, h: 1 }] }] }] }, { k: ['trig'], l: [{ o: 'jugar', f: { n: 1, h: 1, ca: 3, co: 'K', z: 'C' }, de: 'b' }] }],
  'OP07-091': [{ k: ['atacar'], l: [{ o: 'tirar', l: [{ ...R1C, ca: 2 }] }, { o: 'basuraPoder', cada: 3, f: { n: 99, h: 1, z: 'C', ci: 4 } }] }],
  'EB01-020': [{ k: ['main'], si: [{ k: 'liderT', v: ['Supernovas'] }], l: [{ o: 'volver', l: [Y1] }, { o: 'hecho', l: [{ o: 'jugar', otroC: 1, f: { n: 1, h: 1, z: 'C', ca: 2 }, de: 'm' }] }] }, { k: ['trig'], l: [{ o: 'yoEfecto', k: 'main' }] }],
  'EB01-052': [{ k: ['jugar'], l: [{ o: 'elige', ops: [[{ o: 'ordenVida', q: 'r' }], [{ o: 'vidaGirar', n: 99, v: 0 }]] }] }],
  'OP06-026': [{ k: ['jugar'], l: [{ o: 'enderezar', l: [{ ...Y1, h: 1, ca: 4, at: 'Slash' }] }, { o: 'noLider' }] }],
  'OP06-095': [{ k: ['main', 'counter'], l: [{ o: 'poder', l: [{ q: 'y', z: 'L', n: 1 }], n: 1, d: 't' }, { o: 'ko', l: [{ n: 99, h: 1, q: 'y', ca: 2, t: ['Thriller Bark Pirates'], z: 'C' }] }, { o: 'poder', xu: 1, l: [{ q: 'y', z: 'L', n: 1 }], n: 1, d: 't' }] }, { k: ['trig'], l: [{ o: 'robar', n: 2 }, { o: 'descartar', n: 1 }] }],
  'OP05-040': [{ k: ['regla'], jaula: 1, si: [{ k: 'liderN', v: ['Donquixote Doflamingo'] }], l: [] }, { k: ['fin'], l: [{ o: 'si', c: [{ k: 'donY', e: 10 }], l: [{ o: 'ko', l: [{ n: 99, ca: 5, e: 'g', z: 'C' }] }, { o: 'yoBasura' }] }] }],
  'OP05-053': [{ k: ['alRobar'], tu: 1, una: 1, l: [{ o: 'poder', yo: 1, n: 2, d: 't' }] }],
  'OP05-080': [{ k: ['atacar'], una: 1, c: [{ o: 'basuraFondo', f: { n: 20, z: 'X' } }], l: [{ o: 'barajar' }, { o: 'clave', yo: 1, k: 'doble', d: 'b' }, { o: 'poder', yo: 1, n: 10, d: 'b' }] }],
  'OP05-096': [{ k: ['main'], l: [{ o: 'elige', ops: [[{ o: 'ko', l: [{ ...R1C, ca: 1 }] }], [{ o: 'volver', l: [{ ...R1C, ca: 1 }] }], [{ o: 'aVida', v: 1, ab: 1, l: [{ ...R1C, ca: 1 }] }]] }, { o: 'si', c: [{ k: 'hay', f: { ...Y1, t: ['Celestial Dragons'] }, i: 1 }], l: [R1] }] }, { k: ['trig'], l: [{ o: 'elige', ops: [[{ o: 'ko', l: [{ ...R1C, ca: 6 }] }], [{ o: 'volver', l: [{ ...R1C, ca: 6 }] }]] }] }],
  'OP05-107': [{ k: ['alVidaMano'], tu: 1, una: 1, l: [{ o: 'poder', yo: 1, n: 2, d: 't' }] }],
  'OP05-111': [{ k: ['jugar'], l: [{ o: 'jugar', f: { n: 1, h: 1, z: 'X', nom: ['Kotori'] }, de: 'm' }, { o: 'hecho', l: [{ o: 'aVida', v: 1, ab: 1, l: [{ ...R1C, ca: 3 }] }] }] }],
  'OP05-100': [{ k: ['salvar'], una: 1, si: [{ k: 'hay', f: { z: 'C', n: 1, nom: ['Monkey.D.Luffy'] }, a: 0 }], c: [{ o: 'vidaFuera', n: 1 }], l: [] }],
  'OP05-032': [{ k: ['fin'], c: [{ o: 'girarDon', n: 1 }], l: [{ o: 'activarme' }] }, { k: ['salvar'], ko: 1, una: 1, c: [{ o: 'girarC', f: { ...Y1, ci: 3, no: ['Pica'] } }], l: [] }],
  'ST08-013': [{ k: ['finBat'], don: 1, l: [{ o: 'si', c: [{ k: 'ref', f: { q: 'r' } }], l: [{ o: 'quiza', l: [{ o: 'ko', l: [{ ref: 1 }] }, { o: 'hecho', l: [{ o: 'ko', yo: 1 }] }] }] }] }],
  'OP04-047': [{ k: ['finBat'], tu: 1, l: [{ o: 'si', c: [{ k: 'ref', f: { q: 'r', ca: 5 } }], l: [{ o: 'fondo', l: [{ ref: 1 }] }] }] }],
  'OP04-069': [{ k: ['rival'], c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'copiaAt', d: 't' }] }, { k: ['trig'], c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'yoJugar' }] }],
  'OP04-086': [{ k: ['koBat'], don: 1, l: [{ o: 'robar', n: 2 }, { o: 'descartar', n: 2 }] }],
  'OP03-004': [{ k: ['noLiderNuevo'], l: [] }, { k: ['cont'], don: 1, l: [{ o: 'clave', yo: 1, k: 'prisa' }] }],
  'OP03-043': [{ k: ['alDanoR'], l: [{ o: 'quiza', l: [{ o: 'moler', n: 3 }, { o: 'yoBasura' }] }] }],
  'OP03-091': [{ k: ['jugar'], l: [{ o: 'coste', n: -99, d: 't', l: [{ ...R1C, sinEf: 1 }] }] }],
  'OP02-064': [{ k: ['atacar'], don: 1, c: [TIRA1], l: [{ o: 'fondo', l: [{ n: 1, h: 1, ca: 2, z: 'C' }] }, { o: 'finFondo' }] }],
  'OP02-094': [{ k: ['koBat'], don: 1, una: 1, l: [{ o: 'activarme' }] }],
  'ST07-008': [{ k: ['jugar'], l: [{ o: 'ojearVida', q: '*' }] }],
  'ST07-016': [{ k: ['counter'], l: [{ o: 'ojearVida', q: '*' }, { o: 'poder', l: [{ n: 1, h: 1, q: 'y', z: 'LC' }], n: 2, d: 'b' }] }, { k: ['trig'], l: [R1, { o: 'ojearVida', q: 'r' }] }],
  'ST05-010': [{ k: ['alPelea'], l: [{ o: 'si', c: [{ k: 'ref', f: { q: 'r', at: 'Strike' } }], l: [{ o: 'poder', yo: 1, n: 3, d: 't' }] }] }, { k: ['act'], una: 1, c: [{ o: 'donMenos', n: 1 }], l: [{ o: 'poder', yo: 1, n: 2, d: 't' }] }],
  'OP01-038': [{ k: ['atacar'], don: 1, l: [{ o: 'ko', l: [{ ...R1C, ca: 2, e: 'g' }] }] }, { k: ['ko'], l: [{ o: 'tiraAzar', n: 1 }] }],
  'OP01-063': [{ k: ['act'], don: 1, c: [{ o: 'girarme' }], l: [{ o: 'revelaMano', n: 1, f: { n: 1, z: 'E' }, l: [{ o: 'vidaFondo' }] }] }],
  'OP01-105': [{ k: ['jugar'], l: [{ o: 'revelaMano', n: 2 }] }],
  'ST02-010': [{ k: ['finBat'], don: 1, tu: 1, una: 1, l: [{ o: 'activarme' }] }],
  'P-025': [{ k: ['inmune'], s: 'b', don: 1, f: { z: 'C', nat: 'Special' }, l: [] }],
  'P-142': [{ k: ['salvar'], ko: 1, f: { ...Y1, t: ['Straw Hat Crew'], pb: 1, pa: 8 }, c: [{ o: 'descartarme' }], l: [] }],
};
export function compilar(productos) {
  const mejor = new Map(); for (const p of productos) { const e = Object.fromEntries((p.extendedData || []).map(x => [x.name, x.value])), n = (e.Number || '').trim(); if (!NUM.test(n) || !e.CardType) continue; const t = n.startsWith('ST32') ? limpiar(e.Description).replace(/(the|your) attribute/g, '$1 (Slash) attribute') : limpiar(e.Description), a = mejor.get(n); /* el texto de ST32 llega sin la palabra */ if (!a || t.length > a.t.length) mejor.set(n, { t, nombre: a?.nombre || p.name.replace(/\s*\(.*/, '').replace(/\s+-\s+\S+$/, '').trim(), at: e.Attribute || a?.at || '' }); }
  const r = {}; for (const [n, x] of mejor) { const h = habilidades(x.t); r[n] = [x.nombre, (x.at.match(/Slash|Strike|Ranged|Wisdom|Special/g) || []).join(';'), h.kw, h.ab, h.m]; } for (const n in PROPIAS) if (r[n]) { r[n][3] = PROPIAS[n]; r[n][4] = 0; } return r;
}
if (process.argv[1]?.endsWith('efectos.js')) {
  const r = compilar(JSON.parse(fs.readFileSync(process.argv[2] || '.productos.json', 'utf8'))); if (Object.keys(r).length < 2500) throw new Error('Faltan cartas en los efectos'); fs.writeFileSync('web/datos/efectos.json', JSON.stringify(r));
  const v = Object.values(r), con = v.filter(x => x[3].length || x[4]); console.log(`efectos: ${v.length} cartas, ${con.length} con efectos, ${con.filter(x => !x[4]).length} automáticas (${Math.round(100 * con.filter(x => !x[4]).length / con.length)} %)`);
}
