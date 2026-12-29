// Instala o actualiza el servicio de avisos en TU cuenta gratuita de Cloudflare. Se puede repetir sin miedo: conserva la clave que ya haya.
// La clave privada se crea aquí y va directa a Cloudflare: no se enseña ni se guarda en el ordenador. La pública se apunta en web/firebase-config.js
import { spawnSync } from 'node:child_process'; import { readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const aqui = dirname(fileURLToPath(import.meta.url)), config = join(aqui, '..', 'web', 'firebase-config.js'), tmp = mkdtempSync(join(tmpdir(), 'cartdex-')), nota = join(tmp, 'salida.json');
const w = (args, o = {}) => spawnSync(`npx --yes wrangler@4 ${args}`, { cwd: aqui, shell: true, stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_OUTPUT_FILE_PATH: nota }, ...o }), espera = ms => new Promise(r => setTimeout(r, ms));
const fin = (t, n = 1) => { rmSync(tmp, { recursive: true, force: true }); console.log('\n' + t); process.exit(n); }, mira = async u => { try { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); const d = await r.json(); return d.cartdex === 'avisos' ? d : null; } catch { return null; } };
console.log('1/4  Tu cuenta de Cloudflare'); const quien = w('whoami --json', { stdio: ['ignore', 'pipe', 'ignore'] }); let dentro = false; try { dentro = JSON.parse(quien.stdout.toString()).loggedIn === true; } catch { /* sin sesión */ }
if (!dentro) { console.log('     Se abre el navegador: entra o crea la cuenta gratis y pulsa «Allow».'); if (w('login').status) fin('No se ha podido entrar. Vuelve a lanzar este programa.'); }
console.log('2/4  Subiendo el servicio'); if (w('deploy').status) fin('No se ha podido subir. Mira el mensaje de arriba y vuelve a lanzar este programa.');
const url = readFileSync(nota, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(d => d.type === 'deploy').flatMap(d => d.targets || []).map(t => (/^(?:https:\/\/)?([a-z0-9.-]+\.workers\.dev)\b/.exec(t) || [])[1]).filter(Boolean).map(t => 'https://' + t)[0]; if (!url) fin('Subido, pero no encuentro su dirección. Vuelve a lanzar este programa.');
console.log('3/4  Comprobando ' + url + ' (la primera vez puede tardar unos minutos)'); let d; for (let i = 0; i < 40 && !(d = await mira(url)); i++) await espera(5000); if (!d) fin('Todavía no responde. Espera unos minutos y vuelve a lanzar este programa.');
if (!d.clave) {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), { x, y, d: secreta } = await crypto.subtle.exportKey('jwk', k.privateKey);
  if (w('secret put CLAVE_PRIVADA', { input: JSON.stringify({ x, y, d: secreta }), stdio: ['pipe', 'inherit', 'inherit'] }).status) fin('No se ha podido guardar la clave. Vuelve a lanzar este programa.');
  for (let i = 0; i < 24 && !(d = await mira(url))?.clave; i++) await espera(5000); if (!d?.clave) fin('La clave aún no aparece. Espera un minuto y vuelve a lanzar este programa.');
}
console.log('4/4  Apuntándolo en CartDex'); const s = readFileSync(config, 'utf8'), n = s.replace(/avisos: \{[^}]*\}/, `avisos: { url: '${url}', clave: '${d.clave}' }`); if (!n.includes(d.clave)) fin('No encuentro el hueco «avisos» en web/firebase-config.js'); writeFileSync(config, n);
fin('Listo. Falta publicar CartDex para que la gente pueda activar los avisos.', 0);
