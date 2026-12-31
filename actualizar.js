// Genera web/datos/cartas.json: precios de la guía pública de Cardmarket + imágenes y nombres de set de TCGplayer (tcgcsv).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SELLADOS } from './web/inicio.js';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const SALIDA = path.join(RAIZ, 'web/datos/cartas.json');
const CM = 'https://downloads.s3.cardmarket.com/productCatalog';
const TCG = 'https://tcgcsv.com/tcgplayer/68';
const NUM = /((?:OP|ST|EB|PRB)\d\d-\d{3}|\bP-\d{3})/;
// Starter decks 1-4: mezclan preventa y edición normal, el precio no basta para deducir el idioma.
// Expansiones que TCGplayer no tiene: el nombre sale de sus cajas y sobres en el catálogo de Cardmarket
const SIN_TCG = { 6478: 'EB04: Egghead Crisis (Asia)', 5624: 'OP01: Romance Dawn (Pre-Errata)' };
const PROMOS = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'promos.json'), 'utf8'));
// Grupos de promos de Cardmarket cuyo idioma o tipo se conoce por su nombre: [idioma, grupo para eventos.js]
const GRUPOS = { 5303: ['EN', ''], 5230: ['EN', ''], 5262: ['EN', ''], 6677: ['EN', 'tienda'], 6501: ['EN', 'demo'], 5510: ['JP', 'jp'], 5511: ['JP', 'jp'], 5598: ['JP', 'jpt'], 6625: ['', 'asia'], 6678: ['', 'asia'] };
const FORZAR_EN = new Set([5237, 5238, 5239, 5240]);

async function json(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'op-portfolio/1.0' }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`${r.status} en ${url}`);
      return await r.json();
    } catch (e) { if (i >= 2) throw e; await new Promise(s => setTimeout(s, 1500 * (i + 1))); }
  }
}
const mediana = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
const agrupar = (lista, f) => { const m = new Map(); for (const x of lista) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };

/* ---------- DON!! (no llevan número: se reconocen por el personaje del nombre) ---------- */
const DON = /^DON ?!!/i;
const ALIAS = { iceburg: 'iceberg', newgate: 'whitebeard', blackbeard: 'teach', nika: 'gear5', snakeman: '4', '4': 'four', emperors: 'four' };
const temaDon = n => new Set(n.toLowerCase().replace(/^don ?!!( card)?/, '').replace(/\b(prb|op|eb|st|dp)-?\d*\b/g, ' ').replace(/gear ?5/g, 'gear5').split(/[^a-z0-9]+/)
  .map(x => ALIAS[x] || x).filter(x => x && !['d', 'the', 'card', 'edward', 'captain', 'pirates', 'and'].includes(x)));
