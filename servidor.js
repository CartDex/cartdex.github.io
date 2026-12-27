// Servidor local: sirve web/ y renueva los precios una vez al día.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { actualizar } from './actualizar.js';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'web');
const PUERTO = Number(process.env.PORT) || 3200;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.gz': 'application/octet-stream' };

http.createServer((req, res) => {
  let ruta;
  try { ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  const f = path.join(WEB, ruta.endsWith('/') ? ruta + 'index.html' : ruta);
  if (!f.startsWith(WEB + path.sep)) { res.writeHead(403).end(); return; }
  fs.stat(f, (e, s) => {
    if (e || !s.isFile()) { res.writeHead(404).end('No encontrado'); return; }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  });
}).listen(PUERTO, () => {
  console.log(`En este PC:   http://localhost:${PUERTO}`);
  for (const l of Object.values(os.networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`En el móvil:  http://${l.address}:${PUERTO}  (misma wifi)`);
});

async function revisar() {
  const f = path.join(WEB, 'datos/cartas.json');
  const horas = fs.existsSync(f) ? (Date.now() - fs.statSync(f).mtimeMs) / 36e5 : Infinity;
  if (horas > 20) await actualizar().then(d => console.log('Precios actualizados:', d.fecha), e => console.error('No se pudieron actualizar los precios:', e.message));
}
revisar(); setInterval(revisar, 36e5);
