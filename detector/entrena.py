import torch,numpy as np,json,os,sys,time,random,math
from PIL import Image
import torch.nn as nn,torch.nn.functional as F
dev='cuda';S=160;torch.manual_seed(1);random.seed(1);np.random.seed(1);torch.backends.cudnn.benchmark=False
mins=float(sys.argv[1]);
def carga(d,wh):return torch.from_numpy(np.stack([np.asarray(Image.open(d+'/'+f).convert('RGB').resize(wh)) for f in sorted(os.listdir(d))])).permute(0,3,1,2)
C=carga('c',(120,168)).to(dev).float()/255;B=carga('b',(256,256)).to(dev).float()/255
Q=[r for r in json.load(open('../real/quads.json')) if r.get('s',0)>.62]
def es_prueba(f):
  n=f.split('_')[0];return (n[:5]=='sobre' and int(n[5:])>=17) or (n=='suelto' and f.split('_')[1][:2] in('07','08','09'))
def real(r):
  a=np.frombuffer(open('../real/raw/'+r['f'],'rb').read(),np.uint8).reshape(640,360,4)[:,:,:3];return np.asarray(Image.fromarray(a.copy()).resize((180,320),Image.BOX))
Rt=[r for r in Q if not es_prueba(r['f'])];Rv=[r for r in Q if es_prueba(r['f'])]
def junta(L):return torch.from_numpy(np.stack([real(r) for r in L])).permute(0,3,1,2).to(dev).float()/255,torch.tensor([r['q'] for r in L],device=dev).view(-1,4,2)
It,Qt=junta(Rt);Iv,Qv=junta(Rv);print('cartas',len(C),'fondos',len(B),'reales',len(It),'prueba',len(Iv),flush=True)
def homog(src,dst): # por lotes: src,dst (n,4,2) -> H con dst~H src
  n=len(src);A=torch.zeros(n,8,8,device=dev);b=dst.reshape(n,8)
  x,y,u,v=src[...,0],src[...,1],dst[...,0],dst[...,1]
  A[:,0::2,0]=x;A[:,0::2,1]=y;A[:,0::2,2]=1;A[:,0::2,6]=-u*x;A[:,0::2,7]=-u*y;A[:,1::2,3]=x;A[:,1::2,4]=y;A[:,1::2,5]=1;A[:,1::2,6]=-v*x;A[:,1::2,7]=-v*y
  h=torch.linalg.solve(A,b);return torch.cat([h,torch.ones(n,1,device=dev)],1).view(n,3,3)
gy,gx=torch.meshgrid(torch.arange(S,device=dev)+.5,torch.arange(S,device=dev)+.5,indexing='ij');P=torch.stack([gx/S,gy/S,torch.ones_like(gx)],-1).view(-1,3).T
def pinta(img,quad,marg=0.): # img colocada en quad (coord 0..1) -> rgb, máscara
  u=torch.tensor([[0.,0],[1,0],[1,1],[0,1]],device=dev).expand(len(quad),4,2);H=homog(quad,u);z=H@P;uv=(z[:,:2]/z[:,2:].abs().clamp(min=1e-6)*z[:,2:].sign()).transpose(1,2).view(-1,S,S,2)
  lado=(quad[:,3]-quad[:,0]).norm(dim=1)*S;k=(lado/img.shape[2]);im=F.interpolate(img,scale_factor=.5,mode='area') if k.mean()<.6 else img
  o=F.grid_sample(im,uv*2-1,align_corners=False,padding_mode='border');r=.045
  d=torch.stack([(uv[...,0]-.5).abs()*63/88,(uv[...,1]-.5).abs()],-1);e=torch.tensor([.5*63/88-r,.5-r],device=dev)
  sd=(d-e).clamp(min=0).norm(dim=-1)-r+marg*-1;m=torch.sigmoid(-sd*lado.view(-1,1,1)*1.6);return o,(m*(z[:,2].view(-1,S,S)>0))[:,None]
R=lambda n,a,b:torch.rand(n,device=dev)*(b-a)+a
def caja(cx,cy,h,g,per=.0,an=63/88):
  n=len(cx);w=h*an/2;a=h/2;c,s=g.cos(),g.sin();k=torch.tensor([[-1,-1],[1,-1],[1,1],[-1,1]],device=dev).float();x=k[:,0]*w[:,None];y=k[:,1]*a[:,None]
  q=torch.stack([cx[:,None]+x*c[:,None]-y*s[:,None],cy[:,None]+x*s[:,None]+y*c[:,None]],-1);return q+(torch.rand(n,4,2,device=dev)-.5)*per*h[:,None,None]
