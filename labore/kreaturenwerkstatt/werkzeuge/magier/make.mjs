import {NodeIO,Accessor} from '@gltf-transform/core'
import {prune,dedup} from '@gltf-transform/functions'
import * as T from 'three'
import {paint} from './fabric.mjs'
import fs from 'node:fs'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
const doc=await io.read(new URL('../../../grauwolf/Wolf-PS2.glb',import.meta.url).pathname),root=doc.getRoot(),scene=root.listScenes()[0],buf=root.listBuffers()[0],nodes=root.listNodes(),body=nodes.find(o=>o.getName()==='Body'),skin=body.getSkin(),head=nodes.find(o=>o.getName()==='Head')
let {sin,cos,abs,min,max,hypot,sqrt,PI,pow,exp,floor}=Math,Tau=PI*2,C=c=>new T.Color(c),V=(...v)=>new T.Vector3(...v),lerp=T.MathUtils.lerp,clamp=x=>max(0,min(1,x)),sm=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
let posH=V(0,7.828,.583)
const mats={},groups={}
for(let k of ['coat','sleeve','mantle','plain','placket','trim','hat','leather','velvet','welt','brass','patina','lining','stone','thread','dark']){
 let metal=k==='brass'||k==='patina',jewel=k==='stone'
 let m=doc.createMaterial(k).setDoubleSided(true).setMetallicFactor(metal?.54:jewel?.27:0).setRoughnessFactor(metal?.44:jewel?.23:k=='leather'?.68:.92)
 if(jewel)m.setEmissiveFactor([.003,.045,.086])
 if(['coat','sleeve','mantle','plain','placket','trim','hat','leather'].includes(k)){
 let tex=doc.createTexture(k).setImage(paint(k)).setMimeType('image/jpeg')
 m.setBaseColorTexture(tex)
 }
 mats[k]=m
}
let dye={brass:0xd9a655,patina:0x825427,lining:0x471f29,velvet:0x252447,welt:0x594565,dark:0x1e1215,stone:0x2297d4,thread:0xfad993}
function batch(part,mat){
 let key=part+'_'+mat
 return groups[key]??={part,mat,p:[],n:[],uv:[],col:[],w:[],j:[],f:[]}
}
const upper=s=>s>0?16:8,lower=s=>s>0?17:9
let chest=y=>[[0,1-sm(4.01,5.25,y)],[1,sm(4.01,5.25,y)]],spine=[[1,1]],hips=[[0,1]]
function add(b,v,n,uv,light=1,weights=spine){
 let c=typeof light=='number'?C(dye[b.mat]??0xffffff).multiplyScalar(light):light
 if(b.part==='Hut')v=v.clone().sub(posH)
 b.p.push(...v.toArray());b.n.push(...n.toArray());b.uv.push(...uv);b.col.push(...c.toArray().map(clamp))
 for(let i=0;i<4;i++){let [bone,f]=weights[i]??[0,0];b.w.push(f);b.j.push(f>0?bone:0)}
}
function patch(part,mat,N,rows,sample,closed=true,rev=false){
 let b=batch(part,mat),p=[],idx=[],start=b.p.length/3,results=[]
 for(let j=0;j<rows;j++)for(let i=0;i<=N;i++){
 let u=i/N,t=j/(rows-1)
 let r=sample(u,j,t,i);p.push(...r[0].toArray());results.push(r)
 if(i&&j){
 let k=j*(N+1)+i,a=k-N-2
 idx.push(a,k-1,k,a,k,a+1)
 }}
 if(rev)idx.reverse()
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals()
 let norms=Array.from({length:p.length/3},(_,i)=>V().fromBufferAttribute(g.attributes.normal,i))
 if(closed)for(let j=0;j<rows;j++){
 let a=j*(N+1),n=norms[a].add(norms[a+N]).normalize()
 norms[a+N]=n
 }
 for(let [i,[v,l,w,uv]]of results.entries())add(b,v,norms[i].length()>.9?norms[i]:V(0,1,0),uv??[i%(N+1)/N,floor(i/(N+1))/(rows-1)],l,w)
 b.f.push(...idx.map(i=>start+i))
}
function primitive(part,mat,g,w=spine,color=1){
 let b=batch(part,mat),base=b.p.length/3
 let index=g.index?.array||Array.from({length:g.attributes.position.count},(_,i)=>i)
 if(!g.attributes.normal)g.computeVertexNormals()
 for(let i=0;i<g.attributes.position.count;i++){
 let v=V().fromBufferAttribute(g.attributes.position,i),n=V().fromBufferAttribute(g.attributes.normal,i).normalize()
 if(n.length()<.1)n=V(0,1,0)
 let uv=g.attributes.uv?[g.attributes.uv.getX(i),g.attributes.uv.getY(i)]:[0,0]
 add(b,v,n,uv,typeof color=='function'?color(v,n):color,w)
 }
 b.f.push(...Array.from(index,i=>i+base))
}
function jewel(part,mat,center,rad,w,rot=0,l=1,sides=8){
 let g=new T.OctahedronGeometry(1,0)
 if(sides===8)g=new T.IcosahedronGeometry(1,0)
 if(sides>8)g=new T.SphereGeometry(1,sides,5)
 g.scale(...rad);g.rotateZ(rot);g.translate(...center)
 primitive(part,mat,g,w,mat==='stone'?(v,n)=>C(0x054077).lerp(C(0x69edff),clamp(.24+.54*(n.y-n.x*.45)+.25*sin(n.x*8+n.z*3))):l)
}
function rope(part,mat,pts,r,w=spine,N=5,loop=false,col=1){
 let path=pts.map(p=>V(...p)),count=path.length
 if(loop)path.push(path[0])
 let curve=new T.CatmullRomCurve3(path,false,'catmullrom',.05)
 let g=new T.TubeGeometry(curve,path.length-1,r,N,loop)
 primitive(part,mat,g,w,col)
}
function tiltedBox(part,mat,c,size,w,rz=0,ry=0,l=1){
 let g=new T.BoxGeometry(...size);g.rotateZ(rz);g.rotateY(ry);g.translate(...c)
 primitive(part,mat,g,w,mat==='stone'?(v,n)=>C(0x054077).lerp(C(0x69edff),clamp(.24+.54*(n.y-n.x*.45)+.25*sin(n.x*8+n.z*3))):l)
}
// Robe von der Schulter zum umgeschlagenen Saum
const rows=[
 [7.28,.765,.66,.136,.013,.21],[6.88,1.52,.864,.053,.025,.17],
 [6.45,1.519,1.03,.024,.044,.135],[5.98,1.25,.931,.018,.036,.105],
 [5.52,1.145,.864,.005,.056,.055],[5.05,1.025,.81,-.006,.052,.03],
 [4.71,.955,.746,-.006,.048,.03],[4.54,.916,.717,-.009,.013,.03],
 [4.26,1.026,.792,-.012,.045,.045],[3.77,1.252,.941,.005,.061,.071],
 [3.25,1.417,1.013,.09,.078,.092],[2.66,1.498,1.135,.19,.093,.122],
 [2.22,1.535,1.144,.154,.105,.139],[1.76,1.596,1.161,.07,.117,.17],
 [1.32,1.649,1.207,.018,.126,.22],[1.13,1.692,1.242,-.003,.134,.24],
 [.91,1.746,1.26,-.006,.14,.275],[.64,1.77,1.283,-.01,.148,.306]
]
function coatPoint(j,a,offset=0){
 let [y,rx,rz,z,amp]=rows[j],t=(7.28-y)/6.64
 let p=9*a+.69*sin(7*t+2*a)+1.2*sin(3.2*t)+.47*sin(3*a)
 let f=cos(p)+.36*cos(15*a-.53*t)+.34*sin(6*a-13*t)
 let dr=amp*f
 let c=cos(a),x=sin(a)
 let drop=sm(.72,1.01,t)*(.15*c-.072*cos(3*a)+.043*sin(6*a)+.182*cos(a-.09))+.045*x
 let front=sm(.5,.99,c)
 let tilt=.078*x*exp(-((y-4.58)**2)/.4)
 let l=.83+.183*f+.076*sin(p*1.7)
 if(j<4)l*=.53+.47*sm(0,4,j)
 if(j===6||j===8)l*=.65
 if(j===7)l*=.36
 return [V(x*(rx+dr+offset),y+drop+tilt,z+(rz+dr+offset)*c+.12*front*sm(.36,.88,t)*x),l,chest(y),t]
}
patch('Robe','coat',40,rows.length,(u,j)=>{
 let a=rows[j][5]+u*(Tau-rows[j][5]*2)
 let [v,l,w,t]=coatPoint(j,a)
 return [v,l,w,[u,t]]
},false)
patch('Robe','plain',12,rows.length,(u,j)=>{
 let a=(u-.5)*1.13
 let [v,l,w,t]=coatPoint(j,a,-.079-.063*sm(.25,.55,abs(a)))
 v.z-=.023*cos(18*a+2*t);v.y+=.05*sm(.7,1,t)
 return [v,l*.83,w,[u,3.8*t]]
},false)
for(let sign of [-1,1]){
 patch('Robe','placket',3,rows.length,(u,j)=>{
 let a=(rows[j][5]+(u-.24)*.194/rows[j][1])*sign
 let [v,l,w,t]=coatPoint(j,a,.04+.02*sin(PI*u)-.206*(1-sm(2,4,j)))
 return [v,l*1.03,w,[2.45*t,u]]
 },false,sign<0)
}
patch('Robe','lining',40,2,(u,j)=>{
 let a=rows.at(-1)[5]+u*(Tau-rows.at(-1)[5]*2)
 let [v,l,w]=coatPoint(rows.length-1,a,-.11*j)
 v.y+=.21*j
 return [v,l*.32,w]
},false)
// Glockenärmel mit umgeschlagenem Futter
let arms=[
 [1.29,6.83,0,.332,.337,0],[1.36,6.506,0,.449,.431,0],
 [1.525,6.165,-.055,.469,.476,.03],[1.751,5.83,-.159,.475,.538,.11],
 [1.876,5.52,-.193,.477,.515,.32],[1.922,5.3,-.185,.488,.529,.54],
 [1.942,5.147,-.151,.464,.511,.76],[1.991,4.997,-.09,.472,.575,.93],
 [2.028,4.765,.037,.511,.616,1],[2.065,4.51,.155,.532,.661,1],
 [2.081,4.342,.227,.569,.694,1],[2.101,4.18,.283,.598,.713,1],
 [2.122,4.037,.344,.621,.751,1]
]
for(let s of [-1,1]){
 function sleeve(a,j,add=0,shift=0){
 let [x,y,z,rx,rz,mix]=arms[j],t=1-(y-4.037)/2.933
 let fold=cos(7*a+.93*sin(4*t)+.68*s)+.47*sin(5*a+6*t)
 let k=.031*fold+.014*cos(4*a+11*t)+add
 let b=sm(.36,1,t)
 let Y=y+.083*sin(a)*s+.357*cos(a)*b+.063*cos(a*3+1.1)*b+shift
 let X=x*s+sin(a)*(rx+k),Z=z+cos(a)*(rz+k)
 let l=.89+.154*fold-.21*exp(-((y-5.22)**2)/.041)+.18*s*sin(a)
 let shoulder=j===0?.37:0
 return [V(X,Y,Z),l,[[upper(s),1-mix-shoulder],[lower(s),mix],[1,shoulder]],[(a+PI)/Tau,t]]
 }
 patch('Robe','sleeve',20,arms.length,(u,j)=>sleeve((u-.5)*Tau,j))
 patch('Robe','lining',20,3,(u,j)=>{
 let [v,l,w]=sleeve((u-.5)*Tau,arms.length-1,[0,-.045,-.311][j],[0,.043,.346][j])
 return [v,l*[.87,.67,.193][j],w]})
}
// Gefalteter Schulterkragen
const mantel=[
 [7.558,.825,.755,.152,.04],[7.395,.956,.836,.138,.26],
 [7.276,1.12,.97,.111,.39],[7.216,1.21,.942,.084,.31],
 [7.162,1.4,1.036,.068,.36],[7.018,1.692,1.062,.026,.441],
 [6.913,1.926,1.066,.022,.47],[6.706,2.053,1.106,.013,.478],
 [6.532,2.115,1.139,.021,.496],[6.339,2.143,1.16,.031,.542],
 [6.253,2.146,1.174,.026,.55]
]
function mantle(j,a,d=0){
 let [y,rx,rz,z,drop]=mantel[j],t=j/(mantel.length-1)
 let c=cos(a),x=sin(a),side=sm(.44,.983,abs(x)),high=sm(.12,.97,t)
 let roll=sin(9*a+2*t)+.47*cos(6*a-3*t)
 let VY=y-drop*(.75*pow(abs(c),1.85)+.43*pow(max(0,c),8)+.53*pow(max(0,-c),5))+.035*roll-.049*x
 let dr=.037*roll+d
 let dx=.144*side*sm(.2,.8,t),dz=.254*sm(.23,.72,abs(x))*sm(.24,.56,t)+.186*max(0,-c)
 let v=V(x*(rx+dr+dx),VY+.081*side,z+(rz+dr+dz)*c)
 let neck=(1-sm(.05,.46,t))*.479,arm=.85*side*high
 let bright=[.61,.94,.71,.36,.95,.8,1,.9,.95,1,.82][j]
 return [v,bright*(.88+.106*roll),[[1,1-arm-neck],[2,neck],[upper(x),arm]],[(a+PI)/Tau,[0,.09,.18,.268,.34,.422,.519,.659,.789,.931,1][j]]]
}
patch('Robe','mantle',40,mantel.length,(u,j)=>mantle(j,(u-.5)*Tau))
patch('Robe','lining',40,2,(u,j)=>{
 let [v,l,w]=mantle(10,(u-.5)*Tau,-.06*j)
 v.y+=.078*j
 return [v,l*.46,w]
})
// Gürtel, Schließen, Beutel und Brosche
let beltW=chest(4.56)
function belt(a,j){
 let t=j/4,c=cos(a),x=sin(a)
 return [V(x*(1.042+.023*sin(PI*t)),4.786-.417*t+.115*x-.046*c,-.004+c*(.867+.017*sin(PI*t))),.74+.13*cos(3*a),beltW,[(a+PI)/PI,t]]
}
patch('Robe','leather',32,5,(u,j)=>belt((u-.5)*Tau,j))
for(let j of [0,4])patch('Robe','dark',32,2,(u,k)=>{
 let [v,l,w]=belt((u-.5)*Tau,j);v.x*=1-.15*k;v.z*=1-.15*k;return [v,l,w]
},true,j===0)
function ring(part,c,RX,RY,tube,n,w,mat='brass',ry=0,rz=0){
 let g=new T.TorusGeometry(1,tube,5,n)
 g.scale(RX,RY,(RX+RY)*.5);g.rotateZ(rz);g.rotateY(ry);g.translate(...c)
 primitive(part,mat,g,w)
}
function medallion(part,x,y,z,r,w){
 jewel(part,'patina',[x,y,z],[r,r,.36*r],w,0,1.02,12)
 ring(part,[x,y,z+.23*r],r*.915,r*.915,.102,18,w)
 for(let i=0;i<8;i++){
 let t=PI*i/4,len=i%2?.71:1.04
 jewel(part,'brass',[x-r*.76*sin(t),y+r*.76*cos(t),z+.297*r],[r*.18,r*.55*len,.107*r],w,t,i%2?1:1.22,4)
 }
 ring(part,[x,y,z+.41*r],r*.52,r*.52,.14,10,w)
 jewel(part,'stone',[x,y,z+.47*r],[r*.469,r*.469,r*.243],w,0,1)
}
medallion('Robe',0,6.287,1.188,.264,spine)
for(let s of [-1,1]){
 let pts=[]
 for(let i=0;i<=12;i++){
 let t=i/12
 pts.push([s*(.17+.897*t),6.353+.313*t-.209*sin(PI*t),1.238-.055*t*t+.004*t+(s<0?.06:.015)*t])
 }
 rope('Robe','brass',pts,.02,spine,4)
 for(let i=1;i<=12;i+=2)jewel('Robe','brass',pts[i],[.035,.037,.036],spine,.3,1.4)
 jewel('Robe','patina',pts[12],[.094,.094,.129],spine)
}
for(let s of [-1,1])for(let a of [.446,.695,1.48,2.1,2.37,2.62,3.019]){
 let [v]=belt(s*a,2)
 jewel('Robe','brass',v.toArray(),[.036,.041,.046],beltW,.05,1.09)
}
tiltedBox('Robe','patina',[0,4.52,.896],[.45,.406,.077],beltW,PI/4)
ring('Robe',[0,4.522,.947],.323,.323,.095,4,beltW)
ring('Robe',[0,4.522,.954],.215,.216,.105,4,beltW)
jewel('Robe','stone',[0,4.523,.966],[.178,.179,.088],beltW,0,.92,4)
for(let s of [-1,1])tiltedBox('Robe','brass',[.358*s,4.53+.039*s,.838],[.057,.425,.064],beltW,.085,.32*s)
// Gürteltasche mit gebogener Klappe
const pouchW=hips
let pouch=(x,y,z)=>V(.854+x*.834+z*.55,4.027+y,.769-x*.55+z*.834)
patch('Robe','leather',14,6,(u,j,t)=>{
 let a=u*Tau,r=[.26,.79,1,1,.75,.22][j],v=pouch(r*.391*sin(a),.404-.818*t,.264*r*cos(a))
 return [v,j===5?.27:.86,pouchW,[u,t]]
})
patch('Robe','leather',8,5,(u,j,t)=>{
 let x=u*2-1,v=pouch(x*.348,[.394,.35,.258,.158,.008][j]+.124*t*x*x,[.027,.182,.264,.296,.305][j]-.126*x*x)
 return [v,1.21,pouchW,[u,t]]
},false)
tiltedBox('Robe','dark',pouch(0,.026,.284).toArray(),[.146,.422,.056],pouchW,0,.57)
jewel('Robe','brass',pouch(0,.042,.32).toArray(),[.071,.074,.061],pouchW)
tiltedBox('Robe','patina',pouch(0,.36,-.104).toArray(),[.147,.494,.224],pouchW,0,.57)
for(let i=0;i<2;i++){
 let pts=[]
 for(let j=0;j<=14;j++){
 let t=j/14,a=-.305-t*1.51
 let [v]=belt(a,3)
 pts.push([v.x*(.991+.275*sin(PI*t)),v.y-(.513+i*.136)*sin(PI*t)+.005*t,v.z*.987+.122*sin(PI*t)+.07*sin(Tau*t)])
 }
 rope('Robe',i?'patina':'brass',pts,.023,beltW,4)
}
tiltedBox('Robe','leather',[-.711,4.238,.802],[.133,.65,.082],hips,-.162,-.42)
let orb=[-.792,3.76,.895]
jewel('Robe','stone',orb,[.173,.227,.18],hips,0,.71,10)
for(let [y,rx,h,mat]of [[3.983,.093,.132,'patina'],[3.921,.158,.061,'brass'],[4.062,.096,.061,'brass'],[3.61,.14,.046,'brass']]){
 let g=new T.CylinderGeometry(rx,rx,h,9);g.translate(orb[0],y,orb[2]);primitive('Robe',mat,g,hips)
}
// Magierhut mit aufgeschlagener Krempe
function brim(a,t,h=0){
 let c=cos(a),x=sin(a),rx=lerp(.625,1.876,t),rz=lerp(.78,1.593,t)
 let fold=.103*sin(3*a+.18)+.042*cos(5*a-.15)+.018*sin(8*a+.7)
 let y=8.678+.102*c-.015*x+t*(.094*c-.11)+t*t*(.093*x+.072*c+.763*fold)
 return V(x*(rx+.17*t*fold),y+h,.615+c*(rz+.31*t*fold))
}
patch('Hut','velvet',24,4,(u,j,t)=>{
 let a=(u-.5)*Tau,r=[.596,.716,.815,.863][j]
 return [V(sin(a)*r,8.454+.103*cos(a)+.328*t,.623+(r+.137)*cos(a)),.63+.16*t]
},true,true)
patch('Hut','patina',24,2,(u,j,t)=>{
 let a=(u-.5)*Tau,r=.625+t*.059
 return [V(sin(a)*r,8.472+.103*cos(a)+.034*t,.623+(r+.141)*cos(a)),.45]
},true,true)
patch('Hut','sleeve',40,6,(u,j,t)=>{
 let a=(u-.5)*Tau;return [brim(a,t),.54+.52*t,spine,[u*2,t]]
})
patch('Hut','velvet',40,4,(u,j,t)=>[brim((u-.5)*Tau,t,-.073-.012*t),.41+.36*t],true,true)
patch('Hut','brass',40,3,(u,j,t)=>{
 let v=brim((u-.5)*Tau,1+.006*sin(PI*t),-.085*t)
 return [v,[.92,.52,.25][j]]
})
let cone=[
 [0,8.558,.623,.944,.983,0,0],[.012,8.795,.633,.909,.922,-.008,.092],
 [.021,9.098,.592,.792,.812,-.06,.227],[.054,9.211,.547,.781,.787,-.121,.265],
 [.035,9.363,.481,.686,.718,-.075,.328],[-.008,9.462,.414,.718,.682,-.129,.373],
 [-.047,9.654,.327,.573,.617,-.07,.455],[-.089,9.951,.226,.491,.462,.115,.56],
 [-.139,10.042,.157,.462,.435,.194,.606],[-.154,10.094,.11,.5,.443,.163,.634],
 [-.237,10.285,.054,.394,.387,.341,.696],[-.35,10.527,-.03,.319,.313,.566,.763],
 [-.548,10.718,-.077,.244,.234,.928,.819],[-.8,10.788,-.125,.167,.168,1.46,.863],
 [-1.052,10.767,-.15,.136,.111,1.82,.91],[-1.284,10.645,-.164,.081,.075,2.23,.968],[-1.418,10.445,-.144,.012,.014,2.58,1]
]
function conePoint(a,j,dr=0){
 let [x,y,z,rx,rz,r,t]=cone[j],v=sin(a),c=cos(a),fold=.044*cos(a*8+t*4)+.037*sin(5*a-t*6)
 let k=v*(rx*(1+fold)+dr)
 return V(x+cos(r)*k,y+sin(r)*k+(.103*c-.016*v)*(1-t)+.058*rx*sin(3*a+17*t),z+(rz*(1+fold)+dr)*c)
}
patch('Hut','hat',22,cone.length,(u,j)=>{
 let a=(u-.5)*Tau
 let bright=[.33,.6,.56,.77,.48,1.12,.84,.97,.56,1.18,.92,1,1,.92,.89,.73,.6][j]
 return [conePoint(a,j),bright*(.88+.149*cos(a*8+cone[j][6]*4)),spine,[u,1-cone[j][6]]]
})
patch('Hut','leather',28,5,(u,j,t)=>{
 let a=(u-.5)*Tau,r=.955-.093*t+.018*sin(PI*t),v=V(.017+sin(a)*r,8.84+.415*t+.134*cos(a)-.093*sin(a),.607+cos(a)*(r+.019)-t*.03)
 return [v,.96,spine,[u*4,1-t]]
},true,true)
medallion('Hut',.008,9.162,1.49,.177,spine)
for(let s of [-1,1])for(let i=1;i<=6;i++){
 let a=s*(.11+.384*i)
 jewel('Hut','brass',[.017+sin(a)*.936,9.05+.134*cos(a)-.093*sin(a),.596+cos(a)*.964],[.037,.039,.037],spine,0,1.2,4)
}
function acc(type,a){
 return doc.createAccessor().setType(type).setArray(a).setBuffer(buf)
}
let extra=0
for(let [name,b] of Object.entries(groups)){
 let mesh=doc.createMesh(name),node=doc.createNode(name).setMesh(mesh),p=doc.createPrimitive()
 p.setMaterial(mats[b.mat]).setIndices(acc('SCALAR',Uint16Array.from(b.f)))
 p.setAttribute('POSITION',acc('VEC3',Float32Array.from(b.p)))
 p.setAttribute('NORMAL',acc('VEC3',Float32Array.from(b.n)))
 p.setAttribute('COLOR_0',acc('VEC3',Float32Array.from(b.col)))
 if(mats[b.mat].getBaseColorTexture())p.setAttribute('TEXCOORD_0',acc('VEC2',Float32Array.from(b.uv)))
 if(b.part==='Robe'){
 p.setAttribute('JOINTS_0',acc('VEC4',Uint8Array.from(b.j)))
 p.setAttribute('WEIGHTS_0',acc('VEC4',Float32Array.from(b.w)))
 node.setSkin(skin);scene.addChild(node)
 }else head.addChild(node)
 mesh.addPrimitive(p)
 node.setExtras({slot:b.part,dye:['coat','sleeve','mantle','velvet','hat'].includes(b.mat)})
 extra+=b.f.length/3
}
for(let node of nodes){
 const k=node.getName()
 if(k==='Body'||k==='Fur_Body'){
 let p=node.getMesh().listPrimitives()[0],i=p.getIndices().getArray(),pos=p.getAttribute('POSITION').getArray(),ids=[]
 for(let a=0;a<i.length;a+=3){
 let tri=i.subarray(a,a+3)
 if(tri.some(h=>{
 let x=abs(pos[h*3]),y=pos[h*3+1],z=pos[h*3+2]
 if(k==='Fur_Body')return y>7.23&&z>.389&&x<.777
 return y<1.38||y>6.937&&x<.777||y<4.56&&x>1.615
 }))ids.push(...tri)
 }
 if(k==='Body'){
 for(let j=0;j<pos.length;j+=3){
 let x=pos[j],y=pos[j+1],z=pos[j+2]
 if(y>6.36){
 let b=1-sm(7.13,7.99,y)
 pos[j]*=1-.424*b
 pos[j+2]=.168+(z-.168)*(1-.42*b)
 }
 if(y<1.53){
 let f=sm(.484,1.05,y)
 pos[j]*=1-.147*f
 pos[j+2]*=1-.307*f
 }
 }
 }
 if(!ids.length)node.dispose()
 else p.setIndices(acc('SCALAR',Uint16Array.from(ids)))
 console.log(k,ids.length/3)
 }
 if(k==='Ear'||k==='Fur_Ear'){
 let s=node.getParentNode().getName()==='Ear_L'?1:-1
 let g=node.getMesh().listPrimitives()[0].getAttribute('POSITION')
 let a=g.getArray()
 for(let i=0;i<a.length;i+=3){
 let f=1-sm(.031,.291,a[i+1])
 a[i]-=s*.135*f
 a[i+1]+=.209*f*(.185-a[i+1])*3.41
 }
 node.setTranslation([s*.224,.093,.106])
 let q=new T.Quaternion().setFromEuler(new T.Euler(.1,.04*s,-.269*s))
 node.setRotation(q.toArray())
 }
}
await doc.transform(prune({keepLeaves:true}),dedup(),prune({keepLeaves:true}))
console.log('costume',extra,'total',root.listMeshes().reduce((n,m)=>n+m.listPrimitives()[0].getIndices().getCount()/3,0))
await io.write(new URL('../../modelle/Wolf-Magier.glb',import.meta.url).pathname,doc)
