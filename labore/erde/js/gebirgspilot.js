// Blick vom begehbaren Bergfuß auf ein echtes Massiv, ohne Berge oder Assets einzusetzen.
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const kreuz = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const einheit = a => { const l = Math.hypot(...a); return a.map(x => x/l); };
const tangente = (a,b) => { const m = dot(a,b); return einheit(b.map((x,j)=>x-a[j]*m)); };
const ab = (d, v, t) => einheit(d.map((x,j)=>x+v[j]*t));
const trocken = p => Number.isFinite(p.h) && p.h > Math.max(12,(p.wasser ?? -Infinity)+2) && !p.fluss && !(p.lava>0.015) && !(p.vulkan>0.5);

export function findeGebirgspilot({planet, geo, gitter}) {
  const H = geo.hoehe, {n,dir,nb} = gitter, R = planet.radius;
  const gipfel = [];
  for (let i=0; i<n; i++) {
    if (H[i]<520 || H[i]>3100) continue;
    let lokal = true, abfall = 0;
    for (let k=0;k<8;k++) {
      const j=nb[i*8+k];
      if (j<0) continue;
      if (H[j]>H[i] || (H[j]===H[i] && j<i)) {lokal=false; break;}
      abfall=Math.max(abfall,H[i]-H[j]);
    }
    if (lokal && abfall>160) gipfel.push({i, wert:H[i]+abfall*0.42});
  }
  gipfel.sort((a,b)=>b.wert-a.wert||a.i-b.i);
  const probe = d => planet.probe(...d,1);
  let beste = null;
  for (const {i} of gipfel.slice(0,20)) {
    const ziel = einheit([dir[i*3],dir[i*3+1],dir[i*3+2]]), pz = probe(ziel);
    if (!trocken(pz)) continue;
    const gipfelHoehe = pz.h; // probe() benutzt dasselbe Ergebnisobjekt wieder.
    const u = tangente(ziel,Math.abs(ziel[1])<0.92?[0,1,0]:[1,0,0]), v = kreuz(ziel,u);
    for(let w=0; w<12; w++) {
      const phi=w*Math.PI/6, tal=u.map((x,j)=>x*Math.cos(phi)+v[j]*Math.sin(phi));
      for(const m of [1350,1850,2600,3500]) {
        const richtung=ab(ziel,tal,m/R), p=probe(richtung), boden=p.h, relief=gipfelHoehe-boden;
        if(!trocken(p) || boden>1950 || relief<350 || relief/m<0.14 || relief/m>0.57) continue;
        const vorn=tangente(richtung,ziel), quer=kreuz(richtung,vorn);
        let anstieg=0, frei=true;
        for(const t of [vorn,quer,vorn.map(x=>-x),quer.map(x=>-x)]) {
          const q=probe(ab(richtung,t,6/R));
          if(!trocken(q)||Math.abs(q.h-boden)>2.0){frei=false;break;}
          anstieg=Math.max(anstieg,Math.abs(q.h-boden));
        }
        if(!frei) continue;
        // Prüfe die Sichtlinie grob in Planetenkoordinaten, damit kein Vorderhang das Massiv verdeckt.
        for(const f of [0.08,0.2,0.42,0.66,0.82]) {
          const a=richtung.map((x,j)=>x*(R+boden+1.7)*(1-f)+ziel[j]*(R+gipfelHoehe)*f);
          if(probe(einheit(a)).h>Math.hypot(...a)-R-3){frei=false;break;}
        }
        if(!frei) continue;
        const wert = Math.min(1250,relief)*1.15 - boden*0.26 - m*0.10 - anstieg*20;
        if(!beste || wert>beste.wert) beste={richtung,vorn,ziel,boden,gipfel:gipfelHoehe,relief,entfernung:m,
          neigung: Math.atan2((R+gipfelHoehe)*dot(ziel,richtung)-R-boden-1.7,(R+gipfelHoehe)*dot(ziel,vorn))*0.56,wert};
      }
    }
  }
  return beste;
}
