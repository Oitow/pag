import * as T from './vendor/three.js'
export const {sin,cos,PI,abs,max,min}=Math, tau=2*PI,V=(...a)=>new T.Vector3(...a)
let seed=317; export function rand(){seed=seed*16807%2147483647;return seed/2147483647}
export function node(p,x=0,y=0,z=0){let a=new T.Group();a.position.set(x,y,z);p.add(a);return a}
const tex=new Uint8Array(128*128*4)
for(let i=0;i<tex.length;i+=4){tex[i]=tex[i+1]=tex[i+2]=rand()*255;tex[i+3]=255}
const noise=new T.DataTexture(tex,128,128);noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true
const mat=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.89,side:T.DoubleSide})
mat.onBeforeCompile=s=>{
 s.uniforms.grain={value:noise}
 s.vertexShader='varying vec3 vLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLocal=position;')
 s.fragmentShader='varying vec3 vLocal; uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 tile=(vLocal.xy+vec2(.74,-.49)*vLocal.z);
 float grit=texture2D(grain,tile*.21).r*.45+texture2D(grain,tile*.06).r*.36+texture2D(grain,tile*.73).r*.19;
 diffuseColor.rgb*=.57+floor(grit*6.)*.168;`).replace('#include <opaque_fragment>',`float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
 outgoingLight+=vec3(.195,.126,.069)*edge;
 #include <opaque_fragment>`)
}
const fire=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const batches=new Map(),tmp=new T.Color()
function tri(p,a,b,c,col,k=1){
 const glow=col<0;let sets=batches.get(p);if(!sets){sets=[[],[]];batches.set(p,sets)}
 const ar=sets[+glow];tmp.setHex(abs(col)).multiplyScalar(k)
 for(let q of [a,b,c])ar.push(q[0],q[1],q[2],tmp.r,tmp.g,tmp.b)
}
// Use local surface coordinates so the worn finish stays fixed to each piece.
const weathered=mat.clone()
weathered.roughness=.69
weathered.customProgramCacheKey=()=>'weathered'
weathered.onBeforeCompile=s=>{
 mat.onBeforeCompile(s)
 s.fragmentShader=s.fragmentShader.replace('diffuseColor.rgb*=.57+floor(grit*6.)*.168;',`
 float rust=texture2D(grain,tile*.043).r*.52+texture2D(grain,tile*.283).r*.48;
 float cuts=texture2D(grain,vec2(tile.x*1.83+tile.y*.41,tile.y*.148)).r;
 diffuseColor.rgb*=.46+floor(grit*8.)*.148;
 diffuseColor.rgb*=mix(vec3(.48,.39,.33),vec3(1.),smoothstep(.15,.43,rust));
 diffuseColor.rgb+=step(.963,cuts)*vec3(.039,.032,.024)*step(.38,grit);
 `).replace('vec3(.195,.126,.069)*edge','vec3(.056,.067,.067)*edge')
}
export function finish(actor=true){
 for(let [p,sets] of batches)sets.forEach((ar,i)=>{
 if(!ar.length)return
 let g=new T.BufferGeometry(),buf=new T.InterleavedBuffer(new Float32Array(ar),6)
 g.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));g.setAttribute('color',new T.InterleavedBufferAttribute(buf,3,3));g.computeVertexNormals()
 let m=new T.Mesh(g,i?fire:actor?weathered:mat);m.castShadow=!i;m.receiveShadow=!i;p.add(m)
 });batches.clear()
}
// Elliptical sections, ordered from bottom to top.
function lathe(p,col,rows,n=8,offset=0){
 let prev
 for(let [y,w,d=w,x=0,z=0] of rows){
 let row=[];for(let i=0;i<n;i++){let q=tau*i/n+offset;row.push([x+w*sin(q),y,z+d*cos(q)])}
 if(prev)for(let i=0;i<n;i++){let j=(i+1)%n,k=col<0?1:.8+rand()*.36
 tri(p,prev[i],prev[j],row[i],col,k);tri(p,row[i],prev[j],row[j],col,k*.97)}
 prev=row
 }}
