// Findet einen Aussichtspunkt und eine zusammenhängende trockene Abstiegslinie zu einem echten Fluss.
// Nur Geologie und begehbare Planetenprobe; keine veränderte Höhe, keine neuen Assets, kein THREE.
const AB = 34, SPUREN = 9, REIHEN = 19, UFER = 32;
const skal = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const kreuz = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const einheit = (a) => {const l=Math.hypot(...a); return l > 1e-10 ? a.map(x=>x/l) : null;};
const tangente = (a,b) => {const s=skal(a,b); return einheit(b.map((x,i)=>x-a[i]*s));};
const abstand = (a,b,R) => Math.hypot(...a.map((x,i)=>x-b[i]))*R;
const richtungBei = (dir,i) => einheit([dir[i*3],dir[i*3+1],dir[i*3+2]]);

function kandidaten(geo,gitter,radius) {
  const H=geo.hoehe, A=geo.flaeche, F=geo.spiegel, Z=geo.ab;
  const {n,dir,nb}=gitter, aus=[];
  for(let i=0;i<n;i++){
    const ab=Z[i];
    if(ab<0 || H[i]<40 || H[i]>1400 || H[ab]<18 || A[i]<geo.amin*2.7 || F[i]>H[i]+1) continue;
    let nebenfluss=0, schulter=0, hoch=0;
    for(let k=0;k<8;k++){
      const j=nb[i*8+k];
      if(j<0)continue;
      if(Z[j]===i && A[j]>=geo.amin*0.68) nebenfluss++;
      if(j===ab || Z[j]===i)continue;
      const diff=H[j]-H[i];
      if(diff>22 && diff<270) schulter=Math.max(schulter,diff);
      hoch=Math.max(hoch,diff);
    }
    if(!schulter || !nebenfluss) continue;
    const oben=richtungBei(dir,i), vorn=oben && tangente(oben,richtungBei(dir,ab) || oben);
    if(!vorn)continue;
    const wert=Math.min(1,schulter/110)*3 + Math.min(1,A[i]/(geo.amin*18))*1.4
      + Math.min(2,nebenfluss-1)*1.8 + Math.min(1,hoch/200)*0.45;
    aus.push({i, oben, vorn, wert});
  }
  aus.sort((a,b)=>b.wert-a.wert||a.i-b.i);
  const treff=[];
  const dist=Math.cos(geo.zellKante*2.3/radius);
  for (const p of aus) {
    if(treff.some(q=>skal(p.oben,q.oben)>dist)) continue;
    treff.push(p);
    if(treff.length===18)break;
  }
  return treff;
}
function gitterRouteRadius(geo,gitter) {return geo.zellKante * gitter.N * 2 / Math.PI;}

function findeUfer(planet, oben, vorn) {
  const R=planet.radius, quer=kreuz(oben,vorn);
  const d=(x,z)=>einheit(oben.map((o,i)=>o+(x*quer[i]+z*vorn[i])/R));
  let treffer=null, wert=Infinity;
  for(let z=-68;z<=102;z+=17) for(let x=-108;x<=108;x+=12){
    const richtung=d(x,z), p=planet.probe(...richtung,1);
    if(!p.fluss || p.wasser<=p.h+0.22)continue;
    const score=Math.hypot(x,z)+0.4*Math.max(0,z);
    if(score>=wert)continue;
    treffer={richtung,boden:p.wasser}; wert=score;
  }
  return treffer;
}