const nombreDon = n => ('DON!! ' + n.replace(DON, '').replace(/[()]/g, ' ').replace(/^\s*PRB(02)?\s*-?\s*/, '').replace(/\s+/g, ' ').trim()).trim();
// Emparejados a mano (packs, promos y dibujos vistos uno a uno): idProduct de Cardmarket -> [producto de TCGplayer, acabado]; sin acabado = no se sabe
const DON_PROMO = {
  734683: [517478, 'F'], 734684: [517477, 'F'], 883576: [517477, 'F'], 748122: [530119, 'F'], 883578: [530119, 'F'], 748123: [530120, 'F'], 883577: [530120, 'F'],
  764413: [542684, 'F'], 867222: [542684, 'F'], 764414: [542683, 'F'], 867221: [542683, 'F'], 776345: [557080, 'F'], 776346: [557078, 'F'], 883575: [557078, 'F'],
  787546: [576484, 'F'], 787545: [576485, 'F'], 804530: [605125, 'F'], 804531: [605126, 'F'], 829480: [636745, 'F'], 829482: [636744, 'F'], 845306: [651175, 'F'], 845307: [651174, 'F'],
  865594: [672738, 'F'], 865595: [672736, 'F'], 882446: [689811, 'F'], 882447: [689810, 'F'], 893531: [698315, 'F'], 893532: [698316, 'F'], 910987: [715681, 'F'], 910988: [715682, 'F'], 923828: [735286, 'F'], 923829: [735287, 'F'],
  821346: [624674, ''], 821347: [624673, ''], 748119: [520776, ''], 708275: [520776, ''], 708276: [520775, ''], 748118: [520775, ''],
  762652: [539205, 'F'], 732272: [539205, 'F'], 743070: [525667, 'F'], 799551: [593449, 'F'], 799552: [593448, 'F'], 884708: [593448, 'F'], 865592: [649751, 'F'], 865593: [649750, 'F'],
  821340: [620151, 'F'], 821341: [620149, 'F'], 821342: [620148, 'F'], 821345: [623626, 'F'], 845912: [623626, 'F'], 803086: [600706, ''], 858758: [600706, ''], 830643: [635475, ''], 874451: [635475, ''],
  877822: [680489, ''], 882449: [680489, ''], 906864: [711010, ''], 916720: [711010, ''], 884454: [681871, 'F'], 884455: [681870, 'F'], 882463: [683969, 'N'], 895093: [696699, 'F'], 888105: [692132, ''], 911358: [692132, ''],
  906844: [719661, 'F'], 865612: [693163, ''], 865613: [693163, ''], 914397: [712745, ''], 904168: [712745, ''], 914398: [712744, ''], 904169: [712744, ''],
  923868: [735329, ''], 923974: [735329, ''], 923869: [735328, ''], 923973: [735328, ''], 826292: [561656, ''], 826293: [619595, ''], 874430: [672598, 'N'], 693571: [456059, 'F'], 768199: [456320, 'N'], 873730: [710745, ''], 873731: [710746, ''],
  920093: [725205, 'F'], 920094: [728608, 'G'], 920095: [728077, 'F'], 920096: [728606, 'G'], 928373: [725205, ''], 928374: [728608, ''], 928371: [728077, ''], 928372: [728606, '']
};
function emparejarDones(cm, tcg) {
  const A = [...agrupar(cm, c => c.nombre).values()], B = [...agrupar(tcg, t => [...t.tema].sort().join(' ')).values()], usados = new Set(), hechos = new Map();
  const op = A.flatMap(a => B.map(b => { const x = temaDon(a[0].nombre), y = b[0].tema, n = [...x].filter(t => y.has(t)).length; return { a, b, v: n / Math.max(x.size, y.size, 1) }; })).filter(o => o.v > 0).sort((i, j) => j.v - i.v);
  for (const o of op) if (!hechos.has(o.a) && !usados.has(o.b)) { hechos.set(o.a, o.b); usados.add(o.b); }
  const ra = A.filter(a => !hechos.has(a)), rb = B.filter(b => !usados.has(b)); if (ra.length === 1 && rb.length === 1) hechos.set(ra[0], rb[0]);
  for (const [a, b] of hechos) {
    // El precio ordena los acabados: normal < foil < gold
    const orden = [...b].sort((i, j) => 'NFG'.indexOf(i.ac) - 'NFG'.indexOf(j.ac)), l = [...a].sort((i, j) => i.p - j.p);
    const claro = l.length === orden.length && l.every((c, i) => c.p > 0 && (!i || c.p > l[i - 1].p * 1.2));
    // Si Cardmarket junta normal y foil en un producto, solo se distingue el gold
    const junto = orden.map(o => o.ac).join('').startsWith('NF') && l.length === orden.length - 1 && l[0].p > 0 && (l.length === 1 || l[1].p > l[0].p * 4);
    l.forEach((c, i) => {
      const o = claro ? orden[i] : junto && i ? orden[2] : orden[0];
      c.img = o.id; c.seguro = claro || junto ? 1 : 0; if (c.seguro) c.ac = junto && !i ? 'FN' : o.ac;
    });
  }
}

// Precios de TCGplayer en dólares: producto -> { N: [mercado, desde], F: [...] }
const USD = new Map();
async function leerTCG() {
  const grupos = (await json(TCG + '/groups')).results, cola = [...grupos], porGrupo = new Map(), productos = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let g; (g = cola.shift());) {
      const [p, pr] = [await json(`${TCG}/${g.groupId}/products`), await json(`${TCG}/${g.groupId}/prices`)];
      const usd = new Map(), acabados = new Map();
      for (const x of pr.results) {
        const m = x.marketPrice || x.midPrice || 0; if (m > 0) USD.set(x.productId, { ...USD.get(x.productId), [x.subTypeName === 'Foil' ? 'F' : 'N']: [m, x.lowPrice || 0, !!x.marketPrice] });
        const v = x.marketPrice || x.midPrice || 0; usd.set(x.productId, Math.max(usd.get(x.productId) || 0, v));
        acabados.set(x.productId, { ...acabados.get(x.productId), [x.subTypeName === 'Foil' ? 'F' : 'N']: v });
      }
      for (const x of p.results) if (x.extendedData?.some(e => e.name === 'CardType')) productos.push({ name: x.name, extendedData: x.extendedData });
      const cartas = p.results.flatMap(x => {
        const n = x.extendedData?.find(e => e.name === 'Number')?.value?.match(NUM)?.[1];
        return n ? [{ id: x.productId, nombre: x.name, num: n, rareza: x.extendedData.find(e => e.name === 'Rarity')?.value, p: usd.get(x.productId) || 0, ac: Object.keys(acabados.get(x.productId) || {}).sort().join('') }] : [];
      });
      // Un DON!! con versión normal y foil es un solo producto en TCGplayer y dos en Cardmarket
      const dones = p.results.filter(x => /^DON!! Card/.test(x.name)).flatMap(x => {
        const oro = /\(gold\)/i.test(x.name) && g.abbreviation !== 'OP-PR', a = acabados.get(x.productId) || {};
        return (oro ? ['G'] : Object.keys(a).length ? Object.keys(a) : ['']).map(f => ({ id: x.productId, pack: /pack|promo/i.test(x.name), tema: temaDon(x.name.replace(/\((gold|alternate art|special foil|manga)\)/gi, '')), ac: f, p: a[f] ?? usd.get(x.productId) ?? 0 }));
      });
      const cajas = p.results.filter(x => !/^DON!! Card(?! Pack)/.test(x.name) && !x.extendedData?.some(e => e.name === 'Number')).map(x => ({ id: x.productId, nombre: x.name, foto: x.imageCount !== 0 }));
      porGrupo.set(g.groupId, { g, cartas, dones, cajas, porNum: agrupar(cartas, c => c.num) });
    }
  }));
  fs.writeFileSync(path.join(RAIZ, '.productos.json'), JSON.stringify(productos)); // para mazos.js
  return porGrupo;
}

