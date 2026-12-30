// Los mazos de inicio con lo que trae cada uno, y la lista de cartas prohibidas. Son dos apartados de Mazos
import { errores, bloqueMinimo, cubrir } from './simulador.js';

// Líder|cartas con 4 copias|cartas con 2 copias. Un número suelto es una carta del propio mazo. De tiendas y blogs de cartas, cotejadas con lo que Cardmarket vende en cada ST; todas suman 50
const LISTAS = {
  ST01: '001|002 003 004 005 006 007 008 009 010|011 012 013 014 015 016 017',
  ST02: '001|002 004 006 007 008 011 012 014 016|003 005 009 010 013 015 017',
  ST03: '001|002 006 008 010 011 012 013 015 016|003 004 005 007 009 014 017',
  ST04: '001|002 006 007 009 011 012 013 016 017|003 004 005 008 010 014 015',
  ST05: '001|002 003 007 009 012 013 014 015 017|004 005 006 008 010 011 016',
  ST06: '001|003 005 006 007 009 010 011 013 016|002 004 008 012 014 015 017',
  ST07: '001|002 004 006 008 011 012 013 014 015|003 005 007 009 010 016 017',
  ST08: '001|003 004 006 007 008 009 010 011 012 013 014|002 005 015',
  ST09: '001|002 003 004 006 007 008 009 011 012 013 015|005 010 014',
  ST10: '001 002 003|OP01-016 OP01-025 004 007 008 009 011 012 014|005 006 010 013 015 016 017',
  ST11: '001|OP02-028 OP02-033 OP02-034 OP02-035 OP02-037 OP02-039 OP02-040 OP02-041 OP02-043 OP02-045 005|002 003 004',
  ST12: '001|002 004 005 006 007 009 012 013 015|003 008 010 011 014 016 017',
  ST13: '001 002 003|004 006 007 009 010 012 014 016 019|005 008 011 013 015 017 018',
  ST14: '001|002 004 005 007 008 009 010 011 013|003 006 012 014 015 016 017',
  ST15: 'OP02-001|OP02-008 OP02-018 OP02-019 OP02-023 OP03-003 OP03-006 OP03-007 OP03-009 OP03-010 001 003|002 004 005',
  ST16: 'ST11-001|P-029 P-057 P-058 P-059 P-060 P-061 ST11-003 ST11-004 ST11-005 002 003|001 004 005',
  ST17: 'OP01-060|OP01-073 OP01-086 OP02-054 OP02-057 P-030 ST03-002 ST03-004 ST03-005 ST03-008 001 005|002 003 004',
  ST18: 'OP05-060|OP05-061 OP05-063 OP05-066 OP05-067 OP05-068 OP05-070 OP05-072 OP05-076 P-041 002 003|001 004 005',
  ST19: 'OP02-093|OP02-098 OP02-106 OP02-108 OP02-109 OP02-113 OP02-116 OP02-117 OP03-079 OP03-089 001 005|002 003 004',
  ST20: 'OP03-099|OP03-106 OP03-107 OP03-110 OP03-112 OP03-115 OP03-118 OP03-121 ST07-005 ST07-014 002 003|001 004 005',
  ST21: '001|004 005 006 007 008 009 011 012 013|002 003 010 014 015 016 017',
  ST22: '001|004 005 006 007 008 009 011 012 013|002 003 010 014 015 016 017',
  ST23: 'OP09-001|OP09-006 OP09-010 OP09-011 OP09-012 OP09-013 OP09-014 OP09-015 OP09-016 OP09-020 004 005|001 002 003',
  ST24: 'OP07-019|EB01-015 OP07-021 OP07-023 OP07-025 OP07-031 OP07-033 OP07-034 OP07-036 OP07-037 001 005|002 003 004',
  ST25: 'OP09-042|OP09-043 OP09-045 OP09-051 OP09-053 OP09-054 OP09-055 OP09-056 OP09-057 P-084 002 005|001 003 004',
  ST26: 'OP09-061|OP05-065 OP05-066 OP05-070 OP09-063 OP09-070 OP09-076 OP09-077 OP09-078 ST14-010 001 004|002 003 005',
  ST27: 'OP09-081|OP09-083 OP09-086 OP09-088 OP09-089 OP09-090 OP09-091 OP09-095 OP09-099 OP10-084 001 002|003 004 005',
  ST28: 'OP06-022|OP06-100 OP06-103 OP06-104 OP06-109 OP06-110 OP06-112 OP07-116 OP09-035 ST13-016 001 002|003 004 005',
  ST29: '001|002 003 006 010 011 012 013 015 017|004 005 007 008 009 014 016',
  ST30: '001|003 005 006 008 009 010 013 015 017|002 004 007 011 012 014 016',
  ST31: 'ST21-001|OP01-016 OP04-016 OP11-003 OP11-009 OP11-012 OP13-021 OP14-015 P-101 ST23-004 002 003|001 004 005',
  ST32: 'OP12-020|OP10-036 OP12-023 OP12-026 OP12-027 OP12-028 OP12-031 OP12-039 OP15-036 ST24-005 001 004|002 003 005',
  ST33: 'OP12-040|EB04-026 EB04-028 OP12-043 OP12-045 OP12-046 OP12-047 OP12-050 OP12-052 OP12-057 001 002|003 004 005',
  ST34: 'OP11-062|EB03-032 EB03-035 OP11-065 OP11-066 OP11-068 OP11-071 OP11-079 OP11-081 P-090 002 005|001 003 004',
  ST35: 'OP13-004|OP12-090 OP12-093 OP12-098 OP13-005 OP13-008 OP13-017 OP13-019 OP13-081 P-105 001 003|002 004 005',
  ST36: 'OP10-099|OP10-101 OP10-103 OP10-109 OP10-111 OP10-114 OP12-113 OP13-116 P-088 001 003 004|P-085 002 005',
  ST37: '001|002 003 004 005 006 008 010 011 016|007 009 012 013 014 015 017',
  ST38: '001|002 004 006 007 010 012 013 014 017|003 005 008 009 011 015 016',
};
export const INICIOS = Object.fromEntries(Object.entries(LISTAS).map(([s, t]) => { const [l, c4, c2] = t.split('|').map(x => x.split(' ').filter(Boolean).map(n => n.includes('-') ? n : `${s}-${n}`)); return [s, { l, c: [...c4.map(n => [n, 4]), ...c2.map(n => [n, 2])] }]; }));
// Copias de cada carta, líderes incluidos
export const copiasDe = s => INICIOS[s] ? new Map([...INICIOS[s].l.map(n => [n, 1]), ...INICIOS[s].c]) : null;

