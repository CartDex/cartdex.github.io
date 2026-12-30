// Cambia las fotos que no existen en la tienda por la de otra versión igual de la misma carta.
// Uso: node fotos.mjs <fotos.json>   Guarda los números de foto que ya se sabe que existen: solo se mira lo nuevo y lo que faltaba
import fs from 'node:fs';
const F = 'web/datos/cartas.json', G = process.argv[2], TOPE = Date.now() + 150e3, IMG = 8, d = JSON.parse(fs.readFileSync(F, 'utf8'));
const bien = new Set(fs.existsSync(G) ? JSON.parse(fs.readFileSync(G, 'utf8')) : []), cola = [...new Set(d.cartas.map(c => c[IMG]).filter(Boolean))].filter(i => !bien.has(i)), mal = new Set(), total = cola.length;
await Promise.all(Array.from({ length: 40 }, async () => {
  while (cola.length && Date.now() < TOPE) {
    const i = cola.pop();
    try { const r = await fetch(`https://tcgplayer-cdn.tcgplayer.com/product/${i}_in_200x200.jpg`, { method: 'HEAD', signal: AbortSignal.timeout(8000) }); if (r.ok) bien.add(i); else if (r.status === 403 || r.status === 404) mal.add(i); } catch { /* se mira otro día */ }
  }
}));
const porNum = new Map(); for (const c of d.cartas) if (c[1] && bien.has(c[IMG])) porNum.set(c[1], [...(porNum.get(c[1]) || []), c]);
let n = 0; const quedan = new Set();
if (mal.size > 2000) console.log('Demasiadas sin foto: la tienda no responde bien y no se cambia nada');
else {
  for (const c of d.cartas) if (mal.has(c[IMG])) { const o = porNum.get(c[1])?.find(x => x[11] === c[11] && x[10] === c[10]) || porNum.get(c[1])?.find(x => x[11] === c[11]); if (o) { c[IMG] = o[IMG]; n++; } else quedan.add(c[IMG]); }
  if (n) fs.writeFileSync(F, JSON.stringify(d));
}
fs.writeFileSync(G, JSON.stringify([...bien].sort((a, b) => a - b)));
console.log(`${total} fotos miradas, ${mal.size} no existen, ${n} cartas con otra foto igual, ${quedan.size} con la foto oficial, ${cola.length} sin mirar`);