function bewerteRoute(planet, landmarke, vorn, seite) {
  const R=planet.radius, oben=landmarke.richtung, achse=tangente(oben,vorn), quer=kreuz(oben,achse);
  const loesen=(x,z)=>einheit(oben.map((o,i)=>o+(x*quer[i]+z*achse[i])/R));
  const probe=(x,z)=>{
    const richtung=loesen(x,z), p=planet.probe(...richtung,1.0);
    if(!Number.isFinite(p.h)||p.h<=Math.max(3,(p.wasser ?? -Infinity)+1.2)||p.fluss||p.lava>0.015||p.vulkan>0.52) return null;
    return {richtung,boden:p.h};
  };
  const reihen=[];
  let start=0;
  for(let r=0;r<REIHEN;r++){
    const z=(r-REIHEN+2)*AB;
    const row=Array.from({length:SPUREN},(_,i)=>{
      const x=seite*(UFER+AB*i), p=probe(x,z);
      return p && {...p,x,z,kosten:Infinity,vor:null,anfang:null};
    });
    if(r===0){
      for(const p of row) if(p && p.boden-landmarke.boden>=35) {
        const ruh=probe(p.x+4,p.z), vor=probe(p.x,p.z+4);
        if(!ruh||!vor||Math.abs(ruh.boden-p.boden)>1.45||Math.abs(vor.boden-p.boden)>1.45) continue;
        p.kosten=Math.abs(p.boden-landmarke.boden-95)*0.045;
        p.anfang=p;
        start++;
      }
      if(!start)return null;
    } else {
      const letzte=reihen[r-1];
      for(let i=0;i<row.length;i++){
        const p=row[i]; if(!p)continue;
        for(let j=Math.max(0,i-1);j<=Math.min(SPUREN-1,i+1);j++){
          const a=letzte[j];if(!a || !a.anfang)continue;
          const strecke=Math.hypot(p.x-a.x,p.z-a.z);
          if(Math.abs(p.boden-a.boden)>strecke*0.53) continue;
          let zuletzt=a.boden, valid=true;
          for(let s=1;s<=6;s++){
            const t=s/6, q=s===6?p:probe(a.x+(p.x-a.x)*t,a.z+(p.z-a.z)*t);
            if(!q||Math.abs(q.boden-zuletzt)>strecke/6*0.57){valid=false;break;}
            zuletzt=q.boden;
          }
          if(!valid)continue;
          const kosten=a.kosten+0.32*Math.max(0,p.boden-a.boden)+0.015*strecke;
          if(kosten<p.kosten){p.kosten=kosten;p.vor=a;p.anfang=a.anfang;}
        }
      }
      if(row.every(p=>!p?.anfang))return null;
    }
    reihen.push(row);
  }
  const gueltig=reihen.at(-1).filter(p=>{
    if(!p?.anfang || Math.abs(p.x)>135 || p.boden-landmarke.boden>30 || p.anfang.boden-p.boden<25) return false;
    const u=probe(p.x+4,p.z),v=probe(p.x,p.z+4);
    return u&&v&&Math.abs(u.boden-p.boden)<=1.45&&Math.abs(v.boden-p.boden)<=1.45;
  });
  const zielWert=p=>p.kosten+Math.abs(p.x)*0.04+Math.abs(p.boden-landmarke.boden-10)*0.12
    -Math.min(140,p.anfang.boden-p.boden)*0.16;
  gueltig.sort((a,b)=>zielWert(a)-zielWert(b));
  if(!gueltig.length)return null;
  const knoten=[];
  for(let p=gueltig[0];p;p=p.vor) knoten.unshift(p);
  const weg=[{richtung:knoten[0].richtung,boden:knoten[0].boden}];
  let laenge=0;
  for(let i=1;i<knoten.length;i++){
    const a=knoten[i-1],b=knoten[i];
    for(let s=1;s<=6;s++){
      const t=s/6,p=s===6?b:probe(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t);
      laenge+=abstand(weg.at(-1).richtung,p.richtung,R);
      weg.push({richtung:p.richtung,boden:p.boden});
    }
  }
  const stationen=[['Talblick',knoten[0]],['Hangschulter',knoten[9]],['Flussufer',knoten.at(-1)]].map(([name,p])=>{
    const vorn=tangente(p.richtung,oben);
    const dist=abstand(p.richtung,oben,R), delta=landmarke.boden-p.boden-1.8;
    const neigung=Math.max(-0.38,Math.min(0.03,Math.atan2(delta-dist*dist/(2*R),Math.max(1,dist))*0.72));
    return {name,richtung:p.richtung,boden:p.boden,vorn,neigung};
  });
  return {stationen,weg,laenge,landmarke,wert:-zielWert(gueltig[0])};
}

/** Trockene Talroute mit drei Ansichten, oder null bei ungeeigneter Geologie. Nur bei Bedarf aufrufen. */
export function findeFlusskehre({planet,geo,gitter}) {
  if(!(planet.radius>=10000)||!gitter.N||!(geo.amin>0))return null;
  let beste=null;
  for(const k of kandidaten(geo,gitter,planet.radius)){
    const landmarke=findeUfer(planet,k.oben,k.vorn);
    if(!landmarke)continue;
    for(const seite of [-1,1]){
      const route=bewerteRoute(planet,landmarke,k.vorn,seite);
      if(route && (!beste || route.wert>beste.wert)) beste=route;
    }
  }
  if(!beste)return null;
  const {wert,...route}=beste;
  return route;
}
