import * as T from './vendor/three.js'
import {rng} from '../../engine/core/rng.js'
import {tri,lathe,rod,gem,finish,node} from './art.js'
const {sin,cos,abs,min,max,PI}=Math
const zufall=rng(154)
const weg=(x,z)=>abs(x-sin(z*.34)*.62)
const fluss=x=>.54*sin(.36*x)
function boden(x,z){
 const hang=max(0,abs(x)-12)+max(0,-z-14)
 const ufer=min(1,max(0,(abs(z-fluss(x))-1.55)/1.8))
 return -.27+ufer*(.47+.12*sin(x*.72)*cos(z*.6)+hang*(.28+sin(z*.37+x*.27)*.18))
}
function flaeche(p,a,b,c,d,farbe){
 tri(p,a,b,c,farbe);tri(p,a,c,d,farbe)
}
function taverne(p,x,z,winkel,faktor){
 const haus=node(p,x,boden(x,z)-.13,z)
 haus.rotation.y=winkel;haus.scale.setScalar(faktor)
 const holz=0x553229,stroh=0x963c25
 function kasten(x,y,z,b,h,t,c){
  const k=node(haus,x,y,z)
  lathe(k,c,[[0,b*1.414,t*1.414],[h,b*1.414,t*1.414],[h,0,0]],4,PI/4)
 }
 kasten(0,0,0,1.9,.55,1.57,0x776b5a)
 kasten(0,.5,0,1.8,2.1,1.5,0xe2b374)
 for(const s of [-1,1]){
  const z=s*1.515
  tri(haus,[-1.85,2.5,z],[1.85,2.5,z],[0,4.52,z],0xc29d6b)
  for(const a of [-1.76,-.62,.62,1.76]){
   rod(haus,holz,[a,.43,z],[a,2.6,z],.085)
   rod(haus,holz,[s*1.805,.43,a*.8],[s*1.805,2.6,a*.8],.075)
  }
  for(const h of [.52,2.48])rod(haus,holz,[-1.9,h,z],[1.9,h,z],.115)
  rod(haus,holz,[0,2.5,z],[0,4.45,z],.1)
  for(let i=0;i<6;i++){
   const a=s*i*.37,b=s*(i+1)*.37,y=4.64-i*.39
   flaeche(haus,[a,y,-1.92],[a,y,1.92],[b,y-.45,1.92],[b,y-.45,-1.92],i%2?stroh:0xb7562d)
   rod(haus,0x703322,[b,y-.45,-1.93],[b,y-.45,1.93],.059)
  }
  rod(haus,holz,[0,4.64,s*1.94],[2.25,2.24,s*1.94],.116)
  kasten(1.16*s,1.19,1.54,.34,.83,.05,holz)
  for(const u of [-1,1])kasten(1.16*s+.13*u,1.3,1.604,.098,.61,.02,-0xffd06a)
  for(const u of [-.9,.9])kasten(1.82*s,1.22,u,.04,.68,.24,-0xffbc53)
 }
 kasten(0,.3,1.56,.49,1.77,.06,0x492c25)
 rod(haus,holz,[0,4.65,-2],[0,4.65,2],.14)
 kasten(-.93,2.8,-.52,.245,2.02,.245,0x8e7163)
 kasten(-.93,4.75,-.52,.32,.19,.32,0x55403a)
 for(let i=0;i<3;i++)kasten(0,.03,2.16-i*.25,.74,.12*i+.14,.26,0x8e7c68)
 return haus
}
function kiefer(p,x,z,h){
 const y=boden(x,z)-.22
 rod(p,0x48322a,[x,y,z],[x,y+h*.68,z],h*.041,h*.018,5)
 const farbe=[0x244640,0x26493d,0x405737,0x243633][Math.floor(zufall()*4)]
 for(let j=0;j<4;j++){
  const r=h*(.24-.036*j),a=y+h*(.19+j*.164)
  lathe(p,farbe,[[a,.15,.15,x,z],[a,r,r,x,z],[a+h*(.44-j*.033),0,0,x,z]],7,j)
 }
}
export function fahne(p,x,y,z,rot=false){
 const f=node(p,x,y,z),c=rot?0xb6301d:0x12716c
 rod(f,0x533427,[0,0,0],[0,3.8,0],.065)
 rod(f,0xc79946,[-.75,3.54,0],[.75,3.54,0],.055)
 gem(f,0xf3cb67,0,3.85,0,.12,.23,.12,5)
 flaeche(f,[-.62,3.54,.07],[.62,3.54,.07],[.62,2.23,.07],[-.62,2.23,.07],c)
 tri(f,[-.62,2.23,.07],[0,1.77,.07],[.62,2.23,.07],c)
 flaeche(f,[0,3.38,.086],[.34,2.87,.086],[0,2.37,.086],[-.34,2.87,.086],-0xffd389)
 tri(f,[-.15,2.9,.09],[0,2.64,.09],[.15,2.9,.09],c)
 return f
}
export function tal(scene){
 const land=node(scene),wald=node(scene),dorf=node(scene)
 const licht=new T.DirectionalLight(0xffdfae,2.34)
 licht.position.set(-18,26,10);licht.castShadow=true
 Object.assign(licht.shadow.camera,{left:-27,right:27,bottom:-26,top:26,far:90})
 licht.shadow.mapSize.set(1024,1024);licht.shadow.normalBias=.043;licht.shadow.bias=-.00027
 scene.add(licht,licht.target,new T.HemisphereLight(0xffefdf,0xb3a2aa,1.68))
 scene.fog=new T.FogExp2(0xf4c996,.022)
 scene.background=new T.Color(0xf4c996)
 for(let x=-53;x<53;x++)for(let z=-49;z<47;z++){
  const feld=sin(x*.6-z*.71)+cos(x*1.4+z*.48)+zufall()*.7
  const pfad=weg(x+.5,z)<1.76||abs(z-17)<1.4&&abs(x)<7
  const c=abs(z+.5-fluss(x))<3?0x807863:pfad?(zufall()>.5?0xc39561:0xbe8f5f):feld>1.17?0xa9a346:feld<-.4?0x777e34:0x90923c
  const punkt=(i,j)=>[i,boden(i,j),j]
  flaeche(land,punkt(x,z),punkt(x+1,z),punkt(x+1,z+1),punkt(x,z+1),c)
  if(abs(x)>24||z< -25||z>32||pfad||abs(z-fluss(x))<3)continue
  for(let i=0;i<4;i++){
   const a=x+zufall(),b=z+zufall(),y=boden(a,b)-.02
   const h=.08+zufall()*.29
   tri(land,[a-.08,y,b],[a+.08,y,b],[a+.11,y+h,b+.05],i%2?0xc2b347:0x677431)
   if(i===1&&zufall()<.19)tri(land,[a-.07,y+h,b],[a+.1,y+h,b],[a,y+h+.13,b],-0xffdc77)
  }
 }
 for(let i=0;i<335;i++){
  const x=zufall()*76-38,z=zufall()*65-38
  if(abs(x)<14&&z> -15)continue
  kiefer(wald,x,z,4+zufall()*10)
 }
 for(let i=0;i<140;i++){
  const x=zufall()*48-24,z=fluss(x)+(i%2?1:-1)*(2.06+zufall()*.6)
  if(abs(x)<11&&abs(x-Math.round(x/8)*8)<3)continue
  const r=.2+zufall()*.73
  gem(wald,i%3?0x6a6858:0xa79371,x,boden(x,z),z,r,r*.75,r*.78,5)
 }
 for(let i=0;i<32;i++){
  const x=zufall()*166-83,z=-46-zufall()*36,h=17+zufall()*34
  lathe(wald,0x575766,[[-8,25,24,x,z],[h*.69,7,9,x+5,z],[h,0,0,x+1,z]],6)
  lathe(wald,0xffedde,[[h*.69,7.15,9.1,x+5,z],[h+.25,0,0,x+1,z]],6)
 }
 const wasser=node(scene),schaum=node(scene)
 for(let i=-40;i<40;i++){
  for(let j=-4;j<4;j++){
   const a=fluss(i)+j*.55,b=fluss(i+1)+j*.55
   flaeche(wasser,[i,0,a],[i+1,0,b],[i+1,0,b+.55],[i,0,a+.55],j%4===0?0x33797d:0x378a89)
   const z=a+zufall()*.6
   tri(schaum,[i,.023,z],[i+.22+zufall(),.023,z+.05],[i,.023,z+.08],-0xa7dcd0)
  }
 }
 const huetten=[[-6,14,.44,1],[6,14,-.6,.95],[-9,19,1,.9],[10,19,-1,.87],[-11,11,.36,.78],[11,10,-.27,.85],[8,23,-1,.83]].map(h=>taverne(dorf,...h))
 for(const s of [-1,1]){
  fahne(dorf,s*3.35,boden(3.35*s,17),17)
  for(let i=0;i<20;i++){
   const x=s*(2.7+.51*i),z=10+.43*cos(x*.55),y=boden(x,z)-.15
   const h=1.5+zufall()*.42
   rod(dorf,0x673f24,[x,y,z],[x,y+h,z],.245,.203,6)
   rod(dorf,0xba915a,[x,y+h,z],[x,y+h+.35,z],.2,0,6)
  }
  for(const [x,z,h] of [[11,15,12],[12,21,10],[9,9,7],[6,21,6]])kiefer(wald,x*s,z,h)
  for(const z of [8,-8])fahne(wald,s*12,boden(12*s,z),z,z<0)
 }
 finish(false)
 land.traverse(o=>o.castShadow=false)
 return (t,s,feld)=>{
  huetten.forEach((h,i)=>h.visible=i<s.haus+4)
  schaum.position.x=sin(t*.72)*.75
  licht.target.position.z=feld?0:14
  licht.position.z=licht.target.position.z+10
  scene.fog.density=feld?.006:.021
 }
}