piel=torch.tensor([[.85,.64,.52],[.72,.5,.4],[.55,.37,.28],[.35,.22,.16],[.93,.76,.66]],device=dev)
def capsula(x,a,b,g,w,col): # dedo de a a b
  p=torch.stack([gx/S,gy/S],-1)[None];ab=(b-a)[:,None,None];t=(((p-a[:,None,None])*ab).sum(-1)/(ab**2).sum(-1).clamp(min=1e-6)).clamp(0,1)
  d=(p-a[:,None,None]-ab*t[...,None]).norm(dim=-1);m=torch.sigmoid((w[:,None,None]-d)*S*1.2)[:,None]*g[:,None,None,None];s=(1.08-.45*(d/w[:,None,None]).clamp(0,1)**2)[:,None];return x*(1-m)+m*(col[:,:,None,None]*s).clamp(0,1)
def sintetica(n):
  b=B[torch.randint(len(B),(n,),device=dev)];z=R(n,.35,1);t=torch.zeros(n,2,3,device=dev);a=R(n,-3.1,3.1);t[:,0,0]=z*a.cos();t[:,0,1]=-z*a.sin();t[:,1,0]=z*a.sin();t[:,1,1]=z*a.cos();t[:,:,2]=(torch.rand(n,2,device=dev)*2-1)*(1-z)[:,None]*.6
  x=F.grid_sample(b,F.affine_grid(t,(n,3,S,S),align_corners=False),padding_mode='reflection',align_corners=False)
  liso=(torch.rand(n,device=dev)<.35).float()[:,None,None,None];col=torch.rand(n,3,1,1,device=dev)*.4+torch.rand(n,1,1,1,device=dev)*.6;x=x*(1-liso*.88)+col*liso*.88
  x=F.avg_pool2d(x,5,1,2) if random.random()<.3 else x
  # cajas y rectángulos que no son cartas
  for _ in range(2):
    q=caja(R(n,0,1),R(n,0,1),R(n,.2,1.1),R(n,-.5,.5),.12,random.choice([1.4,.9,.45,1.9]));o,m=pinta(B[torch.randint(len(B),(n,),device=dev)],q);m=m*(torch.rand(n,1,1,1,device=dev)<.4);k=torch.rand(n,3,1,1,device=dev);x=x*(1-m)+m*(o*.4+k*.6)
  pag=random.random()<.2;gir=torch.where(torch.rand(n,device=dev)<.82,torch.randn(n,device=dev)*.16,R(n,-1.55,1.55))
  L=[]
  if pag: # página de archivador o cartas sobre la mesa
    f,c=random.choice([(3,3),(2,2),(2,3),(1,2),(2,4)]);h=R(n,.8,1.15)/max(f,c*.72+.2)*.98;sep=R(n,1.02,1.14);cx0,cy0=R(n,.44,.56),R(n,.44,.56);g=gir*.6
    for i in range(f):
      for j in range(c):
        dx=(j-(c-1)/2)*h*63/88*sep;dy=(i-(f-1)/2)*h*sep;q=caja(cx0+dx*g.cos()-dy*g.sin(),cy0+dx*g.sin()+dy*g.cos(),h,g,.03);L.append((q,torch.rand(n,device=dev)<.93))
  else:
    h=torch.where(torch.rand(n,device=dev)<.85,R(n,.3,.95),R(n,.95,1.15));L=[(caja(R(n,.25,.75),R(n,.25,.75),h,gir,.07),torch.rand(n,device=dev)<.93)]
    # mano por detrás
    q0=L[0][0];cc=q0.mean(1);k=(torch.rand(n,device=dev)<.6).float();co=piel[torch.randint(5,(n,),device=dev)]*R(n,.7,1.15)[:,None]
    x=capsula(x,cc+torch.stack([R(n,.0,.25),R(n,.1,.4)],1)*h[:,None],cc+torch.stack([R(n,.3,1),R(n,.6,1.6)],1)*h[:,None],k,h*R(n,.3,.5),co)
    for l in (0,1):
      for _ in range(3):
        yy=q0[:,0+l]*(1-(u:=R(n,.0,1))[:,None])+q0[:,3-l]*u[:,None];dr=(1 if l else -1);x=capsula(x,yy-dr*.03,yy+torch.stack([R(n,.05,.2)*dr,R(n,-.05,.12)],1)*h[:,None],k*(torch.rand(n,device=dev)<.6),h*R(n,.045,.09),co)
    # otra carta justo debajo
    ot=pinta(C[torch.randint(len(C),(n,),device=dev)],q0+(torch.rand(n,1,2,device=dev)-.5)*.05);m=ot[1]*(torch.rand(n,1,1,1,device=dev)<.3);x=x*(1-m)+m*ot[0]
  for q,on in L:
    fu=(torch.rand(n,device=dev)<.3);c=q.mean(1,keepdim=True);o,m=pinta(C[:1].expand(n,-1,-1,-1),c+(q-c)*(1+R(n,.03,.09)[:,None,None]));m=m*(on&fu)[:,None,None,None].float()*R(n,.2,1)[:,None,None,None];x=x*(1-m)+m*torch.rand(n,3,1,1,device=dev)
    o,m=pinta(C[torch.randint(len(C),(n,),device=dev)],q);m=m*on[:,None,None,None].float();x=x*(1-m)+m*o
  if not pag: # dedos por delante
    q0=L[0][0];k=(torch.rand(n,device=dev)<.5).float();lado=random.choice([0,1,2]);u=R(n,.05,.95)[:,None]
    a,b=[(q0[:,0],q0[:,3]),(q0[:,1],q0[:,2]),(q0[:,3],q0[:,2])][lado];p=a*(1-u)+b*u;cen=q0.mean(1);x=capsula(x,p+(cen-p)*R(n,.0,.35)[:,None],p+(p-cen)*1.4,k,h*R(n,.05,.1),co)
  # brillos
  br=(torch.rand(n,device=dev)<.35).float();p=torch.rand(n,2,device=dev);d=((gx/S-p[:,0,None,None])**2/R(n,.002,.05)[:,None,None]+(gy/S-p[:,1,None,None])**2/R(n,.002,.05)[:,None,None]);x=x+(torch.exp(-d)*br[:,None,None]*R(n,.2,.9)[:,None,None])[:,None]
  return x,L
