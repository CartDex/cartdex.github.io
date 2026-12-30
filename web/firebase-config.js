// Conexión con Firebase (cuentas con Google y copia en la nube). Estos datos no son secretos: lo que protege a cada usuario son las reglas de firestore.rules.
// Con null la app funciona sin cuentas. contacto = correo o enlace que sale en la página de privacidad.
export default {
  apiKey: 'AIzaSyAZr2itJ3-vq-yR7AFwpgE9B2dMX3Sy6vg',
  authDomain: 'cartdex-4454e.firebaseapp.com',
  projectId: 'cartdex-4454e',
  storageBucket: 'cartdex-4454e.firebasestorage.app',
  messagingSenderId: '246809907073',
  appId: '1:246809907073:web:9ed1a5cf417fc0e850e280',
  contacto: 'aw.carlosgimeno@gmail.com',
  avisos: { url: 'https://cartdex-avisos.cartdex.workers.dev', clave: 'BMzrPDU-BECdcZgtSg3jff2TO2cwXSqN4JoxeAsj_JSorawCA1KtPTCupPSHwIlObDmUEnbQ7wyPRmTL1eBlypw' }, // avisos del chat en el móvil: lo rellena avisos/instalar.mjs. Vacío = no salen
  codigo: true, // código de recuperación sin correo: necesita las reglas de «recupera» publicadas
  apoyo: '', // enlace de donaciones (Ko-fi, PayPal.me…). Vacío = el apartado no sale
};