// Empareja dos listas ordenadas por precio cuando tienen distinto tamaño, sin cruzar parejas: Map(carta -> imagen)
function alinear(a, b) {
  const dif = (x, y) => x.p && y.p ? Math.abs(Math.log(x.p / y.p)) : 3, memo = new Map(), pares = Math.min(a.length, b.length);
  const f = (i, j, n) => { // mejor forma de hacer n parejas con a[i..] y b[j..]
    if (!n) return [0, null]; if (a.length - i < n || b.length - j < n) return [Infinity, null];
    const k = i + ',' + j + ',' + n; if (memo.has(k)) return memo.get(k);
    const r = [f(i + 1, j, n), f(i, j + 1, n)].reduce((m, x) => x[0] < m[0] ? x : m), u = f(i + 1, j + 1, n - 1), c = u[0] + dif(a[i], b[j]);
    const v = c < r[0] ? [c, { i, j, sig: u[1] }] : r; memo.set(k, v); return v;
  };
  const m = new Map(); for (let e = f(0, 0, pares)[1]; e; e = e.sig) if (dif(a[e.i], b[e.j]) < 1) m.set(a[e.i], b[e.j]);
  return m;
}
// Nombre visible de la versión y tipo de especial ('' = carta normal)
function clasificar({ nombre, rareza }) {
  const n = nombre.toLowerCase(), metal = /\(gold/.test(n) ? 'Gold' : /\(silver\)/.test(n) ? 'Silver' : '', alt = /alternate art|alt art|parallel/.test(n);
  if (n.includes('manga')) return ['Manga', 'manga'];
  if (n.includes('holy knights')) return ['Super Alt · Caballeros Sagrados', 'super'];
  if (/super (leader |rare )?(alternate|alt)/.test(n)) return [n.includes('red super') ? 'Super Alt roja' : n.includes('super rare') ? 'SR Alt Art' : 'Super Alt', n.includes('super rare') ? 'alt' : 'super'];
  if (/\(sp\)/.test(n)) return [metal ? 'SP ' + metal : 'SP', metal ? 'oro' : 'sp'];
  if (/\(tr\)/.test(n) || rareza === 'TR') return ['Treasure Rare', 'tr'];
  if (n.includes('wanted')) return ['Wanted', 'wanted'];
  if (metal || n.includes('serial')) return [metal ? 'Alt Art ' + metal : 'Numerada', 'oro'];
  if (alt) return rareza === 'L' ? ['Líder Alt Art', 'lider'] : ['Alt Art', 'alt'];
  if (n.includes('full art')) return ['Full Art', 'alt'];
  if (n.includes('foil')) return [n.includes('jolly') ? 'Jolly Roger Foil' : n.includes('pirate') ? 'Pirate Foil' : 'Foil', 'foil'];
  if (n.includes('box topper')) return ['Box Topper', 'otras'];
  return [n.includes('reprint') ? 'Reimpresión' : '', ''];
}

/* ---------- Promos ---------- */
// Cardmarket da de alta las cartas de un mismo pack seguidas; TCGplayer dice de qué pack es cada una.
// Una tanda que coincide casi entera con un solo pack deja saber qué versión es cada carta.
function packsPromo(expansiones, tcg) {
  const packs = new Map(), deTcg = new Map();
  for (const s of tcg.values()) for (const c of s.cartas) deTcg.set(c.id, c);
  for (const s of tcg.values()) if (/PR|CS|RE$|ANN|PRE/.test(s.g.abbreviation) && !/^PRB/.test(s.g.abbreviation)) for (const c of s.cartas) {
    const k = nomPack(c);
    if (k) { const q = packs.get(k) || packs.set(k, new Map()).get(k); q.set(c.num, [...(q.get(c.num) || []), c]); }
  }
  function nomPack(c) {
    return [...c.nombre.replace('[ST-23] - [ST-28]', 'ST23-ST28').replace('[ST-31] - [ST-36]', 'ST31-ST36').matchAll(/[([]([^)\]]*)[)\]]/g)].map(z => z[1]).filter(z => !/^\d+$|^(OP|ST|EB|P|PRB)\d*-\d+$|alternate art|^foil$|textured|stamped sig|^(Bentham|Daz\.Bonez|Gem|Mikita|Zala|Galdino|Marianne|Navy)$/i.test(z)).join(' · ');
  }
  const tandas = [];
  for (const l of expansiones) {
    l.sort((a, b) => a.id - b.id);
    for (const [k, q] of packs) if (q.size >= 3) for (let i = 0; i < l.length; i++) if (q.has(l[i].num)) {
      const vis = new Set(); let mejor = null;
      for (let j = i; j < l.length && j < i + q.size * 2.2 + 3 && l[j].id - l[Math.max(i, j - 1)].id <= 60; j++) if (q.has(l[j].num)) {
        vis.add(l[j].num); const cubre = vis.size / q.size, limpia = vis.size / (j - i + 1), v = cubre * Math.min(1, limpia * 1.05);
        if (v >= (q.size >= 8 ? .8 : .95) && (!mejor || v > mejor.v)) mejor = { k, q, v, l: l.slice(i, j + 1).filter(c => q.has(c.num)) };
      }
      if (mejor) tandas.push(mejor);
    }
  }
  const medio = l => { const a = l.filter(x => x > 0).sort((x, y) => x - y); return a[a.length >> 1] || 0; };
  const desvio = t => { const a = medio(t.l.map(c => c.p)), b = medio([...t.q.values()].flat().map(c => c.p)); return a && b ? Math.abs(Math.log(a / b)) : 9; };
  tandas.sort((a, b) => b.v * Math.log(b.q.size + 2) - a.v * Math.log(a.q.size + 2));
  const hecho = new Map(), hechas = new Set();
  for (const t of tandas) {
    if (t.l.some(c => hecho.has(c))) continue;
    // Si otro pack explica igual de bien la tanda (el de participante y el de ganador llevan las mismas cartas), decide el precio
    const rival = tandas.filter(o => o.k !== t.k && o.v >= t.v - .1 && o.l.filter(c => t.l.includes(c)).length >= t.l.length * .75), lejos = desvio(t);
    if (rival.length ? lejos > .9 || rival.some(o => desvio(o) < lejos + 1.1) : t.q.size < 8 && lejos > (t.q.size < 4 ? .7 : 1.6)) continue;
    for (const c of t.l) hecho.set(c, t);
  }
  for (const [c, t] of hecho) {
    const o = t.q.get(c.num); if (o.length > 1 || t.l.filter(x => x.num === c.num).length > 1) continue;
    if (c.p > 0 && o[0].p > 0 && Math.abs(Math.log(c.p / o[0].p)) > 2) continue; // precios que no cuadran ni de lejos
    poner(c, o[0], t.k); hechas.add(c);
  }
  // Relación hecha a mano con las versiones de limitlesstcg.com, comprobada una a una por su precio (promos.json, 2026-12-30)
  for (const c of expansiones.flat()) {
    const m = PROMOS[c.id], t = m && deTcg.get(m[0]); if (!t || c.seguro && c.img === t.id) continue;
    poner(c, t, nomPack(t) || m[1] || 'Promo'); hechas.add(c);
  }
  // Expansiones de Cardmarket que son de un solo tipo de evento: si solo hay una versión posible, es esa
  const TIPO = { 6684: ['Winner', /winner/i], 5312: ['Judge', /judge/i], 5262: ['Championship', /cs ?\d|championship|regional|treasure cup|3-on-3|finalist|top player/i] };
  for (const l of expansiones) { const T = TIPO[l[0]?.exp]; if (T) for (const c of l) if (!hechas.has(c)) {
    const o = [...packs].filter(([k]) => T[1].test(k)).flatMap(([k, q]) => (q.get(c.num) || []).map(t => [t, k])), cerca = t => c.p > 0 && t.p > 0 ? Math.abs(Math.log(c.p / t.p)) : 9, s = o.sort((a, b) => cerca(a[0]) - cerca(b[0]));
    if (s.length === 1 && l.filter(x => x.num === c.num).length === 1 && cerca(s[0][0]) < 1.1) { poner(c, ...s[0]); continue; }
    if (s.length) c.img = s[0][0].id; c.seguro = 0; c.et = `${T[0]} · ${c.v || 'V.1'}`;
  } }
  function poner(c, o, k) {
    c.img = o.id; c.seguro = 1; c.et = k.replace(/One Piece (?=Japanese)/, '').replace(/Premium Card Collection -(.+?)-?$/, 'Premium Card Collection $1'); c.tipo = clasificar(o)[1]; c.ac = o.ac;
  }
}

