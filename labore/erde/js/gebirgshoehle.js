import { rng, hashSeed } from '../../../engine/core/rng.js';
import { pruefeHoehlenhang, baueHoehleImHang } from './hoehlen.js';

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const len=a=>Math.hypot(...a);
const unit=a=>{ const l=len(a); return a.map(x=>x/l); };
const add=(a,b,k=1)=>a.map((x,j)=>x+b[j]*k);
const dist=(a,b)=>len(add(a,b,-1));

export function findeGebirgshoehle(planet, pfad, seed) {
  const R=planet.radius, {oben,quer,vorn}=pfad, schulter=pfad.punkte.at(-1);
  if(!schulter)return null;
  const vorOrt=(x,z)=>unit(add(add(oben,quer,x/R),vorn,z/R));
  const ort=d=>{
    const p=planet.probe(...d,1), sk=R/dot(d,oben);
    if(!Number.isFinite(p.h)||p.h<=Math.max(3,(p.wasser ?? -Infinity)+1.2)||p.fluss||p.lava>0.015||p.vulkan>0.52)return null;
    return {richtung:d,boden:p.h,x:dot(d,quer)*sk,z:dot(d,vorn)*sk};
  };
  function verbinde(a,b) {
    const n=Math.ceil(dist(a.richtung,b.richtung)*R/0.85);
    if(n===0)return [];
    let alt=a;
    const reihe=[];
    for(let i=1;i<=n;i++){
      const d=unit(a.richtung.map((x,j)=>x+(b.richtung[j]-x)*i/n)), neu=i===n ? b : ort(d);
      if(!neu || Math.abs(neu.boden-alt.boden)> dist(alt.richtung,neu.richtung)*R*0.70)return null;
      reihe.push(neu);alt=neu;
    }
    return reihe;
  }
  const kandidaten=[];
  for(let dz=6;dz<=66;dz+=3)for(let dx=-42;dx<=42;dx+=3){
    const d=vorOrt(schulter.x+dx,schulter.z+dz), hang=pruefeHoehlenhang(planet,d);
    if(!hang || Math.abs(hang.h-schulter.boden)>22)continue;
    const vor=ort(unit(add(hang.p0,hang.hoch,-5.4)));
    const ende=ort(unit(add(hang.p0,hang.hoch,-1.7)));
    if(!vor||!ende)continue;
    const a=verbinde(schulter,vor), b=verbinde(vor,ende);
    if(!a||!b || a.length<4)continue;
    kandidaten.push({dx,dz,hang,linie:[schulter,...a,...b], knick:a.length, ende, wert:Math.hypot(dx,dz)+Math.abs(hang.h-schulter.boden)*1.3});
  }
  kandidaten.sort((a,b)=>a.wert-b.wert||a.dx-b.dx||a.dz-b.dz);
  for(const k of kandidaten){
    const hoehle=baueHoehleImHang(planet,k.hang,rng(hashSeed(seed,k.dx,k.dz,8629)),{gerade:true});
    if(!hoehle)continue;
    const K=hoehle.kapseln[0], innen=unit(K.b);
    if(!ort(innen) || planet.probe(...innen,1).h-(len(K.b)-R)<1.9)continue;
    const punkte=k.linie.filter((_,i)=>i===0||i===k.knick||i===k.linie.length-1||i%8===0);
    return {hoehle, innen, route:{punkte,oben,quer,vorn}, zugang:k.ende,
      entfernung:k.linie.slice(1).reduce((s,p,i)=>s+dist(k.linie[i].richtung,p.richtung)*R,0)};
  }
  return null;
}
