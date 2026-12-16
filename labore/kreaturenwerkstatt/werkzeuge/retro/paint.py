import os,sys,numpy as np,xatlas
sys.path.insert(0,os.path.abspath('../wolf'))
from farbe import zeichne
rng=np.random.default_rng(433)
ps=int(sys.argv[1])
os.chdir('PS'+str(ps))
def paint(name,size):
 Q=np.fromfile(name+'.geo','<f4').reshape(-1,6)
 V=Q[:,:3].copy();N=Q[:,3:].copy()
 I=np.fromfile(name+'.idx','<u4').reshape(-1,3)
 S=V[I];norm=np.cross(S[:,1]-S[:,0],S[:,2]-S[:,0]);norm/=np.linalg.norm(norm,axis=1)[:,None].clip(1e-8)
 sm=np.zeros_like(V)
 for k in range(3):np.add.at(sm,I[:,k],norm)
 sm/=np.linalg.norm(sm,axis=1)[:,None].clip(1e-8)
 w=.73 if ps==1 else .27
 N=N*(1-w)+sm*w;N/=np.linalg.norm(N,axis=1)[:,None].clip(1e-8)
 # Lokale Abschattung in Normalenrichtung
 ao=np.zeros(len(V))
 for i in range(0,len(V),128):
  dv=V[None]-V[i:i+128,None]
  dist=np.linalg.norm(dv,axis=-1).clip(.0001)
  t=np.maximum(0,(dv*N[i:i+128,None]).sum(-1)/dist-.035)
  ao[i:i+128]=np.max(t*np.exp(-dist/(.5 if name=='Body' else .17)),axis=1)*.52
 atlas=xatlas.Atlas();atlas.add_mesh(V,I,N)
 pack=xatlas.PackOptions();pack.resolution=size;pack.padding=3 if ps==1 else 5;pack.bilinear=True
 atlas.generate(pack_options=pack);idx,I,uv=atlas[0]
 zeichne(name,size,V,N,I,ao,atlas,idx,uv,rng,ps)
for name,s in dict(Body=(256,512),Mask=(128,256),Jaw=(64,128),Ear=(64,128),Tail=(64,128),Nose=(32,64)).items():paint(name,s[ps-1])