def camara(x): # luz, color, desenfoque, ruido
  n=len(x);x=x.clamp(0,1)**R(n,.6,1.7)[:,None,None,None]*(R(n,.45,1.25)[:,None,None,None])*(1+(torch.rand(n,3,1,1,device=dev)-.5)*.3);m=x.mean((2,3),keepdim=True);x=(x-m)*R(n,.65,1.25)[:,None,None,None]+m
  u=random.random()
  if u<.25:x=F.avg_pool2d(x,3,1,1)
  elif u<.35:x=F.avg_pool2d(x,(1,7),1,(0,3))
  elif u<.45:x=F.avg_pool2d(x,(7,1),1,(3,0))
  return (x+torch.randn_like(x)*R(n,0,.05)[:,None,None,None]).clamp(0,1)
def encaja(I,q,h2=None,aum=False): # foto 180x320 en un cuadrado 160 con relleno gris; en entrenamiento, además girada y recortada
  n=len(I);t=torch.zeros(n,2,3,device=dev);z=R(n,.62,1.1) if aum else torch.ones(n,device=dev);a=R(n,-.3,.3) if aum else torch.zeros(n,device=dev);e=torch.sign(torch.rand(n,device=dev)-.5) if False else torch.ones(n,device=dev)
  asp=320/180;c,s=a.cos(),a.sin() # salida cuadrada -> foto (unidades: alto)
  cx=(R(n,-.18,.18)*(1.15-z) if aum else 0*z);cy=(R(n,-.4,.4)*(1.15-z) if aum else 0*z)
  t[:,0,0]=z*c*asp;t[:,0,1]=-z*s*asp;t[:,1,0]=z*s;t[:,1,1]=z*c;t[:,0,2]=cx*2*asp;t[:,1,2]=cy*2
  g=F.affine_grid(t,(n,3,S,S),align_corners=False);x=F.grid_sample(I,g,align_corners=False,padding_mode='zeros');m=F.grid_sample(torch.ones_like(I[:,:1]),g,align_corners=False);x=x+(1-m)*.5
  p=torch.stack([(q[...,0]*2-1)-t[:,0,2,None],(q[...,1]*2-1)-t[:,1,2,None]],-1);inv=torch.linalg.inv(t[:,:,:2]);return x,(torch.einsum('nij,nkj->nki',inv,p)+1)/2
class Red(nn.Module):
  def __init__(s):
    super().__init__();c=lambda a,b,st=1,d=1:nn.Sequential(nn.Conv2d(a,b,3,st,d,d,bias=False),nn.BatchNorm2d(b),nn.ReLU())
    s.a=nn.Sequential(c(3,16,2),c(16,32,2),c(32,48,2),c(48,48));s.b=nn.Sequential(c(48,64,2),c(64,64),c(64,64,1,2),c(64,48));s.c=c(48,48);s.d=nn.Conv2d(48,9,1)
  def forward(s,x):
    a=s.a(x-.5);b=s.b(a);return s.d(s.c(a+F.interpolate(b,scale_factor=2,mode='nearest')))
