# Huella de cada ilustración (miniatura de 10x14 en 4 bits por color) para reconocer cartas en una foto de un mazo.
# Uso: python huellas.py <archivo de nuevas> [segundos]. Junta huellas.json (repositorio) y las nuevas en web/datos/huellas.json
import base64, io, json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.abspath(__file__)); nuevas = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'huellas.json'); limite = time.time() + float(sys.argv[2] if len(sys.argv) > 2 else 50)
lee = lambda f: json.load(open(f, encoding='utf8')) if os.path.exists(f) else {}
base, mias = lee(os.path.join(R, 'huellas.json')), lee(nuevas)
d = json.load(open(os.path.join(R, 'web/datos/cartas.json'), encoding='utf8'))
quiero = {str(c[8]): c[1] for c in d['cartas'] if c[8] and c[1] and (c[11] if len(c) > 11 else '') != 'don'}
def una(i):
    from PIL import Image
    if time.time() > limite: return i, None
    try:
        q = urllib.request.Request(f'https://tcgplayer-cdn.tcgplayer.com/product/{i}_in_200x200.jpg', headers={'User-Agent': 'cartdex/1.0'})
        m = Image.open(io.BytesIO(urllib.request.urlopen(q, timeout=15).read())).convert('RGB').resize((10, 14), Image.BOX); p = [v >> 4 for v in m.tobytes()]
        return i, base64.b64encode(bytes(p[k] << 4 | p[k + 1] for k in range(0, len(p), 2))).decode()
    except Exception: return i, None
falta = [i for i in quiero if i not in base and i not in mias]
try:
    if falta:
        with ThreadPoolExecutor(24) as t: mias.update({i: h for i, h in t.map(una, falta) if h})
        json.dump(mias, open(nuevas, 'w', encoding='utf8'), separators=(',', ':'))
except ImportError as e: print('Sin Pillow:', e)
todo = {**base, **mias}; sal = {}
for i, n in quiero.items():
    if i in todo: sal.setdefault(n, []).append(todo[i])
json.dump(sal, open(os.path.join(R, 'web/datos/huellas.json'), 'w', encoding='utf8'), separators=(',', ':'))
print(len(quiero), 'ilustraciones;', len(todo), 'con huella;', len([i for i in quiero if i not in todo]), 'pendientes')
