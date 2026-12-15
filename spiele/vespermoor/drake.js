import {node,rod,branch,gem,tri,PI,sin,cos,max,min} from './art.js'
import {ease} from './motion.js'
const basalt=0x222326,plate=0x484645,rust=0x642e24,scale=0x382925,coal=0x100e0d,
 honey=0x857663,bone=0xb9a687,heat=-0xb93013,torch=-0xff8a30
const sides=[-1,1]
function horn(p,a,b,c,r){
 rod(p,basalt,a,b,r,r*.49,7);rod(p,honey,b,c,r*.5,0,6)
}
function wing(root,s){
 const base=node(root,s*.77,.68,.38),joint=node(base,s*1.98,1.34,-.81)
 const P=(x,y,z)=>[x*s,y,z]
 branch(base,basalt,[[0,0,0,.4],[s*.76,.78,-.03,.295],[s*1.98,1.34,-.81,.225]],8)
 rod(base,plate,P(.1,.18,0),P(.75,.959,-.06),.29,.22)
 rod(base,rust,P(.37,.33,.2),P(1.95,1.31,-.62),.095,.045)
 for(let i=0;i<5;i++){
 let k=i*.276
 horn(base,P(.5+k,.66+k*.5,-k*.42),P(.56+k,1.04+k*.55,-k*.5),P(.67+k,1.34+k*.56,-k*.53),.14)
 }
 tri(base,P(0,0,0),P(2,1.33,-.81),P(1.16,-.67,-2.36),0x381d1a)
 tri(base,P(0,0,0),P(1.16,-.67,-2.36),P(0,-.55,-2.12),0x51241d)
 gem(joint,basalt,0,0,0,.365,.333,.33)
 horn(joint,P(0,0,.06),P(.01,.53,.18),P(-.15,.88,.36),.197)
 // Scalloped membranes hanging from five articulated wing fingers.
 let digits=[[3.44,1.02,-1.45],[3.16,-.55,-2.22],[2.12,-1.75,-2.64],[.51,-2.25,-2.88],[-1.42,-1.96,-1.64]]
 const ray=(j,v)=>{
   let [x,y,z]=digits[j]
   return P(x*v+.47*sin(v*PI),y*v+.43*sin(v*PI),z*v)
 }
 for(let j=0;j<digits.length;j++){
  for(let k=0;k<4;k++){
   let v=k/4,w=v+.25
   rod(joint,j===0?plate:basalt,ray(j,v),ray(j,w),(.158-v*.14)*(j? .66:1),(.158-w*.14)*(j?.66:1),6)
   if(!j)rod(joint,rust,ray(j,v),ray(j,w),.082,.066)
  }
  rod(joint,honey,ray(j,.929),ray(j,1.055),.047,0)
  if(j==4)continue
  function sail(u,v){
   let depth=v*(1-(.126+.09*sin(u*43+j*7+s))*sin(PI*u)*v**4)
   let a=ray(j,depth),b=ray(j+1,depth)
   return [a[0]+u*(b[0]-a[0]),a[1]+u*(b[1]-a[1]),a[2]+u*(b[2]-a[2])-.235*sin(PI*u)*sin(depth*PI)]
  }
  for(let k=0;k<8;k++)for(let m=0;m<8;m++){
   let u=k/8,v=m/8,c=[0x211518,0x3e1a1b,0x592121,0x70281d,0x873a2b,0x763221,0x54211b,0x381919][m]
   if(m===7&&((k+j*3+s+11)%9===2||(2*k+j+5*s)%7===0)){
     tri(joint,sail(u,v),sail(u+.125,v),sail(u+.024,1.04),c)
     continue
   }
   if(m===5&&k===4&&j===(s===1?2:0)){
     tri(joint,sail(u,v),sail(u+.125,v),sail(u,.759),c)
     tri(joint,sail(u+.125,v),sail(u+.125,.75),sail(u+.036,.75),c)
     continue
   }
   let a=sail(u,v),b=sail(u+.125,v),d=sail(u,v+.125),e=sail(u+.125,v+.125)
   if(m)tri(joint,a,b,d,c,.63+.35*sin(PI*u))
   tri(joint,b,d,e,c,.61+.43*sin(PI*u))
   if((k==2||k==5)&&m>1)rod(joint,0x311a18,a,d,.021,.009,3)
   if((k===2||k===5)&&m===4)rod(joint,0x311917,a,sail(u-.16,v+.223),.021,.001,4)
   if(m===7&&k%3===0)tri(joint,d,e,[e[0]-.19*s,e[1]-.33-.076*k,e[2]-.01],0x361a17)
  }
 }
 return {base,joint,s}
}
export function drake(parent){
 const root=node(parent),chest=node(root,0,2.13,0),neck=[],tail=[],legs=[]
 gem(chest,basalt,0,.04,-.3,1.28,1.17,2.35,10)
 gem(chest,scale,0,.065,.75,1.23,1.17,1.34,9)
 for(let j=0;j<9;j++){
  let z=1.28-j*.397,y=.93-.05*j
  horn(chest,[0,y,z],[0,y+.41,z-.2],[0,y+.74,z-.52],.22)
  for(let s of sides){
   let w=1.08-.064*max(0,j-4)
   gem(chest,j%2?plate:basalt,s*w*.68,.32,z-.135,.41,.62,.45)
   rod(chest,plate,[s*w,.05,z],[s*.27,-.88,z+.24],.155,.096)
   for(let q=0;q<3;q++){
    let x=.78+q*.17
    rod(chest,q==0?plate:basalt,[s*x,.63-q*.21,z],[s*(x+.48),.98-q*.3,z-.66],.243,0,5)
   }
  }
 }
 for(let s of sides)for(let front of [true,false]){
  const upper=node(chest,s*(front?1.005:.946),-.09,front?1.21:-1.48),shin=node(upper,0,-1.153),paw=node(shin,0,-1.067)
  legs.push({upper,shin,paw,s,front})
  gem(upper,basalt,0,-.43,0,.527,.933,.591,8)
  for(let j=0;j<3;j++){
   let h=.11-j*.26
   gem(upper,j==0?plate:scale,s*.22,h,-.14,.36,.33,.526)
   horn(upper,[s*.34,h,-.26],[s*.59,h+.2,-.53],[s*.76,h+.38,-1.06],.17)
  }
  gem(shin,plate,0,-.046,0,.369,.412,.348)
  rod(shin,basalt,[0,0,0],[0,-1.12,0],.341,.23,8)
  for(let i=0;i<4;i++){
   let y=-.25-i*.193
   rod(shin,i%2?scale:plate,[0,y,0],[0,y-.178,0],.352-i*.019,.302-i*.02,7)
  }
  gem(paw,coal,0,0,.15,.41,.244,.537)
  for(let k=-1;k<=1;k++){
   gem(paw,basalt,k*.225,.015,.39,.148,.176,.29)
   rod(paw,bone,[k*.225,.036,.509],[k*.307,-.206,.854-abs(k)*.11],.109,0)
  }
 }
 let prev=chest
 for(let i=0;i<12;i++){
  let seg=node(prev,0,i?0:.01,i?-.55:-1.79),r=.685-i*.051
  rod(seg,basalt,[0,0,.09],[0,0,-.59],r,r-.05,8)
  gem(seg,i%2?scale:plate,0,r*.38,-.17,r,r*.735,.392,7)
  horn(seg,[0,r*.733,-.22],[0,r*1.63,-.44],[0,r*1.95,-.65],r*.3)
  if(i==11)for(let s of sides)rod(seg,honey,[0,0,-.11],[s*.26,.08,-1.22],.15,0)
  tail.push(seg);prev=seg
 }
 prev=chest
 for(let i=0;i<6;i++){
  let seg=node(prev,0,i?0:.245,i?.492:1.027),r=.784-i*.07
  rod(seg,basalt,[0,0,-.09],[0,0,.57],r,r-.059,9)
  gem(seg,plate,0,.18,.19,r,r*.815,.421,8)
  gem(seg,0x615044,0,-r*.693,.197,r*.783,r*.399,.362)
  horn(seg,[0,r*.702,.1],[0,r+.33,-.014],[0,r+.54,-.434],.171)
  for(let s of sides){
   for(let n=0;n<3;n++)rod(seg,n==1?plate:basalt,[s*r*.74,.28-n*.15,.28],[s*(r+.35-n*.052),.63-.3*n,-.52-.084*n],.206,.006,5)
   rod(seg,heat,[s*r*.83,-r*.45,.129],[s*r*.49,-r*.86,.31],.032,.012,4)
  }
  neck.push(seg);prev=seg
 }
 const head=node(prev,0,0,.505),jaw=node(head,0,-.25,.25)
 // The skull narrows toward the hooked snout. Plates break up its outline.
 gem(head,basalt,0,.026,.13,.708,.493,.79,9)
 rod(head,basalt,[0,.019,.326],[0,-.071,1.812],.424,.239,7)
 rod(head,coal,[0,-.161,.413],[0,-.173,1.94],.315,.17,7)
 branch(head,plate,[[0,.326,.228,.212],[0,.32,.71,.123],[0,.135,1.694,.102],[0,.051,1.936,.106],[0,-.249,2.075,0]],5)
 rod(jaw,basalt,[0,-.021,0],[0,-.157,1.604],.251,.11,7)
 rod(jaw,0x6a1e13,[0,.07,.07],[0,-.046,1.54],.181,.101,6)
 gem(head,heat,0,-.23,.568,.228,.127,.21)
 for(let s of sides){
  const H=(x,y,z)=>[x*s,y,z]
  const brow=[H(.226,.096,1.16),H(.666,.274,.54),H(.871,.48,-.41),H(.355,.492,.172)]
  tri(head,...brow.slice(0,3),plate)
  tri(head,brow[0],brow[2],brow[3],0x696257)
  rod(head,0x73695b,brow[0],brow[1],.04,.115)
  branch(head,basalt,[[s*.34,.294,.13,.251],[s*.798,.538,-.529,.219],[s*1.173,.821,-1.041,.159],[s*1.338,1.181,-1.765,.086]],7)
  if(s<0)rod(head,plate,H(1.338,1.181,-1.765),H(1.242,1.582,-2.259),.089,0,7)
  else {
   rod(head,bone,H(1.338,1.181,-1.765),H(1.331,1.226,-1.82),.088,.053,5)
   rod(head,honey,H(1.364,1.157,-1.79),H(1.398,1.25,-1.944),.044,0,4)
  }
  for(let j=0;j<7;j++){
   let k=j*.092
   rod(head,plate,H(.445+k,.365+.407*k,-.05-k*1.51),H(.475+k,.415+.407*k,-.12-k*1.51),.264-k*.121,.198-k*.133,7)
  }
  for(let j=0;j<5;j++){
   horn(head,H(.421,.293-j*.137,.293),H(.84,.402-j*.201,-.21),H(1.34-.066*j,.756-j*.33,-1.31+.095*j),.213)
   tri(head,H(.68,.42-j*.16,.008),H(.6,.11-j*.16,.197),H(1.25-.09*j,.615-j*.299,-.83),plate)
  }
  // Recessed, slanted eyes under the supraorbital ridges.
  rod(head,coal,H(.327,.012,1.012),H(.612,.145,.635),.091,.139,5)
  tri(head,H(.421,.031,1.017),H(.63,.137,.771),H(.537,.063,.906),-0xde2d09)
   rod(head,-0xff490c,H(.454,.047,.995),H(.57,.104,.857),.013,.018,5)
  rod(head,-0xffd690,H(.49,.062,.957),H(.53,.087,.916),.018,.011)
  rod(head,plate,H(.351,-.127,.975),H(.704,-.112,.41),.091,.152,5)
  rod(head,basalt,H(.718,-.139,.452),H(.962,-.421,-.416),.115,0)
  for(let j=0;j<6;j++){
   let u=j/6
   rod(head,j%2?plate:0x393631,H(.27-.136*u,.061,1+j*.152),H(.39-.143*u,.169-u*.128,.697+j*.156),.119,0,5)
  }
  gem(head,coal,s*.165,.048,1.796,.073,.047,.118,5)
  for(let j=0;j<11;j++){
   let z=.594+j*.121,x=.4-.021*j
   let length=j==2||j==8?.373:.143+.085*sin(j*9+s)
   rod(head,bone,H(x,-.203,z),H(x*.87,-.258-length,z-.079),.054,0,5)
   if(j%3!=1)rod(jaw,honey,H(x*.77,-.099,z-.249),H(x*.91,.091,z-.331),.048,0,5)
  }
  for(let j=0;j<5;j++)rod(jaw,plate,H(.21-j*.018,-.165,.05+j*.19),H(.34-j*.038,-.434-j*.06,-.44+j*.213),.081,0,5)
 }
 for(let j=0;j<5;j++)horn(head,[0,.32,.411-j*.235],[0,.55,.305-j*.235],[0,.643+j*.097,.016-j*.25],.116)
 const wings=sides.map(s=>wing(chest,s))
 return {root,chest,neck,head,jaw,wings,legs,tail}
}
const {abs}=Math
function beat(f,a,b,c,d){return ease(f,a,b)-ease(f,c,d)}
export function poseDrake(r,t,clip,f){
 let roar=clip==1?beat(f,.07,.29,.61,.955):0
 let charge=clip==2?beat(f,.01,.355,.39,.54):0, snap=clip==2?beat(f,.39,.536,.628,.966):0
 let flight=clip==3?beat(f,.03,.24,.71,.99):0
 let flap=sin((f-.07)*PI*6)*flight,breath=sin(t*1.61)
 r.chest.position.y=1.91+.045*breath+.28*roar-.26*charge-.212*snap+.82*flight-.17*flap
 r.chest.rotation.x=-.048*roar+.048*charge-.057*snap-.06*flight
 r.legs.forEach(({upper,shin,paw,s,front})=>{
  let sign=front?-1:1, h=min(2.18,max(1.23,r.chest.position.y-.354-(front?1:-1)*r.chest.rotation.x-.26*flight))
  let a=Math.acos(min(1,h/2.17))
  upper.rotation.set(-sign*a,0,.213*s)
  shin.rotation.x=2*a*sign
  paw.rotation.x=-sign*a-r.chest.rotation.x+.41*flight
 })
 const curve=[-.48,-.247,-.113,.09,.232,.287]
 r.neck.forEach((g,i)=>{
  let w=i/5,delay=f-.016*i
  let lunge=clip==2?beat(delay,.37,.467,.6,.87):0
  g.rotation.set(curve[i]*(1-lunge*.89)+.014*sin(t*1.61-i*.49)-.112*roar-.071*charge+.034*flight,.024*sin(t*.56-i*.227)*(1-snap)+.048*roar*sin(PI*f*3),0)
 })
 r.head.rotation.set(.416+.032*sin(t*1.73)-.157*snap+.28*roar+.039*sin(t*13)*roar,.081*sin(t*.56),.018*cos(t*.93)+.103*charge)
 r.jaw.rotation.x=.024+.021*sin(t*1.61)+roar*(.638+.044*sin(t*22))+(clip==2?beat(f,.21,.401,.49,.539)*.91:0)
 r.wings.forEach(({s,base,joint})=>{
  base.rotation.order='YXZ'
  base.rotation.set(-.03+roar*.18,s*(.072+.037*sin(t)-roar*.23+charge*.26-.24*flight),s*(.236+.032*sin(t*1.61)+.179*roar-.239*snap+.565*flap))
  joint.rotation.set(.013,s*(.18+.038*cos(t*1.61)-.246*roar-.34*flight),s*(-.166+.051*sin(t*1.61-.77)+.319*roar+.379*flight*sin((f-.116)*PI*6)))
 })
 r.tail.forEach((g,i)=>{
  g.rotation.x=(i==0?-.459:i<4?.004:i<8?.166:.026)+.017*sin(t*1.18-i*.41)+.016*roar
  g.rotation.y=.118+.084*sin(t*1.348-i*.552)+.08*snap*sin(i*.82)
 })
}
