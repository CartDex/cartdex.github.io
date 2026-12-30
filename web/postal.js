// Imágenes para redes: valor de la colección, progreso de una colección. Se dibujan aquí, no se suben a ningún sitio
export function iniciarPostal(x) {
  const { esc, ico, foto, repon, ficha, mostrar, comunes, avisar } = x, TAM = { cuadro: [1080, 1350, 'Publicación'], historia: [1080, 1920, 'Historia'] };
  const FONDOS = { mar: ['Mar', '#1b7fc0', '#0b3a66'], fuego: ['Fuego', '#e0523a', '#7a1626'], uva: ['Uva', '#8a5bd0', '#3a1d70'], oro: ['Oro', '#b87a12', '#5c3403'], noche: ['Noche', '#4a5668', '#141b26'] }; let forma = 'cuadro', fondo = 'mar';
  const carga = (c, grande) => new Promise(r => { if (!c?.img) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => { if (!repon?.(i)) r(null); }; setTimeout(() => r(null), 12000); i.src = foto(c, grande && !c.jp ? 1000 : 400) + (c.jp ? '&c' : '?c'); });
  async function dibuja(d, fotos) {
    const [W, H] = TAM[forma], M = 72, z = document.createElement('canvas'), g = z.getContext('2d'), [, a, b] = FONDOS[fondo]; z.width = W; z.height = H; await document.fonts?.load('800 60px Archivo').catch(() => {});
    const f = g.createLinearGradient(0, 0, W * .4, H); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffffff14'; g.lineWidth = 3; for (const r of [260, 420, 580, 740]) { g.beginPath(); g.arc(W * .82, H * .2, r, 0, 7); g.stroke(); } g.textBaseline = 'alphabetic';
    const letra = (t, y, tam, peso = 600, op = 1) => { do g.font = `${peso} ${tam}px Archivo,system-ui,sans-serif`; while (g.measureText(t).width > W - M * 2 && (tam -= 2) > 20); g.globalAlpha = op; g.fillStyle = '#fff'; g.fillText(t, M, y); g.globalAlpha = 1; };
    const y0 = forma === 'historia' ? 250 : 100; letra(d.antes, y0 + 30, 44, 600, .9); letra(d.grande, y0 + 190, 170, 800); letra(d.debajo, y0 + 262, 38, 600, .9); let arriba = y0 + 310;
    if (d.parte != null) { g.fillStyle = '#ffffff33'; g.beginPath(); g.roundRect(M, arriba, W - M * 2, 24, 12); g.fill(); g.fillStyle = '#fbc23c'; g.beginPath(); g.roundRect(M, arriba, Math.max(24, (W - M * 2) * d.parte), 24, 12); g.fill(); arriba += 70; } else arriba += 10;
    const pie = H - (forma === 'historia' ? 230 : 84), l = fotos.filter(Boolean), alto = pie - 70 - arriba;
    if (l.length) { const w = l.length === 1 ? Math.min(alto * .94 * 63 / 88, 700) : Math.min(alto * .8 * 63 / 88, 430), h = w * 88 / 63, paso = l.length > 1 ? Math.min(w * .92, (W - M * 2 - w * 1.05) / (l.length - 1)) : 0, x0 = W / 2 - paso * (l.length - 1) / 2, y1 = arriba + alto / 2;
      l.forEach((i, n) => { const k = n - (l.length - 1) / 2; g.save(); g.translate(x0 + paso * n, y1 + Math.abs(k) ** 2 * 16); g.rotate(k * .085); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, w * .045); g.shadowColor = '#0009'; g.shadowBlur = 34; g.shadowOffsetY = 12; g.fillStyle = '#0004'; g.fill(); g.shadowColor = 'transparent'; g.clip(); g.drawImage(i, -w / 2, -h / 2, w, h); if (d.sim) { g.fillStyle = '#4b25a0'; g.fillRect(-w / 2, -h * .09, w, h * .13); g.fillStyle = '#ffd166'; g.textAlign = 'center'; g.font = `800 ${Math.round(w * .13)}px Archivo,system-ui,sans-serif`; g.fillText('SIMULADOR', 0, h * .022); } g.restore(); }); }
    g.font = '800 46px Archivo,system-ui,sans-serif'; g.fillStyle = '#fff'; g.fillText('CartDex TCG', M, pie); g.font = '600 32px Archivo,system-ui,sans-serif'; g.globalAlpha = .9; g.textAlign = 'right'; g.fillText(location.host, W - M, pie); return z;
  }
  async function abrir(d) {
    let z = null, vez = 0; const fotos = (await (avisar('Preparando la imagen…'), Promise.all(d.cartas.slice(0, 5).map((c, _, l) => carga(c, l.length === 1))))).reverse();
    ficha.innerHTML = `<div class="cab"><h2>Imagen para compartir</h2><button data-cerrar aria-label="Cerrar">${ico('cerrar')}</button></div><div class="postal"></div>
      <div class="idioma">${Object.entries(TAM).map(([k, t]) => `<button data-forma="${k}">${t[2]}</button>`).join('')}</div><div class="postal-col" role="group" aria-label="Color de fondo">${Object.entries(FONDOS).map(([k, [t, a, b]]) => `<button data-fondo="${k}" aria-label="${t}" style="background:linear-gradient(150deg,${a},${b})"></button>`).join('')}</div>
      <div class="acc"><button class="pri" data-manda>${ico('compartir')}${matchMedia('(pointer:coarse)').matches ? 'Compartir' : 'Guardar imagen'}</button></div><p class="suave">${esc(d.aviso || 'La imagen se crea en tu dispositivo. Tú decides dónde la publicas.')}</p>`;
    const pinta = async () => { const v = ++vez, n = await dibuja(d, fotos); if (v !== vez) return; z = n; z.setAttribute('role', 'img'); z.setAttribute('aria-label', `${d.antes} ${d.grande} ${d.debajo}`); ficha.querySelector('.postal')?.replaceChildren(z); for (const b of ficha.querySelectorAll('[data-forma],[data-fondo]')) b.setAttribute('aria-pressed', (b.dataset.forma || b.dataset.fondo) === (b.dataset.forma ? forma : fondo)); };
    ficha.onclick = async e => {
      const b = e.target.closest('button'), q = b?.dataset; if (q?.forma) { forma = q.forma; return pinta(); } if (q?.fondo) { fondo = q.fondo; return pinta(); } if (!q || !('manda' in q)) return comunes(e); if (!z) return;
      z.toBlob(async o => {
        if (!o) return avisar('No se ha podido crear la imagen'); const f = new File([o], 'cartdex.png', { type: 'image/png' });
        if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], text: d.enlace || `${location.origin}${location.pathname}` }); ficha.close(); } catch (y) { if (y.name !== 'AbortError') avisar('No se ha podido compartir'); } return; }
        const l = document.createElement('a'); l.href = URL.createObjectURL(o); l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 5000); avisar('Imagen guardada');
      }, 'image/png');
    };
    await pinta(); mostrar();
  }
  return { abrir };
}
