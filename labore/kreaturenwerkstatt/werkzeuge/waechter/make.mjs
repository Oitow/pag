// Waldwächter auf dem Wolf-Grundmodell. Aufruf im Quellordner:
// node make.mjs /pfad/Wolf-PS2.glb /pfad/Wolf-Waechter.glb
// Die Sloteinträge Robe und Hut sind die gemeinsamen Schnittstellen der Werkstatt.
// Ein Shader kann das Material Wald_tuch über extras.dye identifizieren.
import {NodeIO} from '@gltf-transform/core'
import {prune,dedup} from '@gltf-transform/functions'
import * as T from 'three'
import {paint} from './fabric.mjs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
const input=process.argv[2]||fileURLToPath(new URL('../../../grauwolf/Wolf-PS2.glb',import.meta.url))
const output=process.argv[3]||fileURLToPath(new URL('../../modelle/Wolf-Waechter.glb',import.meta.url))
if(resolve(input)===resolve(output))throw Error('Bitte einen eigenen Ausgabepfad für den Wächter angeben.')
const doc=await io.read(input),root=doc.getRoot(),scene=root.listScenes()[0],buf=root.listBuffers()[0]
const nodes=root.listNodes(),body=nodes.find(o=>o.getName()==='Body'),skin=body?.getSkin(),head=nodes.find(o=>o.getName()==='Head')
const joints=skin?.listJoints().map(j=>j.getName())
const used={0:'Hips',1:'Spine',2:'Neck',3:'Head',8:'UpperArm_R',9:'Forearm_R',16:'UpperArm_L',17:'Forearm_L'}
if(joints?.length!==24 || Object.entries(used).some(([i,k])=>joints[i]!==k)||!nodes.some(o=>o.getName()==='Fur_Body')||nodes.some(o=>o.getExtras().slot))throw Error('Erwartet wird ein unbekleidetes Wolf-Grundmodell mit dem ursprünglichen Skelett.')
let {sin,cos,abs,min,max,PI,pow,floor}=Math,Tau=PI*2,C=c=>new T.Color(c),V=(...v)=>new T.Vector3(...v),lerp=T.MathUtils.lerp,clamp=x=>max(0,min(1,x)),sm=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
let posH=V(0,7.828,.583)
const mats={},groups={}

