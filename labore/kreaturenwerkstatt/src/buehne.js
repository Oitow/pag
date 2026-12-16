import * as T from 'three'
import {forest} from './wald.js'

export function buehne(canvas){
 const {sin,cos,min,max,hypot}=Math
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true})
 const szene=new T.Scene(),kamera=new T.PerspectiveCamera(33,1,.08,175)
 const licht=(c,k,x,y,z)=>{let l=new T.DirectionalLight(c,k);l.position.set(x,y,z);szene.add(l);return l}
 szene.add(new T.HemisphereLight(0xdce9ff,0xd8b18f,1.63))
 const sonne=licht(0xffead3,2.52,-8,10,8)
 licht(0xffdfae,5.27,3,5,-7);licht(0xb2d1f6,.84,6,3,5);licht(0xffe2c6,.49,-2,1.2,8)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 forest(szene,sonne)
 let modell,mixer,aktionen,bereit=false,zuletzt=0,zeit=0,aktion=0,angehalten=false,schwenk=false,netz=false
 let yaw=-.32,pitch=.038,zoom=1,hoehe=11,augen=8,dirty=true,still=false
 let zeitStart=0
 function groesse(){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 renderer.setPixelRatio(min(devicePixelRatio,1.85,Math.sqrt(2190000/(w*h))))
 renderer.setSize(w,h,false);kamera.aspect=w/h;kamera.updateProjectionMatrix();dirty=true
 }
 new ResizeObserver(groesse).observe(canvas)
 groesse()
 function gitter(v){
 netz=v
 modell?.figur.traverse(o=>{if(o.isMesh)o.material.wireframe=netz})
 dirty=true
 }
 function zeigen(m,p){
 if(modell){
 mixer.stopAllAction();mixer.uncacheRoot(modell.figur);szene.remove(modell.figur);modell.dispose()
 }
 modell=m
 m.figur.scale.setScalar(1/m.faktor)
 szene.add(m.figur)
 mixer=new T.AnimationMixer(m.figur)
 aktionen=m.clips.map(c=>mixer.clipAction(c).play())
 augen=8.09+4.35*(p.beine/100-1)
 hoehe=augen+(p.kopf/100)*(p.hut==='magier'?1.09+1.68*p.spitze/100:.54+.88*p.ohren/100)
 gitter(netz);bereit=true
 malen()
 }
 function malen(){
 if(!bereit)return
 let alter=zeit-zeitStart,kurve=T.MathUtils.smoothstep
 let d=aktionen[aktion].getClip().duration
 if(aktion&&alter>d){
 aktion=0;alter=0;canvas.dispatchEvent(new Event('ruhe'))
 }
 const misch=aktion?kurve(alter,0,.32)*(1-kurve(alter,d-.33,d)):0
 aktionen.forEach((a,i)=>{a.time=i?alter%a.getClip().duration:zeit%8;a.weight=i?(i===aktion?misch:0):1-misch})
 mixer.update(0)
 const rand=canvas.clientWidth<700?39:54
 const luft=min(.17,rand/canvas.clientHeight)
 let weit=max(hoehe*2.048/(1-luft),11.3/kamera.aspect)
 let dist=weit*zoom
 const nah=1-kurve(zoom,.34,1),heul=aktion===2?kurve(alter,0,1.7)*(1-kurve(alter,3.8,5)):0
 let y=T.MathUtils.lerp(hoehe*(.503-luft*.61),augen+.13,nah)+.15*heul
 let ziel=new T.Vector3(0,y,.7*nah)
 let p=max(pitch,Math.asin((1.12-y)/max(dist,y-1.11)))
 kamera.position.set(sin(yaw)*dist*cos(p),sin(p)*dist,cos(yaw)*dist*cos(p)).add(ziel);kamera.lookAt(ziel)
 renderer.render(szene,kamera);dirty=false
 }
 function tick(jetzt){
 let dt=min(.08,(jetzt-zuletzt)/1000);zuletzt=jetzt
 if(!still&&!document.hidden&&bereit){
 if(!angehalten)zeit+=dt
 if(schwenk)yaw+=dt*.39
 if(!angehalten||schwenk||dirty)malen()
 }
 requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
 let finger=new Map()
 const abstand=()=>{let [a,b]=[...finger.values()];return hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
 function vergroessern(f){
 zoom=T.MathUtils.clamp(zoom*f,.231,1.26);dirty=true
 canvas.dispatchEvent(new Event('ausschnitt'))
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);finger.set(e.pointerId,e)}
 canvas.onpointermove=e=>{
 const alt=finger.get(e.pointerId)
 if(!alt)return
 const v=finger.size===2?abstand():0
 finger.set(e.pointerId,e)
 if(finger.size===2)vergroessern((v+1)/(abstand()+1))
 else {yaw-=(e.clientX-alt.clientX)*.009;pitch=T.MathUtils.clamp(pitch+(e.clientY-alt.clientY)*.005,-.25,.78)}
 dirty=true
 }
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>finger.delete(e.pointerId)
 canvas.onwheel=e=>{e.preventDefault();vergroessern(Math.exp(T.MathUtils.clamp(e.deltaY,-150,150)*.00167))}
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 return {zeigen,gitter,malen,
 stoppen:v=>{angehalten=v;dirty=true},drehen:v=>{schwenk=v;dirty=true},
 pose:i=>{aktion=i;zeitStart=zeit;dirty=true},
 portrait:()=>{zoom=zoom<.73?1:max(.415,.225/kamera.aspect);yaw=-.22;pitch=.025;dirty=true},
 get nah(){return zoom<.73},
 bild:(a,t,z,w,h)=>{still=true;aktion=a;zeit=t;zeitStart=0;zoom=z;yaw=w;pitch=h;malen();return canvas.toDataURL('image/webp',.94)}
 }
}
