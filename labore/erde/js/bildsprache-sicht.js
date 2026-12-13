// Blick vom Kopf zur Kamera gegen die nahen Stämme und Felsen prüfen.
// Lot und Radius in Metern. Rückgabe ist der freie Anteil der Strecke.
export function sichtAnteil(kopf,oben,weg,hindernisse) {
  const hub=weg.dot(oben);
  const a=weg.lengthSq()-hub*hub;
  if(a<.01) return 1;
  let frei=1;
  for(const o of hindernisse) {
    if(!o.fest || o.h<.65) continue;
    const dx=o.x-kopf.x,dy=o.y-kopf.y,dz=o.z-kopf.z;
    const h=dx*oben.x+dy*oben.y+dz*oben.z;
    const b=dx*weg.x+dy*weg.y+dz*weg.z-h*hub;
    if(b<=0) continue;
    const r=(o.h>5?o.r/1.6:o.r)+.19;
    const c=dx*dx+dy*dy+dz*dz-h*h-r*r;
    const diskr=b*b-a*c;
    if(diskr<0) continue;
    const t=Math.max(0,(b-Math.sqrt(diskr))/a);
    if(t>=frei) continue;
    const y=hub*t-h;
    if(y>=-.12 && y<=o.h+.12) frei=t;
  }
  return Math.max(.11,frei);
}
