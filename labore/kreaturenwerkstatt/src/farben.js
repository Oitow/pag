import * as T from 'three'
import {farben} from './bauplan.js'
import {weich} from './passform.js'

// Die Tönung wird direkt in die Bilddaten geschrieben, damit die GLB ohne eigene Shader auskommt.
const cache=new Map()
function faerben(map,key,art,stoff=false){
 const id=map.uuid+'_'+key+'_'+art
 if(cache.has(id))return cache.get(id)
 const c=document.createElement('canvas'),img=map.image
 c.width=img.width;c.height=img.height
 const ctx=c.getContext('2d')
 ctx.drawImage(img,0,0)
 const frame=ctx.getImageData(0,0,c.width,c.height),d=frame.data
 const ton=farben[stoff?'stoff':art==='auge'?'auge':'ton'][key][2]
 const basis=art==='wache'?[.39,1.55,.423]:[1,1,1]
 const fac=ton.map((x,j)=>Math.pow(x/basis[j],.4545))
 for(let i=0;i<d.length;i+=4){
 const r=d[i],g=d[i+1],b=d[i+2]
 let f=1
 if(stoff) f=art==='wache'?weich(0,15,g-r):weich(-3,16,b-r)
 if(art==='auge'){
 f=weich(14,79,r-b)
 if(key!=='bernstein'){
 let t={eis:[104,202,255],moos:[95,244,179],blut:[255,67,37]}[key]
 for(let j=0;j<3;j++)d[i+j]=d[i+j]*(1-f)+t[j]*(r/238)*f
 }
 continue
 }
 if(art==='fuchs')f*=1-.87*weich(123,195,(r+g+b)/3)
 if(art==='baer')f*=1+.04*weich(115,210,r)
 for(let j=0;j<3;j++)d[i+j]*=1+(fac[j]-1)*f
 }
 ctx.putImageData(frame,0,0)
 const neu=map.clone();neu.source=new T.Source(c);neu.needsUpdate=true
 cache.set(id,neu)
 if(cache.size>32){let [k,t]=cache.entries().next().value;cache.delete(k);t.dispose()}
 return neu
}
export function faerbe(o,plan){
 const m=o.material,n=o.name,k=m.name
 if(o.userData.slot){
 const set=n.startsWith('Ruestung')||n.startsWith('Krone')?'wache':'magier'
 if(o.userData.dye){
 if(m.map)m.map=faerben(m.map,plan.stoff,set,true)
 else m.color.fromArray(farben.stoff[plan.stoff][2])
 }
 if(/brass|messing|patina|bronze/i.test(k))m.color.fromArray(farben.metall[plan.metall][2])
 }else if(k==='Bernstein'){
 if(m.map)m.map=faerben(m.map,plan.auge,'auge')
 else if(plan.auge!=='bernstein'){
 const c=o.geometry.attributes.color,t=new T.Color(farben.auge[plan.auge][1])
 for(let i=0;i<c.count;i++){
 let v=c.getX(i)
 if(v>.015)c.setXYZ(i,t.r*v,t.g*v,t.b*v)
 }
 }
 }else if(n.startsWith('Fur_')){
 let tint=farben.ton[plan.ton][2]
 m.color.fromArray(tint)
 if(plan.art==='fuchs'&&n==='Fur_Mask')m.color.setRGB(1.7,1.32,1.03)
 if(plan.art==='fuchs'&&n==='Fur_Tail'){
 const c=o.geometry.attributes.color,p=o.geometry.attributes.position
 for(let i=0;i<c.count;i++){
 let b=1-weich(1.38,1.95,p.getY(i)),g=Math.min(1,.27+c.getX(i)*3)
 c.setXYZ(i,Math.min(1,c.getX(i)*(1-b)+g/tint[0]*b),Math.min(1,c.getY(i)*(1-b)+g/tint[1]*b),Math.min(1,c.getZ(i)*(1-b)+g/tint[2]*b))
 }
 }
 m.alphaToCoverage=true
 m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal *= faceDirection;')}
 }else if(['Body','Mask','Jaw','Tail','Ear'].includes(k)&&m.map&&plan.ton!=='grau'){
 m.map=faerben(m.map,plan.ton,plan.art)
 }
 if(Math.max(m.color.r,m.color.g,m.color.b)>1){
 const g=o.geometry,count=g.attributes.position.count
 if(!g.attributes.color)g.setAttribute('color',new T.BufferAttribute(new Float32Array(count*3).fill(1),3))
 const c=g.attributes.color
 for(let i=0;i<count;i++)c.setXYZ(i,Math.min(1,c.getX(i)*m.color.r),Math.min(1,c.getY(i)*m.color.g),Math.min(1,c.getZ(i)*m.color.b))
 m.color.setRGB(1,1,1);m.vertexColors=true
 }
 if(m.map)m.map.anisotropy=plan.detail==='grob'?1:4
}
