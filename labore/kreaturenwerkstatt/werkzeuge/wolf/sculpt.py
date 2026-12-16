import numpy as np, trimesh, xatlas, fast_simplification as fs,sys
from scipy.ndimage import map_coordinates, gaussian_filter
from skimage.measure import marching_cubes
from farbe import zeichne
rng=np.random.default_rng(433)
clip=lambda a:np.clip(a,0,1)
def start(origin,end,step):
 global base,h,F
 h=step;base=np.array(origin)
 F=np.full(tuple(np.ceil((np.array(end)-base)/h).astype(int)),3,dtype=np.float32)
def ball(center,r,k=.14,rot=0,pitch=0,sub=False):
 R=np.array(r);c=np.array(center);a,b=np.cos(rot),np.sin(rot);d,e=np.cos(pitch),np.sin(pitch)
 M=np.array([[a,-b,0],[b*d,a*d,-e],[b*e,e*a,d]])
 w=np.linalg.norm(M*R,axis=1)*(1+k/min(r))+.08
 lo=np.maximum(0,((c-w-base)/h).astype(int));hi=np.minimum(F.shape,((c+w-base)/h).astype(int)+2)
 S=tuple(slice(i,j) for i,j in zip(lo,hi))
 X,Y,Z=[((np.arange(i,j,dtype='f')*h+o-m).reshape([1]*ax+[-1]+[1]*(2-ax))).astype('f') for ax,(i,j,o,m) in enumerate(zip(lo,hi,base,c))]
 y=d*Y+e*Z;z=-e*Y+d*Z
 g=(np.sqrt(((a*X+b*y)/r[0])**2+((-b*X+a*y)/r[1])**2+(z/r[2])**2)-1)*min(r)
 f=F[S]; u=-f if sub else f
 out=np.minimum(u,g)-.25/k*np.maximum(k-abs(u-g),0)**2
 F[S]=-out if sub else out
def finish(name,faces,size):
 print('mesh',name,flush=True)
 V,I,_,_=marching_cubes(F,0,gradient_direction='ascent')
 V,I=fs.simplify(V*h+base,I,target_count=faces,agg=5)
 m=trimesh.Trimesh(V,I,process=False)
 if m.volume<0:m.invert()
 trimesh.smoothing.filter_taubin(m,iterations=3)
 V=np.array(m.vertices,dtype='f');N=m.vertex_normals.copy().astype('f')
 ao=0
 for rad,p in [(.085,.56),(.24,.59),(.53,.44)]:
  field=gaussian_filter((F<0).astype('f'),rad/h,mode='constant',truncate=2.1)
  ao+=p*np.maximum(0,map_coordinates(field,((V+.48*rad*N-base)/h).T,order=1)-.14)
 atlas=xatlas.Atlas();atlas.add_mesh(V,m.faces.astype('uint32'),N)
 pack=xatlas.PackOptions();pack.resolution=size;pack.padding=6;pack.bilinear=True
 atlas.generate(pack_options=pack);idx,I,uv=atlas[0]
 zeichne(name,size,V,N,I,ao,atlas,idx,uv,rng)
def shape(fn,blend=.032):
 x,y,z=[(np.arange(n,dtype='f')*h+b).reshape([1]*i+[-1]+[1]*(2-i)) for i,(b,n) in enumerate(zip(base,F.shape))]
 g=fn(x,y,z)
 F[:]=np.maximum(F,g)+.25/blend*np.maximum(blend-abs(F-g),0)**2
