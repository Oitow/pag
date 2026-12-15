// Fixed-step encounter. Positions in metres, all timers in seconds.
const {hypot,sin,cos,min,max,atan2,PI}=Math
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const alive=a=>a.hp>0
const unit=(x,z,r,hp,yaw)=>({x,z,r,hp,max:hp,yaw,phase:0,move:0,hit:0,dead:0,cd:0,act:0,f:0,vx:0,vz:0})
const clamp=(x,l,h)=>max(l,min(h,x))
function walk(a,x,z,v,dt){
 const dx=x-a.x,dz=z-a.z,d=hypot(dx,dz)||1
 const step=min(d,v*dt)
 a.x+=dx*step/d;a.z+=dz*step/d;a.phase+=step*(a.kind===1?2:4.7);a.move=1
}
function face(a,b,dt){
 const angle=atan2(b.x-a.x,b.z-a.z)-a.yaw
 a.yaw+=atan2(sin(angle),cos(angle))*min(1,dt*11)
}
function nearest(a,set,rank){
 let best,score=Infinity
 for(const b of set)if(alive(b)){
  let s=rank?rank(b):dist(a,b)-b.r
  if(s<score){score=s;best=b}
 }
 return best
}
export class Battle{
 constructor(rank=0,emit=()=>{}){
  this.rank=rank;this.emit=emit;this.wave=0;this.kills=0;this.time=0;this.state='ready'
  this.rats=[];this.call=0;this.guard=false;this.focus=null;this.wait=0;this.spawns=0
  this.team=[[-3,3,.54,235],[-3,-.6,1.52,560],[-8,-2,1.8,335],[-5,4,.63,170]].slice(0,rank?4:3).map(([x,z,r,hp],kind)=>({...unit(x,z,r,Math.round(hp*(1+.07*rank)),PI/2),kind,home:{x,z},turn:0}))
  this.next()
 }
 next(){
  this.wave++;this.wait=0;this.focus=null
  this.rats=this.rats.filter(a=>a.dead<1)
  if(this.wave===4){
   this.queen=this.spawn(3,10,0);this.summon=3.2
  }else{
   const mix=[[18,0,0],[12,10,0],[10,5,5]][this.wave-1]
   let i=0
   mix.forEach((n,type)=>{
    for(let j=0;j<n;j++,i++){
     let x=4.8+1.92*Math.floor(i/6)+.76*sin(i*1.72),z=(i%6-2.5)*2.1+.36*cos(i*4)
     if(type===1){z=(j%2?1:-1)*(8.3+.38*(j%3));x=7-Math.floor(j/2)*1.8}
     if(type===2){x=5.1;z=(j-2)*2.85}
     this.spawn(type,x,z)
    }
   })
  }
  this.emit('wave',this.team[1])
 }
 spawn(type,x,z){
  const scale=[1,.94,1.43,2.77][type]
  const hp=Math.ceil([42,38,116,1320][type]*(1+.17*this.rank))
  let a={...unit(x,z,scale*.61,hp,-PI/2),type,scale,index:this.spawns++,cd:.5,flank:type===1?Math.sign(z):0}
  this.rats.push(a);return a
 }
 start(){if(this.state==='ready')this.state='battle'}
 rally(){
  if(this.call>0||this.state!=='battle')return
  this.call=20
  for(const a of this.team.filter(alive)){
   a.hp=min(a.max,a.hp+.24*a.max);this.emit('heal',a)
   for(const b of this.rats.filter(alive))if(dist(a,b)<5+b.r)this.hit(a,b,32,8)
  }
 }
 hit(a,b,n,force){
  if(!alive(b))return
  const d=dist(a,b)||1
  const impulse=force/(b.r+.43)
  b.hp=max(0,b.hp-n);b.hit=.17;b.vx=(b.x-a.x)/d*impulse;b.vz=(b.z-a.z)/d*impulse
  this.emit('hit',b,a)
  if(!b.hp){
   if(b.type!=null){this.kills++;if(b===this.focus)this.focus=null}
   b.act=0;b.f=0;this.emit('fall',b)
  }
 }
 attack(a,b,id,seconds){
  a.act=id;a.target=b;a.f=0;a.duration=seconds;a.turn=(a.turn||0)+1
  a.tx=b.x;a.tz=b.z
 }
 strike(a){
  const b=a.target
  if(a.type!=null){
   if(alive(b)&&dist(a,b)<a.r+b.r+1)this.hit(a,b,[6,7,13,39][a.type],a.type===3?6:1)
   return
  }
  let k=a.kind
  const p={x:a.tx,z:a.tz}
  if(k===1)this.emit(a.act===1?'slam':'sweep',a)
  if(k===0)this.emit('cut',a)
  if(k===2)this.emit('fire',a,p)
  for(const e of this.rats.filter(alive)){
   const d=dist(a,e),dot=((e.x-a.x)*sin(a.yaw)+(e.z-a.z)*cos(a.yaw))/(d||1)
   const range=k===2?dist(p,e)<2.78+e.r:k===1?d<4.2+e.r&&(a.act===1||dot>-.4):k===0?d<2.15+e.r&&dot>-.15:e===b&&d<1.6+e.r
   if(range)this.hit(a,e,[29,44,49,21][k]*(1+.07*this.rank),[2,9,3,1][k])
  }
 }
 hero(a,dt){
  const k=a.kind
  const b=this.focus||nearest(a,this.rats,e=>dist(a,e)-e.r+(k===2?-.7*this.rats.filter(q=>alive(q)&&dist(e,q)<2.9).length:0))
  const home=this.guard?{x:a.home.x-1,z:a.home.z*.75}:a.home
  if(!b){if(dist(a,home)>.2){face(a,home,dt);walk(a,home.x,home.z,3,dt)}else face(a,{x:20,z:0},dt);return}
  face(a,b,dt)
  let d=dist(a,b)-b.r,reach=[1.72,3.54,14,1.29][k]
  if(k===2&&d<5&&a.x>-10){walk(a,-10,a.home.z,2.5,dt)}
  else if(d>reach){
   if(this.guard&&!this.focus&&dist(home,b)>4.4){if(dist(a,home)>.22)walk(a,home.x,home.z,3,dt)}
   else walk(a,b.x,b.z,[5.8,3.6,2.8,5.1][k],dt)
  }else if(a.cd<=0){
   if(k===0&&a.turn%5===4&&b.type!==3){
    this.attack(a,b,2,.56);a.dx=cos(a.yaw)*(a.turn%2?1:-1);a.dz=-sin(a.yaw)*(a.turn%2?1:-1)
   }else this.attack(a,b,k===1?1+a.turn%2:k===2?2:1,[.71,1.66,1.74,.65][k])
  }
 }
 rat(a,dt){
  const b=nearest(a,this.team,e=>dist(a,e)-e.r+(a.type===1?(e.kind===2?-5:0):e.kind===1?-2.8:0))
  if(!b)return
  if(a.flank&&a.x>-6&&dist(a,b)>2.7){
   const goal={x:-7,z:a.flank*7};face(a,goal,dt);walk(a,goal.x,goal.z,5.35,dt);return
  }
  a.flank=0;face(a,b,dt)
  if(dist(a,b)>a.r+b.r+.45)walk(a,b.x,b.z,[3.2,5.2,2.53,2.9][a.type],dt)
  else if(a.cd<=0)this.attack(a,b,1,a.type===3?1.18:.63)
 }
 step(dt){
  if(this.state!=='battle')return
  this.time+=dt;this.call=max(0,this.call-dt)
  if(this.queen?.hp&&this.summon>0){
   this.summon-=dt
   if(this.summon<=0){
    for(let i=0;i<5;i++)this.spawn(i%2,9-i*2.7,i%2?8.6:-8.6)
    this.emit('summon',this.queen);this.summon=8
   }
  }
  const all=this.team.concat(this.rats)
  for(const a of all){
   a.move=0;a.hit=max(0,a.hit-dt);a.cd-=dt
   a.x+=a.vx*dt;a.z+=a.vz*dt;a.vx*=Math.exp(-5*dt);a.vz*=Math.exp(-5*dt)
   if(!a.hp){a.dead+=dt;continue}
   if(a.act){
    const f=a.f;a.f+=dt/a.duration
    const roll=a.kind===0&&a.act===2
    if(roll){a.x+=a.dx*dt*4;a.z+=a.dz*dt*4}
    else{
     if(a.f<.34&&alive(a.target)){face(a,a.target,dt);a.tx=a.target.x;a.tz=a.target.z}
     if(f<.48&&a.f>=.48)this.strike(a)
    }
    if(a.f>=1){a.f=0;a.act=0;a.cd=a.type!=null?.69:[.08,.54,2,.22][a.kind]}
   }else if(a.type!=null)this.rat(a,dt)
   else this.hero(a,dt)
  }
  const live=all.filter(alive)
  for(let i=0;i<live.length;i++){
   const a=live[i]
   for(let j=i+1;j<live.length;j++){
    const b=live[j],d=dist(a,b)||.001
    if(d>=a.r+b.r)continue
    const f=(a.r+b.r-d)*.75/d,u=b.r*b.r/(a.r*a.r+b.r*b.r)
    const x=(a.x-b.x)*f,z=(a.z-b.z)*f
    a.x+=x*u;a.z+=z*u;b.x-=x*(1-u);b.z-=z*(1-u)
   }
   a.x=clamp(a.x,-10.9,10.9);a.z=clamp(a.z,-9,9)
  }
  if(!this.team.some(alive))this.state='loss'
  else if(!this.rats.some(alive)){
   if(!this.wait)this.wait=2.7
   this.wait-=dt
   if(this.wait<=0){
    if(this.wave===4)this.state='win'
    else {for(let a of this.team.filter(alive))a.hp=min(a.max,a.hp+.095*a.max);this.next()}
   }
  }
 }
}
