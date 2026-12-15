import * as T from './vendor/three.js'
import {king,knight,finish,V} from './art.js'
import {poseKnight,poseKing} from './motion.js'
import {drake,poseDrake} from './drake.js'
import {ratArmy} from './vermin.js'
import {tal,fahne} from './furt-tal.js'
import {anzahl} from './furt-regeln.js'
const {sin,cos,PI,max,min,ceil}=Math
const nimm=(x,z,skin,scale,winkel,index)=>({x,z,skin,scale,y:.22,phase:0,move:0,hit:0,dead:0,yaw:winkel,index})
export function bild(canvas){
 const scene=new T.Scene(),kamera=new T.PerspectiveCamera(42,1,.15,200)
 const render=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 render.shadowMap.enabled=true
 render.shadowMap.type=T.PCFShadowMap
 const welt=tal(scene)
 const ritter=knight(scene),bosse=[[king(scene),null,drake(scene)],[king(scene),null,drake(scene)]]
 const flaggen=Array.from({length:6},(_,i)=>fahne(scene,0,0,0,i>=3))
 finish()
 const ratten=ratArmy(scene,[36,24,24,2,36])
 const ringe=[0xffe399,0x68ffdc].map(farbe=>{
  const mesh=new T.Mesh(new T.RingGeometry(.96,1,64),new T.MeshBasicMaterial({color:farbe,transparent:true,side:T.DoubleSide,depthWrite:false}))
  mesh.rotation.x=-PI/2;scene.add(mesh)
  return mesh
 })
 const kreise=new T.InstancedMesh(new T.CircleGeometry(1,14),new T.MeshBasicMaterial({transparent:true,opacity:.38,color:0x151011,depthWrite:false}),105)
 kreise.frustumCulled=false;scene.add(kreise)
 const obj=new T.Object3D()
 function schatten(x,z,r,y=.26){
  obj.position.set(x,y,z);obj.rotation.set(-PI/2,0,0);obj.scale.set(r,r*.85,1)
  obj.updateMatrix();kreise.setMatrixAt(kreise.count++,obj.matrix)
 }
 function groesse(){
  const k=min(devicePixelRatio,1.8,1536/innerWidth,1334/innerHeight)
  render.setSize(Math.round(innerWidth*k),Math.round(innerHeight*k),false)
  kamera.aspect=innerWidth/innerHeight;kamera.updateProjectionMatrix()
 }
 window.addEventListener('resize',groesse);groesse()
 const funken=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),200)
 funken.frustumCulled=false;scene.add(funken)
 const farbe=new T.Color()
 function licht(x,y,z,r,c){
  if(funken.count>=200)return
  obj.position.set(x,y,z);obj.rotation.set(x,y,z);obj.scale.setScalar(r);obj.updateMatrix()
  funken.setMatrixAt(funken.count,obj.matrix)
  funken.setColorAt(funken.count++,farbe.setHex(c))
 }
 let ansicht=0,blick=0
 const position=V(),ziel=V(),punkt=V()
 function zeichne(s,k,t,dt,freude,zoom,orbit,uebersicht){
  const kampf=!!k
  ansicht+=(Number(kampf)-ansicht)*(1-Math.exp(-dt*5.5))
  blick+=(Number(uebersicht&&!kampf)-blick)*(1-Math.exp(-dt*5.5))
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
   ansicht=Number(kampf);blick=Number(uebersicht&&!kampf)
  }
  const breit=kamera.aspect
  const d=Math.max(14.4,9.45/breit)*zoom
  const abstand=max(39,33/breit)
  position.set(d*sin(orbit),4.6+d*.24,17+d*cos(orbit))
  ziel.set(0,s.wache===1?2.54:3.55,17)
  const hoch=max(30,40/breit)
  position.lerp(V(hoch*.09,hoch*.84,17+hoch*.52),blick)
  ziel.lerp(V(0,1.3,17),blick)
  position.lerp(V(0,abstand*.83,abstand*.57),ansicht)
  ziel.lerp(V(0,.35,1),ansicht)
  kamera.position.copy(position);kamera.lookAt(ziel)
  welt(t,s,kampf||blick>.25)
  const liste=[]
  kreise.count=0;funken.count=0
  for(const set of bosse)for(const rig of set)if(rig)rig.root.visible=false
  function chef(id,rot,x,z,winkel,phase,lauf,aktion,f){
   const rig=bosse[+rot][id]
   const faktor=kampf?.64:1
   const y=kampf?.14:.28
   schatten(x,z,faktor*1.94,y+.12)
   if(!rig){
    liste.push({...nimm(x,z,3,faktor*3.2,winkel,200),y,move:+lauf,phase,act:aktion,f})
    return
   }
   rig.root.visible=true;rig.root.scale.setScalar(faktor)
   rig.root.position.set(x,y,z);rig.root.rotation.y=winkel
   if(id===0)poseKing(rig,t,+lauf,phase,aktion,f,0,0)
   if(id===2){
    poseDrake(rig,t,aktion===3?1:aktion,f)
    if(kampf&&aktion&&f>.32&&f<.83){
     const maul=rig.jaw.localToWorld(V(0,.1,1.6))
     for(let j=0;j<52;j++){
      const u=(t*2.7+j/52)%1,r=.12+.62*u
      licht(maul.x+u*3.75*sin(winkel)+r*cos(17*j),
       maul.y*(1-u)+.65*u+r*sin(j*6.8),
       maul.z+u*3.75*cos(winkel),r*.48,j%2?0xff6916:0xffdd66)
     }
    }
   }
  }
  ritter.root.visible=!kampf
  flaggen.forEach(f=>f.visible=false)
  ringe.forEach(f=>f.visible=false)
  if(!kampf){
   chef(s.wache,false,0,17,s.wache===1?-.22:-.35,0,false,freude>0?3:0,1-freude)
   if(freude>0)for(let i=0;i<34;i++){
    const a=2.4*i+t,r=1.6+sin(i)*.78
    licht(r*sin(a),.25+4*(1-freude)+i%4*.25,17+r*cos(a),.12*sin(PI*freude),0xffcf52)
   }
   ritter.root.position.set(-2.2,.27,19.65);ritter.root.rotation.y=2.49
   poseKnight(ritter,t,0,0,0,0,0,0)
   schatten(-2.2,19.65,.59,.37)
   for(let i=0;i<anzahl(s);i++){
    const a=2*PI*i/anzahl(s)+t*.19,x=4.1*cos(a),z=16.5+4.4*sin(a)
    const b={...nimm(x,z,4,.65,-a,i),move:.74,phase:t*5.7+i}
    liste.push(b);schatten(x,z,.49,.33)
   }
  }else{
   const tier=k.tier,g=k.gruppen[k.ziel]
   const aktiv=g.kampf&&!tier.lauf
   const takt=k.zeit*.7
   chef(s.wache,false,tier.x,tier.z,tier.winkel,tier.phase,tier.lauf,aktiv?2:0,takt%1)
   ringe[0].visible=true;ringe[0].scale.setScalar(2.1)
   ringe[0].position.set(tier.x,.36,tier.z)
   if(k.effekt){
    const u=(k.zeit-k.effekt.zeit)/1.2
    ringe[1].visible=u<1;ringe[1].scale.setScalar(k.effekt.r*u)
    ringe[1].position.set(k.effekt.x,.41,k.effekt.z);ringe[1].material.opacity=1-u
   }
   for(const a of k.gruppen){
    if(!a.hp)continue
    const flagge=flaggen[a.id],richtung=a.rot?-1:1
    flagge.visible=true;flagge.position.set(a.x-2.36,.1,a.z+richtung*1.25)
    if(a.kampf&&!a.rot)for(let j=0;j<9;j++){
     const u=(j/9+t*1.65)%1
     licht(a.x+2.25*sin(j*4.6)+.45*u,.48+1.4*u,a.z-1.6+.5*sin(j),.105*(1-u),0xffbd51)
    }
    if(a.chef)chef(k.boss,true,a.x,a.z-2.75,a.winkel,a.phase,a.lauf,a.kampf?1:0,(t*.61)%1)
    const n=ceil(a.n*a.hp/a.max)
    for(let i=0;i<n;i++){
     const spalte=i%4,reihe=Math.floor(i/4)
     const dx=(spalte-(min(4,n-4*reihe)-1)*.5)*1.24
     const dz=reihe*1.38-.93
     const x=a.x+dx*cos(a.winkel)-dz*sin(a.winkel),z=a.z-dx*sin(a.winkel)-dz*cos(a.winkel)
     const b=nimm(x,z,a.rot?(a.i===2?1:0):a.i===1?2:4,a.rot?.86:a.i===1?.93:.79,a.winkel,i)
     b.y=Math.abs(z)<2?.04:.21;b.phase=a.phase+i;b.move=+a.lauf
     b.act=a.kampf;b.f=(t*1.25+i*.36)%1
     b.hit=a.kampf&&b.f>.49&&b.f<.58?.16:0
     liste.push(b);schatten(x,z,.61,b.y+.045)
    }
   }
  }
  funken.instanceMatrix.needsUpdate=true
  if(funken.instanceColor)funken.instanceColor.needsUpdate=true
  kreise.instanceMatrix.needsUpdate=true
  ratten(liste,t)
  render.render(scene,kamera)
 }
 function ort(x,z){
  punkt.set(x,1,z).project(kamera)
  return [(1+punkt.x)*innerWidth/2,(1-punkt.y)*innerHeight/2]
 }
 return {zeichne,ort}
}
