// Liga entre amigos: partidas privadas de Combate, confirmadas por los dos jugadores. Cada mes empieza de cero
const DIA = /^\d{4}-\d\d-\d\d$/, ID = /^[a-z0-9]{6,12}$/, ALIAS = /^[a-z0-9._-]{3,20}$/;
export const mesDe = (f = Date.now()) => { const d = new Date(f); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const vale = p => p.o === 'p' && ID.test(p.u || '') && ALIAS.test(p.a || '');
// Lo que se publica: [partida, rival, gané, día]. Nada de mazos ni notas
export const publica = l => l.filter(vale).slice(-300).map(p => [p.u, p.a, p.g, new Date(p.f).toISOString().slice(0, 10)]);
export const leer = l => (Array.isArray(l) ? l : []).slice(-300).filter(p => Array.isArray(p) && ID.test(p[0]) && ALIAS.test(p[1]) && (p[2] === 0 || p[2] === 1) && DIA.test(p[3])).map(p => ({ u: p[0], a: p[1], g: p[2], f: p[3] }));
// gente: nombre público -> sus partidas. Solo cuenta si los dos dicen lo mismo; 3 puntos por ganar y 1 por jugar
export function tabla(gente, mes) {
  const t = new Map([...gente.keys()].map(k => [k, { k, g: 0, p: 0, pts: 0 }])), hechas = new Set(); let espera = 0;
  for (const [yo, l] of gente) for (const x of l) {
    if (mes && !x.f.startsWith(mes) || x.a === yo || !gente.has(x.a)) continue; const id = [x.u, ...[yo, x.a].sort()].join('|'); if (hechas.has(id)) continue; hechas.add(id);
    const y = gente.get(x.a).find(z => z.u === x.u && z.a === yo); if (!y) { espera++; continue; } if (y.g === x.g) continue; const [gana, pierde] = x.g ? [yo, x.a] : [x.a, yo]; const G = t.get(gana), P = t.get(pierde); G.g++; G.pts += 3; P.p++; P.pts++;
  }
  return { filas: [...t.values()].sort((a, b) => b.pts - a.pts || b.g - a.g || a.p - b.p || a.k.localeCompare(b.k)), espera };
}
