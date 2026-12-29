// Reto diario: la misma carta y las mismas parejas de precios para todo el mundo, con racha de días
export const huella = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ h >>> 13) >>> 0; };
export const diaDe = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const DIA = /^\d{4}-\d\d-\d\d$/, ayer = f => new Date(Date.parse(f + 'T12:00Z') - 864e5).toISOString().slice(0, 10);
// Por día: decenas = en qué intento se acertó la carta (6 si no se acertó), unidades = parejas acertadas + 1. Cero es sin jugar
export const leerRetos = l => Object.fromEntries(Object.entries(l && typeof l === 'object' ? l : {}).filter(([f, v]) => DIA.test(f) && Number.isInteger(v) && v > 0 && v < 67 && v % 10 < 7).sort().slice(-800));
export function rachas(r, hoy) { let act = 0, max = 0, n = 0, ant = ''; for (const f of Object.keys(r).sort()) { n = ant && ayer(f) === ant ? n + 1 : 1; max = Math.max(max, n); ant = f; } if (ant === hoy || ant === ayer(hoy)) act = n; return { act, max }; }
// El orden sale del día y del número de cada carta, así no cambia aunque se añadan cartas al catálogo
export function delDia(cartas, f) {
  const l = cartas.filter(c => c.idioma === 'EN' && c.id > 0 && c.img && c.seguro && !c.tipo && /^(OP|EB|ST)\d\d-\d{3}$/.test(c.num) && c.set.startsWith(c.num.slice(0, 4))), una = [...new Map(l.map(c => [c.num, c])).values()], orden = (t, k) => t.map(c => [huella(`${f}|${k}|${c.num}`), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const caras = orden(cartas.filter(c => c.idioma === 'EN' && c.id > 0 && c.img && c.seguro && c.num && c.precio >= 1 && c.set.startsWith(c.num.slice(0, 4))), 'precio'), parejas = [], ya = new Set();
  for (const a of caras) { if (parejas.length === 9) break; if (ya.has(a.num)) continue; const b = caras.find(y => !ya.has(y.num) && y.num !== a.num && Math.max(a.precio, y.precio) / Math.min(a.precio, y.precio) >= 1.4 && Math.max(a.precio, y.precio) / Math.min(a.precio, y.precio) <= 6); if (b) { ya.add(a.num); ya.add(b.num); parejas.push([a.id, b.id]); } }
  return { q: orden(una, 'carta').slice(0, 8).map(c => c.id), p: parejas };
}
export function iniciarReto(x) {
  const { $, esc, ico, eur, fotoEn, carta, avisar, sinTildes } = x, K = 'op-retos', H = 'op-reto-hoy', leeJ = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  let juego = 'q', caja = null, extra = null;
  const todos = () => { const r = leerRetos(leeJ(K)); if (x.quien()) for (const [f, v] of Object.entries(x.mis().retos)) r[f] = Math.max(r[f] || 0, v); return r; };
  const hoy = () => { const h = leeJ(H); return h?.f === diaDe() && carta(h.q) && h.p?.length === 5 && h.p.every(y => y.every(carta)) ? h : null; };
  // Se saltan las cartas que aún no tienen imagen
  const seVe = id => new Promise(r => { const i = new Image(); i.onload = () => r(true); i.onerror = () => r(false); setTimeout(() => r(false), 8000); i.src = fotoEn(carta(id), 400); });
  async function prepara() {
    if (hoy()) return; const f = diaDe(), d = delDia(x.cartas(), f), [q, p] = await Promise.all([Promise.all(d.q.map(seVe)), Promise.all(d.p.map(async y => (await Promise.all(y.map(seVe))).every(Boolean)))]), una = d.q.find((_, i) => q[i]), l = d.p.filter((_, i) => p[i]).slice(0, 5);
    if (una && l.length === 5 && !hoy()) localStorage.setItem(H, JSON.stringify({ f, q: una, p: l, i: [], e: [] }));
  }
  function anota(h) {
    localStorage.setItem(H, JSON.stringify(h)); const q = finQ(h) ? (aciertoQ(h) ? h.i.length : 6) : 0, p = h.e.length === 5 ? h.e.reduce((s, y) => s + y, 0) + 1 : 0, v = q * 10 + p; if (!v) return;
    const r = leerRetos({ ...leeJ(K), [h.f]: v }); try { localStorage.setItem(K, JSON.stringify(r)); } catch { /* sin sitio */ } if (x.quien()) { x.mis().retos = todos(); x.guardar(); }
  }
  const clave = t => sinTildes(t), aciertoQ = h => h.i.some(n => clave(n) === clave(carta(h.q).nombre)), finQ = h => h.i.length >= 5 || aciertoQ(h);
  // Trozo de la ilustración, sin llegar al nombre ni al código
  const ZOOM = [6, 4.4, 3.3, 2.5, 1.9];
  function recorte(h) { const c = carta(h.q), z = ZOOM[Math.min(4, h.i.length)], s = huella(h.f + c.num), alto = 63 / 88 / z, cx = .28 + (s % 100) / 100 * .44, cy = .2 + (s >> 8) % 100 / 100 * .22, X = Math.max(0, Math.min(1 - 1 / z, cx - .5 / z)), Y = Math.max(.07, Math.min(.6 - alto, cy - alto / 2)); return `<div class="reto-foto" role="img" aria-label="Trozo de la ilustración"><img src="${esc(fotoEn(c, 1000))}" alt="" draggable="false" style="width:${z * 100}%;left:${-X * z * 100}%;top:${-Y * z * 88 / 63 * 100}%"></div>`; }
  const COLOR = { R: 'Rojo', G: 'Verde', B: 'Azul', P: 'Morado', K: 'Negro', Y: 'Amarillo' }, CLASE = { L: 'Líder', C: 'Personaje', E: 'Evento', S: 'Escenario' };
  function pistas(h) { const c = carta(h.q), d = extra?.cartas?.[c.num], l = []; if (h.i.length > 1 && d) l.push([...d[0]].map(k => COLOR[k]).join(' / ')); if (h.i.length > 2 && d) l.push(CLASE[d[1]]); if (h.i.length > 3) l.push(`Colección ${c.num.split('-')[0]}`, `Empieza por «${c.nombre[0]}»`); return l.length ? `<p class="reto-pistas">${l.map(t => `<span>${esc(t)}</span>`).join('')}</p>` : ''; }
  const verCarta = c => `<button class="reto-carta" data-id="${c.id}"><img src="${esc(fotoEn(c, 400))}" alt=""><span><b>${esc(c.nombre)}</b><small>${c.num}${c.precio ? ` · ${eur(c.precio)}` : ''}</small></span></button>`;
  function vistaQ(h) {
    const fin = finQ(h), bien = aciertoQ(h), c = carta(h.q);
    if (fin) return `<div class="reto-fin"><h2>${bien ? h.i.length === 1 ? '¡A la primera!' : `¡Acertaste en ${h.i.length} intentos!` : 'Hoy no ha podido ser'}</h2>${verCarta(c)}${h.e.length < 5 ? '<button class="pri" data-juego="p">Seguir con los precios</button>' : cierre(h)}</div>`;
    return `${recorte(h)}<p class="reto-cuenta">Intento ${h.i.length + 1} de 5${h.i.length ? '. Ahora se ve un poco más' : ''}</p>${pistas(h)}${h.i.length ? `<p class="reto-no">${h.i.map(n => `<s>${esc(n)}</s>`).join(' ')}</p>` : ''}
      <form class="reto-form"><input name="n" placeholder="¿Qué personaje o carta es?" autocomplete="off" aria-label="Nombre de la carta" required><button class="pri">Probar</button></form><div class="reto-op"></div><button class="llano" data-paso>No lo sé: enséñame más</button>`;
  }
  function vistaP(h, sale) {
    const n = sale ?? h.e.length; if (n === 5) { const b = h.e.reduce((s, y) => s + y, 0); return `<div class="reto-fin"><h2>${b === 5 ? '¡Pleno!' : `${b} de 5 aciertos`}</h2>${finQ(h) ? cierre(h) : '<button class="pri" data-juego="q">Seguir con la carta oculta</button>'}</div>`; }
    const l = h.p[n].map(carta), m = l[0].precio >= l[1].precio ? 0 : 1;
    return `<p class="reto-cuenta">Pareja ${n + 1} de 5. Toca la que vale más hoy en Cardmarket</p><div class="reto-dos">${l.map((c, i) => `<button data-elige="${i}"${sale == null ? '' : ` disabled class="${i === m ? 'bien' : 'mal'}"`}><img src="${esc(fotoEn(c, 400))}" alt="${esc(c.nombre)} ${c.num}"><b>${esc(c.nombre)}</b><small>${esc([c.num, x.etiqueta(c)].filter(Boolean).join(' · '))}</small>${sale == null ? '' : `<strong>${eur(c.precio)}</strong>`}</button>`).join('')}</div>${sale == null ? '' : `<p class="reto-dice ${h.e[n] ? 'sube' : 'baja'}">${h.e[n] ? '¡Bien!' : 'Esta vez no'}</p><div class="acc"><button class="pri" data-otra-pareja>${n === 4 ? 'Ver resultado' : 'Siguiente'}</button></div>`}`;
  }
  const cierre = () => '<p class="suave">Vuelve mañana: hay reto nuevo cada día.</p><button class="pri" data-comparte>Compartir resultado</button>';
  // Resultado en cuadritos: no desvela la carta
  function texto(h) { const r = rachas(todos(), h.f), d = new Date(h.f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }); return [`Reto CartDex del ${d}`, finQ(h) && `Carta oculta: ${'🟥'.repeat(h.i.length - (aciertoQ(h) ? 1 : 0))}${aciertoQ(h) ? '🟩' : ''}`, h.e.length === 5 && `Precios: ${h.e.map(y => y ? '🟩' : '🟥').join('')}`, r.act > 1 && `Racha: ${r.act} días`, `${location.origin}${location.pathname}#reto`].filter(Boolean).join('\n'); }
  async function comparte() { const t = texto(hoy()); try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); avisar('Resultado copiado: pégalo donde quieras'); } } catch (e) { if (e.name !== 'AbortError') prompt('Copia el resultado:', t); } }
  function pintar(sale) {
    if (!caja?.isConnected) return; const h = hoy(); if (!h) { caja.innerHTML = '<p class="suave">Hoy no se ha podido preparar el reto. Prueba dentro de un rato.</p>'; return; } const r = todos(), s = rachas(r, h.f), dias = Array.from({ length: 7 }, (_, i) => diaDe(new Date(Date.now() - (6 - i) * 864e5)));
    caja.innerHTML = `<div class="reto"><div class="reto-racha"><span><b>${s.act}</b><small>${s.act === 1 ? 'día seguido' : 'días seguidos'}</small></span><span class="reto-dias" aria-hidden="true">${dias.map(f => `<i class="${r[f] ? 'si' : ''}${f === h.f ? ' hoy' : ''}">${new Date(f + 'T12:00').toLocaleDateString('es-ES', { weekday: 'narrow' })}</i>`).join('')}</span><span><b>${s.max}</b><small>tu mejor racha</small></span></div>
      <div class="idioma"><button data-juego="q" aria-pressed="${juego === 'q'}">Carta oculta${finQ(h) ? ' ✓' : ''}</button><button data-juego="p" aria-pressed="${juego === 'p'}">¿Cuál vale más?${h.e.length === 5 ? ' ✓' : ''}</button></div><div class="reto-zona">${juego === 'q' ? vistaQ(h) : vistaP(h, sale)}</div>${x.quien() || !x.conCuenta ? '' : '<p class="suave reto-cta">Sin cuenta, la racha se guarda solo en este dispositivo.</p>'}</div>`;
    const f = caja.querySelector('form'); if (!f) return; const op = caja.querySelector('.reto-op'), nombres = [...new Map(x.cartas().filter(c => c.idioma === 'EN' && c.num && c.tipo !== 'don').map(c => [clave(c.nombre), c.nombre])).values()];
    f.n.oninput = () => { const q = clave(f.n.value); op.innerHTML = q.length < 2 ? '' : nombres.filter(n => clave(n).includes(q)).sort((a, b) => a.length - b.length).slice(0, 6).map(n => `<button type="button" data-nombre="${esc(n)}">${esc(n)}</button>`).join(''); };
    f.onsubmit = e => { e.preventDefault(); const q = clave(f.n.value), l = nombres.filter(n => clave(n) === q), a = nombres.filter(n => clave(n).includes(q)); const n = l[0] || (a.length === 1 ? a[0] : ''); n ? prueba(n) : avisar(a.length ? 'Elige una de la lista' : 'No hay ninguna carta con ese nombre'); };
  }
  function prueba(n) { const h = hoy(); if (finQ(h)) return; if (n && h.i.some(y => clave(y) === clave(n))) return avisar('Ese ya lo has probado'); h.i.push(n || 'Paso'); anota(h); pintar(); if (n && !finQ(h)) avisar('No es esa'); if (aciertoQ(h)) navigator.vibrate?.(60); }
  document.addEventListener('click', e => {
    const b = caja?.isConnected && e.target.closest?.('.reto button'); if (!b) return; const d = b.dataset;
    if (d.juego) { juego = d.juego; return pintar(); } if (d.nombre) return prueba(d.nombre); if ('paso' in d) return prueba(''); if ('comparte' in d) return comparte(); if ('otraPareja' in d) return pintar(); if (d.id) return x.abrirCarta(Number(d.id));
    if (d.elige) { const h = hoy(), n = h.e.length; if (n > 4) return; const [a, c] = h.p[n].map(carta); h.e.push(Number(d.elige) === (a.precio >= c.precio ? 0 : 1) ? 1 : 0); anota(h); navigator.vibrate?.(30); pintar(n); }
  });
  return {
    async pagina(c) { caja = c; await prepara(); const h = hoy(); juego = h && finQ(h) && h.e.length < 5 ? 'p' : 'q'; pintar(); if (!extra) x.datos().then(d => { extra = d; if (h && h.i.length > 1 && !finQ(h) && juego === 'q' && !caja.querySelector('form input')?.value) pintar(); }).catch(() => {}); },
    // Tira para la portada de Colección
    tira() { const f = diaDe(), r = todos(), v = r[f] || 0, s = rachas(r, f), acabado = v >= 10 && v % 10 > 0; return `<button class="reto-tira" data-otra="reto">${ico('reto')}<span><b>Reto de hoy${acabado ? ' ✓' : ''}</b><small>${acabado ? 'Hecho. Mañana hay otro' : v ? 'Te queda la otra mitad' : 'Adivina la carta y cuál vale más'}</small></span>${s.act ? `<em>${s.act} ${s.act === 1 ? 'día' : 'días'}</em>` : ''}</button>`; }
  };
}
