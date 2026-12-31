// Datos y cálculos de la guía «Empezar» (sin pantalla). Reglas: Comprehensive Rules y Tournament Rules Manual oficiales.
import { ideal, metaDe, contar } from './simulador.js';
import { redonda, delCampo } from './moneda.js';
// Mazos de inicio en inglés: código, producto de Cardmarket, nombre, líderes, estilo (a atacar, d defender, c controlar), dificultad 1-3, gustos y por qué
export const INICIO = [
  ['SD01', 909945, 'Set Sail: Luffy y Ace', ['OP16-001', 'OP15-098'], 'a', 1, 'luffy ace', 'Trae dos mazos, tapete para dos y está pensado para aprender. Con una sola compra jugáis dos personas.'],
  ['LT01', 852789, 'Learn Together: Nami, Zoro y Luffy', ['ST21-001', 'OP12-020', 'OP11-041'], 'ac', 1, 'luffy zoro nami', 'Trae varios mazos para aprender en grupo y probar colores distintos.'],
  ['ST21', 804909, 'Luffy Gear 5', ['ST21-001'], 'a', 1, 'luffy', 'Repartes DON!! girados a tus personajes para que peguen más fuerte. Directo y fácil de entender.'],
  ['ST22', 845924, 'Ace y Barbablanca', ['ST22-001'], 'd', 2, 'ace', 'Robas cartas enseñando piratas de Barbablanca. Casi siempre tienes algo que jugar.'],
  ['ST23', 826846, 'Shanks', ['OP09-001'], 'd', 1, 'shanks', 'Cuando te atacan, le quitas 1000 de poder a una carta del rival. Defiende sin gastar cartas.'],
  ['ST24', 826847, 'Jewelry Bonney', ['OP07-019'], 'cd', 2, 'supernovas', 'Giras una carta del rival cuando te ataca y así le estropeas el turno.'],
  ['ST25', 826848, 'Buggy', ['OP09-042'], 'c', 2, 'villanos buggy', 'Saca personajes grandes de Cross Guild a cambio de 5 DON!! y una carta de la mano.'],
  ['ST26', 826849, 'Luffy morado y negro', ['OP09-061'], 'a', 3, 'luffy', 'Devuelves DON!! a su mazo para ganar otros. Potente, pero hay que llevar bien las cuentas.'],
  ['ST27', 826850, 'Barbanegra', ['OP09-081'], 'c', 3, 'villanos', 'Anula los efectos «al entrar» del rival. Muy molesto, pero también anula los tuyos.'],
  ['ST28', 826851, 'Yamato', ['OP06-022'], 'a', 2, 'ace', 'Cada golpe del líder quita 2 vidas. Las partidas acaban pronto.'],
  ['ST29', 865560, 'Luffy Egghead', ['ST29-001'], 'd', 2, 'luffy', 'Empiezas con 6 vidas, una más que la mayoría, y mejoras tu mano al atacar con pocas vidas.'],
  ['ST30', 891050, 'Luffy y Ace', ['ST30-001'], 'd', 2, 'luffy ace', 'Tus Luffy y Ace ganan 3000 de poder en el turno del rival: cuesta mucho quitarlos de la mesa.'],
  ['ST31', 897426, 'Luffy rojo', ['ST21-001'], 'a', 1, 'luffy', 'El mismo líder que Gear 5, con cartas más nuevas: das DON!! girados a tus personajes y atacas.'],
  ['ST32', 897428, 'Roronoa Zoro', ['OP12-020'], 'a', 2, 'zoro', 'Con 3 DON!!, Zoro puede volver a atacar después de pelear contra un personaje.'],
  ['ST33', 897430, 'Kuzan', ['OP12-040'], 'c', 2, 'marina', 'Descartas cartas con la Marina y robas otras tantas. Quita personajes del rival de la mesa.'],
  ['ST34', 897432, 'Katakuri', ['OP11-062'], 'c', 3, 'villanos', 'Miras la carta de arriba del mazo rival y tu líder gana poder. Para quien disfruta planeando.'],
  ['ST35', 897434, 'Sabo', ['OP13-004'], 'd', 2, 'ace sabo', 'Con un personaje grande en mesa, todos los tuyos ganan 1000 de poder.'],
  ['ST36', 897435, 'Eustass Kid', ['OP10-099'], 'd', 2, 'supernovas', 'Al acabar tu turno, un Supernova vuelve a estar listo y puede bloquear.'],
  ['ST37', 928415, 'La princesa del desierto (Luffy y Alabasta)', ['ST37-001'], 'a', 2, 'luffy nami', 'Robas 2 cartas cada vez que ataca el líder, pero solo tienes 3 vidas y cartas de Alabasta.'],
  ['ST38', 928414, 'Baroque Works (Crocodile)', ['ST38-001'], 'c', 3, 'villanos', 'Sacrificas a los tuyos para robar cartas. Solo 4 vidas y muchas decisiones.']
].map(([cod, id, nombre, lideres, estilo, dif, gustos, por]) => ({ cod, id, nombre, lideres, estilo, dif, gustos: gustos.split(' '), por }));
// Sobre y caja de la colección más reciente que ya se vende en inglés
export const SOBRE = [910147, 910146, 'OP18'];
export const SELLADOS = [...INICIO.map(m => m.id), SOBRE[0], SOBRE[1]];

