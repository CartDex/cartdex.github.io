// Una página del archivador, o varias cartas sobre la mesa, de una sola foto
export function iniciarVarias(x) {
  const { $, esc, ico, img, eur, carta, preferida, existe, ficha, comunes, avisar } = x; let todas = [], lz = null, abierta = -1, anadir = null;
  const num = o => o.num || o.l[0][0], cuenta = () => todas.filter(o => o.ok);
  // Busca todas las cartas. Devuelve cuántas hay para que la foto normal sepa si seguir con una sola
  async function mirar(lienzo, dice) {
    const im = x.reducida(lienzo, 450); let l = [];
    for (const g of [0, 90, -90, 180]) { const r = await x.ve(im, g * Math.PI / 180, { varias: true }); if (r.length > l.length) l = r; if (l.filter(o => o.ok).length > 1) break; }
    // Las dudosas se confirman leyendo su código en la foto grande
    if (l.length > 1) { let n = 0; const du = l.filter(o => !o.ok), tope = performance.now() + 4000; for (const o of du) { if (performance.now() > tope) break; dice?.(`Leyendo códigos: ${++n} de ${du.length}…`); const c = await x.leerCodigo(lienzo, o.q, tope).catch(() => null); if (c && o.l.slice(0, 12).some(y => y[0] === c)) { o.num = c; o.ok = true; } } }
    return l;
  }
  function dibuja() {
    const c = ficha.querySelector('canvas'); if (!c) return; const k = Math.min(1, 900 / lz.width), t = c.getContext('2d'); c.width = lz.width * k; c.height = lz.height * k; t.drawImage(lz, 0, 0, c.width, c.height);
    todas.forEach((o, i) => {
      const p = o.q.map((v, j) => v * (j % 2 ? c.height : c.width)); t.beginPath(); for (let j = 0; j < 8; j += 2) t.lineTo(p[j], p[j + 1]); t.closePath(); t.lineWidth = c.width / 160; t.strokeStyle = o.ok ? '#6ee7a8' : '#fbc23c'; t.stroke();
      const r = c.width / 32; t.beginPath(); t.arc(p[0] + r, p[1] + r, r, 0, 7); t.fillStyle = o.ok ? '#0b7a44' : '#fbc23c'; t.fill(); t.fillStyle = o.ok ? '#fff' : '#231802'; t.font = `700 ${r * 1.2}px Archivo,sans-serif`; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText(i + 1, p[0] + r, p[1] + r);
    });
  }
  function pinta() {
    const si = cuenta(), no = todas.length - si.length, total = si.reduce((s, o) => s + (carta(preferida(num(o)))?.precio || 0), 0);
    ficha.innerHTML = `<div class="cab"><h2>${todas.length} cartas encontradas<small class="suave">${no ? `${no === 1 ? 'Falta 1 por revisar' : `Faltan ${no} por revisar`}: tócalas para confirmar cuál es` : 'Comprueba que son las tuyas. Toca una para cambiarla'}</small></h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>
      <canvas class="hoja-foto" role="img" aria-label="Tu foto con las cartas encontradas marcadas"></canvas>
      <div class="hoja-9">${todas.map((o, i) => { const c = carta(preferida(num(o))); return `<button data-hueco="${i}" class="${o.ok ? '' : 'duda'}" aria-expanded="${i === abierta}">${c ? img(c, 200) : ''}<b>${i + 1}. ${num(o)}</b><small>${o.ok ? c?.precio ? eur(c.precio) : 'Sin precio' : '¿Es esta?'}</small></button>${i === abierta ? cambio(o) : ''}`; }).join('')}</div>
      <div class="acc varias pie-9"><button class="pri" data-meter ${si.length ? '' : 'disabled'}>${si.length === 1 ? 'Añadir 1 carta a la lista' : `Añadir ${si.length} cartas a la lista`}${total ? ` · ${eur(total)}` : ''}</button><label class="btn">${ico('imagen')}Otra foto<input type="file" accept="image/*" data-otra-foto hidden></label></div>`;
    ficha.onclick = pulsa; ficha.onsubmit = codigo; ficha.querySelector('[data-otra-foto]').onchange = e => { const f = e.target.files[0]; if (f) { ficha.close(); x.deArchivo(f); } }; dibuja();
  }
  const cambio = o => `<form class="cambio-9"><p>${o.ok ? 'Si no es esta, elige la buena:' : '¿Cuál es?'}</p><div class="op-9">${[...new Set([num(o), ...o.l.map(y => y[0])])].slice(0, 4).map(n => { const c = carta(preferida(n)); return c ? `<button type="button" data-es="${n}" aria-pressed="${o.ok && n === num(o)}">${img(c, 200)}<b>${n}</b></button>` : ''; }).join('')}</div>
    <div class="acc"><input name="c" placeholder="O escribe el código" autocomplete="off" autocapitalize="characters" aria-label="Código de la carta"><button>Usar</button></div><button type="button" class="llano" data-fuera>No es una carta: quitar</button></form>`;
  function pon(n) { const o = todas[abierta]; o.num = n; o.ok = true; abierta = todas.findIndex((y, i) => !y.ok && i > abierta); pinta(); }
  function pulsa(e) {
    const b = e.target.closest('button'); if (!b) return comunes(e); const d = b.dataset;
    if ('hueco' in d) { const i = Number(d.hueco); abierta = abierta === i ? -1 : i; pinta(); return ficha.querySelector('.cambio-9')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    if (d.es) return pon(d.es); if ('fuera' in d) { todas.splice(abierta, 1); abierta = -1; return todas.length ? pinta() : ficha.close(); }
    if ('meter' in d) { const l = cuenta().map(num); ficha.close(); lz = null; return anadir(l); }
    comunes(e);
  }
  function codigo(e) { if (!e.target.closest('.cambio-9')) return; e.preventDefault(); const c = e.target.c.value.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(\d{3})$/, '-$1'); existe(c) ? pon(c) : avisar('No encuentro ese código. Ejemplo: OP05-119'); }
  return {
    mirar,
    abrir(lienzo, l, alMeter) {
      lz = document.createElement('canvas'); lz.width = lienzo.width; lz.height = lienzo.height; lz.getContext('2d').drawImage(lienzo, 0, 0); todas = l; anadir = alMeter; abierta = l.findIndex(o => !o.ok); pinta(); if (!ficha.open) ficha.showModal(); ficha.scrollTop = 0;
      ficha.addEventListener('close', () => { ficha.onsubmit = null; }, { once: true });
    }
  };
}