export function iniciarInicios(x) {
  const { a, est, D, nombre, muestra, coste, rejilla, analisis, puntos, cab, plural, nuevo } = x, { eur, esc, ico, img, avisar, guardar, ficha, mostrar, comunes } = a;
  const titulo = s => a.nombreSet(s).replace(/^(RED|GREEN|BLUE|PURPLE|BLACK|YELLOW)(\/[A-Z]+)?\s+/, '').replace(/^EX /, '').replace(/"Captain"/, ' "Captain" ');
  const caja = s => { const l = a.sellados().filter(p => p.set === s && p.clase === 'm' && p.idioma === 'EN' && !/Super PreRelease|Deck Pack|Deck Set/i.test(p.nombre)); return l.find(p => p.img) || l[0] || null; };
  const foto = s => { const p = caja(s), c = muestra(INICIOS[s].l[0]); return p?.img ? `<img src="https://tcgplayer-cdn.tcgplayer.com/product/${p.img}_in_400x400.jpg" alt="" loading="lazy" onerror="this.remove()">` : c ? img(c, 200) : ''; };
  const todo = s => [...copiasDe(s)], colores = s => puntos(INICIOS[s].l[0]);

  function vista(tengo) {
    if (est.st) return detalle(est.st, tengo);
    return `<p class="suave">Los ${Object.keys(INICIOS).length} mazos de inicio en inglés, con las cartas y las copias que trae cada uno. Pulsa en uno para verlo.</p><div class="sts">${Object.keys(INICIOS).reverse().map(s => {
      const p = caja(s), l = todo(s), t = a.libre() ? cubrir(l, tengo) : 0, n = l.reduce((q, [, k]) => q + k, 0);
      return `<button data-st="${s}"><span class="st-f">${foto(s)}</span><span class="st-t"><em>${s}</em><b>${esc(titulo(s))}</b><small>${colores(s)}${p?.precio ? eur(p.precio) : 'Sin precio'}</small>${t ? `<small class="${t === n ? 'sube' : ''}">${t === n ? 'Lo tienes entero' : `Tienes ${t} de ${n}`}</small>` : ''}</span></button>`;
    }).join('')}</div>`;
  }
  function detalle(s, tengo) {
    const m = INICIOS[s], p = caja(s), l = todo(s), n = l.reduce((q, [, k]) => q + k, 0), con = a.libre() && cubrir(l, tengo), lid = m.l.includes(est.stLider) ? est.stLider : m.l[0], mal = errores(D(), lid, m.c, true), rot = mal.filter(e => e[1] === 'fuera de Estándar' || e[1] === 'el líder no es legal' && !D().veto?.no.includes(e[0])).length, no = mal.filter(e => /^prohibida|pareja/.test(e[1]) || D().veto?.no.includes(e[0]));
    return `<div class="st-c"><button class="redondo" data-stvolver aria-label="Volver">${ico('volver')}</button><span class="st-f">${foto(s)}</span><div><em>${s}</em><h2>${esc(titulo(s))} ${colores(s)}</h2><p class="datos"><span><b>${p?.precio ? eur(p.precio) : '–'}</b>precintado</span><span><b>${eur(coste(l))}</b>sus cartas sueltas</span><span><b>${n}</b>cartas y 10 DON!!</span></p></div></div>
      ${m.l.length > 1 ? `<p class="suave">Trae ${m.l.length} líderes. Elige con cuál jugarlo:</p><div class="tipos">${m.l.map(y => `<button data-stlider="${y}" aria-pressed="${y === lid}">${esc(nombre(y))}</button>`).join('')}</div>` : ''}
      <div class="acc varias"><button class="pri" data-sttengo="${s}">Tengo este mazo</button><button data-stjugar="${s}">Jugar con él</button><button data-stguardar="${s}">Guardar en Mis mazos</button></div>
      ${no.length ? `<p class="aviso">Lleva cartas prohibidas: ${esc(no.map(e => e[0].split(' + ').map(nombre).join(' + ')).join(', '))}.</p>` : ''}${rot ? '<p class="aviso">Tiene cartas que ya han rotado: sirve para jugar con amigos o en formato Extra, no en torneos de Estándar.</p>' : ''}
      ${a.libre() ? `<p class="suave">${con === n ? 'Tienes todas sus cartas.' : `Tienes ${con} de sus ${n} cartas.`}</p>` : ''}
      <h3 class="sub">${m.l.length > 1 ? 'Líderes' : 'Líder'}</h3>${rejilla(m.l.map(y => [y, 1]), a.libre() ? tengo : null)}<h3 class="sub">Las 50 cartas</h3>${rejilla(m.c, a.libre() ? tengo : null)}${analisis(m.c)}
      <p class="suave">Bandai no publica cuántas copias trae cada mazo: la lista sale de tiendas y webs de cartas. Si algo no te cuadra, compárala con la tuya. La caja puede incluir además un sobre de regalo, que no se cuenta aquí.</p>`;
  }
  // Guarda de golpe todas sus cartas en un portafolio
  function formTengo(s) {
    const mis = a.mis(), l = todo(s), n = l.reduce((q, [, k]) => q + k, 0);
    ficha.innerHTML = `${cab('Tengo este mazo')}<form><p>Se guardarán las <b>${n} cartas</b> de ${s} en tu portafolio, con sus copias.</p><div class="campos una"><label>Portafolio<select name="k">${mis.carteras.map(k => `<option value="${esc(k.id)}">${esc(k.nombre)}</option>`).join('')}</select></label><label>¿Cuántos mazos tienes?<select name="v">${[1, 2, 3, 4].map(i => `<option>${i}</option>`).join('')}</select></label></div>${cubrir(l, x.tuyas()) ? '<p class="aviso">Ya tienes guardadas algunas de estas cartas. Si son las de este mismo mazo, se contarían dos veces.</p>' : ''}<div class="acc"><button class="pri">Guardar las cartas</button></div></form>`;
    ficha.onclick = comunes; mostrar();
    ficha.querySelector('form').onsubmit = e => {
      e.preventDefault(); const f = e.target, v = Number(f.v.value), k = mis.carteras.find(y => y.id === f.k.value); if (!k) return;
      let q = 0; for (const [c, u] of l) { const id = a.deSet(s, c); if (id == null) continue; a.meter(k, id, u * v); q += u * v; }
      ficha.close(); guardar(`${q} cartas de ${s} guardadas en «${k.nombre}»`);
    };
  }

  function prohibidas() {
    const V = D().veto; if (!V?.no) return '<p class="suave">Ahora mismo no tengo la lista de prohibidas.</p>';
    const f = new Date(V.fecha), dia = isNaN(f) ? '' : f.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }), min = bloqueMinimo(), carta = n => { const c = muestra(n); return `<button ${c ? `data-id="${c.id}"` : 'disabled'}><span class="cromo">${c ? img(c, 200) : `<span class="vacia">${n}</span>`}</span><b>${esc(nombre(n))}</b><small>${n}</small></button>`; };
    const mios = a.libre() ? a.mis().mazos.map(m => [m, errores(D(), m.l, m.c, false).filter(e => /prohibida|no es legal/.test(e[1]))]).filter(y => y[1].length) : [];
    return `<p class="suave">${dia ? `Lista oficial en vigor desde el ${dia}. ` : ''}CartDex la revisa cada día.</p>
      ${mios.length ? `<div class="aviso">${mios.map(([m, e]) => `<p><b>${esc(m.nombre)}</b> lleva ${esc(e.map(y => y[0].split(' + ').map(nombre).join(' + ')).join(', '))}. <button data-mazo="${m.m}">Abrir</button></p>`).join('')}</div>` : a.libre() && a.mis().mazos.length ? '<p class="st-ok">Ninguno de tus mazos lleva cartas prohibidas.</p>' : ''}
      <h3 class="sub">Prohibidas <small>${V.no.length}</small></h3><p class="suave">No se pueden llevar, en ninguna de sus versiones.</p><div class="rejilla">${V.no.map(carta).join('')}</div>
      <h3 class="sub">Parejas prohibidas <small>${V.pares.length}</small></h3><p class="suave">Cada una se puede jugar, pero no las dos en el mismo mazo.</p><div class="parejas">${V.pares.map(p => `<div>${carta(p[0])}<i>+</i>${carta(p[1])}</div>`).join('')}</div>
      <h3 class="sub">Limitadas a 1 copia <small>${V.una.length}</small></h3>${V.una.length ? `<div class="rejilla">${V.una.map(carta).join('')}</div>` : '<p class="suave">Ahora mismo no hay ninguna.</p>'}
      <div class="panel"><h3>Qué se puede jugar en Estándar</h3><p>Valen las cartas del <b>bloque ${min} en adelante</b>. El bloque es el número pequeño que va junto al código de la carta. Cada 1 de abril sale el bloque más antiguo.</p><p class="suave">En el formato Extra valen todas, menos las prohibidas.</p><a class="btn" href="https://en.onepiece-cardgame.com/news/restriction.html" target="_blank" rel="noopener">Ver la lista oficial</a></div>`;
  }

  function pulsar(d) {
    if (d.st) { est.st = d.st; est.stLider = ''; est.stAlto = scrollY; x.pinta(); scrollTo(0, 0); return true; }
    if ('stvolver' in d) { est.st = ''; x.pinta(); scrollTo(0, est.stAlto || 0); return true; }
    if (d.stlider) { const y = scrollY; est.stLider = d.stlider; x.pinta(); scrollTo(0, y); return true; }
    const s = d.sttengo || d.stjugar || d.stguardar; if (!s) return false; if (!a.libre()) { a.pedirCuenta(); return true; }
    if (d.sttengo) { formTengo(s); return true; }
    const l = INICIOS[s].l.includes(est.stLider) ? est.stLider : INICIOS[s].l[0], c = INICIOS[s].c, clave = m => [...m].map(y => y.join('x')).sort().join(), ya = a.mis().mazos.find(m => m.l === l && clave(m.c) === clave(c));
    const id = ya ? ya.m : nuevo(l, c, `${s} ${titulo(s)}`); if (!ya) guardar(`Mazo guardado: ${a.mis().mazos.at(-1).nombre}`); else if (d.stguardar) avisar(`Ya lo tenías guardado como «${ya.nombre}»`);
    if (d.stjugar) a.jugarCon(id); return true;
  }
  return { vista, prohibidas, pulsar };
}
