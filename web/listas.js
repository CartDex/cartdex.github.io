// Listas para otras webs: Cardmarket y hojas de cálculo (CSV). Sin pantalla.
const plano = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const CODIGO = /\b((?:OP|ST|EB|PRB)-?\d{2}-\d{3}|P-\d{3})\b/i;
export const codigoDe = s => { const m = String(s ?? '').match(CODIGO)?.[1].toUpperCase(); return m ? m.replace(/^(OP|ST|EB|PRB)-/, '$1') : ''; };

// Una línea por carta, como las pide Cardmarket: «4x Nombre OP01-001», sin paréntesis en el código
export const lineasCM = l => l.map(([n, nombre, num]) => `${n}x ${nombre.replace(/\s+/g, ' ').trim()} ${num}`).join('\n');

/* ---------- Hoja de cálculo ---------- */
const COLS = ['Portafolio', 'Clase', 'Código', 'Nombre', 'Colección', 'Idioma', 'Versión', 'Estado', 'Cantidad', 'Pagado por unidad (EUR)', 'Precio Cardmarket (EUR)', 'Total (EUR)', 'Cardmarket ID'];
const COLS_USD = [...COLS.slice(0, 9), 'Pagado por unidad (USD)', 'Precio TCGplayer (USD)', 'Total (USD)', 'Cardmarket ID'];
// Un texto que empiece por = + - @ se ejecutaría como fórmula en Excel
// En inglés, Excel separa con comas y usa el punto decimal
const SEP = globalThis.document?.documentElement.lang === 'en' ? ',' : ';';
const celda = v => { if (v == null) return ''; if (typeof v === 'number') return String(Math.round(v * 100) / 100).replace('.', ','); const t = /^[=+\-@\t\r]/.test(v) ? "'" + v : String(v); return /[";,\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
export const aCSV = (filas, usd) => '\ufeff' + [usd ? COLS_USD : COLS, ...filas].map(f => f.map(celda).join(SEP)).join('\r\n') + '\r\n';

export function leerCSV(texto) {
  const t = texto.replace(/^\ufeff/, ''), linea = t.split(/\r?\n/, 1)[0], sep = [';', ',', '\t'].map(s => [linea.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1];
  const filas = []; let f = [], c = '', dentro = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (dentro) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += '"'; i++; } else dentro = false; }
    else if (x === '"' && !c) dentro = true;
    else if (x === sep) { f.push(c); c = ''; }
    else if (x === '\n' || x === '\r') { if (x === '\r' && t[i + 1] === '\n') i++; f.push(c); c = ''; if (f.some(y => y.trim())) filas.push(f); f = []; }
    else c += x;
    if (filas.length > 20000) break;
  }
  f.push(c); if (f.some(y => y.trim())) filas.push(f);
  return filas;
}
const numero = s => { const t = String(s ?? '').replace(/[^\d.,]/g, ''); if (!t) return null; const n = Number(t.includes(',') && (!t.includes('.') || t.lastIndexOf(',') > t.lastIndexOf('.')) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
const ESTADO = [[/^(mt|mint)$/, 'MT'], [/near mint|^nm/, 'NM'], [/excellent|^ex$/, 'EX'], [/light|^lp$/, 'LP'], [/^good|^gd$/, 'GD'], [/^(played|pl|mp|hp)$|moderate|heav/, 'PL'], [/poor|damaged|^po$|^dmg$/, 'PO']];
const estadoDe = s => { const p = plano(s); return p ? ESTADO.find(([r]) => r.test(p))?.[1] || '' : ''; };
// Qué versión parece por el texto de la fila
const TIPO = [[/manga/, 'manga'], [/super alt/, 'super'], [/\bsp\b|special card/, 'sp'], [/treasure|\btr\b/, 'tr'], [/wanted/, 'wanted'], [/gold|silver|serial/, 'oro'], [/alternate art|alt art|parallel/, 'alt']];

// Pasa las filas a cartas del catálogo. cat = { id: n => carta, num: cod => [cartas], sello: id => producto }
export function casar(filas, cat) {
  const cab = (filas[0] || []).map(plano), col = (...r) => { for (const x of r) { const i = cab.findIndex(c => x.test(c)); if (i >= 0) return i; } return -1; };
  const C = { id: col(/^cardmarket id$/, /^id ?product$/), cod: col(/^codigo$/, /card number|^number$|^code$|card id|^collector number$/), nombre: col(/^nombre$/, /product name|card name|^name$/), set: col(/^coleccion$/, /^collection$/, /^set/, /expansion|edition/), n: col(/^cantidad$/, /quantity|^qty$|^count$|^amount$/),
    pago: col(/^pagado/, /^paid/, /average cost|purchase price|cost paid|price paid|price bought/), estado: col(/^estado$/, /condition/), idioma: col(/^idioma$/, /language/), version: col(/^version$/, /variance|variant|printing|finish/), nota: col(/^grade$|^grading$/), clase: col(/^clase$/, /^class$/), carp: col(/^portafolio$/, /^portfolio$/) };
  // En qué moneda está lo pagado, si la columna lo dice
  const usd = / usd$/.test(cab[C.pago] || '') ? true : / eur$/.test(cab[C.pago] || '') ? false : undefined;
  const r = { cartas: [], sellado: [], dudosas: 0, fuera: [], graduadas: 0 }; if (C.cod < 0 && C.nombre < 0 && C.id < 0) return null;
  for (const f of filas.slice(1)) {
    const v = k => C[k] < 0 ? '' : String(f[C[k]] ?? '').replace(/^'(?=[=+\-@])/, '').trim(), n = Math.max(1, Math.min(9999, Math.floor(numero(v('n')) ?? 1))), pagado = C.pago < 0 ? null : numero(v('pago')) || null, id = Number(v('id')) || 0;
    if (numero(v('n')) === 0 && v('n')) continue; const base = { n, pagado, usd, carp: v('carp') };
    if (/^(sellado|sealed)$/.test(plano(v('clase')))) { const s = cat.sello(id); s ? r.sellado.push({ ...base, id }) : r.fuera.push(v('nombre')); continue; }
    const g = v('nota'); if (/^(gradu?e?ada$|graded)/.test(plano(v('clase'))) || g && !/^(ungraded|raw|none|sin graduar|-|0)?$/i.test(g)) { r.graduadas++; continue; }
    const directa = id && cat.id(id); if (directa) { r.cartas.push({ ...base, id, estado: estadoDe(v('estado')) }); continue; }
    const cod = codigoDe(v('cod')) || codigoDe(v('nombre')), l = cod ? cat.num(cod) || [] : []; if (!l.length) { r.fuera.push(v('nombre') || v('cod') || 'Fila sin nombre'); continue; }
    const texto = plano([v('nombre'), v('version')].join(' ')), jp = /japan|\bjp\b|\bja\b|japones/.test(plano(v('idioma') + ' ' + v('set'))) ? 'JP' : 'EN', tipo = TIPO.find(([x]) => x.test(texto))?.[1] || '', set = plano(v('set')), foil = /\bfoil\b|\bholo/.test(texto) && !/non ?foil/.test(texto);
    const nota = c => (c.idioma === jp ? 8 : c.idioma ? 0 : 3) + (tipo ? c.tipo === tipo || tipo === 'alt' && ['alt', 'lider'].includes(c.tipo) ? 16 : 0 : ['', 'foil'].includes(c.tipo) ? 16 : 0) + (set && plano(c.set).includes(set) || set && set.includes(plano(c.set.split(': ').pop())) ? 6 : 0) + (c.set.startsWith(cod.split('-')[0]) ? 2 : 0) + (foil === (c.ac === 'F') ? 1 : 0);
    const o = [...l].sort((a, b) => nota(b) - nota(a) || (a.precio || 1e9) - (b.precio || 1e9)); if (o[1] && nota(o[1]) === nota(o[0])) r.dudosas++;
    r.cartas.push({ ...base, id: o[0].id, estado: estadoDe(v('estado')) });
  }
  return r;
}
