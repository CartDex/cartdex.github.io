"""Nombres e imágenes japoneses, de la lista oficial (onepiece-cardgame.com).
Uso: python japones.py <japones.json>   Solo mira lo nuevo; lo ya emparejado se conserva.
Guarda: nombres {código: nombre}, sets {OP05: nombre}, vars {código: {versión: serie}}, imgs {id de imagen TCGplayer: versión oficial}, sin {id: [intentos, fecha]}"""
import sys, re, json, html, io, os, time, datetime, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__)); FICH = sys.argv[1]
LIMITE = float(sys.argv[2]) if len(sys.argv) > 2 else 240  # segundos dedicados a imágenes
OFICIAL = 'https://www.onepiece-cardgame.com/cardlist/'
hoy = datetime.date.today().isoformat()

def baja(u, n=3):
    for i in range(n):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (compatible; cartdex)'}), timeout=30) as r: return r.read()
        except Exception as e:
            if getattr(e, 'code', 0) in (403, 404) or i == n - 1: return None
            time.sleep(1 + 2 * i)

J = {'nombres': {}, 'sets': {}, 'vars': {}, 'imgs': {}, 'sin': {}, 'series': {}, 'bloques': {}}
for f in (os.path.join(AQUI, 'japones.json'), FICH):
    if os.path.exists(f):
        for k, v in json.load(open(f, encoding='utf8')).items(): J[k].update(v)
for i in J['imgs']: J['sin'].pop(i, None)

