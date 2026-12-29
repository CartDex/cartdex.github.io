// Sonidos de la mesa de combate, hechos al momento con el propio navegador: no hay archivos que descargar
const K = 'op-sonido'; let ctx = null, soplo = null, ultimo = {};
export const conSonido = () => localStorage.getItem(K) !== '0';
export const cambiaSonido = () => { localStorage.setItem(K, conSonido() ? '0' : '1'); if (conSonido()) { despierta(); suena('turno'); } };
// El navegador solo deja sonar después de un toque
export function despierta() { if (!conSonido()) return; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch { ctx = null; } }
const nota = (f, t, d, v = .16, tipo = 'triangle', f2 = f) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + .02); };
const aire = (f, t, d, v = .2, f2 = f, q = 1) => {
  if (!soplo) { soplo = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const x = soplo.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = soplo; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d * .25); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(ctx.destination); s.start(t, Math.random() * .5, d + .02);
};
const S = {
  robar: t => aire(1400, t, .13, .28, 3600), carta: t => { aire(700, t, .09, .35, 300); nota(150, t, .13, .22, 'sine', 80); }, don: t => { nota(880, t, .1, .07); nota(1320, t + .05, .13, .06); },
  ataque: t => { aire(500, t, .28, .4, 2600, .8); nota(190, t + .2, .22, .26, 'sawtooth', 70); }, counter: t => { nota(520, t, .1, .13, 'square', 780); nota(1040, t + .08, .2, .1); }, bloqueo: t => { nota(210, t, .16, .24, 'square', 150); aire(2400, t, .08, .25, 1200); },
  vida: t => { nota(320, t, .4, .26, 'sawtooth', 70); aire(900, t, .3, .35, 160); }, golpe: t => { nota(140, t, .26, .32, 'sine', 48); aire(500, t, .16, .32, 180); }, ko: t => { nota(260, t, .3, .2, 'sawtooth', 60); aire(1600, t, .3, .25, 240); },
  tic: t => nota(1100, t, .04, .06), dado: t => [0, .3, .5, .66, .82].forEach((x, i) => { aire(1800, t + .5 + x, .05, .34 - i * .05, 900, 2); nota(300, t + .5 + x, .05, .1, 'square', 180); }), turno: t => { nota(587, t, .16, .13); nota(880, t + .12, .28, .13); }, pregunta: t => nota(740, t, .13, .1), trigger: t => [659, 831, 988, 1319].forEach((f, i) => nota(f, t + i * .06, .22, .12)),
  gana: t => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => nota(f, t + [0, .13, .26, .39, .56, .68][i], i > 4 ? .7 : .2, .17)), pierde: t => [392, 349, 311, 262].forEach((f, i) => nota(f, t + i * .2, i > 2 ? .7 : .24, .15))
};
const VIBRA = { vida: [90, 40, 90], gana: [60, 50, 60, 50, 160], pierde: 260, turno: 45, pregunta: 30, counter: 25, trigger: [40, 30, 40] };
// veces: cuántas cartas se roban seguidas, por ejemplo
export function suena(k, veces = 1, cada = .15, retraso = 0) {
  if (!conSonido() || document.hidden || Date.now() - (ultimo[k] || 0) < 70) return; ultimo[k] = Date.now(); if (VIBRA[k]) try { navigator.vibrate?.(VIBRA[k]); } catch { /* este dispositivo no vibra */ }
  if (!ctx || ctx.state !== 'running') return; for (let i = 0; i < Math.min(veces, 10); i++) S[k](ctx.currentTime + .01 + retraso + i * cada);
}