/* ---------- Producto sellado ---------- */
const CLASES = { 'One Piece Booster': 's', 'One Piece Booster Boxes': 'c', 'One Piece Preconstructed Decks': 'm', 'One Piece Promo Products': 'o' };
// Las mismas palabras en las dos webs, sin las que solo usa una. Si dos productos quedan iguales, no se pone imagen
const palabras = n => n.toLowerCase().replace(/\((non-english|japanese|asia[^)]*)\)/g, '').replace(/\(\d+x (booster box|packs)\)/, '').replace(/\((sealed promotional )?bundle\)/, '').replace(/&/g, ' and ').replace(/starter deck \d+/, 'starter deck').replace(/volume|vol\.?(?=[\s\d])/g, 'vol ').replace(/premium booster( vol \s*2)? -/, 'the best$1').replace(/offline regional participation pack vol/, 'offline regional participation pack 2023 vol').replace(/^cs 2024 top/, 'championship 2024 top').replace(/^tournament pack vol\s+(\d) -winner-/, 'winner pack vol $1').replace(/round1/, 'round 1').replace(/^(extra|premium) booster:?\s*(one piece )?(?=\S*[a-z])/, '').replace(/500 years into/, '500 years in')
  .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(w => w && !['pack', 'the', 'and', 'one', 'piece', 'card', 'game', 'set', 'version'].includes(w)).filter((w, i, l) => l.indexOf(w) === i).sort().join(' ');
