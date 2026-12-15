import {PI,abs,sin,cos,min,max} from './art.js'
export function ease(x,a=0,b=1){x=max(0,min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
const pulse=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d)
// Vertical support for poses in which the feet leave the floor.
// Evaluate only during the roll or fall. Local positions are interleaved with color.
function ground(r,amount){
 if(amount<=0)return
 r.hip.updateWorldMatrix(true,true)
 let low=Infinity
 r.hip.traverse(m=>{
  if(!m.isMesh)return
  const p=m.geometry.attributes.position,arr=p.array,step=p.data.stride,e=m.matrixWorld.elements
  let y=Infinity
  for(let k=0;k<arr.length;k+=step)y=min(y,e[1]*arr[k]+e[5]*arr[k+1]+e[9]*arr[k+2])
  low=min(low,y+e[13])
 })
 if(Number.isFinite(low))r.hip.position.y-=low*amount
}
export function poseKing(r,t,move,phase,clip,f,hit,dead){
 let smash=clip==1,sweep=clip==2,roar=clip==3
 let prep=pulse(f,0,.33,.365,.482),follow=pulse(f,.368,.5,.61,.985),anger=roar?pulse(f,.08,.37,.65,.99):0
 let recoil=sin(ease(f,.48,.682)*PI),strike=smash?follow:0,turn=sweep?prep-follow:0
 let breath=sin(t*1.32),stride=sin(phase),lift=abs(stride)*move
 let fall=ease(dead,.05,1.55),collapse=ease(dead,.78,1.93)
 r.hip.position.set(.13*stride*move,2.50+.053*breath+-.083*lift-.438*strike-.193*anger-1.05*fall,-.21*strike)
 r.hip.rotation.set(.02,-.103*stride*move,.025*breath+.041*move*stride)
 r.body.rotation.set(.209+.029*breath-.069*(prep+follow+collapse)+.4*strike-(smash?.32:.056)*prep-.27*anger-.17*hit+.079*recoil+1.013*collapse,-.62*turn+.14*move*stride+.047*cos(t*1.15),-.11*turn+.11*hit+.32*collapse)
 r.head.rotation.set(-.062+.029*sin(t*1.34-.58)+.16*strike-.36*anger-.23*hit+.07*prep-.19*collapse,+.44*turn-.12*move*stride+.048*sin(t*.79),.027*sin(t*.84)-.051+.16*hit)
 r.jaw.rotation.x=.021+.023*breath+anger*(.59+.049*sin(t*21))+.12*hit+.101*prep
 r.halo.rotation.z=t*.016
 r.halo.visible=dead<1.38
 r.legs.forEach(({thigh,shin,foot},i)=>{
 let s=i*2-1,w=move*s*stride,k=move*max(0,s*cos(phase))
 // Place the ankle on the supporting foot during the backswing.
 let reach=.81*w+.19*strike, height=(r.hip.position.y-.264-k*.281)/cos(.175)+.015
 let angle=Math.acos(min(1,max(-1,(height*height+reach*reach-1.25**2-1.175**2)/(2*1.25*1.175))))
 let flex=Math.atan2(1.175*sin(angle),1.25+1.175*cos(angle))
 thigh.rotation.set((-Math.atan2(reach,height)-flex)*(1-fall)-1.398*fall,0,s*.175)
 shin.rotation.x=angle*(1-fall)+2.29*fall
 foot.rotation.x=-thigh.rotation.x-shin.rotation.x
 })
 r.arms.forEach(({a,el,hand},i)=>{
 let s=i*2-1,sw=sweep&&i==0,back=sweep&&i==1
 a.rotation.order='YXZ'
 a.rotation.y=sw?-1.05*prep+.997*follow:0
 a.rotation.x=.104+s*.308*stride*move+.05*cos(t*1.77+i)-(smash?2.79*prep+1.374*follow:sw?1.14*prep+.804*follow:back?.59*follow-.48*prep:0)-.46*anger-1.42*collapse-.25*fall
 a.rotation.z=s*(.356+.067*sin(t*2+i)+.87*anger+(smash?.167*prep-.44*follow:0)+(back?.651*prep:0)+(sw?-.29*(prep+follow):0))
 el.rotation.x=-.658+.099*sin(t*1.68-i)-.142*s*move*stride+(smash?.47*prep+.64*strike+.085*recoil:sw?.445*prep+.427*follow:0)-.15*anger-.56*fall
 hand.rotation.set(.22+.139*cos(t*1.66-i)-.36*prep+.47*strike,.18*s+.47*turn,s*.151)
 })
 r.arms.forEach(({fingers},i)=>fingers.forEach((g,j)=>{
  let curl=pulse(f-j*.008,.1,.28,.49,.79)
  g.rotation.x=.075+.104*sin(t*1.72+i+j*.62)+curl*(smash?.91:.24)-.21*anger
  g.rotation.z=(j-2)*(.034+anger*.107+.034*follow)
 }))
 r.cloth.forEach((c,i)=>{c.rotation.x=-.105-.088*sin(t*2.7+i)-.27*move*(.55+.45*sin(i+phase))-.167*strike-.97*fall})
 ground(r,ease(dead,.0,.35))
}
export function poseKnight(r,t,move,phase,clip,f,hit,dead,side=1,dir=1,strafe=0){
 let roll=clip==2?f:0,atk=clip==1,prep=atk?pulse(f,.001,.259,.26,.49):0,follow=atk?pulse(f,.26,.49,.59,1):0,slash=side*(follow-prep)
 let curl=sin(roll*PI),stride=sin(phase),drop=ease(dead,0,.831)
 const braced=(1-move)*(1-curl)*(1-drop)*(1-prep-follow)
 r.hip.position.y= .927+.008*sin(t*2.8)-.059*braced+move*(abs(stride)*.093-.052)-.051*follow-.326*curl+.39*curl**4-.63*drop
 r.hip.rotation.set(roll*2*PI-1.38*drop,.129*stride*move+.29*slash,drop*.11+.56*curl)
 r.body.rotation.set(.127+.127*move+.182*follow+.774*curl-.23*hit,.187-.331*move*stride+.788*slash,.019*sin(t*1.94)+.12*hit)
 r.head.rotation.set(-.055-.248*move+.843*curl,-r.body.rotation.y*.66,.023*sin(t*2.34))
 r.legs.forEach(({thigh,shin,foot},i)=>{
 let s=i*2-1,k=max(0,s*cos(phase))*move,w=move*stride*s
 thigh.rotation.set(-.164-(.197+.206*s)*braced-w*dir*.663-.386*k-1.369*curl-.21*follow,0,s*.162+w*strafe*.565)
 shin.rotation.x=.315+.342*braced+.867*k+.979*curl+.341*follow
 foot.rotation.x=-.151-.216*k+(.206*s-.145)*braced
 })
 r.arms.forEach(({a,el,hand},i)=>{
 let s=i*2-1,blade=i==0
 a.rotation.order='YXZ'
 a.rotation.set(.15+s*.574*move*stride-.665*curl-(blade?1.32*prep+.971*follow:-.49*follow),blade?.659*slash:0,s*(.29+.065*cos(t*2)+.18*move+(blade?.479*prep+.217*follow:.3*follow)))
 el.rotation.x=-.641+.13*move*s*stride-.641*curl+(blade?.292*follow:0)
 hand.rotation.z=blade?.22:0
 })
 r.sword.rotation.set(.372+.421*braced-.192*move+.819*prep+1.128*follow+2.55*curl,-.83+.31*braced+.18*prep+.66*follow+.26*slash,.36)
 if(roll>0||dead>0){
   let amount=roll>0?pulse(roll,0,.127,.871,1):drop
   r.sword.rotation.set(r.sword.rotation.x*(1-amount),r.sword.rotation.y*(1-amount)-PI*.5*amount,.36)
 }
 r.feathers.forEach((g,i)=>{
  g.rotation.set((i==0?.36:i==1?-.49:-.264)+.048*sin(5*t-i*.83)+.066*move,.077*sin(t*3.47-i*.55)+.083*slash,0)
 })
 r.cape.forEach((c,i)=>{c.rotation.x=.125+.357*move+.073*sin(t*5+i*.35)+.173*follow+.25*curl+.55*drop;c.rotation.z=.084*sin(t*3+i*.3)-.156-.21*move+.168*slash})
 ground(r,max(braced,ease(dead,.0,.19),pulse(roll,0,.065,.947,1)))
}