export const PREGUNTAS = [
  ['gusto', '¿Con quién te quedas?', [['luffy', 'Luffy'], ['zoro', 'Zoro'], ['ace', 'Ace, Sabo o Barbablanca'], ['villanos', 'Los villanos'], ['supernovas', 'Las Supernovas'], ['', 'Me da igual']]],
  ['estilo', '¿Cómo te gusta ganar?', [['a', 'Atacando sin parar'], ['d', 'Aguantando y defendiendo'], ['c', 'Fastidiando los planes del rival'], ['', 'Aún no lo sé']]],
  ['dif', '¿Has jugado antes a cartas?', [['1', 'Nunca, quiero algo sencillo'], ['2', 'Un poco'], ['3', 'Sí, me gusta pensar']]],
  ['bolsa', '¿Cuánto quieres gastar?', ['15', '25', '50'].map(n => [n, `Hasta ${redonda(n)}`])],
  ['con', '¿Con quién vas a jugar?', [['dos', 'Con alguien que también empieza'], ['casa', 'Con amigos que ya tienen mazo'], ['tienda', 'En tiendas y torneos']]]
];
// info(m) -> { precio, juego: mazos de torneo recientes con ese líder, legal }
export function recomendar(r, info) {
  return INICIO.map(m => {
    const i = info(m); if (!(i.precio > 0)) return null; let n = 0; const por = [];
    if (r.gusto && m.gustos.includes(r.gusto)) { n += 4; por.push('lleva a quien te gusta'); }
    if (r.estilo && m.estilo.includes(r.estilo)) { n += 3; por.push({ a: 'ataca mucho', d: 'defiende bien', c: 'controla la mesa' }[r.estilo]); }
    n -= Math.max(0, m.dif - Number(r.dif)) * 2.5; if (m.dif <= Number(r.dif)) { n += 1; if (m.dif === 1) por.push('es fácil'); }
    if (i.precio > delCampo(Number(r.bolsa))) n -= 6 + (i.precio / delCampo(Number(r.bolsa)) - 1) * 8; else por.push('entra en tu presupuesto');
    const doble = m.cod === 'SD01' || m.cod === 'LT01'; if (r.con === 'dos' && doble) { n += 8; por.unshift('jugáis los dos con una compra'); } else if (doble) n -= 3;
    if (r.con === 'tienda') { n += Math.min(3, i.juego / 15); if (!i.legal) n -= 6; else if (i.juego >= 10) por.push('se ve en torneos'); }
    return { m, n, por: [...new Set(por)], ...i };
  }).filter(Boolean).sort((a, b) => b.n - a.n || a.precio - b.precio);
}
// Del mazo de inicio al mazo de torneo: compras de unos 10 €, primero lo que más se juega y menos cuesta.
// trae: Map con las copias de cada carta o, si no se conocen, Set con las que lleva (se dan por completas).
export function pasos(D, lider, trae, tengo, precio, tope = 10) {
  const M = metaDe(D, lider), T = ideal(D, lider); if (!M?.nl || !T || contar(T) < 45) return null;
  const falta = [], caras = []; let ya = 0;
  for (const [n, k] of T) { const f = trae.get ? Math.max(0, k - Math.max(trae.get(n) || 0, tengo.get(n) || 0)) : trae.has(n) ? 0 : Math.max(0, k - (tengo.get(n) || 0)), p = precio(n); ya += k - f; if (!f) continue; const u = M.uso[n]?.[0] || 0; (p > tope ? caras : falta).push({ n, k: f, p: p || 0, u }); }
  falta.sort((a, b) => b.u / Math.sqrt(Math.max(b.p, .15)) - a.u / Math.sqrt(Math.max(a.p, .15))); const l = [];
  let act = null; for (const c of falta) for (let q = c.k; q > 0;) {
    if (!act || act.total + c.p > tope + 1e-9) l.push(act = { total: 0, cartas: [] }); const cabe = c.p ? Math.max(1, Math.floor((tope - act.total + 1e-9) / c.p)) : q, h = Math.min(q, cabe);
    act.cartas.push([c.n, h]); act.total += h * c.p; q -= h;
  }
  let n = ya; for (const p of l) p.hasta = n += p.cartas.reduce((s, c) => s + c[1], 0);
  return { ya, total: contar(T), pasos: l, caras: caras.sort((a, b) => a.p - b.p).map(c => [c.n, c.k]), precioCaras: caras.reduce((s, c) => s + c.p * c.k, 0) };
}
// Qué vale una carta, dicho claro
export function veredicto(c) {
  const p = c.precio; if (!p) return ['', 'Cardmarket no tiene precio para esta versión.', 'Mira a cuánto la venden antes de cambiarla.'];
  if (p < .5) return ['0', 'Vale céntimos.', 'Guárdala para jugar o para cambiar; no necesita nada especial.'];
  if (p < 3) return ['1', 'Vale poco, pero no la tires.', 'Tenla aparte: suele servir para completar un cambio.'];
  if (p < 15) return ['2', 'Tiene su valor.', 'Ponla en una funda para que no se raye.'];
  if (p < 80) return ['3', '¡Buena carta!', 'Guárdala en funda y en un protector rígido (toploader).'];
  return ['4', '¡Carta muy valiosa!', 'Funda, protector rígido y lejos del sol y la humedad. Antes de comprarla o venderla, comprueba que sea auténtica y que sea esta versión.'];
}

