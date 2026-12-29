// Partida guiada en la mesa de verdad, para quien empieza. Dos mazos de inicio sencillos y consejos según lo que se te pregunta en cada momento
const lista = s => Array.from({ length: 16 }, (_, i) => [`${s}-0${String(i + 2).padStart(2, '0')}`, i < 9 ? 4 : 2]);
export const MAZO_GUIA = nom => ({ nombre: 'Mazo de Luffy', l: 'ST01-001', c: lista('ST01').filter(x => x[0] !== 'ST01-015').map(([n, k]) => [n, n === 'ST01-014' ? 4 : k]) });
export const RIVAL_GUIA = nom => ({ nombre: nom('ST02-001'), l: 'ST02-001', c: lista('ST02') });
// Qué hay que probar: [clave, texto, ¿lo hace esta respuesta?]
export const METAS = [
  ['jugar', 'Juega una carta', r => r?.t === 'jugar'],
  ['don', 'Da un DON!!', r => r?.t === 'don'],
  ['atacar', 'Ataca', r => r?.t === 'atacar'],
  ['defender', 'Responde a un ataque', (r, p) => p?.k === 'counter' || p?.k === 'bloquear'],
];
// Se busca un reparto en el que empieces tú y puedas jugar algo en el primer turno. Se prueba con una partida de mentira que se para ahí
export function semillaGuia({ Partida, D, EF, mio, suyo }) {
  for (let s = 1; s < 400; s++) {
    let ok = false; const p = new Partida({ D, EF, mazos: [mio, suyo], jug: [], semilla: s }), d = []; do { d.length = 0; d.push(p.azar(6), p.azar(6)); } while (d[0] === d[1]);
    if (d[0] > d[1]) ok = p.j[0].mazo.slice(0, 6).filter(c => D.cartas[c.n][1] === 'C' && D.cartas[c.n][2] === 1).length > 0 && p.j[0].mazo.slice(0, 8).filter(c => D.cartas[c.n][1] === 'C' && D.cartas[c.n][2] <= 3).length > 2;
    if (ok) return s;
  }
  return 1;
}
export function consejo(p, v, G) {
  const g = G.guia, h = k => g.hecho.has(k);
  if (!p) return v.activo === G.yo ? 'Un momento: se está resolviendo la jugada.' : 'Juega tu rival. Mira qué hace: cuando te ataque, podrás defenderte.';
  if (G.ata) return 'Elige a quién atacas. Si das al líder rival, pierde una vida. A los personajes solo puedes atacarlos si están girados.';
  if (G.don) return 'Toca ahora tu líder o un personaje para darle el DON!!.';
  switch (p.k) {
    case 'opcion': return 'Quien empieza tiene menos DON!! en su primer turno. Para aprender, pulsa «Empezar yo».';
    case 'mulligan': return 'Estas son tus 5 primeras cartas. El número de arriba a la izquierda es lo que cuestan. Si no tienes ninguna barata, puedes cambiarlas todas una vez.';
    case 'turno': {
      if (p.jugar.length && !h('jugar')) return 'Tu turno. Los DON!! son tu dinero: cada turno recibes más. Toca una carta iluminada de tu mano para jugarla.';
      const at = Object.keys(p.atacar).length;
      if (at && p.don && !h('don')) return 'Te sobran DON!!. Si se los das a una carta, gana 1.000 de poder este turno. Toca un DON!! y luego tu líder.';
      if (at && !h('atacar')) return 'Ahora ataca: toca tu líder, luego al líder rival, y confirma. Si tu poder es igual o mayor que el suyo, le das.';
      if (p.jugar.length) return 'Aún puedes jugar otra carta. También puedes guardarte DON!! para usar eventos de Counter cuando te ataquen.';
      if (at) return 'Todavía puedes atacar con las cartas que no estén giradas. Quien ataca se queda girado hasta tu próximo turno.';
      return v.turno <= 2 ? 'En el primer turno nadie puede atacar. Pulsa «Terminar turno».' : 'No te queda nada más que hacer. Pulsa «Terminar turno».';
    }
    case 'bloquear': return p.ops.length ? 'Te atacan. Un personaje con «Blocker» puede ponerse delante y recibir el golpe. Tócalo, o sigue sin bloquear.' : 'Te atacan. Si tuvieras un personaje con «Blocker», podría recibir el golpe. Ahora no tienes: pulsa «Sin bloquear».';
    case 'counter': return p.at < p.df ? 'Tu defensa ya es mayor que el ataque, así que no te da. Pulsa «Terminar counters».' : p.ops.length ? 'Puedes descartar cartas de tu mano que lleven «Counter» para subir tu defensa. Si no merece la pena, déjate dar: la vida que pierdes va a tu mano.' : 'No tienes counters. No pasa nada: la vida que pierdes va a tu mano como una carta más.';
    case 'si': return p.p === 'vida' ? 'Has perdido una vida, y esa carta va a tu mano. Cuando te quedes sin vidas, el siguiente golpe a tu líder te hace perder.' : p.p === 'trigger' ? '¡Suerte! Esta carta tiene «Trigger»: puedes usar su efecto gratis en lugar de quedártela en la mano.' : 'Una carta te ofrece usar su efecto. Léelo y decide: no es obligatorio.';
    case 'elegir': return 'Un efecto te pide elegir cartas. Toca las que estén iluminadas y confirma.';
    case 'resolver': return 'Aquí ves cómo acaba el golpe: si el ataque iguala o supera a la defensa, da.';
    default: return 'Lee lo que pone y pulsa el botón para seguir.';
  }
}
