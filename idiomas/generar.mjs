// Genera web/en/: los mismos módulos de la app con los textos en inglés, según idiomas/en.json (español → inglés).
// Uso: node idiomas/generar.mjs            → genera y avisa de lo que falta por traducir
//      node idiomas/generar.mjs --faltan   → solo lista lo que falta
//      node idiomas/generar.mjs --limpiar  → además quita del diccionario lo que ya no se usa
// Los textos que se quedan igual van en idiomas/igual.json; los efectos de las cartas, en idiomas/efectos-en.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from './acorn.mjs';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), WEB = path.join(AQUI, '../web'), SAL = path.join(WEB, 'en');
const lee = f => JSON.parse(fs.readFileSync(path.join(AQUI, f), 'utf8')), DIC = new Map(Object.entries(lee('en.json'))), IGUAL = new Set(lee('igual.json'));
const SIN = new Set(['sw.js', 'avisos-sw.js', 'lector-w.js']); // no son módulos de la página
const falta = new Map(), usadas = new Set(), marca = /[\uE000-\uF8FF]/g;
const clave = t => t.replace(marca, '§').replace(/\\n/g, ' ').replace(/\\(['"`])/g, '$1').replace(/\s+/g, ' ').trim();
// Un trozo de texto. Los huecos van en orden, salvo que el inglés diga §2, §1…
// Una palabra suelta en minúsculas suele ser una clave interna: solo se traduce donde se ve (v)
const suelta = /^[a-záéíóúñü_-]+$/;
function trad(t, f, v = true) {
  const k = clave(t); if (suelta.test(k) && !v) return t; if (!/[a-záéíóúñ]{2,}/i.test(k) || IGUAL.has(k)) return t;
  if (!DIC.has(k)) { if (!falta.has(k)) falta.set(k, f); return t; }
  usadas.add(k); const h = t.match(marca) || []; let i = 0; const en = DIC.get(k).replace(/§(\d)?/g, (m, n) => h[n ? n - 1 : i++] ?? '');
  return t.match(/^\s*/)[0] + en + t.match(/\s*$/)[0];
}
const ATR = /((?:placeholder|aria-label|title|alt|data-nz|data-cuenta|content)=")([^"]*)(")/g;
// Signos que en inglés se escriben de otra forma
const signos = t => t.replace(/([\d\uE000-\uF8FF]) %/g, '$1%').replace(/«/g, '“').replace(/»/g, '”');
const trozos = (h, f, v) => signos(trocea(h, f, v));
const trocea = (h, f, v) => /<[a-z/!]|>/i.test(h) ? h.split(/(<svg[\s\S]*?<\/svg>|<[^>]*>)/).map((x, i) => i % 2 ? x.replace(ATR, (m, a, b, c) => a + trad(b, f) + c) : /^[^<]*>/.test(x) && i === 0 || /</.test(x) ? x.replace(ATR, (m, a, b, c) => a + trad(b, f) + c).replace(/(^[^<]*>)?([^<>]*)(<[\s\S]*)?$/, (m, a = '', b, c = '') => a + trad(b, f) + c) : trad(x, f)).join('') : trad(h, f, v);
const NO = /^(\$|\$\$|querySelector|querySelectorAll|closest|addEventListener|getItem|setItem|removeItem|createElement|matches|getContext|matchMedia|getElementById|startsWith)$/;
function modulo(src, f) {
  const T = parse(src, { ecmaVersion: 'latest', sourceType: 'module' });
  const hijos = n => Object.entries(n).flatMap(([k, c]) => k === 'type' ? [] : Array.isArray(c) ? c : [c]).filter(c => c && typeof c.type === 'string').sort((a, b) => a.start - b.start);
  const rehace = (n, p, v = false) => {
    if (/^(Import|ExportAll)/.test(n.type)) return src.slice(n.start, n.end);
    if (n.type === 'Literal' && typeof n.value === 'string') {
      const palabra = f === 'inicio.js' && /^[A-ZÁÉÍÓÚ]/.test(n.value); // las del glosario son claves que se ven
      if (p?.type === 'Property' && p.key === n && !p.computed && !palabra || p?.type === 'CallExpression' && NO.test(p.callee.name || p.callee.property?.name || '')) return src.slice(n.start, n.end);
      const r = trozos(n.value, f, v); return r === n.value ? src.slice(n.start, n.end) : JSON.stringify(r);
    }
    if (n.type === 'TemplateLiteral') {
      const todo = n.quasis.map((q, i) => q.value.raw + (i < n.expressions.length ? String.fromCharCode(0xE000 + i) : '')).join('');
      const fuera = i => { const q = todo.slice(0, todo.indexOf(String.fromCharCode(0xE000 + i))); return q.lastIndexOf('<') <= q.lastIndexOf('>'); };
      return '`' + trozos(todo, f, true).replace(marca, m => { const i = m.charCodeAt(0) - 0xE000; return '${' + rehace(n.expressions[i], n, fuera(i)) + '}'; }) + '`';
    }
    let s = '', a = n.start; const hecho = new Set(), plural = n.type === 'CallExpression' && n.callee.name === 'plural', rama = v && /^(Conditional|Logical)Expression$/.test(n.type);
    for (const c of hijos(n)) { if (c.start < a || hecho.has(c.start + '-' + c.end)) continue; hecho.add(c.start + '-' + c.end); s += src.slice(a, c.start) + rehace(c, n, plural || rama && c !== n.test); a = c.end; }
    return s + src.slice(a, n.end);
  };
  return rehace(T, null);
}
const html = h => h.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)/).map((x, i) => i % 2 ? x : trozos(x, 'html')).join('');
const js = fs.readdirSync(WEB).filter(f => f.endsWith('.js') && !SIN.has(f)), sale = {};
const EFECTOS = /\/\* -+ Efectos en español[\s\S]*$/, decimal = s => s.replaceAll(".replace('.', ',')", '').replaceAll('cardmarket.com/es/', 'cardmarket.com/en/');
for (const f of js) {
  let s = fs.readFileSync(path.join(WEB, f), 'utf8').replace(/\r\n/g, '\n'), cola = '';
  if (f === 'motor.js') { if (!EFECTOS.test(s)) throw new Error('motor.js: no encuentro el bloque «Efectos en español»'); s = s.replace(EFECTOS, ''); cola = fs.readFileSync(path.join(AQUI, 'efectos-en.js'), 'utf8'); }
  if (f === 'firebase-config.js') { sale[f] = s; continue; }
  sale[f] = decimal(modulo(s, f)).replace(/href="(privacidad|legal)\.html/g, 'href="en/$1.html') + cola;
}
for (const f of ['privacidad.html', 'legal.html']) sale[f] = html(fs.readFileSync(path.join(WEB, f), 'utf8').replace(/\r\n/g, '\n')).replace('lang="es"', 'lang="en"').replace(/(href|src)="(?!https?:|#|mailto:|privacidad|legal)/g, '$1="../');
// La página principal es la misma: estos textos los cambia ella misma antes de enseñarse
const pag = new Map(), ini = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8').replace(/<(script|style)[\s\S]*?<\/\1>|<symbol[\s\S]*?<\/symbol>/g, '');
const apunta = t => { const s = t.replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&'), r = trad(s, 'index.html'); if (r !== s) pag.set(s.replace(/\s+/g, ' ').trim(), r.replace(/\s+/g, ' ').trim()); };
ini.replace(ATR, (m, a, b) => apunta(b)); ini.split(/<[^>]*>/).forEach(apunta);
sale['pagina.js'] = `export default ${JSON.stringify(Object.fromEntries(pag), null, 0)};\n`;
if (process.argv.includes('--faltan')) { const g = {}; for (const [k, f] of falta) (g[f] ??= []).push(k); console.log(JSON.stringify(g)); process.exit(); }
fs.mkdirSync(SAL, { recursive: true }); for (const f in sale) fs.writeFileSync(path.join(SAL, f), sale[f]);
console.log(`Inglés: ${Object.keys(sale).length} archivos, ${usadas.size} textos${falta.size ? `, ${falta.size} sin traducir (salen en español): ${[...falta.keys()].slice(0, 8).join(' | ')}` : ''}`);
const sobran = [...DIC.keys()].filter(k => !usadas.has(k)); if (sobran.length) console.log(`${sobran.length} traducciones ya no se usan${process.argv.includes('--limpiar') ? ' (quitadas)' : ''}: ${sobran.slice(0, 5).join(' | ')}`);
if (process.argv.includes('--limpiar')) fs.writeFileSync(path.join(AQUI, 'en.json'), JSON.stringify(Object.fromEntries([...DIC].filter(([k]) => usadas.has(k))), null, 0).replace(/","/g, '",\n"') + '\n');