// Los que cada web llama de otra forma: idProduct de Cardmarket por nombre -> producto de TCGplayer
const FOTO_SELLADO = {
  "1st Anniversary Set (English Version)": 536588,
  "2nd Anniversary Set / 4 Emperors (English Version)": 635482,
  "2nd Japanese Anniversary Set (English Version)": 617585,
  "Japanese 2nd Anniversary Set (Chinese Edition)": 617585,
  "One Piece Card Game 3rd Japanese Anniversary Set (English Version)": 680488,
  "One Piece Card Game 3rd English Anniversary Set (English Version)": 710691,
  "Romance Dawn Booster Box": 557280,
  "Romance Dawn Booster Box (Pre-Errata)": 450086,
  "Romance Dawn Booster Box Case (12x Booster Box)": 450087,
  "Romance Dawn Booster Box Case (12x Booster Box) (Pre-Errata)": 650853,
  "Romance Dawn Box Promotion Booster": 532645,
  "Paramount War Box Promotion Booster": 488298,
  "1st Anniversary Tournament Pack": 520771,
  "3rd Anniversary Tournament 3 Brothers Pack": 657797,
  "3rd Anniversary Tournament Pack": 657796,
  "4th Anniversary Tournament Pack - OP17": 712741,
  "4th Anniversary Tournament Pack - OP18": 733372,
  "OP15-EB04 Release Event Pack": 686456,
  "Beginners Deck Party (ST23) - (ST28) Participation Pack": 636531,
  "Beginners Deck Party (ST23) - (ST28) Winner Pack": 636532,
  "CS 25-26 Top Player Pack Vol.2": 666910,
  "CS 26-27 Top Player Pack Vol.1": 710247,
  "Learn Together Deck Set 01": 628478,
  "Starter Deck: ST01-ST04: Deck Set": 288225,
  "Super PreRelease Starter Deck: ST01-ST04: Deck Set": 411372,
  "Super PreRelease Starter Deck: Straw Hat Crew": 409506,
  "Super PreRelease Starter Deck: Worst Generation": 408197,
  "Super PreRelease Starter Deck: The Seven Warlords of the Sea": 411279,
  "Super PreRelease Starter Deck: Animal Kingdom Pirates": 422137,
  "Ultimate Deck: The Three Captains": 502982,
  "Starter Deck: Edward.Newgate": 545033,
  "Starter Deck: Edward.Newgate Deck Pack": 545033,
  "Starter Deck: Donquixote Doflamingo": 545039,
  "Starter Deck: Donquixote Doflamingo Deck Pack": 545039,
  "Starter Deck: Smoker": 545045,
  "Starter Deck: Smoker Deck Pack": 545045,
  "Starter Deck: Charlotte Katakuri": 545048,
  "Starter Deck: Charlotte Katakuri Deck Pack": 545048,
  "Starter Deck: EX Ace & Newgate": 628448,
  "Starter Deck: EX Ace & Newgate Deck Pack": 628448,
  "Starter Deck EX: \"Gear 5\" Bonus Pack Booster": 628485,
  "Starter Deck EX: \"Luffy & Ace\" Bonus Pack Booster": 692140,
  "Devil Fruits Collection Vol.1 (Empty Box)": 516299,
  "Empty Devil Fruits Collection Vol.3": 649748,
  "Heroines Special Full Set": 717554,
  "Official 9 Pocket Binder Vol.1 + 10x Thousand Sunny Don!!": 717458,
  "Mini Case Set - Display (TS-03)": 725379,
  "Mini Case Set - Full Set (TS-03)": 725379,
  "Tin Pack Set Vol.1 (Gol D. Roger)": 620278,
  "Tin Pack Set Vol.1 (Monkey D. Luffy)": 620279,
  "Tin Pack Set Vol.2 (Monkey.D.Luffy)": 669273,
  "Tin Pack Set Vol.2 (Monkey.D.Luffy) - Empty Box": 669273,
  "Tin Pack Set Vol.2 (Portgas.D.Ace)": 669277,
  "Tin Pack Set Vol.2 (Portgas.D.Ace) - Empty Box": 669277,
  "Tin Pack Set Vol.2 (Sabo)": 669278,
  "Tin Pack Set Vol.2 (Sabo) - Empty Box": 669278,
  "Treasure Boosters Set": 565285,
  "Treasure Boosters Set Case": 646249,
  "Premium Card Collection 6 assort Vol.1 (Bandai Card Games Fest 25-26)": 649694,
  "Gift Collection - Heriones (GC-2026)": 727129,
  "Gift Collection 2023 Booster": 547692,
  "Anime 25th Collection Booster": 594068,
  "Anime 25th Collection Booster Box": 594069,
  "Anime 25th Collection Booster Box Case (12x Booster Box)": 594070,
  "Heroines Edition Booster": 666727,
  "Heroines Edition Booster Box": 666891,
  "Heroines Edition Booster Box Case (12x Booster Box)": 666892,
  "Pack de Tournoi 2025 Vol.3": 641169,
  "Starter Deck: EX Luffy & Ace God Deck Pack": 692138,
  "The Best Sleeved Booster": 622980,
  "The Best Vol.2 Sleeved Booster": 657211,
  "Heroines Edition Sleeved Booster": 666727
};
// Los que TCGplayer no vende: foto de la web oficial guardada en web/producto (texto), la de su hermano (número) o la carta que traen (c + número)
const FOTO_PROPIA = { 698579: 'c454515', 698581: 'c454512', 750066: 521161, 750067: 532106, 802846: 'soundloader-1', 802847: 'soundloader-2', 808801: 'china-2', 821595: 'minitin-1', 821596: 'minitin-1', 821598: 'minitin-1', 821599: 'minitin-1', 821600: 'minitin-1', 821601: 'minitin-1', 848354: 'minitin-2', 848355: 'minitin-2', 848356: 'minitin-2', 848357: 'minitin-2', 848358: 'minitin-2', 848359: 'minitin-2', 851810: 'playmat-l3', 862845: 'playmat-wci', 863581: 606604, 863582: 624523, 863583: 636741, 863584: 650645, 863585: 652643, 863588: 657211, 867235: 'cofre-1', 867237: 'dia-25', 869914: 'base-1', 872484: 'admirable-1', 873066: 704752, 873746: 'dia-24', 873747: 635482, 873903: 'c454515', 874420: 666576, 874925: 531774, 875675: 600705, 878039: 520771, 878055: 'kumamoto', 882475: 'c615564', 882476: 'c643747', 883600: 'playmat-vivi', 884606: 'heroines-set', 884709: 'promo-9', 888529: 'minitin-2', 888532: 558742, 894157: 'minitin-3', 894158: 'minitin-3', 894159: 'minitin-3', 894160: 'minitin-3', 894161: 'minitin-3', 894162: 'minitin-3', 896426: 'soundloader-3', 897446: 'playmat-l6', 897455: 'seleccion-7', 897461: 'playmat-l5', 897464: 'aniv-29', 901323: 'china-3', 901331: 'playmat-base2', 906854: 'playmat-flame', 909946: 'sd01', 909947: 'sd01', 910142: 'op19', 910143: 'op19', 910144: 'op19', 911687: 'asl', 911695: 'asl', 911938: 'assort-2', 920177: 'minicase-3', 920178: 'minicase-3', 920179: 'minicase-3', 920180: 'minicase-3', 920181: 'minicase-3', 920182: 'minicase-3', 923948: 'cofre-2', 923972: 'promo-10', 928367: 'heroines-box', 928384: 'seleccion-7' };
function sellado(prod, precio, tcg, exps) {
  const im = new Map(); for (const s of tcg.values()) for (const c of s.cajas) { if (!c.foto) continue; const k = palabras(c.nombre); im.set(k, im.has(k) ? 0 : c.id); }
  return prod.products.filter(p => CLASES[p.categoryName]).map(p => {
    const g = precio.get(p.idProduct) || {}, m = p.name.match(/\s*\((Non-English|Japanese|Asia[^)]*)\)/i), e = exps.get(p.idExpansion);
    return [p.idProduct, p.name.replace(m?.[0] || '\0', '').replace(/""/g, '"').trim(), CLASES[p.categoryName], m ? /^asia/i.test(m[1]) ? 'Asia' : 'JP' : 'EN', e && e.nombre !== 'Promos y especiales' ? e.nombre.split(':')[0] : '', g.trend || g.avg30 || g.low || 0, g.avg7 || 0, im.get(palabras(p.name)) || FOTO_SELLADO[p.name.replace(m?.[0] || '\0', '').replace(/""/g, '"').trim()] || FOTO_PROPIA[p.idProduct] || 0];
  });
}

