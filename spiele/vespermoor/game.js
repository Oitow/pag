import {makeStudio,cast} from './studio.js'
import * as T from './vendor/three.js'
import {node,knight,king,finish,sin,cos,abs,min,max,rand,tau,PI,V} from './art.js'
import {world} from './world.js'
import {poseKnight,poseKing,ease} from './motion.js'
const $=s=>document.getElementById(s),mobile=()=>getComputedStyle($('touch')).display!='none'
const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.05,220)
let renderer
try{renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})}
catch{document.body.innerHTML='<p style="padding:10vw">Vespermoor braucht WebGL 2. Öffne das Spiel in Chrome oder Firefox mit aktiver Grafikbeschleunigung.</p>';throw Error('WebGL 2')}
document.body.prepend(renderer.domElement)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
function resize(){
 let scale=min(1.3,1080/innerWidth,810/innerHeight)
 renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 $('hint').innerHTML=mobile()?'Links laufen · Rechts schlagen und rollen':'<strong>WASD</strong> Laufen <strong>Klick</strong> Schlag <strong>Leertaste</strong> Rolle <strong>Esc</strong> Menü'
}
resize();window.addEventListener('resize',resize)
const drift=world(scene),hero=knight(scene),beast=king(scene);finish()
const flash=new T.PointLight(0xff6523,0,5),core=new T.PointLight(0xea310b,2,2.95)
scene.add(flash);beast.body.add(core);core.position.set(0,1.51,1.5)
// Soft contact at the feet keeps the characters grounded in the haze.
const shadeMat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.046,.025,.05,.67*pow(max(0.,1.-dot(v,v)),2.));}'})
for(let rig of [hero,beast]){
 let size=rig==hero?1.63:4.7
 let shadow=new T.Mesh(new T.PlaneGeometry(size,size*.79),shadeMat)
 shadow.rotation.x=-PI/2;shadow.position.y=.024;rig.root.add(shadow)
}
const ring=new T.Mesh(new T.RingGeometry(.949,1,86),new T.MeshBasicMaterial({transparent:true,opacity:.88,color:0xff9a32,side:T.DoubleSide,depthWrite:false}))
ring.rotation.x=-PI/2;scene.add(ring)
let particles=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffca71}),110),bits=[],obj=new T.Object3D()
particles.frustumCulled=false;scene.add(particles)
function burst(x,y,z,n,power){
 flash.position.set(x,y+.4,z);flash.intensity=15
 for(let i=0;i<n;i++){
 let a=rand()*tau,r=(.36+rand())*power
 bits.push({x,y,z,dx:sin(a)*r,dy:rand()*power*1.35,dz:cos(a)*r,life:.27+rand()*.55})}
}
function sparks(dt){
 flash.intensity*=Math.exp(-dt*12)
 bits=bits.filter(q=>(q.life-=dt)>0).slice(-110);particles.count=bits.length
 bits.forEach((q,i)=>{q.x+=q.dx*dt;q.z+=q.dz*dt;q.y+=q.dy*dt;q.dy-=13*dt
 obj.position.set(q.x,q.y,q.z);obj.scale.set(.041,.114,.041).multiplyScalar(q.life*1.8);obj.rotation.set(q.dx+q.life*4,0,q.dz);obj.updateMatrix();particles.setMatrixAt(i,obj.matrix)})
 particles.instanceMatrix.needsUpdate=true
}
let ac,enabled=false
function note(a,b,d,v,type='sine'){
 if(!enabled)return
 let o=ac.createOscillator(),g=ac.createGain(),now=ac.currentTime
 o.type=type;o.frequency.value=a;o.frequency.exponentialRampToValueAtTime(b,now+d)
 g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(v,now+.017);g.gain.exponentialRampToValueAtTime(.0001,now+d)
 o.connect(g);g.connect(ac.destination);o.start();o.stop(now+d)
}
$('sound').onclick=()=>{ac??=new AudioContext();ac.resume();enabled=!enabled
 $('sound').ariaLabel=enabled?'Ton ausschalten':'Ton einschalten'
 $('waves').setAttribute('d',enabled?'M16 9Q19 12 16 15M19 6Q25 12 19 18':'M16 10L21 15M21 10L16 15')
 note(370,440,.491,.12)}
