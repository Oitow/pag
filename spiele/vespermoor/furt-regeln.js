// Eigene Spielstandgrenze. Die Expedition wird ausschließlich gelesen.
export const schluessel='vespermoor.furt1'
export const namen=['Hirschkönig','Rattenkönigin','Skarra']
export const orte=['Westen','Mitte','Osten']
export const feinde=[1,2,0]
export const preis=s=>15+10*s.haus
export const ertrag=s=>(1+s.haus*.5+(s.wache===1?.5:0))/6
export const anzahl=s=>9+s.haus
export const aufgebot=(s,schwerpunkt,i)=>anzahl(s)+(schwerpunkt==null?0:schwerpunkt===i?4:-2)
export const lernen=s=>s.erziehung[s.wache]
export const band=s=>lernen(s)[0]+lernen(s)[1]
export const instinkt=s=>lernen(s)[0]===lernen(s)[1]?'Ausgeglichen':lernen(s)[0]>lernen(s)[1]?'Beschützer':'Angreifer'

export function dorf(alt={},jagd={},jetzt=Date.now()){
 const s={vorrat:20,haus:0,siege:0,wache:0,erziehung:[[0,0],[0,0],[0,0]],zeit:jetzt,...alt}
 s.frei=[true,s.siege>=1,s.siege>=2||!!jagd.queen]
 s.stufen=[1,3,2].map((id,i)=>jagd.bekannt?.includes(id)?jagd.stufen?.[id]||1:1)
 s.rudel=[3,5,4].map(id=>jagd.bekannt?.includes(id)?jagd.stufen?.[id]||1:0)
 if(!s.frei[s.wache])s.wache=0
 sammeln(s,jetzt)
 return s
}
export function sammeln(s,jetzt){
 const sek=Math.min(28800,Math.max(0,(jetzt-s.zeit)/1000))
 s.vorrat=Math.min(999, s.vorrat+sek*ertrag(s))
 s.zeit=jetzt
}
export function bauen(s){
 if(s.haus>=3||s.vorrat<preis(s))return false
 s.vorrat-=preis(s)
 s.haus++
 return true
}
export function lehren(s,wahl){
 if(s.vorrat<5||![0,1].includes(wahl))return false
 s.vorrat-=5
 lernen(s)[wahl]++
 return true
}
const xVon=i=>(i-1)*8
const lebend=g=>g.hp>0
const weg=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function bewegen(g,x,z,schritt){
 const dx=x-g.x,dz=z-g.z,d=Math.hypot(dx,dz)
 g.lauf=d>.01
 if(!g.lauf)return
 g.winkel=Math.atan2(dx,dz)
 const k=Math.min(1,schritt/d)
 g.x+=k*dx;g.z+=k*dz
 g.phase+=k*d*3
}
export class Gefecht{
 constructor(s,schwerpunkt=null){
  this.zeit=0
  this.ziel=schwerpunkt??1
  this.boss=feinde[s.siege%3]
  this.chef=(s.siege+1)%3
  this.wache=s.wache
  this.stil=instinkt(s)
  this.kraft=1+Math.min(10,band(s))*.055+(s.stufen[s.wache]-1)*.06
  this.tier={x:0,z:10,phase:0,winkel:Math.PI}
  this.wunder=0
  this.effekt=null
  this.ende=''
  this.befehl=0
  this.gruppen=Array.from({length:6},(_,id)=>{
   const i=id%3,rot=id>=3,chef=rot&&i===this.chef
   const n=rot?10+(chef?3:0)+Math.min(2,Math.floor(s.siege/2)):aufgebot(s,schwerpunkt,i)
   const bonus=rot?1+Math.min(5,s.siege)*.047:1+s.rudel[i]*.05
   const max=n*10*bonus*(chef?1.32:!rot&&i===1?1.22:1)
   return {id,i,rot,chef,n,max,hp:max,bonus,x:xVon(i),z:rot?-9:9,
    winkel:rot?0:Math.PI,phase:0,lauf:false,flanke:false,kampf:false,tot:0}
  })
 }
 lenken(i){
  if(this.ende||!this.gruppen[i]?.hp||i>2)return false
  this.ziel=i;this.befehl=7
  return true
 }
 ruf(){
  if(this.ende||this.wunder>0||this.zeit<3)return false
  this.wunder=12
  const g=this.gruppen[this.ziel]
  for(const a of this.gruppen){
   if(!a.rot&&a.hp)a.hp=Math.min(a.max,a.hp+a.max*(g===a?.32:.12))
  }
  this.effekt={zeit:this.zeit,heil:true,x:g.x,z:g.z,r:6}
  return true
 }
 schritt(dt){
  if(this.ende)return
  this.zeit+=dt
  this.befehl=Math.max(0,this.befehl-dt)
  this.wunder=Math.max(0,this.wunder-dt)
  const blau=this.gruppen.slice(0,3).filter(lebend),rot=this.gruppen.slice(3).filter(lebend)
  const schaden=Array(6).fill(0)
  const tier=this.tier
  let ziel=this.gruppen[this.ziel]
  if(!ziel.hp||!this.befehl&&!ziel.kampf&&this.zeit>4&&blau.some(g=>g.kampf)){
   ziel=blau.find(g=>g.kampf)||blau[0]
   this.ziel=ziel.i
  }
  bewegen(tier,ziel.x,ziel.z+2.6,dt*6.8)
  if(!tier.lauf)tier.winkel=Math.PI
  for(const a of this.gruppen){
   if(!a.hp){a.tot+=dt;continue}
   const feind=a.rot?blau:rot
   const b=feind.find(g=>g.i===a.i)||feind.reduce((p,q)=>weg(p,a)<weg(q,a)?p:q)
   a.flanke=a.i!==b.i
   const d=weg(a,b)
   a.kampf=d<3.25
   if(!a.kampf){
    bewegen(a,b.x,b.z,dt*(a.flanke?3.7:2.36))
    continue
   }
   a.lauf=false;a.winkel=Math.atan2(b.x-a.x,b.z-a.z)
   const angriff=(.52+.48*a.hp/a.max)*a.n*.69*a.bonus
   const schutz=b===ziel&&weg(tier,ziel)<4?(this.stil==='Beschützer'?.63:1)*(this.wache===0?.81:.91):1
   schaden[b.id]+=dt*angriff*(a.chef?1.24:1)*(a.flanke?1.65:1)*schutz
   if(a===ziel&&weg(tier,ziel)<4){
    schaden[b.id]+=dt*(this.stil==='Angreifer'?9:5)*this.kraft*(this.wache===2?1.3:1)
    if(this.wache===1)a.hp=Math.min(a.max,a.hp+dt*2)
   }
  }
  for(const a of this.gruppen)a.hp=Math.max(0,a.hp-schaden[a.id])
  if(!blau.some(lebend)||this.zeit>=90)this.ende='Rückzug'
  else if(!rot.some(lebend))this.ende='Sieg'
 }
}
export function binden(s,k){
 if(k.ende!=='Sieg'||k.gebunden)return false
 k.gebunden=true
 s.siege++
 s.frei[k.boss]=true
 s.wache=k.boss
 s.vorrat=Math.min(999,s.vorrat+15)
 return true
}
