// Schnittmasken im unskalierten Referenzraum. Skalen werden erst danach auf alle Teile angewendet.
import * as T from 'three'
const {abs}=Math
export const weich=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
export function schnitt(geo,name,plan){
 let p=geo.attributes.position,ii=geo.index.array,neu=[],fell=name.startsWith('Fur_')
 const r=plan.rumpf
 if(name==='Body'||name==='Fur_Body'){
 function sichtbar(h){
 let x=abs(p.getX(h)),y=p.getY(h),z=p.getZ(h)
 if(r==='magier') return fell?y>7.23&&z>.389&&x<.777 : y<1.38||y>6.937&&x<.777||y<4.56&&x>1.615
 if(r==='wache'&&fell) return y>7.23&&x<.77||y<3.41&&x<1.46||x>1.59&&y<3.99||x>1.48&&y>5.33&&y<5.64
 return true
 }
 for(let a=0;a<ii.length;a+=3){
 let i=ii[a],j=ii[a+1],k=ii[a+2]
 if(sichtbar(i)||(!fell||r==='magier')&&(sichtbar(j)||sichtbar(k)))neu.push(i,j,k)
 }
 geo.setIndex(neu)
 if(!fell)for(let i=0;i<p.count;i++){
 let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
 if(r==='magier'){
 if(y>6.36){let b=1-weich(7.13,7.99,y);x*=1-.424*b;z=.168+(z-.168)*(1-.42*b)}
 if(y<1.53){let f=weich(.484,1.05,y);x*=1-.147*f;z*=1-.307*f}
 }else if(r==='wache'){
 let f=weich(3.21,4,y)*(1-weich(7.033,7.659,y))*(1-weich(1.02,1.49,abs(x)))
 x*=1-.133*f;z*=1-.256*f
 }
 p.setXYZ(i,x,y,z)
 }
 }
 if(fell&&plan.fell<100){
 let list=[],cur=geo.index.array
 for(let i=0;i<cur.length;i+=3)if((i*0.6180339887499%1)*100<plan.fell)list.push(cur[i],cur[i+1],cur[i+2])
 geo.setIndex(list)
 }
}
// Geometrie, Gelenke und Anbauteile teilen sich dieselbe Abbildung.
export function formFunktion(q){
 let h=q.kopf/100,x=q.statur/100,l=q.beine/100
 let breit=y=>x*(1+(q.schulter/100-1)*weich(4.24,6.6,y)),f=y=>weich(6.91,7.96,y)
 let s=Math.pow(x,.63),b=q.art==='baer',fox=q.art==='fuchs'
 return function(v){
 let y=v.y,k=f(y)
 let z0=v.z,front=weich(1.405,2.274,z0)
 let kopfX=h*(b?1.17:fox?.917:1)*(1+front*(b?.213:fox?-.19:0))
 v.x*=breit(y)*(1-k)+kopfX*k
 v.y=y+(l-1)*Math.min(y,4.35)+(h-1)*(y-7.82)*k
 v.z=z0*s*(1-k)+k*(.583*s+(z0-.583)*h+(q.schnauze/100-1)*Math.max(0,z0-1.42)*h)
 return v
 }
}
export function spezial(v,o,p){
 const n=o.name
 if(n.startsWith('Hut_')){
 const k=weich(9.25,10.8,v.y),d=1+(p.krempe/100-1)*weich(.95,1.69,Math.hypot(v.x,v.z-.6))*(1-k)
 v.x*=d;v.z=.6+(v.z-.6)*d;v.y+=Math.max(0,v.y-9.21)*(p.spitze/100-1)
 }
 if(n.startsWith('Robe_')&&v.y<4.75){
 let arm=Math.abs(v.x)>1.43&&v.y>3.49
 let f=1+(arm?(p.aermel/100-1)*(1-weich(4,4.68,v.y)):(p.saum/100-1)*(1-weich(.48,3.48,v.y)))
 let center=arm?Math.sign(v.x)*2.1:0
 v.x=center+(v.x-center)*f;v.z=arm?.35+(v.z-.35)*f:v.z*f
 }
 if(n==='Fur_Tail'||o.material.name==='Tail')schweif(v,p)
}
// Bei einem langen Schweif dreht sich die Spitze nach hinten, damit sie über dem Boden bleibt.
export function schweif(v,p){
 const length=p.schweif/100
 const d=v.y-4.08,a=Math.max(0,length-1)
 v.x*=.57+length*.43
 v.y=4.08+d*Math.min(1,length)+a*Math.max(0,-d-1.6)*.6
 v.z=-.63+(v.z+.63)*(.31+Math.min(1,length)*.69)+Math.min(0,d)*a
 return v
}
export function ohr(v,p,s){
 if(p.hut==='magier'){
 let f=1-weich(.031,.291,v.y);v.x-=s*.135*f;v.y+=.209*f*(.185-v.y)*3.41
 }
 let k=p.ohren/100
 if(p.art==='fuchs')v.x*=1.08
 v.y*=k;v.x*=.71+.29*k
}
