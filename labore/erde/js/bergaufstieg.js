// Kleine Suche auf echter Kugel-Topologie, keine Änderung an der Geländeform.
const QUER = 4, WEITER = 4, SPUREN = 39, REIHEN = 63, MITTE=(SPUREN-1)/2;
const STEIGUNG = 0.66;
const kreuz = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const einheit = a => { const l=Math.hypot(...a); return a.map(x=>x/l); };
const dist = (a,b,R) => Math.hypot(...b.map((x,j)=>x-a[j]))*R;

export function findeBergaufstieg(planet, start) {
  const R=planet.radius, oben=start.richtung, vorn=start.vorn, quer=kreuz(vorn,oben);
  function ort(x,z) {
    const richtung=einheit(oben.map((x0,j)=>x0+(x*quer[j]+z*vorn[j])/R));
    const p=planet.probe(...richtung,1);
    if(!Number.isFinite(p.h)||p.h<=Math.max(3,(p.wasser ?? -Infinity)+1.2)||p.fluss||p.lava>0.015||p.vulkan>0.52) return null;
    return {x,z,richtung,boden:p.h};
  }
  function abschnitt(a,b) {
    const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z));
    let alt=a, laenge=0;
    for(let i=1;i<=n;i++) {
      const t=i/n, neu=i===n ? b : ort(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t);
      if(!neu)return 0;
      const waag=dist(alt.richtung,neu.richtung,R), hoch=neu.boden-alt.boden;
      if(Math.abs(hoch)>waag*STEIGUNG)return 0;
      laenge+=Math.hypot(waag,hoch);
      alt=neu;
    }
    return laenge;
  }
  const anfang=ort(0,0);
  if(!anfang)return null;
  let reihe=Array(SPUREN).fill(null), ziel=null;
  reihe[MITTE]={...anfang,kosten:0,metern:0};
  for(let i=1;i<REIHEN;i++) {
    const z=i*WEITER;
    const neu=Array.from({length:SPUREN},(_,j)=>{
      const x=(j-MITTE)*QUER;
      if(![reihe[j-1],reihe[j],reihe[j+1]].some(Boolean)) return null;
      const b=ort(x,z);
      if(!b)return null;
      let beste=null;
      for(const a of [reihe[j-1],reihe[j],reihe[j+1]]) {
        if(!a)continue;
        const l=abschnitt(a,b);
        if(!l)continue;
        const dh=b.boden-a.boden;
        const preis=a.kosten+l+Math.max(0,-dh)*5+Math.abs(dh)*0.45+Math.abs(x)*0.009;
        if(!beste||preis<beste.kosten)beste={...b,kosten:preis,metern:a.metern+l,vor:a};
      }
      if(beste && i>=20 && b.boden-anfang.boden>=20) {
        const ruh=[ort(x+3,z),ort(x-3,z),ort(x,z+3),ort(x,z-3)];
        if(ruh.every(q=>q && Math.abs(q.boden-b.boden)<1.12)) {
          const wert=Math.min(65,b.boden-anfang.boden)*1.8-beste.kosten*0.28;
          if(!ziel||wert>ziel.wert)ziel={...beste,wert};
        }
      }
      return beste;
    });
    if(neu.every(p=>!p))break;
    reihe=neu;
  }
  if(!ziel)return null;
  const linie=[];
  for(let p=ziel;p;p=p.vor)linie.push({richtung:p.richtung,boden:p.boden,x:p.x,z:p.z});
  linie.reverse();
  // Maximal zwei kurze Gittersegmente zusammenfassen, und nur bei praktisch gerader, separat geprüfter Linie.
  const punkte=[linie[0]];
  for(let i=1;i<linie.length;i++) {
    const a=punkte.at(-1), b=linie[i], c=linie[i+1];
    if(c && (c.x-b.x)*(b.z-a.z)===(b.x-a.x)*(c.z-b.z) && abschnitt(a,c)) { punkte.push(c); i++; }
    else punkte.push(b);
  }
  const q=punkte[1].richtung, sk=q.reduce((s,x,i)=>s+x*oben[i],0);
  return {punkte, oben, quer, vorn, antritt:einheit(q.map((x,i)=>x-oben[i]*sk)), laenge:ziel.metern, hoehenmeter:ziel.boden-anfang.boden};
}

const HINDERNIS = new Set(['fichte','birke','kiefer','tanne','eiche','buche','ahorn','weide','tropenbaum','palme',
  'akazie','olive','pinie','toterBaum','granitblock','schiefer','felsnadel','liegenderStamm','busch_unterholz','busch']);
export function aufstiegFreihalten(route,R,breite=2.4) {
  const {oben,quer,vorn,punkte}=route;
  const minZ=Math.min(...punkte.map(p=>p.z)), maxZ=Math.max(...punkte.map(p=>p.z));
  const minX=Math.min(...punkte.map(p=>p.x)), maxX=Math.max(...punkte.map(p=>p.x));
  return (X,Y,Z,art) => {
    if(!HINDERNIS.has(art))return false;
    const n=X*oben[0]+Y*oben[1]+Z*oben[2];
    if(n<=R*0.9)return false;
    const x=(X*quer[0]+Y*quer[1]+Z*quer[2])*R/n;
    const z=(X*vorn[0]+Y*vorn[1]+Z*vorn[2])*R/n;
    if(z<minZ-breite||z>maxZ+breite||x<minX-breite||x>maxX+breite)return false;
    for(let i=1;i<punkte.length;i++) {
      const a=punkte[i-1], b=punkte[i];
      if(Math.max(a.z,b.z)+breite<z || Math.min(a.z,b.z)-breite>z)continue;
      const dx=b.x-a.x, dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
      if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<breite**2)return true;
    }
    return false;
  };
}