const keys=new Set()
let time=0,P,B,mode='play',ended='',active,shake,freeze,wave,buffer,joyX=0,joyY=0,ptr,angle,zoom,rate,clock,model,clip,drag,tilt,fade
function reset(){
 P={x:0,z:6.4,hp:100,sp:100,delay:0,phase:0,move:0,hit:0,act:0,t:0,dead:0,side:-1,dir:1,strafe:0}
 B={x:0,z:-2.4,hp:100,phase:0,move:0,hit:0,act:0,t:0,dead:0,yaw:0,wait:.51,count:0,rage:false}
 active=false;ended='';shake=freeze=0;bits=[];wave=buffer=null;flash.intensity=0;fade=0
 $('hint').style.opacity=1;resume()
}
function clear(){keys.clear();joyX=joyY=0;ptr=buffer=null;$('knob').style.transform='none'}
function resume(){document.activeElement?.blur();clear();mode='play';$('overlay').hidden=$('viewer').hidden=true;$('hud').hidden=false;hero.root.visible=beast.root.visible=true}
function pause(){
 clear();mode='pause';$('hud').hidden=$('viewer').hidden=true;$('overlay').hidden=false
 $('heading').textContent=ended||'Rast';$('resume').hidden=!!ended
 $('help').innerHTML=mobile()?'Links bewegen · Schwert zum Schlagen<br>Spirale zum Rollen · Ausdauer im Blick behalten':'WASD zum Laufen · Klick oder J zum Schlagen<br>Leertaste zum Rollen · Esc für Pause'
 if(ended)$('help').textContent=B.hp<=0?'Das Moor schweigt.':'Rolle im letzten Moment. Nach dem Doppelschlag bleibt Zeit für zwei Treffer.'
}
$('pause').onclick=pause;$('resume').onclick=resume;$('restart').onclick=reset
let elapsed=0,studio,playing=true,standalone=false
function gallery(initial=1,direct=false){
 clear();mode='view';model=initial;rate=1;standalone=direct
 studio??=makeStudio(hero,beast)
 $('hud').hidden=$('overlay').hidden=true;$('viewer').hidden=false
 $('exit').textContent=direct?'Zur Arena':'Zurück'
 $('exit').ariaLabel=$('exit').textContent
 selectModel(model)
}
function selectModel(i){
 model=(i+cast.length)%cast.length
 angle=model==2?-.39:model==1?.19:.36;tilt=model==2?.096:.04;zoom=1;drag=null
 studio.show(model);core.intensity=1.48
 let info=cast[model]
 $('kind').textContent=info.role;$('vname').textContent=info.name
 $('clip').replaceChildren(...info.clips.map(([label],i)=>new Option(label,i)))
 $('clip').selectedIndex=0;choose($('clip').selectedIndex)
 if(model===2)clock=1.13
 rate=1;updateSpeed()
 if(standalone)history.replaceState(null,'',location.pathname+'?figur='+['ritterin','hirschkoenig','skarra'][model])
}
function setPlaying(run){
 playing=run
 $('playIcon').setAttribute('d',run?'M8 5V19M16 5V19':'M6 4L19 12L6 20Z')
 $('play').ariaLabel=run?'Anhalten':'Abspielen'
}
function choose(n){clip=n;clock=elapsed=0;setPlaying(true)}
function updateSpeed(){$('speed').textContent=String(rate).replace('.',',')+'×'}
function leave(){
 scene.add(hero.root,beast.root);hero.root.visible=beast.root.visible=true
 if(standalone){history.replaceState(null,'',location.pathname);standalone=false;reset()}
 else pause()
}
$('models').onclick=()=>gallery();$('exit').onclick=leave
$('prev').onclick=()=>selectModel(model-1);$('next').onclick=()=>selectModel(model+1)
$('clip').onchange=e=>choose(+e.target.value)
$('speed').onclick=()=>{rate=rate===1?.5:rate===.5?.25:1;updateSpeed()}
$('magnify').onclick=()=>{zoom=zoom>.89?.7:zoom>.54?.45:1}
$('play').onclick=()=>setPlaying(!playing)
$('scrub').oninput=e=>{setPlaying(false);clock=+e.target.value*cast[model].clips[clip][1]/1000}
function want(id){
 if(mode!='play'||ended)return
 active=true;buffer={id,ttl:.255}
}
window.onkeydown=e=>{
 if(e.code=='Escape'||e.code=='KeyP'){if(mode=='play'&&!ended)pause();else if(mode=='view')leave();else if(!ended&&mode=='pause')resume();return}
 if(mode==='view'&&e.target.tagName!=='SELECT'&&e.target.tagName!=='INPUT'){
  if(e.code==='Space'){e.preventDefault();setPlaying(!playing)}
  if(e.code==='ArrowLeft')selectModel(model-1)
  if(e.code==='ArrowRight')selectModel(model+1)
 }
 if(mode!='play')return
 if(e.code=='Space')e.preventDefault()
 keys.add(e.code);if(e.repeat)return
 if(e.code=='Space'||e.code=='ShiftLeft')want(2)
 if(e.code=='KeyJ'||e.code=='KeyF')want(1)
}
window.onkeyup=e=>keys.delete(e.code)
window.onblur=()=>{clear();if(mode=='play'&&active&&!ended)pause()}
$('attack').onpointerdown=()=>want(1);$('evade').onpointerdown=()=>want(2)
let stick=$('stick')
function joystick(e){
 if(e.pointerId!=ptr)return
 let r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,m=max(r.width*.31,Math.hypot(x,y))
 joyX=x/m;joyY=-y/m;$('knob').style.transform='translate('+joyX*32+'px,'+(-joyY*32)+'px)'
}
stick.onpointerdown=e=>{ptr=e.pointerId;stick.setPointerCapture(ptr);joystick(e)}
stick.onpointermove=joystick;stick.onlostpointercapture=()=>{ptr=null;joyX=joyY=0;$('knob').style.transform='none'}
const canvas=renderer.domElement
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(mode=='view'){canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];return}
 if(e.pointerType!='touch')want(e.button==2?2:1)
}
canvas.onpointermove=e=>{if(mode=='view'&&drag){angle-=(e.clientX-drag[0])*.009;tilt=max(-.28,min(.7,tilt+(e.clientY-drag[1])*.006));drag=[e.clientX,e.clientY]}}
canvas.onlostpointercapture=()=>drag=null
canvas.onwheel=e=>{if(mode=='view')zoom=max(.33,min(1.4,zoom+e.deltaY*.001))}
const dist=()=>Math.hypot(P.x-B.x,P.z-B.z),yaw=()=>Math.atan2(P.x-B.x,P.z-B.z)
const duration=[0,3.09,2.57,2.4]
function hit(power){
 if(P.act==2&&P.t>.039&&P.t<.446||P.hit>.1||ended)return
 P.hp=max(0,P.hp-power);P.hit=.51;shake=.163;freeze=.067
 burst(P.x,1,P.z,19,3.1);note(121,33,.52,.22,'triangle')
 if(P.hp<=0){ended='Gefallen';P.act=0}
}
function attack(){
 let d=dist()
 if(d<3.36&&B.hp>0){
 B.hp=max(0,B.hp-7.5);B.hit=.255;shake=.071;freeze=.043
 burst(B.x+sin(yaw())*1.07,1.2,B.z+cos(yaw())*1.07,26,3.11)
 note(176,63,.44,.28,'triangle');note(532,313,.37,.075)
 if(B.hp<=0){ended='König gestürzt';wave=null;B.act=0;note(96,27,1.78,.26,'triangle')}
 }
}
function tick(dt){
 time+=dt;shake*=Math.exp(-dt*7);P.hit=max(0,P.hit-dt);B.hit=max(0,B.hit-dt)
 if(ended){
 if(P.hp==0)P.dead+=dt;else B.dead+=dt
 if(P.dead+B.dead>2.51)pause()
 return
 }
 let a=yaw(),d=dist(),s=sin(a),c=cos(a)
 let x=joyX+(keys.has('KeyD')||keys.has('ArrowRight'))-(keys.has('KeyA')||keys.has('ArrowLeft'))
 let y=joyY+(keys.has('KeyW')||keys.has('ArrowUp'))-(keys.has('KeyS')||keys.has('ArrowDown'))
 let m=Math.hypot(x,y)
 if(m>.12){active=true;x/=m;y/=m}else x=y=0
 if(active){fade+=dt;if(fade>.93)$('hint').style.opacity=0}
 let dx=c*x-s*y,dz=-s*x-c*y
 if(buffer){
 let cost=buffer.id==1?19:24
 if(!P.act&&P.sp>=cost){
 P.act=buffer.id;P.sp-=cost;P.t=0;P.delay=.41
 if(P.act==2){P.rx=m>.12?dx:s;P.rz=m>.12?dz:c;P.facing=Math.atan2(P.rx,P.rz);note(141,34,.28,.092,'triangle')}
 else{P.side*=-1;note(310,44,.239,.056,'triangle')}
 buffer=null
 }else if((buffer.ttl-=dt)<=0)buffer=null
 }
 P.delay-=dt;if(P.delay<0)P.sp=min(100,P.sp+31*dt)
 P.move+=((!P.act&&m>.12?1:0)-P.move)*min(1,dt*17)
 P.phase+=dt*13*P.move
 if(!P.act){P.dir=y;P.strafe=x;P.x+=dx*dt*4.62;P.z+=dz*dt*4.62}
 else{
 let before=P.t;P.t+=dt
 if(P.act==2){
 let v=dt*8.15*(1-ease(P.t,.22,.588))
 P.x+=P.rx*v;P.z+=P.rz*v
 }else{
 if(P.t<.251&&d>2){P.x-=s*dt*2.83;P.z-=c*dt*2.83}
 if(before<.261&&P.t>=.261)attack()
 }
 if(P.t>=(P.act==1?.664:.605)){P.act=0;P.t=0}
 }
 if(ended)return
 a=yaw();d=dist()
 let moving=false
 if(active){
 if(!B.act||B.t<.205){
 let diff=a-B.yaw;B.yaw+=Math.atan2(sin(diff),cos(diff))*min(1,dt*5.35)
 }
 if(!B.act){
 B.wait-=dt
 if(!B.rage&&B.hp<=50){B.rage=true;B.act=3;B.t=0;note(116,32,1.6,.151,'sawtooth')}
 else if(d>3.76){
 moving=true
 let v=(B.rage?2.54:1.824)*dt
 B.x+=sin(B.yaw)*v;B.z+=cos(B.yaw)*v
 }else if(B.wait<0){
 B.act=[1,2,2,1][B.count++%4];B.t=0;note(60,106,.83,.11,'triangle')
 }
 }else{
 let before=B.t
 B.t+=dt*(B.rage?1.19:1)/duration[B.act]
 let impact=B.act==2?.447:.474
 if(before<impact&&B.t>=impact){
 let q=Math.cos(a-B.yaw),smash=B.act==1
 if(smash||B.act==3){
 let r=smash?2.94:0
 let bx=B.x+sin(B.yaw)*r,bz=B.z+cos(B.yaw)*r
 burst(bx,.11,bz,72,5.6);shake=.174;note(104,21,1,.41)
 wave={x:bx,z:bz,t:0,used:false,range:smash?5.4:10.4}
 if(smash&&d<4.6&&q>.482){hit(36);wave.used=true}
 }else{
 note(189,25,.639,.17,'triangle')
 if(d<4.64&&q>-.34)hit(29)
 }}
 if(B.t>=1){B.act=0;B.t=0;B.wait=B.rage?.18:.38}
 }
 }
 B.move+=((moving?1:0)-B.move)*min(1,dt*8);B.phase+=dt*B.move*(B.rage?4.6:3.47)
 if(wave){
 wave.t+=dt*8.5
 if(!wave.used&&abs(Math.hypot(P.x-wave.x,P.z-wave.z)-wave.t)<.349){hit(22);wave.used=true}
 if(wave.t>wave.range)wave=null
 }
 for(let obj of [B,P]){let r=Math.hypot(obj.x,obj.z),bound=obj==P?9.88:7.96;if(r>bound){obj.x*=bound/r;obj.z*=bound/r}}
 let delta=1.87-dist();if(delta>0){let a=yaw();P.x+=sin(a)*delta;P.z+=cos(a)*delta}
}
function meter(id,v){$(id).style.transform='scaleX('+v/100+')'}
function renderFight(){
 let a=yaw(),d=dist(),s=sin(a),c=cos(a)
 hero.root.position.set(P.x,0,P.z);hero.root.rotation.y=P.act==2?P.facing:a+PI
 beast.root.position.set(B.x,0,B.z);beast.root.rotation.y=B.yaw
 poseKnight(hero,time,P.move,P.phase,P.act,P.t/(P.act==1?.664:.605),P.hit*2,P.dead,P.side,P.dir,P.strafe)
 poseKing(beast,time,B.move,B.phase,B.act,B.t,B.hit*3.92,B.dead)
 ring.visible=!!wave
 if(wave){ring.position.set(wave.x,.083,wave.z);ring.scale.setScalar(wave.t);ring.material.opacity=1-ease(wave.t/wave.range,.64,1)}
 core.intensity=(B.rage?8:3)+1.4*sin(time*3)
 meter('life',P.hp);meter('plag',P.hp);meter('stam',P.sp);meter('bosslife',B.hp);meter('blag',B.hp)
 $('hurt').style.opacity=P.hit*1.86
 let portrait=camera.aspect<.82,close=1-ease(d,1.9,8.85)
 camera.fov=(portrait?68:55)+close*10;camera.updateProjectionMatrix()
 let back=(portrait?5.24:5.09)+close*.64,offset=(portrait?1.50:2.49)+close*.57,up=1.52+close*(portrait?.74:1.01)
 camera.position.set(P.x+s*back+c*offset,up+shake*(rand()-.5),P.z+c*back-s*offset)
 let lean=(portrait?.053:.164)+close*.007,look=(portrait?.015:.058)-close*.034
 camera.lookAt(B.x-c*lean*d,P.hp>0?up+look*(back+d)+shake*(rand()-.5):up,B.z+s*lean*d)
}
function renderView(dt){
 let length=cast[model].clips[clip][1]
 if(playing){
   if(clock>=length)clock=0
   clock+=dt*rate
   if(clock>=length){
    if(cast[model].clips[clip][0]==='Niederlage'){clock=length;setPlaying(false)}
    else{clock-=length;elapsed+=length}
   }
 }
 $('scrub').value=clock/length*1000
 $('scrub').style.setProperty('--u',clock/length*100+'%')
 $('seconds').value=clock.toFixed(2).replace('.',',')+' s'
 studio.frame(camera,model,clip,clock,angle,tilt,zoom,elapsed)
}
let last=performance.now()
function frame(now){
 let dt=max(0,min(.083,(now-last)/1000));last=now
 if(mode!='pause'){
 if(mode=='view'){renderView(dt)}
 else{
 if(freeze>0)freeze-=dt
 else{for(let left=dt;left>0;left-=1/90)tick(min(left,1/90));sparks(dt);drift(dt)}
 renderFight()
 }
 renderer.render(mode==='view'?studio.scene:scene,camera)
 }
 requestAnimationFrame(frame)
}
reset()
function route(){
 let idx=['#ritterin','#hirschkoenig','#skarra','#modelle'].indexOf(location.hash)
 if(idx<0)idx=['ritterin','hirschkoenig','skarra'].indexOf(new URLSearchParams(location.search).get('figur'))
 if(idx>=0)gallery(idx===3?1:idx,true)
 else if(mode==='view')leave()
}
window.onhashchange=route;route();frame(last)