G=S//8;cy_,cx_=torch.meshgrid((torch.arange(G,device=dev)+.5)/G,(torch.arange(G,device=dev)+.5)/G,indexing='ij')
def objetivo(L,n):
  H=torch.zeros(n,G,G,device=dev);O=torch.zeros(n,8,G,G,device=dev);W=torch.zeros(n,G,G,device=dev)
  for q,on in L:
    c=q.mean(1);h=((q[:,3]-q[:,0]).norm(dim=1)+(q[:,2]-q[:,1]).norm(dim=1))/2;dentro=(c>0).all(1)&(c<1).all(1)&(((q>-.06)&(q<1.06)).all(-1).sum(1)>=3)
    d2=(cx_-c[:,0,None,None])**2+(cy_-c[:,1,None,None])**2;sg=(h*.07).clamp(min=.022);g=torch.exp(-d2/(2*sg[:,None,None]**2));ce=(d2==d2.flatten(1).min(1)[0][:,None,None]);g=torch.where(ce,torch.ones_like(g),g)*(on&dentro)[:,None,None]
    mas=g>H;H=torch.maximum(H,g);of=(q.reshape(n,8)[:,:,None,None]-torch.stack([cx_,cy_]*4)[None]);O=torch.where(mas[:,None],of,O);W=torch.where(mas,(g>.3).float()*g,W)
  return H,O,W
def orden(q): # la primera esquina, la de arriba según el lado largo
  e=(q[:,3]-q[:,0]);v=e[:,1]<0;return torch.where(v[:,None,None],q[:,[2,3,0,1]],q)
def valida(red,I,q):
  red.eval()
  with torch.no_grad():x,qq=encaja(I,q);o=red(x);p=o[:,0].flatten(1);v,i=p.max(1);of=o[:,1:].flatten(2)[torch.arange(len(x)),:,i];c=torch.stack([cx_.flatten()[i],cy_.flatten()[i]]*4,1);pr=(of+c).view(-1,4,2);h=(qq[:,3]-qq[:,0]).norm(dim=1);e=(pr-qq).norm(dim=-1).mean(1)/h
  red.train();return e,torch.sigmoid(v)
if __name__=='__main__':
  red=Red().to(dev);red.train();op=torch.optim.AdamW(red.parameters(),3e-3,weight_decay=1e-4);t0=time.time();it=0;hucha=[];print('pesos',sum(p.numel() for p in red.parameters()),flush=True)
  while (tt:=(time.time()-t0)/60/mins)<1:
    for g in op.param_groups:g['lr']=3e-3*(min(1,it/200))*(.02+.98*.5*(1+math.cos(math.pi*tt)))
    n=96
    if it%4==0 or len(hucha)<8:
      x,L=sintetica(n);L=[(orden(q),on) for q,on in L];hucha.append(((x.clamp(0,1)*255).byte(),*objetivo(L,n)));hucha[:]=hucha[-60:]
    k=torch.randint(n,(len(hucha),n),device=dev);j=random.choices(range(len(hucha)),k=4);x=camara(torch.cat([hucha[a][0][k[a][:24]] for a in j]).float()/255);H,O,W=[torch.cat([hucha[a][z][k[a][:24]] for a in j]) for z in (1,2,3)]
    i=torch.randint(len(It),(32,),device=dev);xr,qr=encaja(It[i],Qt[i],aum=True);xr=camara(xr*.0+xr);Hr,Or,Wr=objetivo([(orden(qr),torch.ones(32,dtype=torch.bool,device=dev))],32)
    x=torch.cat([x,xr]);H=torch.cat([H,Hr]);O=torch.cat([O,Or]);W=torch.cat([W,Wr])
    o=red(x);p=torch.sigmoid(o[:,0]).clamp(1e-5,1-1e-5);pos=(H>=.999).float();lh=-(pos*(1-p)**2*p.log()+(1-pos)*(1-H)**4*p**2*(1-p).log()).sum()/pos.sum().clamp(min=1);lo=((o[:,1:]-O).abs().sum(1)*W).sum()/W.sum()
    op.zero_grad();(lh+lo*4).backward();nn.utils.clip_grad_norm_(red.parameters(),5);op.step();it+=1
    if it%1000==0:
      e,c=valida(red,Iv,Qv);print(it,f'{(time.time()-t0)/60:.1f}min calor {lh.item():.2f} esq {lo.item():.3f} | PRUEBA error mediano {e.median():.3f} <5%: {(e<.05).float().mean()*100:.0f}% <10%: {(e<.1).float().mean()*100:.0f}% conf {c.median():.2f}',flush=True);torch.save(red.state_dict(),'red.pt')
  e,c=valida(red,Iv,Qv);print('FIN',it,f'<5%: {(e<.05).float().mean()*100:.1f}% <10%: {(e<.1).float().mean()*100:.1f}%');torch.save(red.state_dict(),'red.pt')
  x,L=sintetica(8);Image.fromarray((torch.cat([torch.cat(list(camara(x)),2)],1).permute(1,2,0).cpu().numpy()*255).astype('uint8')).save('s1.png')
  x,_=encaja(It[:8],Qt[:8],aum=True);Image.fromarray((torch.cat(list(camara(x)),2).permute(1,2,0).cpu().numpy()*255).astype('uint8')).save('s2.png')
