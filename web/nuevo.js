// Novedades de CartDex. Para anunciar algo: ponerlo arriba con una fecha nueva en v. El aviso sale una vez a quien ya conocía la app
const K = 'op-nuevo';
export const LISTA = [
  { v: '2026-12-31n', t: 'Tus ajustes van contigo', d: 'El aspecto, la moneda y el idioma que elijas se guardan en tu cuenta y salen en todos tus dispositivos. También las personas que bloqueas.', ir: 'inicio', b: 'Ver' },
  { v: '2026-12-31m', t: 'Precios en dólares', d: 'Elige entre euros con Cardmarket o dólares con TCGplayer. Se cambia con un toque, arriba, en el botón de la moneda.', ir: 'inicio', b: 'Ver' },
  { v: '2026-12-31l', t: 'Más de mil promos identificadas', d: 'Ahora se sabe de qué pack o evento son muchas más, con su foto exacta. Las japonesas y las asiáticas van aparte.', ir: 'coleccion', b: 'Ver' },
  { v: '2026-12-31k', t: 'Más fotos en Sellado', d: 'Latas, tapetes, cofres, packs y colecciones que salían sin imagen ya tienen la suya.', ir: 'sellado', b: 'Ver' },
  { v: '2026-12-31j', t: 'Qué sobre hay que buscar', d: 'Cada carta dice cómo conseguirla: el sobre, pack o mazo en el que sale, con su foto y su precio. También en los eventos.', ir: 'coleccion', b: 'Ver' },
  { v: '2026-12-31i', t: 'Cartas ordenadas por evento', d: 'En Colección: Winner, Judge, aniversarios, Release Event… cada uno junto, aunque sean de varias OP, y con su etiqueta en la foto.', ir: 'coleccion', b: 'Ver' },
  { v: '2026-12-31h', t: 'Copias automáticas y pantallas más limpias', d: 'Si borras algo sin querer, vuelve a un día anterior desde Ajustes. Y hay muchas más fotos en Sellado y promos.', ir: 'sellado', b: 'Ver' },
  { v: '2026-12-31g', t: 'Pasa de carta en carta', d: 'Con las flechas o deslizando la foto. Además, cada colección tiene su propio enlace para mandarlo a quien quieras.', ir: 'coleccion', b: 'Ver' },
  { v: '2026-12-31f', t: 'Los 38 mazos de inicio', d: 'En Sellado, dentro de «ST»: su precio, el enlace a Cardmarket y qué cartas trae cada uno.', ir: 'inicios', b: 'Ver' },
  { v: '2026-12-31e', t: 'Cartas prohibidas', d: 'La lista oficial al día, y un aviso si alguno de tus mazos lleva una.', ir: 'prohibidas', b: 'Ver' },
  { v: '2026-12-31d', t: 'Recupera tu cuenta sin correo', d: 'Saca un código y guárdalo: si olvidas la contraseña, podrás poner otra. Está en Ajustes.', ir: 'inicio', b: 'Ver', si: 'codigo' },
  { v: '2026-12-31c', t: 'Misiones semanales', d: 'Tres misiones cada lunes. Con ellas consigues títulos, un marco y un banner para tu perfil.', ir: 'inicio', b: 'Ver' },
  { v: '2026-12-31', t: 'Más cartas completas en Combate', d: 'Las 67 cartas que tenían una parte del efecto sin hacer ya hacen lo que dice su texto.', ir: 'combate', b: 'Jugar' },
  { v: '2026-12-30f', t: 'Nuevo aspecto', d: 'CartDex estrena logo, colores y pantalla de Inicio. Si prefieres el fondo claro, cámbialo en Ajustes.', ir: 'inicio', b: 'Ver' },
  { v: '2026-12-30e', t: 'Simulador de sobres', d: 'Abre 2 sobres al día y una caja a la semana, gratis. Es un juego: las cartas no son reales ni entran en tu colección.', ir: 'sobres', b: 'Abrir' },
  { v: '2026-12-30d', t: 'Más cartas con su efecto en Combate', d: 'Más de 110 cartas, casi todos los líderes entre ellas, ya hacen lo que dice su texto.', ir: 'combate', b: 'Jugar' },
  { v: '2026-12-30c', t: 'Comparte una carta', d: 'Una imagen con la carta y su precio de hoy, para WhatsApp o tus historias. El botón está en cada carta.', ir: 'coleccion', b: 'Ver' },
  { v: '2026-12-30b', t: 'Avisos del chat', d: 'Entérate en el móvil cuando un amigo te escribe en el mercado.', ir: 'mercado', b: 'Ver', si: 'avisos' },
  { v: '2026-12-30', t: 'Invita a tus amigos', d: 'Pásales un enlace o que escaneen tu QR, y os añadís con un toque.', ir: 'amigos', b: 'Invitar' },
  { v: '2026-12-30', t: 'Buzón de ideas y fallos', d: 'Cuéntanos qué falla o qué añadirías, sin salir de la app.', ir: 'buzon', b: 'Escribir' },
  { v: '2026-12-29', t: 'Escáner con fotos', d: 'Una foto lee todas las cartas que se ven, también una página entera de la carpeta.', ir: 'escanear', b: 'Probar' },
  { v: '2026-12-29', t: 'Combate renovado', d: 'Golpes, efectos y Trigger más claros, DON!! sobre las cartas y botón para conceder la partida.', ir: 'combate', b: 'Jugar' },
  { v: '2026-12-29', t: 'CartDex en tu móvil', d: 'Instálala y ábrela desde su icono, como cualquier app.', ir: 'instalar', b: 'Instalar' }
];
export function iniciarNuevo({ esc, ico, ficha, mostrar, comunes, hay, ir }) {
  const l = LISTA.filter(x => !x.si || hay(x.si)), visto = () => localStorage.setItem(K, l[0].v);
  function abrir() {
    const antes = localStorage.getItem(K) || ''; visto();
    ficha.innerHTML = `<div class="cab"><div><h2>Novedades</h2><small>Lo último que hemos añadido</small></div><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div>
      <ul class="nuevo">${l.map((x, i) => `<li><span><b>${esc(x.t)}${x.v > antes ? ' <i>Nuevo</i>' : ''}</b><small>${esc(x.d)}</small></span><button data-ir="${i}">${esc(x.b)}</button></li>`).join('')}</ul>`;
    ficha.onclick = e => { const b = e.target.closest('[data-ir]'); if (!b) return comunes(e); ficha.close(); ir(l[b.dataset.ir].ir); }; mostrar();
  }
  return { abrir, visto, toca: () => (localStorage.getItem(K) || '') < l[0].v };
}
