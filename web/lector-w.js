// El reconocimiento va en un worker para que la cámara no se atasque
import { catalogo, buscar } from './lector.js';
let cat = null;
self.onmessage = ({ data: { id, huellas, im, g, op } }) => {
  try { if (huellas) { cat = catalogo(huellas); return self.postMessage({ id, r: true }); } self.postMessage({ id, r: buscar(im, cat, g, op) }); } catch (e) { self.postMessage({ id, error: String(e?.message || e) }); }
};
