import json,random,io,urllib.request as U,concurrent.futures as F,time
from PIL import Image
random.seed(9);t0=time.time()
d=json.load(open(r'C:/Users/carlos gimeno/Videos/cloud/escaner-onepiece/web/datos/cartas.json',encoding='utf8'))
n=sorted({c[1] for c in d['cartas'] if c[1][:2] in('OP','ST','EB')});l=random.sample(n,min(1500,len(n)))
def g(u,o,w):
  if time.time()-t0>95:return 0
  try:
    b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=12).read();a=Image.open(io.BytesIO(b)).convert('RGB')
    a.resize((240,336) if w else (320,320),Image.BOX if w else Image.BILINEAR).save(o,quality=92);return 1
  except Exception:return 0
T=[(f'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/one-piece/{x.split("-")[0]}/{x}_EN.webp',f'c/{x}.jpg',1) for x in l]+[(f'https://picsum.photos/seed/k{i}/320/320',f'b/{i}.jpg',0) for i in range(700)]
random.shuffle(T)
with F.ThreadPoolExecutor(24) as p:r=list(p.map(lambda a:g(*a),T))
print(sum(r),'de',len(T),round(time.time()-t0))