def guarda():
    with open(FICH + '.tmp', 'w', encoding='utf8', newline='\n') as f: json.dump(J, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    os.replace(FICH + '.tmp', FICH)

# ---------- Lista oficial ----------
def lee(serie):
    b = baja(OFICIAL + '?series=' + serie); t = b.decode('utf8', 'replace') if b else ''
    l = []
    for trozo in t.split('<dl class="modalCol" id="')[1:]:
        n = re.search(r'<div class="cardName">(.*?)</div>', trozo, re.S); b = re.search(r'アイコン</h3>\s*([^<\s]+)', trozo)
        if n: l.append((trozo.split('"')[0], html.unescape(re.sub('<.*?>', '', n[1])).strip(), b[1] if b else ''))
    return serie, l
portada = baja(OFICIAL)
if not portada: sys.exit('La lista oficial no responde')
series = []
for v, t in re.findall(r'<option value="(550\d{3})"[^>]*>(.*?)</option>', portada.decode('utf8')):
    t = re.sub(r'\s+', ' ', re.sub('<.*?>', ' ', html.unescape(html.unescape(t)))).strip(); m = re.search(r'【([A-Z]+)-?(\d+)】', t)
    cod = m[1] + m[2] if m else 'PROMO'; series.append((v, cod))
    if m: J['sets'][cod] = re.sub(r'^(ブースターパック|エクストラブースター|プレミアムブースター|スタートデッキ|アルティメットデッキ)\s*(?=\S)', '', t[:m.start()]).strip()
codigo = dict(series)
# Las ya leídas no cambian, salvo las recientes (se amplían) y las promos
pend = [v for v, c in series if v not in J['series'] or not J['bloques'] or c == 'PROMO' or (datetime.date.today() - datetime.date.fromisoformat(J['series'][v])).days < 60 and datetime.date.today().weekday() == 0]
with ThreadPoolExecutor(3) as ex:
    for v, l in ex.map(lee, pend):
        if not l: print('sin cartas:', v); continue
        J['series'].setdefault(v, hoy)
        for i, n, b in l:
            num = i.split('_')[0]; J['nombres'][num] = n; J['vars'].setdefault(num, {})[i] = codigo[v]
            # Bloque más nuevo de cualquiera de sus versiones: decide si es legal en Estándar (99 = icono X, siempre)
            x = int(b) if b.isdigit() else 99 if b.upper() in ('X', 'Ｘ') else 0
            if x > J['bloques'].get(num, 0): J['bloques'][num] = x
            if b and not x: print('bloque raro', i, b)

guarda()

# ---------- Emparejar cada ilustración ----------
D = json.load(open(os.path.join(AQUI, 'web/datos/cartas.json'), encoding='utf8'))
falta = {}
for c in D['cartas']:
    nom, idioma = D['exps'][c[3]][:2]
    if idioma == 'EN' or not c[8] or c[1] not in J['vars'] or str(c[8]) in J['imgs'] or not idioma and not c[9]: continue
    s = J['sin'].get(str(c[8]))
    if s and (s[0] > 5 or (datetime.date.today() - datetime.date.fromisoformat(s[1])).days < 7): continue
    f = falta.setdefault(str(c[8]), [c[1], set(), c[11]]); f[1] |= set(re.findall(r'[A-Z]+\d+', nom.split(':')[0])) if idioma else {'PROMO'}

def firma(b):
    if not b: return None
    try: im = Image.open(io.BytesIO(b)).convert('RGB')
    except Exception: return None
    w, h = im.size; im = im.crop((int(w * .06), int(h * .05), int(w * .94), int(h * .62))).resize((24, 22), Image.BILINEAR)
    r = []
    for k in im.split():
        p = list(k.tobytes()); m = sum(p) / len(p); d = (sum((x - m) ** 2 for x in p)) ** .5 or 1; r += [(x - m) / d for x in p]
    return r
parecido = lambda a, b: sum(x * y for x, y in zip(a, b)) / 3
of = lambda i: 'https://wsrv.nl/?url=www.onepiece-cardgame.com/images/cardlist/card/' + i + '.png&w=200&output=webp'
t0 = time.time(); cache = {}
def oficial(i):
    if i not in cache: cache[i] = firma(baja(of(i)))
    return cache[i]
def empareja(x):
    img, (num, sets, tipo) = x
    if time.time() - t0 > LIMITE: return img, None, None
    cand = J['vars'][num]
    mia = firma(baja(f'https://tcgplayer-cdn.tcgplayer.com/product/{img}_in_200x200.jpg'))
    if not mia: return img, '', 0
    p = sorted(((parecido(mia, f) + (.06 if s in sets else 0), i) for i, s in cand.items() if (f := oficial(i))), reverse=True)
    if not p: return img, '', 0
    return img, p[0][1] if p[0][0] > .62 else '', round(p[0][0], 3)
notas = []
# Primero las normales de su propia colección, que no necesitan comparar imágenes; luego, lo más nuevo
# (si hay dos normales del mismo número, sí se comparan)
planas = {}
for c in D['cartas']:
    if c[8] and not c[11] and D['exps'][c[3]][1] == 'JP' and c[1].split('-')[0] in D['exps'][c[3]][0].split(':')[0]: planas.setdefault(c[1], set()).add(c[8])
for img, (num, sets, tipo) in list(falta.items()):
    if not tipo and len(planas.get(num, ())) == 1 and num.split('-')[0] in sets and num in J['vars'][num]: J['imgs'][img] = num; J['sin'].pop(img, None); del falta[img]
guarda()
with ThreadPoolExecutor(16) as ex:
    for img, i, nota in ex.map(empareja, sorted(falta.items(), key=lambda x: -int(x[0]))):
        if i is None: continue
        if i: J['imgs'][img] = i; J['sin'].pop(img, None)
        else: s = J['sin'].get(img, [0, '']); J['sin'][img] = [s[0] + 1, hoy]
        notas.append((nota, img, falta[img][0], i))
        if len(notas) % 200 == 0: guarda()
guarda()
if os.environ.get('NOTAS'): json.dump(notas, open(os.environ['NOTAS'], 'w'))
print(f"{len(J['nombres'])} nombres · {len(J['sets'])} colecciones · {len(J['imgs'])} imágenes · {len(J['sin'])} sin pareja · revisadas {len(notas)} de {len(falta)} en {time.time() - t0:.0f} s")