// Die Matrizen und Animationen des Basismodells bleiben im Export erhalten.
for(const [k,metal,rough] of [['stahl',.57,.54],['leder',0,.82],['tuch',0,.9],['messing',.59,.43],['bronze',.45,.63],['jade',.27,.26],['naht',.04,.91]]){
 let m=doc.createMaterial('Wald_'+k).setDoubleSided(true).setMetallicFactor(metal).setRoughnessFactor(rough)
 if(k==='jade')m.setEmissiveFactor([.015,.113,.063])
 if(['stahl','tuch','leder'].includes(k))m.setBaseColorTexture(doc.createTexture('Wald_'+k).setImage(paint(k)).setMimeType('image/jpeg'))
 mats[k]=m
}
let dye={messing:0xd9ad68,bronze:0x805733,naht:0x211920,jade:0x50c698}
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
 primitive(part,mat,g,w,mat==='jade'?(v,n)=>C(0x134637).lerp(C(0x86ffc2),clamp(.24+.54*(n.y-n.x*.45)+.25*sin(n.x*8+n.z*3))):l)
}
function tiltedBox(part,mat,c,size,w,rz=0,ry=0,l=1){
 let g=new T.BoxGeometry(...size);g.rotateZ(rz);g.rotateY(ry);g.translate(...c)
 primitive(part,mat,g,w,mat==='jade'?(v,n)=>C(0x134637).lerp(C(0x86ffc2),clamp(.24+.54*(n.y-n.x*.45)+.25*sin(n.x*8+n.z*3))):l)
}
// Merkmale der Rüstung. Maße beziehen sich auf die Ruhepose.
const torso='Robe',crown='Hut'
function ring(part,c,RX,RY,tube,n,w,mat='messing',ry=0,rz=0){
 let g=new T.TorusGeometry(1,tube,5,n)
 g.scale(RX,RY,(RX+RY)*.5);g.rotateZ(rz);g.rotateY(ry);g.translate(...c)
 primitive(part,mat,g,w)
}
function stud(c,w,r=.044,part=torso,m='messing'){
 jewel(part,m,c,[r,r,r],w,0,1.1,4)
}
function leaf(part,c,sz,a,w,col='messing'){
 jewel(part,col,c,[sz*.29,sz,.037],w,a,1.13,4)
}
// Die untere Tunika geht vorn in drei einzelne Stoffbahnen über.
const vest=[
 [7.28,.813,.889,.032],[6.926,1.292,.94,.045],[6.462,1.475,.983,.049],[6.012,1.325,.909,.038],
 [5.638,1.171,.835,.03],[5.3,1.045,.797,.013],[4.901,.942,.743,-.008],[4.379,1.012,.817,-.084],[4.02,1.127,.916,-.082],[3.707,1.343,.992,-.032]
]
function sampleVest(y){
 for(let i=1;i<vest.length;i++){
 let a=vest[i-1],b=vest[i]
 if(y>=b[0])return a.map((v,k)=>lerp(v,b[k],clamp((a[0]-y)/(a[0]-b[0]))))
 }
 return vest.at(-1)
}
function shell(y,a,ex=0){
 let [,w,h,z]=sampleVest(y)
 return V((w+ex)*sin(a),y,(h+ex)*cos(a)+z)
}
patch(torso,'leder',28,vest.length,(u,i,t)=>{
 let a=u*Tau,y=vest[i][0]+.043*sin(3*a+.3)
 return [shell(y,a),.53+.193*sin(a*7+t),chest(y),[u*3,t]]
})
for(let [dir,spread,length] of [[0,.411,1.891],[-1.222,.759,1.219],[1.222,.762,1.157]]){
 patch(torso,'tuch',10,7,(u,i,t)=>{
 let w=2*u-1,a=dir+w*spread*(1-.178*t),c=cos(a),x=sin(a)
 let y=4.64-(length+.218)*t+.301*abs(w)*t*t-.066*x+.032*sin(9*a)
 let dr=.041*cos(w*8+t*4)+.034*sin(w*7-t)
 return [V(x*(1.017+.392*sm(.043,.59,t)+dr),y,c*(.881+t*.441+dr)-.031+.155*x),.68+.17*cos(8*w+t*4)+t*.44,hips,[u*.62+.064,t]]
 },false)
}
// Geschobene Schienen. Der untere Rand bleibt über dem darunterliegenden Segment sichtbar.
for(let [k,y,h] of [[0,4.939,.373],[1,5.232,.451],[2,5.564,.504],[3,5.925,.53],[4,6.182,.688]]){
 let curve=(a,t)=>{
 let c=cos(a),x=sin(a)
 let drop=(1-abs(x))*(c>0?.213:.112)
 let h1=y+h*(1-t)-drop*(k===4?t:1)+.038*sin(a*5)
 return shell(h1,a,.028+.154*t+.035*pow(c,12))
 }
 patch(torso,'stahl',28,5,(u,j,t)=>{
 let a=(u-.5)*Tau
 return [curve(a,t),[.25,.84,.93,.91,1.24][j],chest(y),[u*2,t]]
 })
 patch(torso,'bronze',28,2,(u,j,t)=>{
 let a=(u-.5)*Tau,v=curve(a,1)
 v.x*=1-.117*t;v.y+=.045*t;v.z*=1-.123*t
 return [v,.82-.65*t,chest(y)]
 })
 for(let a of [-.85,-.239,.239,.85,PI-.4,PI+.4]){
 let p=curve(a,.698)
 stud(p.toArray(),chest(y),.037)
 }
}
// Gesteppter Kragen mit schrägem Faltenwurf
let fold=[
 [7.506,.796,.853,.106],[7.428,.991,.979,.072],[7.362,1.065,1.063,.052],[7.271,1.029,1.047,.06],
 [7.22,1.141,1.111,.055],[7.15,1.164,1.176,.062],[7.098,1.117,1.143,.053],
 [7.052,1.224,1.217,.026],[6.986,1.303,1.24,.041],[6.928,1.295,1.217,.054],[6.901,1.264,1.068,.022]
]
patch(torso,'tuch',28,fold.length,(u,j,t)=>{
 let a=(u-.5)*Tau,x=sin(a),c=cos(a),[y,rx,rz,z]=fold[j]
 let d=sin(a*5+.817*j)*.017,drop=.052*sin(a+.88*j)+.158*x+.221*c*c*t+.074*(1-t)*c
 return [V((rx+d)*x,y-drop,z+c*(rz+d)),[.66,1.06,1.21,.39,.87,1.12,.42,.99,1.2,.83,.43][j],[[1,.46+t*.54],[2,.54-t*.54]],[u*2,t]]
})
// Schulterplatten mit spitzem Abschluss und Nieten
for(let s of [-1,1]){
 let arm=[[upper(s),1]],fore=[[lower(s),1]]
 // Gepolsterter Unterbau der Schulter mit kleinem Durchmesser am Oberarm.
 const cushion=[
  [1.451,7.218,.321,.394],[1.474,6.943,.592,.687],[1.585,6.574,.636,.726],
  [1.676,6.212,.605,.681],[1.715,5.876,.523,.64],[1.858,5.674,.426,.58]]
 patch(torso,'leder',14,cushion.length,(u,j,t)=>{
  let a=u*Tau,[x,y,rx,rz]=cushion[j],f=.24*(1-t)
  return [V(s*(x+rx*sin(a)),y+.056*sin(a),-.069+rz*cos(a)),.363,[[upper(s),1-f],[1,f]],[u*2,t]]
 },true,s<0)
 for(let k=0;k<3;k++){
 const weights=[[upper(s),.945-k*.17],[1,.055+k*.17]]
 const blade=(a,t,ext=0)=>{
 let cx=1.81-k*.17,high=6.112+k*.407
 let c=cos(a),x=sin(a),radius=k===2?.872:.69+k*.06
 let profile=k===2?[.011,.51,.79,.928,1,1.05]:[.564,.777,.891,.969,1,1.043]
 let r=radius*profile[t]+ext
 let y=high+.535-t*.146+.057*abs(x)*t/5-.153*cos(a*3)*pow(t/5,2)
 let outer=max(x,0)
 y+=outer*(.072+k*.162)*min(1,t/3)
 return V(s*(cx+x*(r+.18*outer*outer*t/5)),y,(r+.082*min(1,t))*c-.073)
 }
 patch(torso,'stahl',18,6,(u,j,t)=>{
 let a=(u-.5)*Tau;return [blade(a,j),(.78+.18*sin(a*3))*(k===2?1.18:.82)*[.75,.71,.87,.96,1.09,1.22][j],weights,[u,t]]
 },true,s<0)
 patch(torso,'bronze',18,2,(u,j,t)=>{
 let a=(u-.5)*Tau,v=blade(a,5,-.102*t)
 v.y-=.03*t
 return [v,.95-.51*t,weights]
 },true,s<0)
 for(let a of [-.35,.35,1.046,1.745,2.44,PI])stud(blade(a,4,.008).toArray(),weights,.05)
 // Blattsignet als Relief, bündig auf der äußersten Platte.
 if(k===2) {
  function mark(a,t,r){
   const h=floor(t)
   return blade(a,h,r).lerp(blade(a,h+1,r),t-h)
  }
  function inlay(a,t,b,z,w){
   const points=[mark(a,t,.024),mark(b,z,.024),mark((a+b)*.5-w,(t+z)*.5,.018),mark((a+b)*.5+w,(t+z)*.5,.018)]
   const ctr=mark((a+b)*.5,(t+z)*.5,.063)
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([ctr,...points].flatMap(p=>p.toArray()),3));g.setIndex([0,1,3,0,3,2,0,2,4,0,4,1]);g.computeVertexNormals()
   primitive(torso,'messing',g,weights,.981)
  }
  for(const sign of [-1,1]){
   inlay(.006*sign,4.173,.227*sign,3.349,.05)
   inlay(.008*sign,3.748,.216*sign,2.903,.046)
  }
  inlay(0,3.555,0,2.191,.062)
 }
 }
 // Ledermanschette am Oberarm und Armschienen
 const armP=(t,a,more=0)=>{
 let x=1.921+.205*t,z=-.164+.588*t,y=5.28-1.42*t
 let r=.497-.177*t+.084*sin(PI*t)+more
 return V(s*(x+r*sin(a)),y+.134*cos(a),z+(r+.055)*cos(a))
 }
 patch(torso,'leder',12,4,(u,j,t)=>{
 let a=u*Tau
 return [V(s*(1.728+.123*t+sin(a)*.544),5.947-.286*t+.064*sin(a),-.104+.659*cos(a)),.874,arm,[2*u,t]]
 },true,s<0)
 patch(torso,'leder',14,7,(u,j,t)=>[armP(t,u*Tau),.68,fore,[u*2,t]],true,s<0)
 for(let t of [0,1]){
 patch(torso,'naht',14,2,(u,j)=>[armP(t,u*Tau,-.205*j),.72,fore],true,(s<0)===(t===1))
 }
 for(let k=0;k<2;k++){
 const p=(u,t)=>{
 let a=(u-.5)*3.94+.497
 let v=(1-k)*.312+.104+t*.451-.156*(1-t)*sin(u*PI)
 return armP(v,a,.028+.056*t+.029*sin(u*PI))
 }
 patch(torso,'stahl',10,5,(u,j,t)=>[p(u,t),.92,fore,[u,t]],false,s<0)
 for(let u of [.1,.45,.9])stud(p(u,.7).toArray(),fore,.037)
 }
 for(let p of [.05,.896]){
 patch(torso,'messing',14,3,(u,j,t)=>[armP(p+.063*t,u*Tau,.013+.052*sin(PI*t)),j===1?.96:.44,fore],true,s<0)
 }
}
// Kreuzriemen
function strap(u,t){
 let y=7.104-t*2.455,w=u-.5,a=-.773+1.738*t+w*.319
 let ext=.239+.029*sin(PI*u)-.188*sm(.907,1,t)-.161*(1-sm(0,.177,t))
 return shell(y+w*.123,a,ext)
}
patch(torso,'leder',4,16,(u,j,t)=>[strap(u,t),1.16,chest(7.104-t*2.455),[t*1.556,u]],false)
for(let t of [.202,.286,.381,.564,.628,.689,.799,.886]){
 let p=strap(.5,t)
 stud(p.toArray(),chest(p.y),.04)
}
let buckle=strap(.5,.457)
ring(torso,buckle.toArray(),.256,.259,.093,4,spine,'messing',.044,.071)
jewel(torso,'bronze',buckle.toArray(),[.215,.218,.048],spine,.075,1,4)
leaf(torso,buckle.clone().add(V(0,0,.056)).toArray(),.174,.079,spine)
jewel(torso,'jade',buckle.clone().add(V(0,0,.095)).toArray(),[.069,.118,.053],spine,.091,1,4)
// Ledergurt, Schließe und Taschen
let bw=chest(4.58)
patch(torso,'leder',32,5,(u,j,t)=>{
 let a=(u-.5)*Tau
 return [V((1.102+.022*sin(PI*t))*sin(a),4.859-.432*t+.117*sin(a),(.988+.032*sin(PI*t))*cos(a)-.059),1.121,bw,[4*u,t]]
})
for(let k of [-1,1]){
 for(let a of [.382,.618,1.04,1.571,2.273,2.61,PI-.15]){
 stud([k*sin(a)*1.13,4.641+.117*sin(k*a),1.018*cos(a)-.054],bw,.051)
 }
 let cx=.765*k,y=4.261+.111*k
 let makeBag=(x,d,z)=>V(cx+x*.81+z*.593*k,y+d,.778+z*.81-x*.593*k)
 patch(torso,'leder',12,5,(u,j,t)=>{
 let r=[.417,.96,1,.97,.43][j]
 return [makeBag(sin(u*Tau)*.317*r,.334-.697*t,.253*r*cos(Tau*u)),.817,bw,[u*1.5,t]]
 })
 patch(torso,'leder',8,4,(u,j,t)=>{
 let x=u*2-1
 return [makeBag(x*.327,.367-.391*t+.103*x*x,[.031,.22,.303,.307][j]-.116*x*x),1.266,bw,[u*.65,t]]
 },false)
 stud(makeBag(0,.082,.34).toArray(),bw,.068)
 tiltedBox(torso,'bronze',makeBag(0,.285,-.062).toArray(),[.106,.478,.172],bw,.028,.59*k)
}
tiltedBox(torso,'bronze',[0,4.64,.95],[.602,.409,.087],bw,.094)
ring(torso,[0,4.654,1.018],.306,.237,.108,8,bw,'messing',0,.094)
for(let s of [-1,1])for(let i=0;i<3;i++)leaf(torso,[s*(.071+.023*i),4.576+i*.064,1.045],.087,-s*.836,bw,i===0?'bronze':'messing')
leaf(torso,[0,4.687,1.054],.134,0,bw)
// Eingeschlagene Kanten des Gürtels und der Brustplatten.
for(let e of [0,1]){
 patch(torso,'naht',32,2,(u,j)=>{
 let a=(u-.5)*Tau
 return [V((1.102-.209*j)*sin(a),4.859-.432*e+.117*sin(a),(.988-.223*j)*cos(a)-.059),.65,bw]
 },true,e===0)
}
// Offener Stirnreif. Das Ohrenskelett ist frei beweglich.
function circ(a,t){
 let y=8.551-.158*t+.011*cos(6*a)-.032*cos(a)
 let r=.605+.113*t
 return V(r*sin(a),y,.719+(.645+.145*t)*cos(a))
}
patch(crown,'bronze',24,4,(u,j,t)=>[circ(u*Tau,t),j===1?1.311:.752])
for(let i of [0,.83]){
 patch(crown,'messing',24,2,(u,j,t)=>{
 let v=circ(u*Tau,i+.174*t)
 v.x*=1.025;v.z=.719+(v.z-.719)*1.02
 return [v,j?.94:1.16]
 })
}
for(let s of [-1,1]){
 for(let i=0;i<3;i++){
 let t=i/2
 leaf(crown,[s*(.141+.115*i),8.509+.035*i,1.423-.183*t],.158-.027*t,-s*.961,spine)
 }
}
jewel(crown,'bronze',[0,8.398,1.482],[.155,.196,.083],spine,0,1,4)
ring(crown,[0,8.401,1.532],.126,.165,.118,4,spine)
jewel(crown,'jade',[0,8.405,1.554],[.086,.12,.048],spine,0,1,4)
function acc(type,a){
 return doc.createAccessor().setType(type).setArray(a).setBuffer(buf)
}
let extra=0
for(let b of Object.values(groups)){
 let name=(b.part==='Hut'?'Krone_':'Ruestung_')+b.mat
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
 node.setExtras({slot:b.part,dye:b.mat==='tuch'})
 extra+=b.f.length/3
}