// término: [definición, se marca solo en los textos, otras formas de escribirlo]
export const GLOSARIO = {
  'Líder': ['La carta que te representa. Está en la mesa desde el principio, marca los colores de tu mazo y tus vidas.', 0],
  'DON!!': ['La energía del juego. Ganas 2 por turno, hasta 10. Sirven para pagar cartas o para dar 1000 de poder a una de las tuyas.', 0],
  'Vidas': ['Cartas boca abajo junto a tu líder. Cada golpe te quita una, que pasa a tu mano. Con 0 vidas, el siguiente golpe te hace perder.', 0],
  'Counter': ['Número en el lateral de algunas cartas (+1000 o +2000). Descartas la carta para que la tuya gane ese poder mientras la atacan.', 1, 'counters'],
  'Blocker': ['Personaje que puede ponerse delante: lo giras y recibe él el ataque.', 1, 'blockers|bloqueador'],
  'Rush': ['Puede atacar el mismo turno en que lo juegas. Los demás esperan al siguiente.', 1],
  'Double Attack': ['Si golpea al líder rival, le quita 2 vidas en vez de 1.', 1, 'doble ataque'],
  'Banish': ['La vida que quita va a la pila de descartes: el rival no se la queda ni usa su Trigger.', 1],
  'Trigger': ['Efecto que puedes usar gratis si la carta sale de tus vidas al recibir un golpe.', 1, 'triggers'],
  'Unblockable': ['Sus ataques no se pueden parar con un Blocker.', 1, 'imbloqueable'],
  'K.O.': ['El personaje pierde el combate o lo elimina un efecto, y va a la pila de descartes.', 1],
  'Girar': ['Poner la carta de lado porque ya se ha usado. Se endereza al empezar tu turno.', 0],
  'Coste': ['Los DON!! que giras para jugar la carta. Está arriba a la izquierda.', 0],
  'Poder': ['La fuerza de la carta. Un ataque acierta si su poder es igual o mayor que el del atacado.', 0],
  'Curva': ['Cuántas cartas llevas de cada coste. Con una buena curva tienes algo que jugar cada turno.', 1, 'curva de coste'],
  'Mulligan': ['Cambiar toda la mano inicial por otras 5 cartas. Solo se puede una vez.', 1],
  'Meta': ['Los mazos que más se juegan y ganan ahora mismo.', 1],
  'Estándar': ['El formato normal de los torneos. Las cartas más antiguas van dejando de valer.', 1],
  'Mazo de inicio': ['Caja con un mazo ya montado: 1 líder, 50 cartas y 10 DON!!. Sirve para jugar nada más abrirla.', 1, 'mazos de inicio'],
  'Alt Art': ['La misma carta con otra ilustración. Se juega igual; cambia el precio.', 1],
  'SP': ['Versión especial, más rara, de una carta que ya existía.', 1],
  'Manga': ['Versión con viñetas del manga de fondo. De las más caras.', 1],
  'Treasure Rare': ['Versión muy rara que sale en algunas colecciones.', 1, 'treasure'],
  'Wanted': ['Versión con el cartel de «Se busca» del personaje.', 1],
  'Foil': ['Carta con brillo. La normal no brilla y suele valer menos.', 1],
  'Promo': ['Carta que se regala en eventos, revistas o productos, no en sobres normales.', 1, 'promos'],
  'Near Mint': ['Carta casi nueva, sin marcas a simple vista. Es el estado que se pide normalmente.', 1],
  'Tendencia': ['El precio al que se está vendiendo últimamente en Cardmarket.', 1],
  'Desde': ['Lo más barato que hay a la venta. Puede ser una carta estropeada o en otro idioma.', 0],
  'Toploader': ['Protector de plástico rígido. La carta va dentro, ya con su funda.', 1],
  'Reimpresión': ['La misma carta vuelta a imprimir en un producto posterior.', 1]
};