export async function actualizar() {
  const [prod, cajas, guia, tcg] = await Promise.all([json(CM + '/productList/products_singles_18.json'), json(CM + '/productList/products_nonsingles_18.json').catch(() => ({ products: [] })), json(CM + '/priceGuide/price_guide_18.json'), leerTCG()]);
  const precio = new Map(guia.priceGuides.map(g => [g.idProduct, g]));
  const cartas = prod.products.map(p => {
    const g = precio.get(p.idProduct) || {};
    return { id: p.idProduct, num: p.name.match(NUM)?.[1] || '', nombre: p.name.replace(/\s*\((?:(?:OP|ST|EB|PRB)\d\d|P)-\d{3}\)/, ''), exp: p.idExpansion, alta: p.dateAdded, p: g.trend || g.avg30 || g.avg || 0, g };
  });

  // 1) Qué set de TCGplayer corresponde a cada expansión de Cardmarket
  const exps = new Map();
  for (const [id, l] of agrupar(cartas, c => c.exp)) {
    const con = l.filter(c => c.num), porNum = agrupar(con, c => c.num);
    let mejor = { jac: 0 };
    for (const s of tcg.values()) {
      let comun = 0; const dif = [];
      for (const [n, a] of porNum) {
        const b = s.porNum.get(n); if (!b) continue;
        comun += Math.min(a.length, b.length);
        if (a.length === b.length) {
          const x = a.map(c => c.p).sort((i, j) => i - j), y = b.map(c => c.p).sort((i, j) => i - j);
          x.forEach((v, i) => { if (v > .3 && y[i] > .3) dif.push(Math.log(v / y[i])); });
        }
      }
      const jac = comun / (con.length + s.cartas.length - comun || 1);
      if (jac > mejor.jac) mejor = { jac, s, dif };
    }
    const e = { id, alta: l.map(c => c.alta).sort()[0], porNum, nombre: SIN_TCG[id] || 'Promos y especiales', idioma: '', set: null };
    if (!SIN_TCG[id] && mejor.s && mejor.jac >= (/^ST/.test(mejor.s.g.abbreviation) ? .4 : .7)) {
      const m = mediana(mejor.dif), mad = mediana(mejor.dif.map(d => Math.abs(d - m)));
      const dias = Math.abs(new Date(e.alta.slice(0, 10)) - new Date(mejor.s.g.publishedOn)) / 864e5;
      // La edición inglesa es la que más se parece en precio y fecha al set (inglés) de TCGplayer
      e.puntos = FORZAR_EN.has(id) ? -1 : Math.abs(m) + (mejor.dif.length >= 20 ? mad : 0) + Math.max(0, dias - 14) / 30;
      e.set = mejor.s; e.nombre = mejor.s.g.name.replace(/^([A-Z]+)-(\d\d)/, '$1$2').replace('Starter Deck', 'Starter');
    }
    exps.set(id, e);
  }
  for (const l of agrupar([...exps.values()].filter(e => e.set), e => e.set).values())
    l.sort((a, b) => a.puntos - b.puntos).forEach((e, i) => { e.idioma = i ? 'JP' : 'EN'; });

  // 2) Imagen y versión: se emparejan por orden de precio dentro del mismo número
  const todas = agrupar([...tcg.values()].flatMap(s => s.cartas), c => c.num);
  for (const e of exps.values()) for (const [n, l] of e.porNum) {
    l.sort((a, b) => a.id - b.id).forEach((c, i) => { c.v = l.length > 1 ? 'V.' + (i + 1) : ''; });
    const propias = e.set?.porNum.get(n), cand = propias || todas.get(n) || [];
    if (!cand.length) continue;
    const a = [...l].sort((x, y) => x.p - y.p), b = [...cand].sort((x, y) => x.p - y.p);
    const pares = propias && a.length !== b.length ? alinear(a, b) : new Map();
    a.forEach((c, i) => {
      // Sin precio no hay orden fiable entre versiones
      const exacto = propias && a.length === b.length && (a.length === 1 || [...a, ...b].every(z => z.p > 0));
      const t = exacto ? b[i] : pares.get(c) || b.reduce((m, x) => Math.abs(Math.log((x.p || .1) / (c.p || .1))) < Math.abs(Math.log((m.p || .1) / (c.p || .1))) ? x : m);
      c.img = t.id; c.seguro = exacto ? 1 : 0;
      if (propias && (c.seguro || pares.has(c))) c.tp = t.id;
      if (c.seguro || pares.has(c)) { [c.et, c.tipo] = clasificar(t); c.ac = t.ac; }
      else if (propias && new Set(b.map(z => z.ac)).size === 1) c.ac = b[0].ac;
    });
  }

  const donPorId = new Map([...tcg.values()].flatMap(s => s.dones).map(t => [t.id, t]));
  for (const [exp, l] of agrupar(cartas.filter(c => DON.test(c.nombre)), c => c.exp)) {
    const set = exps.get(exp).set; if (set) emparejarDones(l, set.dones.filter(t => !t.pack));
    for (const c of l) {
      const m = DON_PROMO[c.id]; if (m && donPorId.has(m[0])) { c.img = m[0]; c.seguro = m[1] ? 1 : 0; c.ac = m[1]; }
      c.nombre = nombreDon(c.nombre); c.tipo = 'don';
    }
    for (const g of agrupar(l.filter(c => !c.ac), c => c.nombre).values()) if (g.length > 1) g.sort((a, b) => a.id - b.id).forEach((c, i) => { c.v = 'V.' + (i + 1); });
  }

  packsPromo([...exps.values()].filter(e => !e.idioma && !SIN_TCG[e.id]).map(e => [...e.porNum.values()].flat()), tcg);

  // Para quien ve los precios en dólares: solo cartas y cajas en inglés que se sabe con seguridad cuáles son en TCGplayer
  const cambio = await json('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD').then(d => d.rates.USD, () => 0) || 1.06, uc = {}, us = {};
  for (const c of cartas) {
    const e = exps.get(c.exp), en = GRUPOS[c.exp] ? GRUPOS[c.exp][0] === 'EN' : e.idioma !== 'JP' && !SIN_TCG[c.exp], pid = c.tp || (c.seguro ? c.img : 0), q = en && USD.get(pid); if (!q) continue;
    const pon = (id, f) => { const [p, low, real] = q[f] || []; if (!p) return; const r = p / cambio / c.p, tope = real ? 8 : 3; if (c.p > 0 && Math.max(p, c.p) > 5 && (r > tope || r < 1 / tope)) return; uc[id] = [p, low, 0, 0, pid, f]; }; // demasiado distinto: o no es la misma carta o es un anuncio suelto disparatado
    if (c.ac === 'FN') { pon(c.id, 'N'); pon(-c.id, 'F'); } else if (c.ac === 'N') pon(c.id, 'N'); else if (c.ac) pon(c.id, q.F ? 'F' : 'N'); else if (Object.keys(q).length === 1) pon(c.id, Object.keys(q)[0]);
  }
  const lista = [...exps.values()], idx = new Map(lista.map((e, i) => [e.id, i]));
  // Nombres e imágenes japoneses (japones.py): el más reciente está en la rama del historial
  const J = { nombres: {}, sets: {}, imgs: {} };
  for (const f of ['japones.json', 'historial/japones.json'].map(f => path.join(path.dirname(fileURLToPath(import.meta.url)), f))) if (fs.existsSync(f)) { const x = JSON.parse(fs.readFileSync(f, 'utf8')); for (const k in J) Object.assign(J[k], x[k]); }
  const nums = new Set(cartas.map(c => c.num)), imgs = new Set(cartas.map(c => String(c.img)));
  const jp = { nombres: Object.fromEntries(Object.entries(J.nombres).filter(([n]) => nums.has(n))), sets: J.sets, imgs: Object.fromEntries(Object.entries(J.imgs).filter(([i]) => imgs.has(i))) };
  const sell = sellado(cajas, precio, tcg, exps);
  for (const s of sell) { const q = s[3] === 'EN' && Number.isInteger(s[7]) && !FOTO_PROPIA[s[0]] && USD.get(s[7]); if (q) us[s[0]] = [...(q.N || q.F).slice(0, 2), 0, 0, s[7], q.N ? 'N' : 'F']; }
  const datos = {
    fecha: guia.createdAt, jp,
    // Mazos de inicio, sobres y cajas de la guía «Empezar»: producto -> precio
    sellados: Object.fromEntries(SELLADOS.map(i => [i, precio.get(i)]).filter(([, g]) => g).map(([i, g]) => [i, g.trend || g.avg30 || g.low || 0])),
    // Cajas, sobres y mazos: id, nombre, clase, idioma, código de la colección, tendencia, media 7d, imagen
    sell,
    exps: lista.map(e => GRUPOS[e.id] ? [e.nombre, ...GRUPOS[e.id]] : [e.nombre, e.idioma]),
    // id, número, nombre, expansión, tendencia, desde, media 7d, media 30d, imagen, imagen segura, versión, tipo de especial, acabado (N normal, F foil, G gold, FN las dos juntas)
    cartas: cartas.map(c => [c.id, c.num, c.nombre, idx.get(c.exp), c.g.trend || 0, c.g.low || 0, c.g.avg7 || 0, c.g.avg30 || 0, c.img || 0, c.seguro || 0, c.et || c.v || '', c.tipo || '', c.ac || ''])
  };
  if (datos.cartas.length < 5000) throw new Error('Catálogo sospechosamente pequeño; no se sobrescribe');
  fs.mkdirSync(path.dirname(SALIDA), { recursive: true });
  fs.writeFileSync(SALIDA + '.tmp', JSON.stringify(datos)); fs.renameSync(SALIDA + '.tmp', SALIDA);
  // id de Cardmarket -> [mercado, desde, media 7d, media 30d, producto de TCGplayer, acabado]; las medias las pone historial.js. El precio de cada producto se guarda cada día
  if (Object.keys(uc).length < 2000) throw new Error('Muy pocos precios de TCGplayer');
  fs.writeFileSync(path.join(path.dirname(SALIDA), 'usd.json'), JSON.stringify({ cambio, c: uc, s: us }));
  fs.writeFileSync(path.join(RAIZ, '.usd.json'), JSON.stringify(Object.fromEntries([...USD].map(([i, q]) => [i, [Math.round((q.N?.[0] || 0) * 100), Math.round((q.F?.[0] || 0) * 100)]]))));
  return datos;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const d = await actualizar();
  console.log(`${d.cartas.length} cartas · precios del ${d.fecha} · ${d.cartas.filter(c => c[8]).length} con imagen (${d.cartas.filter(c => c[9]).length} seguras)`);
}
