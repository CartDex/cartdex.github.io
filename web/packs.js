// Qué producto de Sellado es el sobre (o la caja) de cada pack de Colección › Eventos. Sin pareja clara, no se pone ninguno
const DE = {
  OP02: 'Paramount War: Pre-Release Pack', OP03: 'Pillars of Strength: Pre-Release Pack', OP04: 'Kingdoms of Intrigue: Pre-Release Pack', OP05: '1st Anniversary Tournament Pack', OP06: 'Wings of the Captain: Pre-Release Pack',
  OP07: '500 Years into the Future: Pre-Release Pack', OP08: 'Two Legends: Pre-Release Pack', OP09: 'Emperors in the New World: 2nd Anniversary Tournament Pack', OP10: 'Royal Blood: Release Event Pack', OP11: 'A Fist of Divine Speed: Release Event Pack',
  OP12: 'Legacy of the Master - Release Event Pack', OP13: '3rd Anniversary Tournament Pack', 'OP14-EB04': "The Azure Sea's Seven - Release Event Pack", 'OP15-EB04': 'OP15-EB04 Release Event Pack', OP16: 'The Time of Battle - Release Event Pack',
  Judge: 'Judge Pack Vol.1', 'Promotion Pack 2023': 'Promotion Pack 2023 Vol.1', 'Round 1 Promo': 'Round1 Promotion Pack', 'Store Championship Participation Pack Vol. 2': 'Store Championship 2023 Participation Pack Vol.2',
  'Beginners Deck Party ST23-ST28 Winner Pack': 'Beginners Deck Party (ST23) - (ST28) Winner Pack', 'Beginners Deck Party ST31-ST36': 'Beginners Deck Party ST-31 - ST-36 Participation Pack', 'Beginners Deck Party ST31-ST36 · Winner': 'Beginners Deck Party ST-31 - ST-36 Winner Pack',
  'CS 2024 Event Pack Finalist': 'CS 2024 Event Pack Finalist Ver.', 'Premium Card Collection 6 assort vol.1': 'Premium Card Collection 6 assort Vol.1 (Bandai Card Games Fest 25-26)',
  'English Version 1st Anniversary Set': '1st Anniversary Set (English Version)', 'Japanese Version 2nd Anniversary Set': '2nd Japanese Anniversary Set (English Version)', 'English Version 2nd Anniversary Set': '2nd Anniversary Set / 4 Emperors (English Version)',
  'Japanese Version 3rd Anniversary Set': 'One Piece Card Game 3rd Japanese Anniversary Set (English Version)', 'English Version 3rd Anniversary Set': 'One Piece Card Game 3rd English Anniversary Set (English Version)'
};
const llano = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export function sobreDePack(pack, productos) {
  const v = pack.match(/^(?:Winner Pack Vol\. (\d)|Tournament Pack Vol\. (\d) · Winner)$/), n = v ? `Tournament Pack Vol.${v[1] || v[2]} -Winner-` : DE[pack] || (/^OP\d\d$/.test(pack) ? `4th Anniversary Tournament Pack - ${pack}` : pack), q = llano(n);
  return productos.find(p => p.idioma === 'EN' && llano(p.nombre) === q) || null;
}
// Foto de un producto: de la tienda (número), nuestra (nombre de archivo) o la de una carta que trae (c + número)
export const fotoProducto = (n, t) => typeof n === 'number' || /^c\d+$/.test(n) ? `https://tcgplayer-cdn.tcgplayer.com/product/${String(n).replace('c', '')}_in_${t}x${t}.jpg` : `producto/${n}.webp`;
export const soloCarta = n => /^c\d+$/.test(n);
