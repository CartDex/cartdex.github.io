// El reconocimiento va en un worker para que la cámara no se atasque
import { catalogo, buscar, buscarVarias, cuantas } from './lector.js';
let cat = null;
self.onmessage = ({ data: { id, huellas, red, im, g, op } }) => {
  try { if (huellas) { cat = catalogo(huellas, red); return self.postMessage({ id, r: true }); } self.postMessage({ id, r: op?.cuenta ? cuantas(im, cat) : op?.varias ? buscarVarias(im, cat, g) : buscar(im, cat, g) }); } catch (e) { self.postMessage({ id, error: String(e?.message || e) }); }
};
