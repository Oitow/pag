import {namen,rollen,bestand,training} from './rudel.js'
import * as T from './vendor/three.js'
import {knight,king,finish,V} from './art.js'
import {poseKnight,poseKing} from './motion.js'
import {drake,poseDrake} from './drake.js'
import {ridgeWorld,height} from './valley.js'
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
function note(msg){$('message').textContent=msg;message=3.6;$('message').hidden=false}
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
 rats(game.rats.concat(game.team.filter(a=>a.kind===3)),clock)
 rigs.forEach((rig,i)=>{
  const a=game.team.find(a=>a.kind===i),r=rig.root;r.visible=!!a;if(!a)return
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
const key='vespermoor.expedition1',D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),camp={x:0,z:0}
let save={x:0,z:0,gold:0,kills:0,bond:false,queen:false,seen:[0,0,0,0],farm:null,time:Date.now()}
try{Object.assign(save,JSON.parse(localStorage.getItem(key))||{})}catch{storage=false}
const zone=p=>p.x<-14?1:p.x>14?2:0
const regions=['Goldheide','Dämmerwald','Aschenbruch']
let dirty=true,goal=null,focus=null,rest=0,pan=false,center=V(save.x,0,save.z),timer=0,first=true
function reward(type,n=1){
 save.gold+=n*[1,2,4,30][type];save.kills+=n;save.seen[type]+=n
 if(!save.bond&&(random()<1-.82**n||save.kills>=8))save.bond=true
 if(type===3)save.queen=true;dirty=true
}
function persist(){
 save.time=Date.now()
 try{localStorage.setItem(key,JSON.stringify(save))}catch{storage=false}
}
function offline(){
 const seconds=min(28800,(Date.now()-save.time)/1000)
 if(save.farm&&seconds>30){
 let type=zone(save.farm),n=Math.floor(seconds/(18+type*12)*(save.bond?1.5:1))
 if(n){let before=save.gold;reward(type,n);note('Offline-Jagd · '+n+' besiegt · +'+(save.gold-before)+' Glut');message=7}
 }
 persist()
}
offline()
game=new Battle(1,(id,a,b)=>{
 if(id==='wave')return
 event(id,a,b)
 if(id==='fall'&&a.type!=null){
 reward(a.type);a.back=13+random()*9
 
 }
})
game.rats=[];game.team=[];game.start();game.rank=0
const roster=new Battle(1).team
const reserve=new Map()
const treffer=game.hit.bind(game)
game.hit=(a,b,n,f)=>{
 const bonus=a.id===4&&a.turn%3===0?2:1
 treffer(a,b,n*(a.kraft||1)*bonus*(b.id===5?.5:1),f)
}
function recruit(){
 if(!dirty)return
 dirty=false
 const neu=bestand(save)
 for(let i of neu)if(!first)note(namen[i]+(save.aktiv.includes(i)?' tritt dem Team bei':' wartet im Lager'))
 for(const i of save.bekannt){
  const k=min(i,3)
  if(!reserve.has(i)){
   const a={...roster[k],id:i,x:save.x+[0,-2,-4,1,-1,2][i],z:save.z+[0,1,-2,1,-1,-1][i],yaw:PI}
   if(i>=4){a.skin=i===4?1:2;a.scale=i===4?1:1.35;a.r=a.scale*.61}
   reserve.set(i,a)
  }
  const a=reserve.get(i),ratio=a.hp/a.max
  a.kraft=1+.1*(save.stufen[i]-1)
  a.max=Math.round((i===5?245:roster[k].max)*a.kraft);a.hp=ratio*a.max
 }
 game.team=save.aktiv.map(i=>reserve.get(i))
 $('squad').replaceChildren()
 for(const a of game.team){
  const el=document.createElement('button');el.className='member'
  el.innerHTML='<svg viewBox="0 0 24 24"><path d="'+symbols[a.kind]+'"/></svg><span><b></b>'+namen[a.id]+' · '+save.stufen[a.id]+'<i class="vital"><i></i></i></span>'
  el.onclick=()=>{center.set(a.x,0,a.z);pan=false}
  $('squad').append(el)
 }
 first=false
}
recruit()
let seed=831
const rnd=()=> (seed=seed*16807%2147483647)/2147483647
function pack(x,z,n,type){
 for(let i=0;i<n;i++){
 let a=game.spawn(type,x+sin(i*2.4)*1.75,z+cos(i*2.4)*1.75)
 a.home={x:a.x,z:a.z};a.flank=0;a.phase=rnd()*6;a.leash=0
 if(type===3){a.hp=a.max=650;a.scale=3.3}
 }
}
pack(2,-7,3,0);pack(-7,4,1,0);pack(9,8,2,0)
for(let z of [-31,-18,0,18,31]){
 pack(-23-rnd()*10,z,3+Math.floor(rnd()*3),1)
 pack(23+rnd()*10,z,2,2)
 if(z)pack(rnd()*18-9,z,1+Math.floor(rnd()*4),0)
}
let boss=false
function walk(a,p,v,dt){
 let d=D(a,p);if(d<.12)return
 let s=min(d,v*dt),rot=Math.atan2(p.x-a.x,p.z-a.z)-a.yaw
 a.yaw+=Math.atan2(sin(rot),cos(rot))*min(1,dt*10)
 a.x+=(p.x-a.x)*s/d;a.z+=(p.z-a.z)*s/d;a.move=1;a.phase+=s*(a.kind===1?2:4.7)
}
function order(p,hunt=false,target=null){
 if(rest)return note('Das Team erholt sich')
 goal={x:max(-39,min(39,p.x)),z:max(-39,min(39,p.z))}
 save.farm=hunt?{...goal}:null;focus=target;pan=false
 if(hunt)note('Jagdgebiet aktiv · auch offline')
 else if(target)note('Angriff auf '+species[target.type])
 persist()
}
const species=['Riesenratte','Schattenratte','Panzerratte','Rattenkönigin']
function tick(dt){
 game.time+=dt;game.call=max(0,game.call-dt)
 if(!boss&&!save.queen&&save.kills>=20){boss=true;pack(22,23,1,3);note('Die Königin erwacht im Südosten')}
 recruit()
 if(rest>0){rest=max(0,rest-dt);if(!rest){for(let a of game.team){a.hp=a.max;a.dead=0;a.x=a.id*.48;a.z=a.id%2;a.act=0;a.f=0}if(save.farm)goal={...save.farm}}return}
 if(focus&&!focus.hp)focus=null
 const squad=game.team.filter(a=>a.hp),lead=squad[0]
 if(!lead){rest=5;save.x=save.z=0;focus=goal=null;note('Rückzug zum Lager');return}
 if(focus)goal=focus
 if(goal&&D(lead,goal)<.75)goal=null
 let target=focus,range=Infinity
 for(let b of game.rats){
 if(!b.hp)continue
 let d=D(lead,b)
 if(!focus){
 if((d<5.4||save.farm&&D(b,save.farm)<12&&D(lead,save.farm)<13)&&d<range){target=b;range=d}
 }
 }
 if(!target&&!goal&&save.farm&&D(lead,save.farm)>1)goal=save.farm
 const all=game.team.concat(game.rats)
 for(const a of all){
 a.move=0;a.cd-=dt;a.hit=max(0,a.hit-dt)
 a.x+=a.vx*dt;a.z+=a.vz*dt;a.vx*=exp(-5*dt);a.vz*=exp(-5*dt)
 if(!a.hp){
 a.dead+=dt
 if(a.type!=null&&a.type!==3&&a.dead>a.back){Object.assign(a,a.home,{dead:0,hp:a.max,act:0})}
 else if(a.kind!=null&&a.dead>9)Object.assign(a,{dead:0,hp:a.max*.6,x:lead.x,z:lead.z})
 continue
 }
 if(a.act){
 let f=a.f;a.f+=dt/a.duration
 if(f<.48&&a.f>=.48)game.strike(a)
 if(a.f>=1){a.act=0;a.f=0;a.cd=a.type!=null?.83:[.13,.53,1.52,.24][a.kind]}
 continue
 }
 if(a.type!=null){
 let b=squad.reduce((u,v)=>D(a,u)-u.r<D(a,v)-v.r?u:v)
 if((D(a,b)<6||a===target&&D(a,b)<10)&&D(a,a.home)<14){
 if(D(a,b)>a.r+b.r+.45)walk(a,b,3.2,dt)
 else {a.yaw=Math.atan2(b.x-a.x,b.z-a.z);if(a.cd<=0)game.attack(a,b,1,a.type===3?1.28:.67)}
 }else walk(a,{x:a.home.x+sin(clock*.52+a.index)*1.45,z:a.home.z+cos(clock*.36+a.index)*1.42},1,dt)
 }else{
 let k=a.kind
 if(target&&(!goal||focus||D(lead,target)<3.3||save.farm&&D(lead,save.farm)<12)){
 if(D(a,target)>target.r+[1.7,3.35,10,1.3][k])walk(a,target,5,dt)
 else{
 a.yaw=Math.atan2(target.x-a.x,target.z-a.z)
 if(a.cd<=0)game.attack(a,target,k===2?2:k===1?1+a.turn%2:1,[.74,1.61,1.7,.64][k])
 }
 }else{
 a.hp=min(a.max,a.hp+dt*a.max*.045)
 if(a===lead){if(goal)walk(a,goal,5,dt)}
 else walk(a,{x:lead.x+[0,-2.6,-4,1.4,2,-1.7][a.id],z:lead.z+[0,1.4,-2,1.4,-1.8,-1.6][a.id]},5.9,dt)
 }
 }
 }
 const live=all.filter(a=>a.hp&&D(a,lead)<17)
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
 const a=live[i],b=live[j],d=D(a,b)
 if(d>.001&&d<a.r+b.r){let s=(a.r+b.r-d)*.37/d,x=(a.x-b.x)*s,z=(a.z-b.z)*s;a.x+=x;b.x-=x;a.z+=z;b.z-=z}
 }
 save.x=lead.x;save.z=lead.z
}
const map=$('map'),ctx=map.getContext('2d')
function hud(){
 $('area').textContent=regions[zone(save)]
 $('loot').textContent=(save.gold-save.verbraucht)+' Glut · '+save.kills+' besiegt'+(rest?' · Rast '+Math.ceil(rest):'')
 $('message').hidden=message<=0;$('tip').hidden=clock>11||message>0
 $('farm').textContent=save.farm?'Jagd beenden':'Hier jagen'
 $('farm').classList.toggle('on',!!save.farm)
 $('call').disabled=game.call>0||rest>0;$('call').textContent=game.call?'Ruf · '+Math.ceil(game.call)+' s':'Rudelruf'
 game.team.forEach((a,i)=>{let el=$('squad').children[i];el.querySelector('b').textContent=Math.ceil(a.hp);el.querySelector('.vital i').style.width=a.hp/a.max*100+'%'})
 ctx.fillStyle='#283e34';ctx.fillRect(0,0,188,188);ctx.fillStyle='#5b472e';ctx.fillRect(62,0,64,188);ctx.fillStyle='#393744';ctx.fillRect(126,0,62,188)
 function dot(a,r,col){ctx.beginPath();ctx.arc(94+a.x*2.35,94+a.z*2.35,r,0,PI*2);ctx.fillStyle=col;ctx.fill()}
 if(save.farm)dot(save.farm,28,'#84ffe54f')
 for(let a of game.rats)if(a.hp)dot(a,a.type===3?8:3,a.type===3?'#ffee59':'#ff8466')
 dot(camp,6,'#efca72');if(goal)dot(goal,5,'#4ef1eb');dot(save,6,'white')
}
$('farm').onclick=()=>order(save,!save.farm)
$('home').onclick=()=>order(camp)
$('call').onclick=()=>game.rally()
$('rate').onclick=()=>{rate=rate===1?2:1;$('rate').textContent=rate+'×'}
function buch(){
 paused=true;$('out').hidden=false
 const hinweis=['','30 Glut sammeln','Königin im Südosten besiegen','Bis zu 8 Siege',save.seen[1]+'/12 Schattenratten · Westen',save.seen[2]+'/8 Panzerratten · Osten']
 $('desc').textContent=save.aktiv.length+'/4 aktiv · '+(save.gold-save.verbraucht)+' Glut · '+save.bekannt.length+'/6 entdeckt'
 const list=$('list');list.replaceChildren()
 for(let i of [0,3,1,2,4,5]){
  const row=document.createElement('section'),a=reserve.get(i),aktiv=save.aktiv.includes(i)
  row.innerHTML='<div><strong>'+namen[i]+(a?' · '+save.stufen[i]:'')+'</strong><br>'+(a?rollen[i]:hinweis[i])+'</div>'
  if(a){
   const btn=document.createElement('button'),up=document.createElement('button')
   btn.textContent=aktiv?'Im Team ✓':'Mitnehmen'
   btn.classList.toggle('on',aktiv)
   btn.disabled=rest>0||(aktiv?save.aktiv.length===1:save.aktiv.length===4)
   btn.onclick=()=>{
    if(aktiv)save.aktiv=save.aktiv.filter(k=>k!==i)
    else{save.aktiv.push(i);a.x=save.x+i*.33;a.z=save.z+1;a.act=0;a.f=0}
    dirty=true;recruit();persist();buch()
   }
   up.textContent=save.stufen[i]<10?'↑ '+save.stufen[i]*10:'Max.'
   up.disabled=save.stufen[i]>=10||save.gold-save.verbraucht<10*save.stufen[i]
   up.onclick=()=>{if(training(save,i)){dirty=true;recruit();persist();buch()}}
   row.append(btn,up)
  }
  list.append(row)
 }
 $('journal').textContent='Aktives Mitglied antippen zum Ablegen. ↑ trainiert für Glut (+10 % Basisleben und Schaden).\n\n'+species.map((s,i)=>s+' · '+save.seen[i]).join('\n')+'\n'+(!save.queen?'Ab 20 Siegen erscheint die Königin im Südosten.':'Königin besiegt')+'\n'+(storage?'Gebiet halten für bis zu 8 Stunden Offline-Jagd.':'Speichern nicht verfügbar.')
}
$('book').onclick=buch
$('resume').onclick=()=>{$('out').hidden=true;paused=false}
map.onclick=e=>{let b=map.getBoundingClientRect();order({x:80*((e.clientX-b.left)/b.width-.5),z:80*((e.clientY-b.top)/b.height-.5)})}
const ray=new T.Raycaster(),pointers=new Map()
let drag=false,down=0,gap=0
function space(){let [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(!pointers.size){drag=false;down=performance.now()}
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId)
 if(pointers.size===2){drag=true;gap=space()}
}
function scale(v){zoom=max(.52,min(2.9,v))}
canvas.onwheel=e=>scale(zoom*exp(e.deltaY*.001))
canvas.onpointermove=e=>{
 const p=pointers.get(e.pointerId);if(!p)return
 let dx=e.clientX-p.x,dy=e.clientY-p.y
 if(!drag&&Math.hypot(dx,dy)<7)return
 drag=true;p.x=e.clientX;p.y=e.clientY
 if(pointers.size>1){let g=max(1,space());scale(zoom*gap/g);gap=g}
 else{pan=true;center.x=max(-39,min(39,center.x-dx*zoom*23/innerHeight));center.z=max(-39,min(39,center.z-dy*zoom*30/innerHeight))}
}
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
canvas.onpointerup=e=>{
 pointers.delete(e.pointerId);if(drag)return
 const x=e.clientX,y=e.clientY
 ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),camera)
 let v=V()
 for(let i=0;i<5;i++)ray.ray.at((height(v.x,v.z)-camera.position.y)/ray.ray.direction.y,v)
 if(performance.now()-down>430)return order({x:v.x,z:v.z},true)
 let pick=null,best=Infinity
 for(let a of game.rats)if(a.hp){
 let p=V(a.x,a.y+.6*a.scale,a.z).project(camera),d=Math.hypot((1+p.x)*innerWidth/2-x,(1-p.y)*innerHeight/2-y)
 if(d<best&&d<max(19,innerHeight*a.r/22/zoom)){pick=a;best=d}
 }
 order(pick||v,false,pick)
}
const ringGeo=new T.RingGeometry(.978,1,100),positions=ringGeo.attributes.position
const mark=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xffdd85,side:T.DoubleSide}));mark.frustumCulled=false;scene.add(mark)
function marker(){
 const p=focus||save.farm||goal
 mark.visible=!!p;if(!p)return
 let r=focus?focus.r+ .24:save.farm?12:.68
 mark.material.color.setHex(focus?0xff5421:save.farm?0x65efda:0xffda73)
 for(let i=0;i<positions.count;i++){let q=i%101*PI/50,s=r-(i<101?.125:0),x=p.x+s*cos(q),z=p.z+s*sin(q);positions.setXYZ(i,x,height(x,z)+.13,z)}
 positions.needsUpdate=true
}
function resize(){
 let k=min(1.34,1050/innerWidth,840/innerHeight)
 renderer.setSize(Math.round(innerWidth*k),Math.round(innerHeight*k),false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
window.onresize=resize;resize()
document.onvisibilitychange=()=>{if(document.hidden)persist();else{offline();last=performance.now()}}
window.onpagehide=persist
function draw(now){
 requestAnimationFrame(draw)
 const real=max(0,min(.25,(now-last)/1000));last=now
 if(paused||document.hidden)return
 let dt=real*rate;clock+=dt;lag+=dt;timer+=real;message-=real
 while(lag>=1/40){tick(1/40);lag-=1/40}
 if(timer>2){persist();timer=0}
 if(!pan)center.lerp(V(save.x,0,save.z),1-exp(-real*6))
 const {x,z}=center,y=height(x,z),d=zoom*(camera.aspect<.82?28:20)
 camera.position.set(x,y+.78*d,z+.63*d);camera.lookAt(x,y+.65,z)
 pose(dt);marker();terrain(camera,clock,x,z);renderer.render(scene,camera);hud()
 $('loading').hidden=true
}
draw(last)
