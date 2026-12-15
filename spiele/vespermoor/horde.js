import * as T from './vendor/three.js'
import {knight,king,finish,V} from './art.js'
import {poseKnight,poseKing} from './motion.js'
import {drake,poseDrake} from './drake.js'
import {ridgeWorld,height} from './range.js'
import {Battle} from './siege.js'
import {ratArmy} from './vermin.js'
const $=id=>document.getElementById(id)
const {min,max,sin,cos,PI,exp,random}=Math
const canvas=$('world'),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.09,430)
let renderer
try{renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'})}
catch(e){$('loading').textContent='Bitte öffne das Spiel in einem Browser mit WebGL 2.';throw e}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
const rigs=[knight(scene),king(scene),drake(scene)]
finish()
const rats=ratArmy(scene),terrain=ridgeWorld(scene)
const sun=scene.children.find(a=>a.isDirectionalLight&&a.castShadow)
sun.position.set(-15,23,-12)
const flare=new T.PointLight(0xff741a,0,9);scene.add(flare)
const shadow=new T.InstancedMesh(new T.CircleGeometry(1,12),new T.MeshBasicMaterial({color:0x100d0b,transparent:true,opacity:.48,depthWrite:false}),100)
shadow.frustumCulled=false;scene.add(shadow)
const tmp=new T.Object3D()
const names=['Ritterin','Hirschkönig','Skarra','Silberratte']
const symbols=['M5 10L7 5 12 2 17 5 19 10 17 19 13 22 13 13 18 10 6 10 11 13 11 22 7 19Z','M2 2L4 8 9 10 6 3M22 2L20 8 15 10 18 3M12 22L6 12 12 9 18 12ZM9 13L10 15M15 13L14 15','M2 4L11 7 19 3 16 8 22 14 18 16 13 13 16 21 5 17 9 12ZM14 10L16 11','M6 11C-1 6 6 2 10 7L14 7C18 2 25 6 18 11L12 21ZM8 12L10 13M16 12L14 13']
let game,rate=1,paused=false,auto=false,again=0,clock=0,lag=0,rank=0,last=performance.now(),message=0,shake=0,mode=0,selected=0,angle=0,tilt=.67,zoom=1,ready=true,storage=true
try{rank=Math.max(0,parseInt(localStorage.getItem('vespermoor.hunt'),10)||0)}catch{storage=false}
let audio,sound=false,nextTone=0
function tone(freq,duration,vol,type='sine'){
 if(!sound||!audio)return
 const now=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
 o.type=type;o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(freq*.34,now+duration)
 g.gain.value=vol;g.gain.exponentialRampToValueAtTime(.0001,now+duration)
 o.connect(g);g.connect(audio.destination);o.start();o.stop(now+duration)
}
$('sound').onclick=()=>{
 if(!window.AudioContext)return note('Audio nicht verfügbar')
 audio??=new AudioContext();audio.resume();sound=!sound
 $('soundPath').setAttribute('d',sound?'M16 8Q20 12 16 16M19 5Q25 12 19 19':'M16 9L22 15M16 15L22 9')
 tone(580,.19,.09)
}
function note(msg){$('message').textContent=msg;message=2.1;$('message').hidden=false}
const effects=[],ring=new T.RingGeometry(.939,1,44),arc=new T.RingGeometry(.86,1,26,1,-1.34,2.68),spark=new T.OctahedronGeometry(1,0)
const particles=new T.InstancedMesh(spark,new T.MeshBasicMaterial(),850)
particles.frustumCulled=false;scene.add(particles)
const c=new T.Color(),specks=[]
function blast(p,n,color,size,power){
 for(let i=0;i<n;i++){
  const a=random()*2*PI,s=random()*power
  specks.push({x:p.x,y:height(p.x,p.z)+.49,z:p.z,vx:s*cos(a),vy:1+random()*power,vz:s*sin(a),age:0,l:.2+random()*.42,color,size:size*(.5+random())})
 }
}
function shock(a,color,r,d,cut=false){
 const o=new T.Mesh(cut?arc:ring,new T.MeshBasicMaterial({color,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 o.rotation.order='YXZ';o.rotation.set(-PI/2+(cut?.23:0),a.yaw-PI/2,0)
 o.position.set(a.x,height(a.x,a.z)+(cut?1:.21),a.z)
 effects.push({o,age:0,r,d});scene.add(o)
}
function event(id,a,b){
 if(id==='wave'){if(game?.state==='battle')note(game.wave===4?'Die Rattenkönigin erscheint':'Welle '+game.wave);return}
 if(id==='hit'){
  blast(a,6,a.type==null?0xff5523:0xffc365,.067,3.8)
  if(clock>nextTone){tone(174,.12,.064,'triangle');nextTone=clock+.077}
 }
 if(id==='fall')blast(a,10,0x592b1d,.12,3)
 if(id==='heal'){shock(a,0x72ffff,5,.7);tone(520,.71,.08)}
 if(id==='slam'||id==='sweep'){
  shock(a,0xffaf52,4.7,.48,id==='sweep');blast(a,46,0xffae43,.113,6.6);shake=.18;tone(105,.66,.29)
 }
 if(id==='cut'){shock(a,0xfff6dc,2.1,.22,true);tone(580,.135,.06,'triangle')}
 if(id==='fire'){
  effects.push({p:V(b.x,height(b.x,b.z)+.36,b.z),age:0,d:.54})
  blast(b,68,0xff6312,.22,6);shock({...b,yaw:0},0xff5711,3.1,.4);tone(91,.76,.14,'sawtooth')
 }
 if(id==='summon'){note('Die Königin ruft Verstärkung');shock(a,0xe53a1a,5,.74);tone(82,1,.2)}
}
function drawEffects(dt){
 particles.count=0;flare.intensity=0
 function dot(x,y,z,r,col){
  if(particles.count>=850)return
  tmp.position.set(x,y,z);tmp.scale.setScalar(r);tmp.rotation.set(x,y,z);tmp.updateMatrix()
  particles.setMatrixAt(particles.count,tmp.matrix);particles.setColorAt(particles.count++,c.setHex(col))
 }
 for(let i=effects.length-1;i>=0;i--){
  const e=effects[i],f=(e.age+=dt)/e.d
  if(f>1){if(e.o){scene.remove(e.o);e.o.material.dispose()}effects.splice(i,1);continue}
  if(e.o){e.o.scale.setScalar(e.r*(.28+.72*(1-(1-f)**2)));e.o.material.opacity=1-f}
  else{
   const start=rigs[2].jaw.localToWorld(V(0,.15,1.58))
   flare.position.copy(e.p);flare.position.y+=1;flare.intensity=(1-f)*49
   for(let j=0;j<90;j++){
    const u=(j/90+f*3)%1,r=(.11+.95*u)*(1-.72*f)
    const p=start.clone().lerp(e.p,u)
    dot(p.x+r*sin(21*j),p.y+r*cos(j*4),p.z+r*cos(j*7),r*.57,j%3===0?0xffef99:j%3===1?0xff4b0d:0xff9918)
   }
  }
 }
 for(let i=specks.length-1;i>=0;i--){
  const p=specks[i],f=(p.age+=dt)/p.l
  if(f>=1){specks.splice(i,1);continue}
  p.x+=dt*p.vx;p.y+=dt*p.vy;p.z+=dt*p.vz;p.vy-=dt*12
  dot(p.x,p.y,p.z,p.size*(1-f),p.color)
 }
 particles.instanceMatrix.needsUpdate=true;if(particles.instanceColor)particles.instanceColor.needsUpdate=true
}
function pose(dt){
 let units=game.team.concat(game.rats)
 shadow.count=0
 for(const a of units){
  a.y=height(a.x,a.z)
  if(a.dead>1)continue
  tmp.position.set(a.x,a.y+.041,a.z);tmp.rotation.set(-PI/2,a.yaw,0,'YXZ')
  tmp.scale.set(a.r*1.11,a.r*1.38,1);tmp.updateMatrix();shadow.setMatrixAt(shadow.count++,tmp.matrix)
 }
 shadow.instanceMatrix.needsUpdate=true
 rats(game.rats.concat(game.team.slice(3)),clock)
 rigs.forEach((rig,i)=>{
  const a=game.team[i],r=rig.root
  r.position.set(a.x,a.y,a.z);r.rotation.set(0,a.yaw-[.22,.31,.89][i]*max(0,1-game.time*2),0)
  a.speed=(a.speed||0)+(a.move-(a.speed||0))*(1-exp(-14*dt))
  const args=[rig,clock,a.speed,a.phase,a.act,a.f,a.hit*3,a.dead]
  if(!i)poseKnight(...args,a.turn%2?1:-1)
  if(i===1)poseKing(...args)
  if(i===2){
   poseDrake(rig,clock,a.act,a.f)
   if(a.act){
    const lift=sin(PI*a.f)
    rig.chest.position.y+=lift*.94
    rig.jaw.rotation.x+=.43*lift
    rig.wings.forEach(w=>w.base.rotation.z+=w.s*.64*lift*sin(6.28*a.f))
   }
   r.rotation.z=min(a.dead,1)*1.39;r.position.y-=min(1,a.dead)*1.25
  }
 })
 drawEffects(dt)
}
const focus=V(),desired=V(),pos=V(),look=V()
let snap=true
function frame(dt){
 const ar=camera.aspect,phone=ar<.87,fov=phone?69:50
 camera.fov=fov;camera.updateProjectionMatrix()
 let a=game.team[selected]
 const start=game.state==='ready'
 const living=game.team.filter(a=>a.hp)
 const hero=living.length?living:game.team
 const x=hero.reduce((s,a)=>s+a.x,0)/hero.length,z=hero.reduce((s,a)=>s+a.z,0)/hero.length
 const boss=game.queen
 if(mode===0){
  const u=clock*.205
  const theta=start?(phone?1.89:.14):phone?1.66+.36*sin(u):.16+.56*sin(u*.66)
  const d=start?(phone?29:max(19.2,27/ar)):(phone?26.5:19.2)+2.6*cos(u)
  const pitch=start?(phone?.64:.265):(phone?.86:.585)+.15*sin(u)
  desired.set(start?(phone?-.7:-.55):boss?.hp?(boss.x+x)*.5:x+1.6,start?2:1.55,start?0:z*.67)
  pos.set(sin(theta)*d*cos(pitch),d*sin(pitch),cos(theta)*d*cos(pitch)).add(desired)
 }else if(mode===1){
  desired.set(0,0,0);pos.set(phone?-26:9,phone?34:27,phone?8:17)
 }else if(mode===2){
  desired.set(0,1.15,0);const r=zoom*(phone?26:19)
  pos.set(sin(angle)*r*cos(tilt),r*sin(tilt),cos(angle)*r*cos(tilt)).add(desired)
 }else{
  const d=[6.7,12.5,13,6.4][selected],yaw=a.yaw
  desired.set(a.x+sin(yaw)*2,[1.22,3.4,2.7,.8][selected],a.z+cos(yaw)*2)
  pos.set(a.x-sin(yaw)*d+cos(yaw)*d*.32,[4.4,7.4,7.2,3.8][selected],a.z-cos(yaw)*d-sin(yaw)*d*.32)
 }
 // Lift the chase camera clear of larger companions along the view line.
 if(mode===3){
  for(const other of living){
   if(other===a||other.r<1)continue
   const x=pos.x-a.x,z=pos.z-a.z
   const k=((other.x-a.x)*x+(other.z-a.z)*z)/(x*x+z*z)
   if(k>.05&&k<1.2&&Math.hypot(other.x-a.x-x*k,other.z-a.z-z*k)<other.r+1)pos.y=max(pos.y,10)
  }
 }
 const smooth=snap||mode===2?1:1-exp(-dt*(mode===3?4.3:2.4))
 camera.position.lerp(pos,smooth);focus.lerp(desired,smooth);snap=false
 camera.position.y=max(camera.position.y,height(camera.position.x,camera.position.z)+1.2)
 look.copy(focus);look.y+=shake*sin(clock*118);camera.lookAt(look)
}
function resize(){
 const k=min(1.25,1100/innerWidth,830/innerHeight)
 renderer.setSize(Math.round(innerWidth*k),Math.round(innerHeight*k),false)
 camera.aspect=innerWidth/innerHeight;snap=true
}
window.addEventListener('resize',resize);resize()
function setMode(n){
 mode=n;snap=true
 $('cam').lastElementChild.textContent=['Regie','Übersicht','Frei','Verfolgen'][n]
 note(['Automatische Kamera','Taktische Übersicht','Ziehen zum Drehen · Pinch zum Zoomen',names[selected]+' · Verfolgung'][n])
}
function reset(play=false){
 for(const e of effects)if(e.o){scene.remove(e.o);e.o.material.dispose()}
 effects.length=specks.length=0;message=0;shake=0;again=0;clock=lag=nextTone=0;paused=false;snap=true
 game=new Battle(rank,event)
 $('level').textContent='Aschengrat · '+(rank+1)
 $('out').hidden=true;$('start').hidden=false;$('call').hidden=true
 $('stance').lastElementChild.textContent='Vorstoß'
 $('squad').replaceChildren()
 game.team.forEach((a,i)=>{
  const el=document.createElement('button');el.className='member'
  el.innerHTML='<svg viewBox="0 0 24 24"><path d="'+symbols[i]+'"/></svg><span><b></b>'+names[i]+'<i class="vital"><i></i></i></span>'
  el.onclick=()=>{selected=i;setMode(3)}
  el.title=names[i]+' verfolgen';$('squad').append(el)
 })
 if(play)begin()
}
function begin(){
 game.start();$('start').hidden=true;$('call').hidden=false
 tone(130,.76,.14);note('Ratte antippen zum Fokussieren')
}
function panel(end=false){
 const win=game.state==='win'
 paused=true
 $('out').hidden=false;$('sub').textContent='Aschengrat · Jagd '+(game.rank+1)
 $('heading').textContent=end?win?'Pass gesichert':'Überrannt':'Jagd pausiert'
 $('resume').textContent=end?win?'Nächste Jagd':'Erneut versuchen':'Fortsetzen'
 $('restart').hidden=end
 $('desc').textContent=end?game.kills+' besiegt in '+Math.round(game.time)+' Sekunden\n'+(win?(rank===1?'Die Silberratte folgt dir ab der nächsten Jagd.':'Das Team erreicht Stufe '+(rank+1)+'.')+'\n+7 % Leben und Schaden der Grundwerte.\nDie nächste Horde wird stärker.'+(storage?'':'\nFortschritt nur in dieser Sitzung.'):'Versuche es mit der Formation „Schutz“ und dem Rudelruf.'):'Tippe eine Ratte an, um das Team auf sie anzusetzen. Tippe ins Leere, um das Ziel zu lösen.\n\nSchutz hält das Team zusammen. Der Rudelruf heilt Verbündete und stößt Gegner zurück.\n\nTippe auf ein Teammitglied, um ihm zu folgen. Ziehen schaltet auf freie Kamera.'
 autoLabel()
}
function autoLabel(){
 $('auto').textContent='Auto-Jagd '+(auto?'an':'aus')+(again>0?' · '+Math.ceil(again)+' s':'')
 $('auto').classList.toggle('on',auto)
}
function end(){
 if(game.state==='win'){
  rank++;try{localStorage.setItem('vespermoor.hunt',String(rank))}catch{storage=false}
  tone(720,.85,.11)
 }
 if(auto)again=6
 panel(true)
}
$('resume').onclick=()=>{
 if(['win','loss'].includes(game.state))return reset(true)
 paused=false;$('out').hidden=true
}
$('restart').onclick=()=>reset()
$('pause').onclick=()=>panel()
$('auto').onclick=()=>{
 auto=!auto;again=auto&&['win','loss'].includes(game.state)?6:0;autoLabel()
}
$('go').onclick=begin
$('cam').onclick=()=>setMode((mode+1)%4)
$('rate').onclick=()=>{
 rate=rate===1?2:rate===2?.5:1;$('rate').textContent=String(rate).replace('.',',')+'×'
}
$('stance').onclick=()=>{
 game.guard=!game.guard;game.focus=null
 $('stance').lastElementChild.textContent=game.guard?'Schutz':'Vorstoß';note(game.guard?'Position halten':'Gegner verfolgen')
}
$('call').onclick=()=>{game.rally();note('Rudelruf · Heilung und Rückstoß')}
const pointers=new Map()
let drag=false,pinch=0
function gap(){const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
 if(!pointers.size)drag=false
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 canvas.setPointerCapture(e.pointerId)
 if(pointers.size===2){drag=true;pinch=gap();if(mode!==2)setMode(2)}
}
canvas.onpointermove=e=>{
 const p=pointers.get(e.pointerId);if(!p)return
 let dx=e.clientX-p.x,dy=e.clientY-p.y
 if(!drag&&Math.hypot(dx,dy)<6)return
 drag=true;p.x=e.clientX;p.y=e.clientY
 if(mode!==2){
  angle=Math.atan2(camera.position.x,camera.position.z)
  tilt=Math.atan2(camera.position.y,Math.hypot(camera.position.x,camera.position.z));setMode(2)
 }
 if(pointers.size>1){let g=max(1,gap());zoom=min(1.7,max(.33,zoom*pinch/g));pinch=g}
 else {angle-=dx*.006;tilt=min(1.51,max(.09,tilt+dy*.005))}
}
canvas.onwheel=e=>{if(mode!==2)setMode(2);zoom=min(1.7,max(.33,zoom+e.deltaY*.001))}
const screen=a=>V(a.x,a.y+.64*a.scale,a.z).project(camera)
canvas.onpointerup=e=>{
 pointers.delete(e.pointerId)
 if(drag||game.state!=='battle')return
 let pick=null,best=Infinity
 for(const a of game.rats)if(a.hp){
  const v=screen(a)
  if(Math.abs(v.z)>1)continue
  let d=Math.hypot((v.x+1)*innerWidth/2-e.clientX,(1-v.y)*innerHeight/2-e.clientY)
  if(d<best&&d<max(23,innerHeight*a.r/camera.position.distanceTo(V(a.x,a.y,a.z)))){best=d;pick=a}
 }
 game.focus=pick===game.focus?null:pick
 note(game.focus?'Fokus · '+['Riesenratte','Schattenratte','Panzerratte','Königin'][pick.type]:'Freie Zielwahl')
}
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
window.onkeydown=e=>{
 if(e.repeat)return
 if(e.code==='Escape'||e.code==='KeyP'){if(paused)$('resume').click();else panel();return}
 if(paused)return
 if(e.code==='Space'&&document.activeElement?.tagName!=='BUTTON'){e.preventDefault();if(game.state==='ready')begin();else $('call').click()}
 if(e.code==='KeyC')$('cam').click()
 if(e.code==='KeyF')$('stance').click()
}
function put(el,s){if(el.textContent!==s)el.textContent=s}
function hud(){
 const alive=game.rats.filter(a=>a.hp).length,q=game.queen
 put($('title'),q?'Rattenkönigin':'Welle '+game.wave+' / 3')
 $('bar').style.width=(q?q.hp/q.max:alive/[18,22,20][game.wave-1])*100+'%'
 put($('count'),(q?Math.ceil(q.hp)+' LP · ':'')+alive+' Gegner · '+game.kills+' besiegt')
 game.team.forEach((a,i)=>{
  const el=$('squad').children[i]
  put(el.querySelector('b'),Math.ceil(a.hp)+'')
  el.querySelector('.vital i').style.width=a.hp/a.max*100+'%'
  el.classList.toggle('on',mode===3&&selected===i)
 })
 $('call').disabled=game.call>0;put($('call').lastElementChild,game.call>0?Math.ceil(game.call)+' s':'Rudelruf')
 $('message').hidden=message<=0
 $('target').hidden=!game.focus
 if(game.focus){
  let p=screen(game.focus)
  $('target').hidden=Math.abs(p.z)>1
  $('target').style.left=((1+p.x)*50)+'%';$('target').style.top='calc('+((1-p.y)*50)+'% - 15px)'
 }
}
function draw(now){
 requestAnimationFrame(draw)
 const real=min(.24,(now-last)/1000);last=now
 if(paused){
  if(again){again=max(0,again-real);autoLabel();if(!again)reset(true)}
  return
 }
 const dt=real*(game.state==='ready'?1:rate)
 clock+=dt;message-=real;shake=max(0,shake-dt);lag+=dt
 while(lag>=1/60){game.step(1/60);lag-=1/60}
 pose(dt);frame(real);terrain(camera,clock,dt)
 renderer.render(scene,camera);hud()
 if(ready){$('loading').hidden=true;ready=false}
 if(['win','loss'].includes(game.state))end()
}
reset();draw(last)