if 'body' in sys.argv:
 start([-2.85,-.16,-1.47],[2.85,8.25,1.64],.031)
 ball([0,3.966,-.137],[.832,.79,.636],.23)
 ball([0,4.814,-.105],[.803,1.06,.608],.22,pitch=.105)
 ball([0,5.918,.005],[1.105,1.33,.751],.22,pitch=.07)
 ball([0,6.57,-.095],[1.347,.848,.765],.22)
 ball([0,7.176,.081],[.79,.842,.805],.308,pitch=.46)
 ball([0,7.542,.404],[.684,.57,.689],.223,pitch=.37)
 for s in [-1,1]:
  def B(a,b,c,i,j,l,k=.107,u=0,v=0):ball([s*a,b,c],[i,j,l],k,s*u,v)
  # Schulterblatt, Nacken, Brust und seitliche Bauchmuskeln
  B(.66,6.971,-.164,.932,.437,.636,.223,-.394,.117)
  B(.626,6.389,.495,.697,.483,.435,.115,.129,.091)
  B(.817,6.325,-.455,.565,.896,.396,.177,-.349)
  B(.834,5.844,-.175,.305,.921,.545,.156,-.394)
  for i in range(3):B(.257,5.769-i*.41,.506-i*.061,.312,.266,.221,.106,.019,.14)
  B(.651,5.057,.143,.247,.738,.321,.134,-.16,.145)
  B(.499,3.973,-.375,.505,.588,.491,.16)
  # Gebeugte Beine und lange Sprunggelenke
  d=s*.177
  B(.721,3.348,.013+d*.67,.502,1.032,.603,.192,.172,-.335)
  B(.863,3.213,.356+d*.82,.369,.799,.38,.111,.154,-.355)
  B(.683,2.955,.399+d,.287,.549,.311,.119,.306,-.224)
  B(.92,2.588,.389+d,.37,.398,.394,.122)
  B(.922,2.128,.06+d,.326,.771,.364,.105,.038,.631)
  B(.942,2.116,-.081+d,.31,.635,.37,.119,.044,.664)
  B(.969,1.54,-.411+d,.251,.384,.26,.081,.035,.28)
  B(.998,.972,-.204+d,.211,.711,.218,.088,.068,-.378)
  B(1.05,.483,.011+d,.281,.34,.336,.082)
  B(1.054,.256,.215+d,.406,.254,.457,.072)
  for n in range(4):
   f=n-1.5
   B(1.072+.209*f,.191-.012*abs(f),.656-.119*abs(f)+d-.024*f,.133,.204-.019*abs(f),.239,.031,.03*f,.19)
  # Entspannter Arm mit leicht gekrümmten Fingern
  B(1.388,6.658,.002,.593,.621,.669,.167,.234)
  B(1.667,6.076,-.086,.452,.807,.454,.131,.316,.171)
  B(1.728,5.957,.188,.31,.624,.353,.097,.264,.204)
  B(1.667,6.043,-.351,.377,.634,.325,.135,.356,.255)
  B(1.913,5.301,-.222,.335,.384,.355,.107)
  B(2.014,4.92,-.034,.414,.698,.432,.101,.164,-.424)
  B(2.068,4.471,.188,.287,.693,.303,.098,.064,-.464)
  B(2.101,3.958,.427,.233,.318,.259,.093,.076,-.375)
  B(2.087,3.622,.535,.267,.438,.375,.069,-.125,-.284)
  for j in range(4):
   f=j-1.5
   x=2.118-.038*abs(f)-.04*f;z=.56+.197*f
   y=3.261+.052*abs(f)-.036*f
   B(x,y,z,.111,.33-.029*abs(f),.112,.032,-.254,-.086+.151*f)
   B(x-.108,y-.236,z+.035,.103,.188,.098,.032,-.704,-.17)
  B(1.904,3.606,.834,.162,.26,.161,.046,-.55,-.49)
  B(1.79,3.428,.921,.102,.22,.112,.045,-.166,-.324)
 shape(lambda x,y,z:.003-y)
 finish('Body',26800,2048)
if 'head' in sys.argv:
 start([-.982,7.208,-.139],[.982,8.97,2.44],.0145)
 ball([0,8.102,.69],[.69,.67,.794])
 ball([0,7.912,1.083],[.565,.444,.586],.144)
 ball([0,7.913,1.49],[.376,.346,.615],.123,pitch=.192)
 ball([0,7.81,1.863],[.333,.245,.391],.092,pitch=.067)
 for s in [-1,1]:
  ball([s*.444,7.94,.885],[.298,.408,.507],.103,.274*s,.076)
  ball([s*.536,8.037,.973],[.197,.157,.376],.085,.296*s)
  ball([s*.359,8.239,1.272],[.283,.124,.181],.118,.29*s)
  ball([s*.136,7.766,1.932],[.233,.173,.307],.053)
  ball([s*.413,8.116,1.438],[.203,.104,.129],.032,.27*s,sub=True)
 shape(lambda x,y,z:7.611+.059*np.exp(-((z-1.22)/.205)**2)+.036*np.exp(-((z-2.2)/.177)**2)-y-6*np.maximum(1.17-z,0)**2)
 finish('Mask',9200,1024)
 start([-.63,7.16,.6],[.63,7.932,2.418],.015)
 ball([0,7.542,1.26],[.43,.234,.532])
 ball([0,7.514,1.766],[.296,.132,.464],.116)
 ball([0,7.548,2.023],[.277,.124,.205],.072)
 shape(lambda x,y,z:y-7.594-.06*np.exp(-((z-1.22)/.205)**2)-.041*np.exp(-((z-2.2)/.177)**2))
 finish('Jaw',2444,512)
 start([-.46,7.598,1.846],[.46,8.281,2.542],.008)
 ball([0,7.911,2.176],[.298,.179,.157],.058)
 ball([0,7.817,2.211],[.194,.114,.136],.067)
 for s in [-1,1]:
  ball([s*.169,7.904,2.304],[.084,.057,.061],.016,.375*s,sub=True)
  ball([s*.241,7.923,2.272],[.061,.014,.038],.006,-.29*s,sub=True)
 ball([0,7.773,2.349],[.011,.146,.029],.006,sub=True)
 finish('Nose',2160,256)
if 'extra' in sys.argv:
 start([.033,8.097,-.08],[1.127,9.659,1.119],.0125)
 ball([.533,8.625,.525],[.329,.448,.238],.089,-.373,-.201)
 ball([.652,8.912,.452],[.228,.455,.154],.101,-.247,-.313)
 ball([.749,9.167,.371],[.116,.294,.102],.071,-.22,-.299)
 ball([.634,8.908,.659],[.195,.402,.211],.046,-.317,-.292,True)
 finish('Ear',2380,512)
 start([-.8,.36,-2.631],[1.607,4.62,-.269],.023)
 for i in range(13):
  t=i/12
  r=.239+.177*np.sin(t*np.pi)**.8-.17*t**9
  ball([.92*t**1.8,4.1-3.013*t,-.595-1.629*np.sin(t*1.612)],[r,r*1.64,r],.117,pitch=.55*(1-t))
 finish('Tail',3044,512)