// Partida guiada. Mesa: r/y = rival/tú; v vidas, d DON!! listos, g girado, p personajes, m mano, o qué se resalta
const yo = (v, d, p = [], m = [], g = 0) => ({ v, d, p, m, g });
export const PARTIDA = [
  { t: 'Tu mazo', x: 'Llevas 1 líder, 50 cartas y 10 DON!!. Aquí juegas con Luffy (ST-21) contra Zoro. Gana quien golpea al líder rival cuando ya no le quedan vidas.', r: yo(5, 0), y: yo(5, 0), b: 'Empezar la partida' },
  { t: 'Las vidas y la mano', x: 'Tu líder tiene 5 vidas: son 5 cartas de tu mazo, boca abajo. Robas otras 5 para tu mano. Si no te gustan, puedes cambiarlas todas una vez (mulligan).', r: yo(5, 0), y: yo(5, 0, [], ['ST21-013', 'ST21-007', 'ST21-005', 'ST21-006', 'ST21-014']), b: 'Me quedo esta mano' },
  { t: 'Turno 1: tus primeros DON!!', x: 'Cada turno ganas 2 DON!!, pero quien empieza recibe solo 1 y no roba carta en su primer turno. Con ese DON!! juegas a Vegapunk, que cuesta 1.', r: yo(5, 0), y: yo(5, 1, [], ['ST21-013', 'ST21-007', 'ST21-005', 'ST21-006', 'ST21-014']), b: 'Jugar a Vegapunk' },
  { t: 'Nadie ataca en su primer turno', x: 'Ya está en la mesa. Has girado el DON!! para pagarlo. En el primer turno de cada jugador no se puede atacar, así que pasas.', r: yo(5, 0), y: yo(5, 0, ['ST21-013'], ['ST21-007', 'ST21-005', 'ST21-006', 'ST21-014']), b: 'Pasar el turno' },
  { t: 'Turno del rival', x: 'Zoro recibe 2 DON!! y juega a Wire: coste 2 y 4000 de poder. Tampoco puede atacar todavía.', r: yo(5, 0, ['OP01-053']), y: yo(5, 0, ['ST21-013'], ['ST21-007', 'ST21-005', 'ST21-006', 'ST21-014']), b: 'Mi turno' },
  { t: 'Turno 2: prepárate', x: 'Al empezar enderezas tus cartas, robas 1 y ganas 2 DON!!: ya tienes 3. Gastas 2 en Sentomaru, que tiene Blocker. El otro DON!! se lo das a Luffy.', r: yo(5, 0, ['OP01-053']), y: yo(5, 3, ['ST21-013'], ['ST21-007', 'ST21-005', 'ST21-006', 'ST21-014', 'ST21-008']), b: 'Jugarlo y dar el DON!!' },
  { t: '¡Ataca!', x: 'Cada DON!! puesto en una carta le da 1000 de poder en tu turno. Luffy pasa de 5000 a 6000. Para atacar, giras a Luffy y eliges objetivo: el líder o un personaje girado.', r: yo(5, 0, ['OP01-053']), y: yo(5, 0, ['ST21-013', 'ST21-007'], ['ST21-005', 'ST21-006', 'ST21-014', 'ST21-008']), e: '+1000', b: 'Atacar a Zoro con 6000' },
  { t: '¡Le has dado!', x: '6000 contra 5000: aciertas. Zoro pierde 1 vida y esa carta va a su mano. Por eso, quien va perdiendo tiene más cartas para defenderse.', r: yo(4, 0, ['OP01-053']), y: yo(5, 0, ['ST21-013', 'ST21-007'], ['ST21-005', 'ST21-006', 'ST21-014', 'ST21-008'], 1), b: 'Pasar el turno' },
  { t: 'Te atacan: ¿qué haces?', x: 'Zoro pone 1 DON!! en su líder y te ataca con 6000. Tu Luffy tiene 5000. Puedes descartar cartas con counter: Jinbe da +1000 y Stussy, otros +1000.', r: yo(4, 0, ['OP01-053'], [], 1), y: yo(5, 0, ['ST21-013', 'ST21-007'], ['ST21-005', 'ST21-006', 'ST21-014', 'ST21-008'], 1), o: [
    ['Descarto a Jinbe', 0, 'Llegas a 6000, pero en un empate gana quien ataca. Pierdes la vida y también a Jinbe. La vida perdida va a tu mano.', 4, ['ST21-006', 'ST21-014', 'ST21-008', 'ST21-004']],
    ['Descarto a Jinbe y Stussy', 1, 'Llegas a 7000 contra 6000: te has defendido. Te ha costado 2 cartas; a veces merece la pena y a veces no.', 5, ['ST21-014', 'ST21-008']],
    ['Dejo que me dé', 1, 'Pierdes 1 vida, pero esa carta va a tu mano. Al principio de la partida suele ser buena idea.', 4, ['ST21-005', 'ST21-006', 'ST21-014', 'ST21-008', 'ST21-004']]] },
  { t: 'Usa tu Blocker', x: 'Ahora Wire te ataca con 3 DON!!: 7000. Giras a Sentomaru, que tiene Blocker, y recibe él el golpe. Lo pierdes, pero tu líder no sufre daño.', r: yo(4, 0, ['OP01-053*'], [], 1), y: yo(0, 0, ['ST21-013', 'ST21-007*'], null, 1), b: 'Bloquear con Sentomaru' },
  { t: 'Turno 3: quita a Wire de en medio', robo: 1, x: 'Enderezas, robas y ya tienes 5 DON!!. Wire está girado porque atacó, así que puedes ir a por él. Luffy tiene 5000 y Wire, 4000.', r: yo(4, 0, ['OP01-053*'], [], 1), y: yo(0, 5, ['ST21-013'], null), b: 'Atacar a Wire' },
  { t: 'Rush: entra y pega', robo: 1, x: 'Wire queda K.O. Ahora juegas otro Luffy con tus 5 DON!!. Un personaje normal espera un turno para atacar, pero este tiene Rush y ataca ya, con 6000.', r: yo(4, 0, [], [], 1), y: yo(0, 0, ['ST21-013', 'ST21-014'], null, 1), q: 'ST21-014', b: 'Atacar con Rush' },
  { t: 'Ya sabes jugar', robo: 1, x: 'Zoro baja a 3 vidas. Seguís así hasta que uno golpea a un líder con 0 vidas. También se pierde si te quedas sin cartas en el mazo.', r: yo(3, 0, [], [], 1), y: yo(0, 0, ['ST21-013', 'ST21-014*'], null, 1), q: 'ST21-014', fin: 1 }
];
export const CHULETA = ['Endereza tus cartas y recupera los DON!! que diste.', 'Roba 1 carta (menos quien empieza, en su primer turno).', 'Gana 2 DON!! (1 si eres quien empieza, en su primer turno).', 'Juega cartas, reparte DON!! y ataca, en el orden que quieras. Como mucho, 5 personajes en mesa.', 'Termina el turno.'];
