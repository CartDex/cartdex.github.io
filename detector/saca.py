# red.pt -> red.bin: capas en orden, pesos int8 por canal de salida (escala f32) + sesgo f32, y un caso de prueba
import torch,json,struct,sys,numpy as np
sys.path.insert(0,'.');sys.argv=['x','1']
import torch.nn as nn
src=open('entrena.py',encoding='utf8').read();ns={'nn':nn,'torch':torch,'F':torch.nn.functional};a=src.index('class Red');b=src.index('\nG=S//8');exec(src[a:b],ns)
red=ns['Red']();red.load_state_dict(torch.load('red.pt',map_location='cpu'));red.eval();out=b''
def mete(c,bn):
  global out
  w=c.weight.detach().clone();bi=c.bias.detach().clone() if c.bias is not None else torch.zeros(w.shape[0])
  if bn is not None:
    g=bn.weight.detach()/torch.sqrt(bn.running_var+bn.eps);w=w*g.view(-1,1,1,1);bi=(bi-bn.running_mean)*g+bn.bias.detach()
  co,ci,k,_=w.shape;p=(4-co%4)%4;w=torch.cat([w,torch.zeros(p,ci,k,k)]);bi=torch.cat([bi,torch.zeros(p)]);co+=p
  e=w.abs().amax((1,2,3)).clamp(min=1e-9)/127;q=torch.round(w/e.view(-1,1,1,1)).to(torch.int8);out+=struct.pack('<6i',ci,co,k,c.stride[0],c.dilation[0],int(bn is not None))+e.numpy().astype('<f4').tobytes()+bi.numpy().astype('<f4').tobytes()+q.permute(2,3,1,0).contiguous().numpy().tobytes();out+=b'\0'*(-len(out)%4)
  c.weight.data=(q[:co-p]*e[:co-p].view(-1,1,1,1)).float() if bn is None else c.weight.data
for s in list(red.a)+list(red.b)+[red.c]:mete(s[0],s[1])
mete(red.d,None);open('red.bin','wb').write(out);print('red.bin',len(out))
x=torch.rand(1,3,160,160,generator=torch.Generator().manual_seed(1));y=red(x).detach()[0].permute(1,2,0).numpy()
open('caso.bin','wb').write((x[0].permute(1,2,0).numpy().astype('<f4').tobytes())+y.astype('<f4').tobytes())