// Nur verdeckte Fellkarten entfernen. Die freien Gelenke und Beine bleiben vollständig.
for(let o of nodes){
 const k=o.getName()
 if(k!=='Body'&&k!=='Fur_Body')continue
 const p=o.getMesh().listPrimitives()[0],idx=p.getIndices().getArray(),pos=p.getAttribute('POSITION').getArray(),ids=[]
 if(k==='Fur_Body'){
 for(let i=0;i<idx.length;i+=3){
 let j=idx[i]*3,x=abs(pos[j]),y=pos[j+1]
 if(y>7.23&&x<.77||y<3.41&&x<1.46||x>1.59&&y<3.99||x>1.48&&y>5.33&&y<5.64)ids.push(...idx.subarray(i,i+3))
 }
 p.setIndices(acc('SCALAR',Uint16Array.from(ids)))
 }else{
 for(let j=0;j<pos.length;j+=3){
 let x=pos[j],y=pos[j+1]
 let f=sm(3.21,4.0,y)*(1-sm(7.033,7.659,y))*(1-sm(1.02,1.49,abs(x)))
 pos[j]*=1-.133*f
 pos[j+2]*=1-.256*f
 }
 }
}
await doc.transform(prune({keepLeaves:true}),dedup(),prune({keepLeaves:true}))
console.log('Dreiecke der Ausrüstung',extra,'Gesamtzahl',root.listMeshes().reduce((n,m)=>n+m.listPrimitives()[0].getIndices().getCount()/3,0))
await io.write(output,doc)
