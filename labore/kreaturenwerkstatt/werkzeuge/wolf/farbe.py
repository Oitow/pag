import numpy as np
from scipy.ndimage import map_coordinates,distance_transform_edt
from PIL import Image

clip=lambda a:np.clip(a,0,1)

# Oberfläche, abgespeicherte Teilnetze und Texturen für alle drei Auflösungen.
def zeichne(name,size,V,N,I,ao,atlas,idx,uv,rng,ps=0):
 print('paint',name,len(idx),len(I),atlas.width,flush=True)
 np.hstack([V[idx],N[idx],uv]).astype('<f4').tofile(name+'.v')
 I.astype('<u4').tofile(name+'.i')
 A=np.column_stack([V[idx],N[idx],ao[idx]])
 sheet=np.zeros((size,size,7),'f')
 for tri in I:
  t=uv[tri]*size-.5
  l,r=np.maximum(0,np.floor(t.min(axis=0)).astype(int)),np.minimum(size-1,np.ceil(t.max(axis=0)).astype(int))
  ys,xs=np.mgrid[l[1]:r[1]+1,l[0]:r[0]+1]
  mat=np.column_stack([t,[1]*3])
  if abs(np.linalg.det(mat))<1e-7:continue
  b=np.stack([xs,ys,np.ones_like(xs)],-1)@np.linalg.inv(mat)
  mask=b.min(axis=-1)>-1e-5
  sheet[ys[mask],xs[mask]]=b[mask]@A[tri]
 mask=np.sum(abs(sheet[:,:,3:6]),-1)>.1
 x,y,z,nx,ny,nz,ao=sheet[mask].T
 R=rng.normal(size=(96,96,96)).astype('f')
 def noise(f,stretch=1):
  return map_coordinates(R,[x*f,y*f*stretch,z*f],order=1,mode='grid-wrap')
 X=abs(x)
 def soft(a,b,u):
  t=clip((u-a)/(b-a))
  return t*t*(3-2*t)
 def patch(x0,y0,z0,w,h,d):return np.exp(-((X-x0)/w)**2-((y-y0)/h)**2-((z-z0)/d)**2)
 def tone(a,b,t):return np.array(a)+(np.array(b)-np.array(a))*clip(t)[:,None]
 m=noise(2.4);mid=noise(7);fine=noise(86);dust=noise(156)
 # Gerichtete Deckhaare
 if name=='Mask':
  flow=soft(.13,.72,X)*soft(1.7,.87,z)
  xx=X+.75*(y-8.14)*flow
  zz=z-(y-8.14)*.69*flow
  u=xx+.045*m+.01*mid;v=y*.32-z*.38;w=zz*.76+.024*m
 elif name=='Tail':
  u=x+y*.37;v=z-.55*y;w=y*.15
 else:
  u=X+(.091*np.sin(3*y)+.19*(y-6.46))*soft(.79,1.59,X)*soft(3.21,6.17,y)
  w=z-.23*y*np.cos(1.85*y)*.14;v=y*.18
 def fiber(f):
  return map_coordinates(R,[(u+.009*m)*f,v*f,(w+.008*mid)*f],order=1,mode='grid-wrap')
 a,b,c=fiber(14),fiber(42),fiber(91)
 texture=.052*m+.059*mid+.11*a+.136*b+.139*c+.061*fine+.07*dust
 if ps==2:texture=.05*m+.067*mid+.118*a+.084*b+.057*c+.013*fine+.01*dust
 if ps==1:texture=.025*m+.048*mid+.069*a+.03*b
 uneven=.051*m+.029*mid+.038*a+.036*b+.022*c
 if not ps and name in ('Tail','Ear'):
  texture=.07*m+.075*mid+.139*a+.145*b+.147*c+.061*fine+.07*dust
  uneven=.064*m+.034*mid+.038*a+.036*b+.022*c
 if name=='Body':
  back=soft(.36,-.59,z)
  silver=.15+.19*ny+.15*soft(4,6.5,y)+.12*soft(1,2.1,X)-.245*back
  silver-=.42*patch(.11,6.83,-.46,.6,1.21,.7)+.17*patch(1.77,5.08,.04,.57,.65,.52)
  silver+=.26*patch(1.63,6.85,.22,.52,.56,.52)+.23*patch(.91,2.47,.53,.44,1,.6)
  silver+=.3*patch(1.92,4.76,.48,.41,.69,.34)-.37*soft(4.36,3.8,y)*soft(1.22,1.86,X)
  chest=soft(.19,.62,z)*soft(.96,.57,X-.17*np.cos((y-6.28)*3)+uneven*1.7)*soft(4.26,6.26,y-X*.38+uneven)
  chest+=.51*patch(0,5.03,.47,.54,.88,.367)+.34*patch(.45,3.36,.18,.38,.8,.67)
  warm=.67*patch(.96,1.05,.05,.79,1.12,.91)+.48*patch(1.84,4.37,.35,.34,.54,.56)+.37*patch(.65,5.5,.57,.88,.77,.34)
  silver-=.2*soft(.43,.11,y)
  ao+=.34*soft(.47,.02,y)+.27*patch(0,7.36,.798,.73,.47,.56)
 elif name=='Mask':
  arc=8.126+.24*(X-.365)
  orbit=np.exp(-((X-.406)/.238)**2-((y-arc)/.159)**2-((z-1.397)/.322)**2)
  silver=.22+.22*ny+.19*soft(.27,.75,X)-.29*soft(.36,.085,X+.6*uneven)*soft(7.99,8.66,y)
  silver-=.35*orbit+.25*patch(.14,8.064,1.773,.36,.19,.53)
  silver+=.4*patch(.39,8.309,1.35,.174,.095,.17)+.27*patch(.18,8.486,1.22,.121,.22,.18)
  lower=7.763+.315*X+.078*np.cos((X-.3)*7)-.25*(z-1.413)
  chest=soft(lower+.097,lower-.046,y-.79*uneven)*soft(.52,.92,z)+.53*patch(.31,7.79,1.854,.207,.185,.286)
  chest+=.82*patch(.623,7.91,1.008,.247,.25,.446)
  chest*=1-soft(.11,.595,orbit)
  warm=.69*patch(.439,8.147,1.285,.23,.265,.187)+.52*patch(.639,7.917,.935,.21,.277,.413)
  warm+=.38*patch(.234,7.915,1.815,.32,.187,.417)
  ao+=orbit*.79+.29*soft(2,2.19,z)+.4*soft(7.712,7.6,y)*soft(1.43,1.76,z)
 elif name=='Tail':
  silver=.38+.21*ny-.43*soft(-.94,-1.85,z)+.21*soft(.37,.1,X)
  chest=.69*soft(.25,.68,nz)*soft(1.63,2.43,y);warm=(.36 if ps else .45)*soft(1.3,1.9,y)
 elif name=='Jaw':
  silver=.22;chest=soft(.85,1.83,z)*.89;warm=.35*soft(.42,.12,X);ao+=.56*soft(7.48,7.637,y)
 elif name=='Ear':
  silver=.3+.14*ny-.36*soft(9.02,9.34,y)
  chest=.62*soft(.5,.71,z)*soft(9.223,8.66,y);warm=.23*soft(.36,.8,z)
 if name!='Nose':
  silver=clip(silver+uneven*1.15)
  col=tone([32,34,37],[148,149,143],silver)
  col=tone(col,[154,121,90],warm*.79)
  col=tone(col,[207,193,166],chest*(.93+uneven*.92))
  if name=='Mask':
   col=tone(col,[22,20,19],soft(.25,.75,orbit)*.99)
   col=tone(col,[32,28,29],soft(7.694,7.635,y-.04*uneven)*soft(1.28,1.74,z))
   texture*=.93-.54*soft(1.45,2.16,z)
  if name=='Ear':
   inner=soft(.54,.9,nz)*soft(.63,.73,z)
   col=tone(col,[56,41,38],inner)
  if name=='Body':
   col=tone(col,[37,32,31],soft(.46,.19,y)*.68)
 else:
  col=tone([18,17,18],[49,45,43],.24+ny*.53+.21*mid)
  texture=.21*dust+.13*fine+.056*mid
 col*=np.maximum(.17,1+texture-ao*.92)[:,None]
 if ps and name=='Nose':
  hole=((X-.168)/.066)**2+((y-7.906-.27*(X-.168))/.038)**2
  col=tone(col,[5,4,5],soft(1.7,.74,hole)*soft(2.206,2.273,z))
 if ps and name=='Mask':
  for j in range(3):
   for k in range(3):
    dot=((X-.321)/.028)**2+((y-7.748-.029*j-.009*(k%2))/.012)**2+((z-1.833-.073*k)/.018)**2
    col=tone(col,[47,36,32],soft(2,.17,dot))
 if ps==1:
  col=np.round((col*1.07-3.)/8.2)*8.2
 img=np.zeros((size,size,3),'uint8');img[mask]=np.clip(col,0,255)
 ij=distance_transform_edt(~mask,return_distances=False,return_indices=True)
 img=img[tuple(ij)]
 Image.fromarray(img).save(name+'.png')
 print(name,'done',flush=True)
