// Pone en la portada la carta más cara de la última colección, con su precio de hoy: así se ve sin esperar a la app
// Uso: node portada.mjs [carpeta web]. En GitHub se pasa después de los precios y antes de la versión en inglés
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const WEB = process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), 'web'), I = path.join(WEB, 'index.html'), VACIA = /(<div class="por-demo" id="por-carta" aria-hidden="true"[^>]*>)[\s\S]*?(<\/div>\s*<\/div>\s*<div class="por-tres">)/;
const d = JSON.parse(fs.readFileSync(path.join(WEB, 'datos/cartas.json'), 'utf8')), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), de = s => s.split(':')[0];
// Las mismas condiciones que portadaDemo, en app.js
const l = d.cartas.map(([id, num, nombre, e, trend, low, m7, m30, img, seguro, , tipo = '']) => ({ id, num, nombre, set: d.exps[e][0], idioma: d.exps[e][1], img, seguro, tipo, precio: trend || m30 || low })).filter(c => c.idioma === 'EN' && c.img && c.seguro && !c.tipo && c.num && c.precio);
const nueva = [...new Set(l.map(c => de(c.set)).filter(s => /^OP\d\d$/.test(s)))].sort().at(-1), top = l.filter(c => de(c.set) === nueva && c.num.startsWith(nueva)).sort((a, b) => b.precio - a.precio).slice(0, 6), foto = c => `https://tcgplayer-cdn.tcgplayer.com/product/${c.img}_in_400x400.jpg`;
let c = null; for (const x of top) if (await fetch(foto(x), { method: 'HEAD' }).then(r => r.ok, () => false)) { c = x; break; }
const h = fs.readFileSync(I, 'utf8'); if (!VACIA.test(h)) throw new Error('No encuentro el hueco de la portada en index.html');
if (c) fs.writeFileSync(I, h.replace(VACIA, (_, a, z) => `${a}<div class="por-foco" data-n="${c.id}"><img src="${foto(c)}" alt="" fetchpriority="high"><i></i></div><p><span><b>${esc(c.nombre)}</b><small>${c.num}</small></span><strong></strong></p>${z}`));
console.log('Portada:', c ? `${c.nombre} ${c.num}` : 'sin carta con foto');
