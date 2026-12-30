// Recompensas del perfil: banners, marcos, fondos de vitrina, rangos y títulos. Los dibujos son propios.
const svg = (w, h, d, a = '') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="#fff" ${a}>${d}</svg>`)}")`;
const cada = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const ola = (x, y) => [30, 22, 14, 6].map(r => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
const estrella = (x, y, r) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/>`;
// id: [nombre, dibujo, tamaño ('cover' = uno solo), cómo se consigue, ¿lo tiene?]
export const BANNERS = {
  '': ['Liso', '', '', '', () => true],
  olas: ['Olas', svg(60, 30, `<g stroke-width="1.8" stroke-opacity=".34">${ola(30, 30)}${ola(0, 45)}${ola(60, 45)}</g>`), '60px', '', () => true],
  mapa: ['Mapa del tesoro', svg(220, 160, '<g stroke-width="2.4" stroke-opacity=".4" stroke-linecap="round"><path d="M10 130C50 60 90 150 130 80S180 40 196 34" stroke-dasharray="7 9"/><path d="M190 24l16 18M206 24l-16 18" stroke-width="4"/><path d="M40 30c12-14 34-10 40 2s-6 22-20 22-32-10-20-24zM150 130c8-10 26-8 30 0s-4 14-14 14-22-6-16-14z"/></g>'), '220px', '', () => true],
  rayos: ['Sol naciente', svg(800, 400, `<g fill="#fff" fill-opacity=".17" stroke="none">${cada(14, i => { const a = i / 14 * 2 * Math.PI, b = a + Math.PI / 14, p = t => `${Math.round(560 + 900 * Math.cos(t))} ${Math.round(300 + 900 * Math.sin(t))}`; return `<path d="M560 300L${p(a)}L${p(b)}Z"/>`; })}</g>`, 'preserveAspectRatio="xMidYMid slice"'), 'cover', '', () => true],
  estrellas: ['Noche estrellada', svg(180, 140, `<g fill="#fff" stroke="none" fill-opacity=".6">${estrella(30, 32, 9)}${estrella(122, 22, 5)}${estrella(92, 84, 12)}${estrella(160, 104, 7)}${estrella(24, 112, 5)}</g><g fill="#fff" stroke="none" fill-opacity=".4"><circle cx="70" cy="50" r="1.6"/><circle cx="150" cy="60" r="1.8"/><circle cx="55" cy="96" r="1.5"/><circle cx="110" cy="124" r="1.8"/></g>`), '180px', 'Junta 25 cartas distintas', d => d.distintas >= 25],
  tormenta: ['Tormenta', svg(170, 170, '<g fill="#fff" fill-opacity=".34" stroke="none"><path d="M52 12L22 72h22L30 122l48-66H54l18-44zM132 62l-20 40h15l-9 34 33-45h-17l12-29z"/></g>'), '170px', 'Apunta 10 partidas', d => d.partidas >= 10],
  brujula: ['Brújula', svg(200, 200, '<g stroke-width="2.2" stroke-opacity=".42"><circle cx="100" cy="100" r="66"/><circle cx="100" cy="100" r="54"/><path d="M100 20v18M100 162v18M20 100h18M162 100h18"/></g><g fill="#fff" fill-opacity=".4" stroke="none"><path d="M100 48l10 42 42 10-42 10-10 42-10-42-42-10 42-10z"/></g>'), '200px', 'Completa 20 misiones semanales', d => d.misiones >= 20],
  vineta: ['Viñeta', svg(800, 400, `<g fill="#fff" stroke="none" fill-opacity=".3">${cada(46, i => { const a = i / 46 * 2 * Math.PI, r = 150 + i * 53 % 90, p = (t, k) => `${Math.round(520 + k * 1.5 * Math.cos(t))} ${Math.round(200 + k * Math.sin(t))}`; return `<path d="M${p(a, r)}L${p(a - .025, 700)}L${p(a + .025, 700)}Z"/>`; })}</g>`, 'preserveAspectRatio="xMidYMid slice"'), 'cover', 'Consigue una carta Manga', d => d.tipos.has('manga')],
  botin: ['Gran botín', svg(150, 130, '<g stroke-width="2.4" stroke-opacity=".55" fill="#ffd45e" fill-opacity=".34"><circle cx="32" cy="34" r="19"/><circle cx="32" cy="34" r="12"/><path d="M92 20h28l12 14-26 30-26-30zM80 34h52M99 34l7 30 7-30"/><circle cx="118" cy="104" r="14"/><circle cx="118" cy="104" r="8"/><path d="M36 84h22l9 11-20 23-20-23zM27 95h40"/></g>'), '150px', 'Completa una colección', d => d.sets.length >= 1],
  aurora: ['Aurora', svg(800, 400, '<g stroke-width="40" stroke-opacity=".16"><path d="M-40 120C160 20 260 260 460 130S740 20 860 110"/><path d="M-40 230C180 130 300 360 500 240S760 130 860 220"/><path d="M-40 340C200 240 320 460 540 350S780 240 860 330"/></g>', 'preserveAspectRatio="xMidYMid slice"'), 'cover', 'Completa 3 colecciones', d => d.sets.length >= 3],
};
export const MARCOS = {
  '': ['Sencillo', '', () => true], cuerda: ['Cuerda', '', () => true], plata: ['Plata', 'Junta 100 cartas', d => d.cartas >= 100], oro: ['Oro', 'Ten una carta de 100 € o más', d => d.mejor >= 100],
  timon: ['Timón', 'Completa 10 misiones semanales', d => d.misiones >= 10], fuego: ['Llamas', 'Gana 25 partidas', d => d.ganadas >= 25], holo: ['Holográfico', 'Consigue una SP', d => d.tipos.has('sp')], corona: ['Corona', 'Completa una colección', d => d.sets.length >= 1],
};
export const FONDOS = {
  '': ['Color', '', () => true], madera: ['Madera', '', () => true], fieltro: ['Tapete', '', () => true], noche: ['Noche', 'Junta 25 cartas distintas', d => d.distintas >= 25],
  cristal: ['Cristal', 'Llega al 50 % de una colección', d => d.pct >= 50], tesoro: ['Cámara del tesoro', 'Completa una colección', d => d.sets.length >= 1],
};
export const RANGOS = [[0, 'Grumete'], [60, 'Marinero'], [200, 'Corsario'], [500, 'Capitán'], [1100, 'Supernova'], [2200, 'Señor del mar'], [4500, 'Emperador'], [9000, 'Leyenda de los mares']];
export const rango = n => { let i = 0; while (RANGOS[i + 1] && n >= RANGOS[i + 1][0]) i++; return i; };
// Título propio al completar cada colección
const MAESTRO = { OP01: 'Aventurero del Alba', OP02: 'Héroe de la Guerra', OP03: 'Pilar de la Fuerza', OP04: 'Señor de las Intrigas', OP05: 'Heraldo de la Nueva Era', OP06: 'Alas del Capitán', OP07: 'Viajero de los 500 Años', OP08: 'Portador de Dos Leyendas', OP09: 'Emperador del Nuevo Mundo', OP10: 'Sangre Real', OP11: 'Puño Divino', OP12: 'Heredero del Maestro',
  OP13: 'Voluntad Heredada', OP14: 'Terror del Mar Azul', OP15: 'Conquistador del Cielo', OP16: 'Señor de la Batalla', OP17: 'Guerrero Más Fuerte del Mundo', OP18: 'Dominio Divino', EB01: 'Guardián de los Recuerdos', EB02: 'Veterano del Anime', EB03: 'Caballero de las Heroínas', EB04: 'Genio del Futuro', EB05: 'Campeón de las Heroínas', PRB01: 'Coleccionista Premium', PRB02: 'Coleccionista Premium II' };
const SUELTOS = [
  ['novato', 'Cazador de Cartas', 'Guarda tu primera carta', 1, d => d.cartas, 1], ['cofre', 'Cofre Andante', 'Junta 100 cartas', 1, d => d.cartas, 100], ['museo', 'Museo Flotante', 'Junta 500 cartas distintas', 3, d => d.distintas, 500], ['isla', 'Dueño de la Isla del Tesoro', 'Junta 1.000 cartas', 3, d => d.cartas, 1000],
  ['joyero', 'Joyero de los Mares', 'Ten una carta de 100 € o más', 2, d => d.mejor, 100], ['magnate', 'Magnate', 'Ten una carta de 1.000 € o más', 4, d => d.mejor, 1000],
  ['mangaka', 'Alma de Manga', 'Consigue una carta Manga', 3, d => +d.tipos.has('manga'), 1], ['especial', 'Edición Especial', 'Consigue una SP', 2, d => +d.tipos.has('sp'), 1], ['tesoro', 'Cazatesoros', 'Consigue una Treasure Rare', 3, d => +d.tipos.has('tr'), 1],
  ['estratega', 'Estratega', 'Guarda 3 mazos', 1, d => d.mazos, 3], ['duelista', 'Duelista', 'Gana 10 partidas', 2, d => d.ganadas, 10], ['invicto', 'Rival Temible', 'Gana 50 partidas', 3, d => d.ganadas, 50],
  ['constante', 'Tripulante Constante', 'Completa 5 misiones semanales', 1, d => d.misiones, 5], ['incansable', 'Navegante Incansable', 'Completa 25 misiones semanales', 2, d => d.misiones, 25], ['alma', 'Alma de la Tripulación', 'Completa 75 misiones semanales', 3, d => d.misiones, 75],
  ['tri', 'Coleccionista de Élite', 'Completa 3 colecciones', 3, d => d.sets.length, 3], ['diez', 'Rey de las Colecciones', 'Completa 10 colecciones', 4, d => d.sets.length, 10],
];
export const corto = n => n.replace(/^[^:]*:\s*/, '').replace(/^(Extra Booster|Starter \d+|Ultra Deck)\s+/i, '');
// Todos los títulos. r = rareza (1 a 4). Con d (tus datos) dice además cuánto llevas
export function titulos(sets, d) {
  const l = SUELTOS.map(([id, t, como, r, f, meta]) => ({ id, t, como, r, n: d ? Math.min(f(d), meta) : 0, meta, un: '' }));
  for (const s of sets) {
    const jp = s.idioma === 'JP' ? ' · JP' : '', b = d?.van.get(s.id) || [0, 0], n = s.base.length, gran = s.k < 2, id = 's-' + s.id, nom = corto(s.nombre);
    if (gran) l.push({ id: id + '-m', t: `Explorador de ${s.cod}${jp}`, como: `Llega a la mitad de ${nom}`, r: 1, n: Math.min(b[0], Math.ceil(n / 2)), meta: Math.ceil(n / 2), un: ' cartas' });
    l.push({ id, t: (MAESTRO[s.cod] || `Maestro de ${gran ? nom : s.cod}`) + jp, como: `Completa ${s.cod}: ${nom}`, r: gran ? 3 : 2, n: b[0], meta: n, un: ' cartas' });
    if (gran && s.esp.length) l.push({ id: id + '-l', t: `Leyenda de ${s.cod}${jp}`, como: `Completa ${s.cod} con todas sus especiales`, r: 4, n: b[0] + b[1], meta: n + s.esp.length, un: ' cartas' });
  }
  for (const t of l) t.ok = t.n >= t.meta; return l;
}
