// De qué evento es cada carta con sello: por el nombre de su expansión o del pack en el que se repartió
const ANIV = { OP17: 4, OP18: 4 }; // los demás aniversarios ya lo dicen en el nombre de la colección
export const EVENTOS = {
  aniv4: '4.º aniversario', aniv3: '3.er aniversario', aniv2: '2.º aniversario', aniv1: '1.er aniversario', winner: 'Winner', release: 'Release Event y Pre-Release', judge: 'Judge (árbitros)',
  cs: 'Campeonatos y regionales', copa: 'Treasure Cup', torneo: 'Tournament Pack', evento: 'Event Pack', tienda: 'Torneos de tienda', premium: 'Premium Card Collection', regalo: 'Packs de regalo y promoción', demo: 'Mazos de demostración',
  jp: 'Promos japonesas', jpt: 'Premios de torneos japoneses', asia: 'Promos asiáticas'
};
const REGLAS = [
  [/winner|\b1st place/i, 'winner', 'Winner'], [/judge/i, 'judge', 'Judge'], [/^store/i, 'tienda', 'Store Event'], [/regional/i, 'cs', 'Regional'], [/championship|^cs ?\d|finalist|top player|world final/i, 'cs', 'Championship'],
  [/treasure cup/i, 'copa', 'Treasure Cup'], [/tournament pack/i, 'torneo', 'Tournament Pack'], [/^event pack/i, 'evento', 'Event Pack'], [/release/i, 'release', 'Release Event'],
  [/store|3-on-3|2-on-2|battle|pirates party/i, 'tienda', 'Store Event'], [/premium card collection/i, 'premium', 'Premium Collection'], [/revision pack/i, 'regalo', 'Revision Pack']
];
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
const aniversario = n => ({ ev: 'aniv' + n, sello: `${ORD[n]} Anniversary` });
// { ev, pack, sello } o null si es una carta normal o no se sabe
export function eventoDe(c) { return exacto(c) || (GRUPO[c.grupo] && c.num ? { ev: c.grupo, pack: `Cartas ${c.num.split('-')[0]}`, sello: GRUPO[c.grupo], grupo: true } : null); }
// Las que Cardmarket solo dice de qué grupo son
const GRUPO = { jp: 'Promo JP', jpt: 'Torneo JP', asia: 'Promo Asia', demo: 'Demo Deck', tienda: 'Store Event' };
function exacto({ num, set, version, seguro }) {
  if (!num) return null; const cod = set.split(':')[0];
  if (/Release Event|Pre-?Release/i.test(set)) {
    const n = Number(set.match(/(\d)(?:st|nd|rd|th) Anniversary/i)?.[1]) || ANIV[cod.slice(0, 4)];
    return { pack: cod, igual: true, ...(n ? aniversario(n) : { ev: 'release', sello: /^OP0[1-8]/.test(cod) ? 'Pre-Release' : 'Release Event' }) };
  }
  if (/^Revision Pack/.test(set)) return { ev: 'regalo', pack: 'Revision Pack', sello: 'Revision Pack' };
  if (set !== 'Promos y especiales') return null;
  const duda = version.match(/^(Winner|Judge|Championship) · V/)?.[1]; if (!seguro && !duda) return null;
  if (duda) { const r = REGLAS.find(x => x[0].test(duda)); return { ev: r[1], pack: '', sello: duda === 'Championship' ? 'Torneo oficial' : r[2] }; }
  if (!version || /^V\.\d/.test(version)) return null;
  const n = Number(version.match(/(\d)(?:st|nd|rd|th) Anniversary/i)?.[1]); if (n) return { pack: version, ...aniversario(n) };
  const r = REGLAS.find(x => x[0].test(version)); return { ev: r?.[1] || 'regalo', pack: version, sello: r?.[2] || 'Promo' };
}
export const nombreEvento = ev => EVENTOS[ev] || (/^aniv\d$/.test(ev) ? `${ev.slice(4)}.º aniversario` : ev);
