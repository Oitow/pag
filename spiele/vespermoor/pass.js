import * as T from './vendor/three.js'
import {knight,king,finish,sin,cos,min,max,PI,V} from './art.js'
import {poseKnight,poseKing} from './motion.js'
import {drake,poseDrake} from './drake.js'
import {ridgeWorld,height} from './range.js'
const $=id=>document.getElementById(id)
const world=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.065,430)
const levelCam=new T.OrthographicCamera(-12,12,8,-8,.1,80)
let renderer
try{renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})}
catch(e){$('loading').textContent='Der Aschengrat benötigt WebGL 2. Öffne den Link in einem Browser mit Grafikbeschleunigung.';throw e}
document.body.prepend(renderer.domElement)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
const player=knight(world),lord=king(world),wyrm=drake(world)
finish()
const land=ridgeWorld(world)
const actors=[lord,player,wyrm],tags=[...document.querySelectorAll('.tag')]
const chest=new T.PointLight(0xff4313,1.71,2.4)
lord.body.add(chest);chest.position.set(0,1.51,1.5)
const glow=new T.PointLight(0xff4816,0,2.2)
wyrm.jaw.add(glow);glow.position.set(0,.29,1.26)
const contact=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.04,.026,.03,.69*pow(max(0.,1.-dot(v,v)),2.));}'})
const blobs=actors.map((rig,i)=>{
 const r=[5.7,1.59,6.45][i]
 let blob=new T.Mesh(new T.PlaneGeometry(r,i===2?7.2:r*.76),contact)
 blob.rotation.x=-PI/2;blob.position.y=.018;rig.root.add(blob);return blob
})
// Frame the background with a perspective lens. Only the comparison uses a
// separate orthographic projection so depth cannot inflate a head or wing.
const measured=new T.Scene()
for(const light of world.children.filter(o=>o.isLight)){
 const b=light.clone();b.castShadow=false;measured.add(b)
}
const modes=['trail','eye','lineup'],keys=new Set()
let mode=0,t=0,last=performance.now(),paused=false,hidden=false,roar=-1,phase=0,speed=0,driftX=0,driftY=0
let yaw=0,pitch=.098,dist=6.25,walkYaw=PI,joy=null,pointer=null,first=true
let playerX=0,playerZ=0,hasMoved=false,touch=false,limitZ=21
function fit(){
 let ar=innerWidth/innerHeight
 let fov=ar<.87?76:ar<1.23?60:52
 return {fov,ar,tan:Math.tan(fov*PI/360)}
}
function startZ(){
 let {ar,tan}=fit()
 return max(16.7,11.9/(tan*ar)+.78)
}
function origin(){
 yaw=0;pitch=fit().ar<.85?.066:.092
 dist=6.25;playerX=0;playerZ=min(35,startZ()-dist);limitZ=max(21,playerZ+1);speed=0;phase=0;walkYaw=PI;hasMoved=false
}
function reset(){
 if(mode===2)view(0)
 origin();roar=-1;t=0;setPaused(false);clear()
}
function resize(){
 let ratio=min(1.48,1232/innerWidth,900/innerHeight)
 renderer.setSize(Math.round(innerWidth*ratio),Math.round(innerHeight*ratio),false)
 touch=matchMedia('(pointer:coarse),(max-width:800px)').matches
 if(!hasMoved)origin()
 else limitZ=max(limitZ,min(36,startZ()-5))
 view(mode)
}
function clear(){
 keys.clear();pointer=joy=null;driftX=driftY=0
 $('thumb').style.transform='none'
}
function view(m){
 mode=m;clear()
 modes.forEach((id,j)=>$(id).setAttribute('aria-pressed',j===m))
 $('measure').hidden=m!==2;$('joy').hidden=m===2
 $('hint').textContent=m===2?(innerWidth<560?'Für mehr Details ins Querformat drehen':'Leertaste · Brüllen      /      H · Anzeige ausblenden'):touch?'Links laufen · Rechts umsehen · Kopf zum Brüllen antippen':'WASD · Laufen     /     Ziehen · Umsehen     /     Leertaste · Brüllen'
 blobs.forEach(b=>b.rotation.x=m===2?-1.488:-PI/2)
 const parent=m===2?measured:world
 for(let r of actors)if(r.root.parent!==parent)parent.add(r.root)
 player.root.visible=m!==1
 if(m===2){player.root.position.set(-.83,0,0);player.root.rotation.y=.071;lord.root.position.set(-5.71,0,0);wyrm.root.position.set(5.41,0,0)}
 else{lord.root.position.set(-5.03,0,0);wyrm.root.position.set(5.12,0,0)}
 lord.root.rotation.y=m===2?.071:.218;wyrm.root.rotation.y=m===2?-.25:-.54
}
function setPaused(v){
 paused=v;$('pauseIcon').setAttribute('d',v?'M6 4L19 12 6 20Z':'M8 6V18M16 6V18')
 $('pause').title=v?'Fortsetzen':'Pause';$('pause').ariaLabel=$('pause').title
 clear()
}
function toggleHUD(v){
 hidden=v;$('hud').hidden=v;$('restore').hidden=!v
 clear()
}
function cry(){
 if(paused)setPaused(false)
 roar=0
}
modes.forEach((id,i)=>$(id).onclick=()=>view(i))
$('call').onclick=cry;$('reset').onclick=reset;$('pause').onclick=()=>setPaused(!paused)
$('clear').onclick=()=>toggleHUD(true);$('restore').onclick=()=>toggleHUD(false)
window.onkeydown=e=>{
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)cry();return}
 if(e.repeat)return
 if(e.code==='KeyH')toggleHUD(!hidden)
 if(e.code==='KeyP')setPaused(!paused)
 if(e.code==='KeyR')reset()
 if(e.code==='Escape')toggleHUD(false)
 if(e.code.startsWith('Digit')&&+e.key>=1&&+e.key<=3)view(+e.key-1)
 keys.add(e.code)
}
window.onkeyup=e=>keys.delete(e.code)
window.onblur=clear
const pad=$('joy')
function stick(e){
 if(e.pointerId!==joy)return
 const b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,d=max(b.width*.326,Math.hypot(x,y))
 driftX=x/d;driftY=-y/d;$('thumb').style.transform='translate('+driftX*31+'px,'+(-driftY*31)+'px)'
}
pad.onpointerdown=e=>{if(joy!==null)return;joy=e.pointerId;pad.setPointerCapture(joy);stick(e)}
pad.onpointermove=stick
pad.onlostpointercapture=()=>{joy=null;driftX=driftY=0;$('thumb').style.transform='none'}
const canvas=renderer.domElement
canvas.onpointerdown=e=>{
 if(mode!==2&&pointer===null){
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)
 }
}
canvas.onpointermove=e=>{
 if(!pointer||e.pointerId!==pointer.id)return
 yaw-=(e.clientX-pointer.x)*.0063;pitch=max(-.71,min(1.08,pitch+(e.clientY-pointer.y)*.0046))
 pointer.x=e.clientX;pointer.y=e.clientY;hasMoved=true
}
canvas.onlostpointercapture=()=>pointer=null
canvas.onwheel=e=>{if(mode===0)dist=min(9,max(3.9,dist+e.deltaY*.004))}
function step(dt){
 if(mode===2)return
 if(!paused){
  let x=driftX+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
  let y=driftY+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))
  let power=Math.hypot(x,y)
  speed+=((power>.11?min(1,power):0)-speed)*(1-Math.exp(-dt*17))
  if(power>.11){
   hasMoved=true
   let dir=yaw+Math.atan2(x,-y)
   walkYaw+=Math.atan2(sin(dir-walkYaw),cos(dir-walkYaw))*(1-Math.exp(-dt*21))
   let pace=(keys.has('ShiftLeft')?7.3:4.6)*dt*speed
   playerX+=sin(dir)*pace;playerZ+=cos(dir)*pace;phase+=pace*2.9
   playerX=min(12.15,max(-12.15,playerX));playerZ=min(limitZ,max(-11.5,playerZ))
   for(let [x,z,r] of [[-5.03,0,1.83],[5.12,0,2.32],[4.43,1.18,1.93],[5.85,-1.47,1.54]]){
    let h=Math.hypot(playerX-x,playerZ-z)
    if(h<r){playerX=x+(playerX-x)*r/max(.001,h);playerZ=z+(playerZ-z)*r/max(.001,h)}
   }
  }
 }
 player.root.position.set(playerX,height(playerX,playerZ),playerZ)
 player.root.rotation.y=walkYaw
}
function poses(dt){
 if(roar>=0){roar+=dt;if(roar>4.55)roar=-1}
 $('call').setAttribute('aria-busy',roar>=0)
 const kingTime=roar<0?0:min(1,roar/2.4),dragonTime=max(0,(roar-.6)/3.95)
 poseKnight(player,t,mode===2?0:speed,phase,0,0,0,0)
 poseKing(lord,t,0,0,roar>=0?3:0,kingTime,0,0)
 poseDrake(wyrm,t,roar>.6?1:0,dragonTime)
 glow.intensity=wyrm.jaw.rotation.x*3.2
 chest.intensity=1.53+.35*sin(t*2.1)
}
function eye(){
 let {fov,ar}=fit()
 camera.aspect=ar;camera.fov=mode===1?max(fov,61):fov
 const range=mode===1?0:dist
 let forward=V(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))
 let x=playerX+sin(yaw)*range,z=playerZ+cos(yaw)*range
 let h=height(playerX,playerZ)+1.62
 if(mode===0){
  // Keep the follow camera outside either torso when walking behind a boss.
  let back=range
  for(let [cx,cz,r] of [[-5.03,0,1.7],[5.12,0,2.1]]){
   let dx=cx-playerX,dz=cz-playerZ,along=dx*sin(yaw)+dz*cos(yaw),side=dx*cos(yaw)-dz*sin(yaw)
   if(along>0&&Math.abs(side)<r)back=min(back,max(.06,along-Math.sqrt(r*r-side*side)-.18))
  }
  x=playerX+sin(yaw)*back;z=playerZ+cos(yaw)*back
  player.root.visible=back>1.3
  h=max(height(playerX,playerZ)+2.12-back*Math.tan(pitch),height(x,z)+.57)
 }
 camera.position.set(x,h,z)
 camera.lookAt(camera.position.clone().add(forward));camera.updateProjectionMatrix()
}
const box=new T.Box3()
function compare(){
 const ar=innerWidth/innerHeight
 let half=max(innerHeight<541?7.76:6.88,12.58/ar)
 let y=ar<.92?3.47:innerHeight<541?3.30:3.72
 let dist=min(25,max(21,half*1.52))
 camera.position.set(0,3.8,dist);camera.lookAt(0,y,0)
 camera.aspect=ar;camera.fov=2*Math.atan(half/dist)*180/PI;camera.updateProjectionMatrix()
 Object.assign(levelCam,{left:-half*ar,right:half*ar,top:half,bottom:-half})
 levelCam.position.set(0,y,18);levelCam.lookAt(0,y,0);levelCam.updateProjectionMatrix();levelCam.updateMatrixWorld()
 measured.updateMatrixWorld()
 for(let i=0;i<3;i++){
  const rig=actors[i],tag=tags[i],top=box.setFromObject(rig.root,true).max.y
  let v=V(rig.root.position.x,top+.1,0).project(levelCam)
  tag.style.left=(.5+.5*v.x)*100+'%'
  tag.style.top=(.5-.5*v.y)*100+'%'
  let label=top.toFixed(1).replace('.',',')+' m'
  if(tag.last!==label){tag.querySelector('span').textContent=label;tag.last=label}
 }
}
function draw(now){
 const dt=paused?0:min(.083,max(0,(now-last)/1000))
 last=now;t+=dt
 step(dt);poses(dt)
 if(mode===2)compare();else eye()
 land(camera,t,dt)
 renderer.autoClear=true
 renderer.render(world,camera)
 if(mode===2){
  renderer.autoClear=false;renderer.clearDepth();renderer.render(measured,levelCam)
 }
 if(first){$('loading').hidden=true;first=false}
 requestAnimationFrame(draw)
}
window.onresize=resize;resize();draw(last)