function gem(p,c,x,y,z,w,h,d=w,n=7){
 lathe(p,c,[[y-h,0,0,x,z],[y-h*.42,w*.85,d*.85,x,z],[y+h*.23,w,d,x,z],[y+h*.73,w*.65,d*.65,x,z],[y+h,0,0,x,z]],n)
}
function rod(p,c,a,b,r,t=r,n=6){
 let A=V(...a),B=V(...b),dir=B.clone().sub(A).normalize(),u=dir.clone().cross(abs(dir.y)>.94?V(0,0,1):V(0,1,0)).normalize(),v=dir.clone().cross(u)
 function pt(P,i,r){let q=tau*i/n;return P.clone().addScaledVector(u,r*cos(q)).addScaledVector(v,r*sin(q)).toArray()}
 for(let i=0;i<n;i++){
 let x=pt(A,i,r),y=pt(A,i+1,r),z=pt(B,i,t),w=pt(B,i+1,t),k=c<0?1:.76+rand()*.44
 tri(p,x,y,z,c,k);tri(p,z,y,w,c,k);if(t)tri(p,z,w,b,c,k);if(r)tri(p,y,x,a,c,k)
 }}
function branch(p,c,pts,n=6){for(let i=1;i<pts.length;i++)rod(p,c,pts[i-1].slice(0,3),pts[i].slice(0,3),pts[i-1][3],pts[i][3],n)}
const gold=0x977952,brass=0x725335,bone=0xbcb19c,ivory=0xd3c5a7,steel=0x50565a,shine=0x959694,black=0x111113,hide=0x37291f,blood=0x571a19,red=0x77221d,coal=0x252326,ember=-0xb41f0c,hot=-0xff7033
const sides=[-1,1]
export function knight(parent){
 let root=node(parent),hip=node(root,0,.92),body=node(hip,0,.08),head=node(body,0,.53),arms=[],legs=[],cape=[]
 gem(hip,black,0,0,0,.218,.2,.153)
 lathe(body,steel,[[-.05,.17,.13],[.13,.185,.135],[.32,.292,.177],[.44,.253,.123],[.5,.11,.08]])
 for(let i=0;i<3;i++)lathe(body,i==0?hide:steel,[[i*.064-.036,.217+i*.009,.161],[i*.064+.031,.192+i*.009,.148]])
 gem(body,gold,0,0,.166,.062,.047,.014,5)
 for(let s of sides){
 rod(body,gold,[0,.15,.152],[s*.222,.409,.116],.012,.025)
 rod(body,shine,[0,.165,.141],[s*.174,.22,.123],.013,.018)
 gem(body,brass,s*.207,.443,.139,.043,.045,.02)
 }
 gem(body,0x423930,0,.316,.172,.051,.081,.017,4)
 for(let s of sides){
  for(let j=0;j<4;j++){
   let x=.038+j*.043
   rod(body,0x727674,[s*x,.182+j*.018,.16-j*.009],[s*x*1.35,.394,.174-j*.012],.005,.014,4)
  }
  for(let j=0;j<6;j++)gem(body,brass,s*(.064+j*.03),.108,.158-j*.011,.009,.009,.01,5)
 }
 rod(body,hide,[-.213,.441,.136],[.126,.077,.156],.038,.033,6)
 rod(body,hide,[.126,.077,.156],[.159,-.037,.126],.033,.035,6)
 for(let j=0;j<5;j++)gem(body,gold,-.136+j*.057,.365-j*.062,.195,.009,.009,.007,4)
 // Narrow ocular slit, pointed bevor and fluted iron brow.
 head.scale.set(.91,1.04,.94)
 lathe(head,0x36393b,[[-.032,.098,.124],[.059,.155,.171],[.2,.144,.16],[.27,.101,.121],[.341,0,0]],10)
 lathe(head,0x15181c,[[.088,.159,.189],[.162,.159,.191]],10)
 lathe(head,steel,[[.144,.173,.213],[.179,.162,.178],[.246,.127,.148],[.308,.061,.084],[.341,0,0]],10)
 lathe(head,0x47494c,[[-.052,.083,.167,0,.031],[.065,.158,.205,0,.016],[.113,.159,.21,0,.006]],10)
 rod(head,shine,[0,-.038,.208],[0,.105,.224],.009,.013,4)
 rod(head,shine,[0,.145,.218],[0,.34,0],.014,.004,4)
 for(let s of sides){
  const pt=(x,y,z)=>[x*s,y,z]
  tri(head,pt(0,.134,.223),pt(.167,.188,.064),pt(.073,.246,.136),0x6a6b69)
  rod(head,shine,pt(0,.134,.223),pt(.161,.16,.069),.008,.005,4)
  for(let n=0;n<4;n++){
    let x=.026+n*.026,z=.226-x*.43
    rod(head,black,pt(x,.026+n*.005,z-.005),pt(x,.093,z),.006,.008,4)
  }
  for(let j=0;j<3;j++)rod(head,0x25272a,pt(.041+j*.03,.177,.18-j*.032),pt(.027+j*.027,.281-j*.019,.071-j*.018),.005,.002,4)
 }
 for(let i=0;i<3;i++)gem(body,i==1?red:blood,0,.421+i*.039,0,.263-i*.034,.062,.197-i*.02,10)
 for(let s of sides){
 let a=node(body,s*.247,.393),el=node(a,0,-.309),hand=node(el,0,-.299)
 arms.push({a,el,hand})
 rod(a,black,[0,0,0],[0,-.32,0],.083,.066)
 for(let i=0;i<3;i++){
 let y=-.153+.068*i
 lathe(a,i==2?steel:0x383c3e,[[y,.154,.166],[y+.073,.128,.145],[y+.135,.037,.051]])
 lathe(a,i==2?gold:shine,[[y,.158,.168],[y+.013,.157,.166]])}
 rod(el,steel,[0,0,0],[0,-.293,0],.093,.055);gem(el,shine,0,0,0,.088,.09,.087)
 rod(el,gold,[0,-.247,0],[0,-.276,0],.068)
 gem(hand,hide,0,-.024,0,.075,.105,.08)
 let thigh=node(hip,s*.12,0),shin=node(thigh,0,-.409),foot=node(shin,0,-.415)
 legs.push({thigh,shin,foot})
 rod(thigh,coal,[0,.045,0],[0,-.418,0],.119,.086)
 rod(thigh,steel,[s*.059,-.07,0],[s*.049,-.31,0],.107,.087)
 gem(shin,steel,0,0,.067,.11,.127,.078)
 rod(shin,0x393e40,[0,0,0],[0,-.396,0],.099,.059)
 rod(shin,shine,[0,-.034,.095],[0,-.356,.057],.024,.012)
 rod(shin,gold,[0,-.28,0],[0,-.299,0],.087)
 gem(foot,hide,0,-.009,.045,.099,.098,.184)
 gem(foot,steel,0,-.025,.132,.096,.065,.114)
 }
 let sword=node(arms[0].hand,0,-.04,0)
 rod(sword,hide,[0,0,-.32],[0,0,.14],.032)
 gem(sword,gold,0,0,-.33,.047,.055,.064)
 rod(sword,gold,[-.184,0,.085],[.184,0,.085],.035)
 for(let s of sides)rod(sword,gold,[s*.166,0,.085],[s*.233,.016,.155],.041,.012)
 function edge(x,z){return [x,0,z]}
 for(let s of sides)for(let f of sides){
 let m=[0,f*.048,.12],n=[0,f*.032,1.15],o=edge(s*.094,.12),q=edge(s*.061,1.155)
 tri(sword,m,n,o,0xb6b9b9);tri(sword,n,o,q,steel);tri(sword,n,q,edge(0,1.4),0xc0c1ba)}
 rod(sword,gold,[0,.028,.1],[0,.021,.47],.013,.002)
 // Separate hanging panels, stitched with a sunburst
 for(let i=-4;i<=4;i++){
 let c=node(body,i*.055,.468,-.142+abs(i)*.012),h=1.158-rand()*.217-abs(i)*.044
 cape.push(c)
 function pt(u,v){return [u*(.058+v*.035)+i*v*.027,-v,-.077*sin(v*3.1)-v*.19+.02*cos(u*5)]}
 for(let j=0;j<7;j++){
 let a=h*j/7,b=h*(j+1)/7,col=[0x4c1515,0x62191a,0x74221d][(i+6)%3]
 tri(c,pt(-.54,a),pt(.54,a),pt(-.54,b),col);tri(c,pt(.54,a),pt(-.54,b),pt(.54,b),col)
 }
 tri(c,pt(-.54,h),pt(.54,h),pt(-.35,h+.08+rand()*.14),blood)
 for(let v of [h-.04,h-.075])rod(c,brass,pt(-.5,v),pt(.5,v),.009)
 if(abs(i)<=2)rod(c,0xa58c67,[0,-.27-abs(i)*.052,-.18],[0,-.59+abs(i)*.075,-.214],.012,.005)
 }
 for(let j=-2;j<=2;j++){
  let h=.392+rand()*.22-abs(j)*.083
  let pt=(u,v)=>[(j*.074+u)*(1+v*.49),-.002-v,.178+v*.157-.014*abs(j)]
  let col=j%2?0x461715:0x4c201b
  tri(hip,pt(-.042,0),pt(.043,0),pt(-.045,h*.85),col)
  tri(hip,pt(-.045,h*.85),pt(.043,0),pt(.042,h),col)
  tri(hip,pt(-.049,h*.85),pt(.042,h),pt(.015,h+.075),col)
 }
 // The mantle clasp and the feathered helm share the split-sun motif.
 const feathers=[]
 for(let s of sides){
  gem(head,brass,s*.148,.093,-.012,.03,.067,.067,7)
  gem(head,gold,s*.172,.093,-.012,.012,.042,.042,6)
  for(let j=0;j<3;j++){
   let x=s*(.141+.005*j)
   rod(head,j==2?gold:shine,[x,.117,-.007],[x+s*.013,.195+j*.018,-.19-j*.054],.032,0,5)
  }
  for(let i=0;i<5;i++){
    let x=.062+.024*i
    rod(body,brass,[s*x,.262+.018*i,.163],[s*(x+.066),.325+.012*i,.138],.007,.003,4)
  }
  let {a,hand}=arms[s<0?0:1]
  if(s===1){
   for(let j=0;j<86;j++){
    let q=rand()*tau,k=rand(),x=.035+.155*cos(q),z=.165*sin(q)
    rod(a,[0x302a26,0x4b4237,0x292527,0x201e1a][j%4],[x*.75,.032+k*.061,z*.78],[x+.043*cos(q)+.025,-.035-k*.216,z*1.27],.034+rand()*.035,0,4)
   }
  }else{
   for(let j=0;j<4;j++){
    let z=j*.071-.1
    rod(a,0x414446,[s*.102,.019,z],[s*(.214-.013*j),.131-j*.026,z-.049],.042,0,5)
   }
  }
  gem(a,gold,s*.149,-.041,.033,.019,.052,.049,5)
  for(let j=0;j<4;j++)gem(hand,steel,s*.054,-.02,(j-1.5)*.032,.023,.058,.018,5)
  let {thigh,shin}=legs[s<0?0:1]
  lathe(thigh,hide,[[-.215,.145,.154,0,-.013],[-.103,.136,.143,0,-.007]])
  lathe(thigh,brass,[[-.212,.148,.157,0,-.013],[-.193,.148,.157,0,-.013]])
  rod(shin,gold,[0,.052,.134],[0,-.102,.114],.031,0,4)
  for(let i=0;i<3;i++)rod(shin,brass,[s*.025,-.03-i*.024,.136],[s*.079,.021-i*.024,.111],.008,.005,4)
 }
 gem(head,brass,0,.244,-.094,.042,.044,.045)
 let last=head
 for(let j=0;j<6;j++){
  const g=node(last,0,j?0:.251,j?-.092:-.088)
  for(let i=-1;i<=1;i++){
   let r=(1-j/7)*.024
   rod(g,i==0?red:blood,[i*r,0,0],[i*r*.94,i*.013,-.118],r,r*.88,5)
  }
  last=g;feathers.push(g)
 }
 return {root,hip,body,head,arms,legs,cape,sword,feathers}
}
export function king(parent){
 let root=node(parent),hip=node(root,0,2.52),body=node(hip,0,.12),head=node(body,0,2.28,.88),arms=[],legs=[],cloth=[]
 gem(hip,coal,0,0,0,.87,.68,.67)
 lathe(body,coal,[[-.26,.66,.54],[.6,.65,.49],[1.37,1.23,.84],[1.96,1.58,.85],[2.43,.95,.77],[2.71,0,0]],11)
 for(let j=0;j<4;j++)lathe(body,j==1?brass:hide,[[.07+j*.117,.81,.644],[.167+j*.117,.78,.62]])
 gem(body,gold,0,.33,.655,.228,.255,.11,5)
 for(let s of sides){
 for(let j=0;j<5;j++){
 let y=.665+j*.203
 branch(body,j==4?gold:0x86755f,[[s*(.14+j*.035),y,.65+j*.065,.035],[s*(.55+j*.085),y+.21,.52+j*.065,.103],[s*(.69+j*.126),y+.308,.07,.09],[s*(.71+j*.105),y+.266,-.413,.028]])
 }
 let thigh=node(hip,s*.575,.02),shin=node(thigh,0,-1.25),foot=node(shin,0,-1.175);legs.push({thigh,shin,foot})
 rod(thigh,black,[0,.14,0],[0,-1.27,0],.48,.29,8)
 rod(shin,coal,[0,.13,0],[0,-1.22,0],.33,.257)
 gem(shin,0x594549,0,.062,.22,.34,.49,.23)
 rod(shin,brass,[0,-.67,0],[0,-.98,0],.307,.347,9)
 for(let y of [-.67,-.94])rod(shin,gold,[0,y,0],[0,y-.045,0],.361,.359,9)
 for(let j=-1;j<2;j++)gem(foot,black,j*.181,0,.14,.174,.241,.491)
 for(let j=0;j<7;j++){
 let a=s*(.22+j*.431),c=node(hip,.721*sin(a),.29,.53*cos(a));c.rotation.order='YXZ';c.rotation.y=a;cloth.push(c)
 let h=1.23+rand()*.72
 for(let k=0;k<4;k++){
 let t=k/4,l=(k+1)/4,P=(x,t)=>[x*(.197+t*.103),-h*t,.63*t+.25*sin(t*PI)]
 let col=j%3==0?blood:0x331d1d
 tri(c,P(-1,t),P(1,t),P(-1,l),col);tri(c,P(1,t),P(-1,l),P(1,l),col)
 rod(c,brass,P(-.92,t),P(-.92,l),.021,.014)
 if(k===3)for(let l=0;l<4;l++){
   let x=-1+.5*l
   tri(c,P(x,1),P(x+.5,1),P(x+.15,1.08+rand()*.215),col)
 }
 }}
 let a=node(body,s*1.35,1.87),el=node(a,0,-1.56),hand=node(el,0,-1.62);arms.push({a,el,hand})
 rod(a,black,[0,0,0],[0,-1.59,0],.516,.337,9)
 gem(a,coal,s*.11,-.22,.04,.606,.82,.59,9)
 gem(el,black,0,0,0,.425,.51,.44)
 lathe(el,0x47343a,[[-1.69,.266,.237],[-1.21,.36,.33],[-.64,.52,.452],[-.18,.451,.387],[0,.33,.3]])
 for(let j=0;j<8;j++){
 let q=j*PI/4
 rod(el,j%2?hide:coal,[.408*sin(q),-.28,.409*cos(q)],[.28*sin(q),-1.42,.28*cos(q)],.155,.054)
 }
 for(let y of [-.24,-1.08,-1.43]){
 let r=y==-.24?.579:.452
 rod(el,brass,[0,y,0],[0,y-.175,0],r,r*.966,10)
 for(let t of [0,.151])rod(el,gold,[0,y-t,0],[0,y-t-.026,0],r+.018,r+.015,10)}
 gem(hand,coal,0,-.198,.078,.358,.438,.28)
 for(let j=-2;j<=2;j++){
 let x=j*.138,h=.835-abs(j)*.093
 let finger=node(hand,0,-.227,.092);(arms.at(-1).fingers??=[]).push(finger)
 let knuckle=node(finger,0,.227,-.092)
 branch(knuckle,black,[[x,-.213,.094,.125],[x*1.26,-h+.123,.239,.088],[x*1.32,-h-.05,.17,.073]])
 rod(knuckle,bone,[x*1.32,-h-.05,.17],[x*1.23,-h-.316,-.077],.075,0)
 }
 branch(hand,coal,[[-s*.251,-.124,.033,.153],[-s*.493,-.378,.015,.1],[-s*.422,-.558,-.26,0]])
 // Mantle of pointed overlapping locks
 for(let j=0;j<125;j++){
 let q=rand()*tau,f=rand(),r=.61+rand()*.44,x=s*(.72+f*.947),y=2.242+sin(q)*r*.619-f*.26,z=cos(q)*r*.874
 rod(body,[0x302d28,0x161719,0x3f3c34,0x242425][j%4],[x,y,z],[x+s*(.281+rand()*.54),y-.265-rand()*.621+sin(q)*.499,z+cos(q)*.423],.153+rand()*.17,0,5)
 }
 for(let j=0;j<55;j++){
  const x=.81+rand()*1.04,y=2.21+rand()*.43,z=.62+rand()*.34
  rod(body,j%3?0x23211f:0x373231,[s*x,y,z-.32],[s*(x+.3+rand()*.53),y-.64-rand()*.84,z],.081+rand()*.073,0,4)
 }
 for(let j=0;j<5;j++){
 let x=s*(1.025+.26*j)
 branch(body,j%2?brass:gold,[[x,2.41-j*.095,.36,.13],[x+s*.21,2.91-j*.119,.365,.076],[x+s*.31,3.35-j*.114,.154,0]])
 }
 // Black iron links with alternating planes drape from the mantle.
 for(let j=0;j<19;j++){
  let a=j/18,x=s*(.49+a*1.231),y=1.98+.105*a-.493*sin(a*PI),z=.99-.129*a
  for(let k=0;k<8;k++){
   let link=u=>[x+s*.085*cos(u),y+.052*sin(u)+(.1*a-.059)*cos(u),z+(j%2?.058*sin(u):0)]
   rod(body,j%3===0?0x655340:0x4b4945,link(k*PI/4),link((k+1)*PI/4),.016,.016,4)
  }
 }
 // Ossified crown
 function horn(pts){
  for(let i=1;i<pts.length;i++){
   let [x,y,z,r]=pts[i-1],[X,Y,Z,R]=pts[i]
   let br=s===1&&X>2.65
   let P=t=>[s*(x+(X-x)*t),y+(Y-y)*t,z+(Z-z)*t]
   rod(head,y<.9?0x71604c:0xa09279,P(0),P(br?.48:1),r,br?.057:R,7)
   if(br){rod(head,bone,P(.48),P(.54),.046,.009,5);continue}
   for(let k=1;k<5;k++){
    let v=k*.155
    if(r>.091)rod(head,0x584b3e,P(v),P(v+.049),r+(R-r)*v+.01,r+(R-r)*v,7)
   }
  }
 }
 horn([[.34,.33,0,.198],[.825,.72,-.16,.172],[1.501,.925,-.3,.142],[1.953,1.415,-.398,.112],[2.168,1.978,-.271,.071],[2.185,2.51,.091,0]])
 horn([[.852,.714,-.16,.113],[.975,1.28,-.04,.081],[.844,1.87,.29,0]])
 horn([[1.428,.878,-.29,.123],[1.427,1.565,-.29,.079],[1.68,2.194,-.168,0]])
 horn([[1.94,1.41,-.398,.105],[2.57,1.759,-.45,.063],[3.04,2.276,-.207,0]])
 horn([[2.481,1.721,-.427,.057],[2.945,1.755,-.225,0]])
 horn([[.48,.237,.06,.114],[.811,.548,.469,.071],[1.047,.968,.691,0]])
 horn([[1.24,.82,-.26,.079],[1.16,1.29,-.39,.051],[1.27,1.73,-.51,0]])
 horn([[1.462,1.584,-.29,.056],[1.324,1.811,-.414,0]])
 horn([[1.73,1.15,-.34,.066],[1.88,1.74,-.55,.041],[1.854,2.1,-.614,0]])
 horn([[2.07,1.92,-.251,.048],[2.33,2.285,-.39,0]])
 for(let j=0;j<3;j++)rod(head,gold,[s*(.515+j*.085),.49+j*.074,-.06],[s*(.562+j*.085),.539+j*.074,-.08],.221,.218,8)
 for(let j=0;j<6;j++)rod(head,brass,[s*1.97,1.4-j*.1,-.38],[s*1.97,1.3-j*.1,-.38],.019)
 gem(head,gold,s*1.97,.691,-.38,.079,.153,.079,5)
 }
 for(let j=0;j<20;j++){
  const q=j*tau/20,x=.69*sin(q),z=.603*cos(q)
  const p=(u,v)=>[x+u*cos(q)+x*v*.34,.295-v*.98,z-u*sin(q)+z*v*.53]
  const c=j%3?0x29241e:0x3f3026
  tri(hip,p(-.123,0),p(.123,0),p(-.138,.64),c)
  tri(hip,p(-.138,.64),p(.123,0),p(.151,.706),c)
  tri(hip,p(-.138,.64),p(.151,.706),p(.058,.81+rand()*.41),c)
 }
 gem(body,black,0,1.44,.86,.37,.571,.269)
 gem(body,ember,0,1.44,1.116,.136,.404,.051,5)
 gem(body,hot,0,1.47,1.166,.053,.249,.027,5)
 gem(head,black,0,-.04,0,.58,.67,.462)
 lathe(head,bone,[[-.937,.137,.129,0,.71],[-.736,.214,.245,0,.631],[-.252,.288,.31,0,.498],[.04,.529,.36,0,.318],[.348,.571,.44,0,.23],[.68,.321,.282,0,.112],[.795,0,0,0,.098]],9)
 for(let s of sides){
 gem(head,black,s*.308,-.03,.638,.221,.173,.086)
 rod(head,-0x961d0d,[s*.242,-.071,.736],[s*.378,-.025,.736],.008,.02)
 rod(head,0x776a57,[s*.133,-.031,.752],[s*.438,.084,.729],.024,.059,5)
 rod(head,0x6f6453,[s*.361,-.091,.687],[s*.599,.019,.581],.039,.061,5)
 gem(head,-0xff8953,s*.306,-.043,.759,.018,.032,.011)
 rod(head,ivory,[s*.052,.024,.735],[s*.621,.305,.474],.085,.127)
 rod(head,bone,[s*.512,-.079,.485],[s*.237,-.581,.804],.128,.027)
 rod(head,black,[s*.055,-.581,.83],[s*.117,-.87,.853],.012,.056,5)
 for(let j=0;j<3;j++){
  let x=.254+j*.072
  branch(head,0x423a31,[[s*x,-.128,.706,.019],[s*(x-.059),-.279,.721,.012],[s*(x-.036),-.386,.712,.003]],4)
 }
 for(let j=0;j<6;j++){
  let x=.285+j*.051,y=-.39-j*.007
  rod(head,0x433e31,[s*x,y,.618-j*.047],[s*(x+.036),y-.47-rand()*.36,.575-rand()*.22],.049,0,4)
 }
 rod(head,0xa6987a,[s*.525,-.106,.439],[s*.643,-.698,.623],.118,0)

 rod(head,ivory,[s*.164,-.755,.697],[s*.119,-1.054,.85],.053,0)
 }
 rod(head,gold,[0,-.515,.824],[0,.512,.658],.023,.074)
 branch(head,0x403326,[[0,.163,.75,.026],[.107,.354,.661,.018],[.053,.489,.526,.013],[.176,.589,.415,.004]],4)
 gem(head,-0x9d2916,0,.229,.739,.019,.096,.037,5)
 const halo=node(body,0,2.59,-.76)
 for(let i=0;i<84;i++){
 let A=(i,r)=>[r*cos(tau*i/84),r*sin(tau*i/84),0]
 if(i%23<3||i%19==0)continue
 for(let r of [1.907,2.018])rod(halo,-0xb79a69,A(i,r),A(i+1,r),.012,.012,3)
 rod(halo,0x9e865e,A(i,2.022),A(i,2.08+(i%7===0?.412:i%2*.096)),.031,.003,4)
 }
 const jaw=node(head,0,-.205,.291)
 for(let s of sides){
  branch(jaw,0xaa895f,[[s*.31,0,0,.109],[s*.188,-.491,.112,.072],[s*.113,-.746,.387,.058],[0,-.791,.439,.046]])
  for(let j=0;j<4;j++)rod(jaw,bone,[s*.15,-.681+j*.062,.34-j*.048],[s*.155,-.66+j*.051,.451-j*.052],.036,0,4)
  for(let j=0;j<9;j++){
   let z=.977-.04*j,x=.33+.161*j,y=1.858+.17*Math.sin(j*.448)
   gem(body,j%2?brass:gold,s*x,y,z,.099,.085,.081,5)
   if(j%2==0)rod(body,gold,[s*x,y,z],[s*x,y-.226,z+.077],.048,0,4)
  }
 }
 return {root,body,hip,head,arms,legs,cloth,halo,jaw}
}
export {gem,rod,lathe,tri,branch}
