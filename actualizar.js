// Genera web/datos/cartas.json: precios de la guía pública de Cardmarket + imágenes y nombres de set de TCGplayer (tcgcsv).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const SALIDA = path.join(RAIZ, 'web/datos/cartas.json');
const CM = 'https://downloads.s3.cardmarket.com/productCatalog';
const TCG = 'https://tcgcsv.com/tcgplayer/68';
const NUM = /((?:OP|ST|EB|PRB)\d\d-\d{3}|\bP-\d{3})/;
// Starter decks 1-4: mezclan preventa y edición normal, el precio no basta para deducir el idioma.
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

async function leerTCG() {
  const grupos = (await json(TCG + '/groups')).results, cola = [...grupos], porGrupo = new Map();
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let g; (g = cola.shift());) {
      const [p, pr] = [await json(`${TCG}/${g.groupId}/products`), await json(`${TCG}/${g.groupId}/prices`)];
      const usd = new Map();
      for (const x of pr.results) usd.set(x.productId, Math.max(usd.get(x.productId) || 0, x.marketPrice || x.midPrice || 0));
      const cartas = p.results.flatMap(x => {
        const n = x.extendedData?.find(e => e.name === 'Number')?.value?.match(NUM)?.[1];
        return n ? [{ id: x.productId, nombre: x.name, num: n, p: usd.get(x.productId) || 0 }] : [];
      });
      porGrupo.set(g.groupId, { g, cartas, porNum: agrupar(cartas, c => c.num) });
    }
  }));
  return porGrupo;
}

function etiqueta(nombre) {
  const n = nombre.toLowerCase(), e = [];
  if (n.includes('manga')) e.push('Manga');
  else if (n.includes('wanted')) e.push('Wanted');
  else if (/\(sp\)/.test(n)) e.push('SP');
  else if (n.includes('treasure') || /\(tr\)/.test(n)) e.push('TR');
  else if (/alternate art|parallel/.test(n)) e.push('Alt Art');
  if (n.includes('gold')) e.push('Gold');
  if (n.includes('serial')) e.push('Numerada');
  if (n.includes('jolly roger')) e.push('Jolly Roger');
  else if (n.includes('foil')) e.push('Foil');
  if (n.includes('reprint')) e.push('Reimpresión');
  return e.join(' ');
}

export async function actualizar() {
  const [prod, guia, tcg] = await Promise.all([json(CM + '/productList/products_singles_18.json'), json(CM + '/priceGuide/price_guide_18.json'), leerTCG()]);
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
    const e = { id, alta: l.map(c => c.alta).sort()[0], porNum, nombre: 'Promos y especiales', idioma: '', set: null };
    if (mejor.s && mejor.jac >= (/^ST/.test(mejor.s.g.abbreviation) ? .4 : .7)) {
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
    a.forEach((c, i) => {
      const exacto = propias && a.length === b.length;
      const t = exacto ? b[i] : b.reduce((m, x) => Math.abs(Math.log((x.p || .1) / (c.p || .1))) < Math.abs(Math.log((m.p || .1) / (c.p || .1))) ? x : m);
      c.img = t.id; c.seguro = exacto && (a.length === 1 || c.p > 0) ? 1 : 0;
      if (c.seguro) c.et = etiqueta(t.nombre);
    });
  }

  const lista = [...exps.values()], idx = new Map(lista.map((e, i) => [e.id, i]));
  const datos = {
    fecha: guia.createdAt,
    exps: lista.map(e => [e.nombre, e.idioma]),
    // id, número, nombre, expansión, tendencia, desde, media 7d, media 30d, imagen, imagen segura, versión
    cartas: cartas.map(c => [c.id, c.num, c.nombre, idx.get(c.exp), c.g.trend || 0, c.g.low || 0, c.g.avg7 || 0, c.g.avg30 || 0, c.img || 0, c.seguro || 0, c.et || c.v || ''])
  };
  if (datos.cartas.length < 5000) throw new Error('Catálogo sospechosamente pequeño; no se sobrescribe');
  fs.mkdirSync(path.dirname(SALIDA), { recursive: true });
  fs.writeFileSync(SALIDA + '.tmp', JSON.stringify(datos)); fs.renameSync(SALIDA + '.tmp', SALIDA);
  return datos;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const d = await actualizar();
  console.log(`${d.cartas.length} cartas · precios del ${d.fecha} · ${d.cartas.filter(c => c[8]).length} con imagen (${d.cartas.filter(c => c[9]).length} seguras)`);
}
