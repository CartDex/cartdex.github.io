// Imágenes propias del perfil (foto, banner y fondo). Se reducen en el dispositivo y se guardan enteras con su punto de interés,
// así la misma imagen se adapta a cualquier hueco: redondo, apaisado o vertical.
// hueco: [lado máximo en píxeles, letras máximas de la imagen ya reducida]
export const HUECOS = { iCara: [420, 24000], iBanner: [1500, 80000], iFondo: [1500, 90000], mTap: [1400, 100000], mFun: [540, 32000] };
const entre = (n, a, b, si) => Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : si, DATOS = /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$/;
export function leerImagen(v, hueco) {
  if (typeof v?.i !== 'string' || v.i.length > HUECOS[hueco][1] + 40 || !DATOS.test(v.i)) return null;
  const m = { i: v.i, x: Math.round(entre(v.x, 0, 100, 50)), y: Math.round(entre(v.y, 0, 100, 50)), z: Math.round(entre(v.z, 1, 4, 1) * 100) / 100 };
  return hueco === 'iFondo' ? { ...m, v: Math.round(entre(v.v, 20, 90, 45)) } : m;
}
export const vars = m => `--x:${m.x}%;--y:${m.y}%;--z:${m.z}`;
export const propia = (m, hueco) => `<img class="propia" data-p="${hueco}" alt="" draggable="false" src="${m.i}" style="${vars(m)}">`;
// Dibuja la imagen en un lienzo cubriendo el rectángulo, con el mismo encuadre que en pantalla
export function encuadrar(g, i, m, X, Y, w, h) { const e = Math.max(w / i.width, h / i.height) * m.z, W = i.width * e, H = i.height * e; g.save(); g.beginPath(); g.rect(X, Y, w, h); g.clip(); g.drawImage(i, X - (W - w) * m.x / 100, Y - (H - h) * m.y / 100, W, H); g.restore(); }

async function abrir(f) {
  const u = URL.createObjectURL(f), i = new Image();
  try { await new Promise((si, no) => { i.onload = si; i.onerror = no; i.src = u; }); if (!i.naturalWidth) throw 0; return i; }
  catch { throw new Error('No puedo abrir esa imagen. Prueba con una JPG, PNG o WebP'); } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
}
export async function reducir(f, hueco) {
  if (!f.type.startsWith('image/')) throw new Error('Ese archivo no es una imagen');
  const i = await abrir(f), [lado, tope] = HUECOS[hueco], z = document.createElement('canvas'), g = z.getContext('2d');
  for (let e = Math.min(1, lado / Math.max(i.naturalWidth, i.naturalHeight)), n = 0; n < 8; e *= .8, n++) {
    z.width = Math.max(1, Math.round(i.naturalWidth * e)); z.height = Math.max(1, Math.round(i.naturalHeight * e));
    g.fillStyle = '#fff'; g.fillRect(0, 0, z.width, z.height); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, z.width, z.height);
    for (const q of [.86, .76, .66, .56]) { let t = z.toDataURL('image/webp', q); if (!t.startsWith('data:image/webp')) t = z.toDataURL('image/jpeg', q); if (t.length <= tope) return leerImagen({ i: t, x: 50, y: hueco === 'iFondo' || hueco[0] === 'm' ? 50 : 35, z: 1 }, hueco); }
  }
  throw new Error('Esa imagen no se puede reducir lo suficiente. Prueba con otra');
}
export const pedir = () => new Promise(r => { const e = document.createElement('input'); e.type = 'file'; e.accept = 'image/*'; e.id = 'sube'; e.hidden = true; document.querySelector('#sube')?.remove(); document.body.append(e); e.onchange = () => { r(e.files[0] || null); e.remove(); }; e.oncancel = () => { r(null); e.remove(); }; e.click(); });
