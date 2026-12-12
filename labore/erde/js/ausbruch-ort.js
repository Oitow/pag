import * as THREE from 'three';

// Einen Nebenkrater auf dem flachen Meeresboden vor einem Hotspot wählen.
// Der Blick vom Wasser aus lässt Gipfel, Flanke und Brandung zusammen im Bild.
export function findeSchlot({geo,orte,planet,R}) {
  const d=new THREE.Vector3(), q=d.clone();
  let beste=null, wert=Infinity;
  function suche(von,zu) {
    let a=0, b=1;
    const h=t=>planet.hoehe(...d.lerpVectors(von,zu,t).normalize().toArray(),1);
    if(h(0)<-6 || h(1)>-6) return;
    for(let i=0;i<17;i++) {
      const t=(a+b)*.5;
      if(h(t)<-6) b=t; else a=t;
    }
    const y=d.clone(), z=zu.clone().projectOnPlane(y).normalize(), x=y.clone().cross(z);
    const richtung=(u,w)=>q.copy(y).addScaledVector(x,u/R).addScaledVector(z,w/R).normalize().toArray();
    let kosten=0;
    for(const [u,w] of [[0,0],[0,70],[-60,48],[60,48],[0,-75],[-70,0],[70,0],[0,160]]) {
      const p=planet.probe(...richtung(u,w),1);
      kosten+=Math.abs(p.h+6)+Math.max(0,p.h+1)*(w>0?16:2);
      if (w>0 && p.wasser!==0) kosten+=300;
    }
    if(kosten<wert) { beste={x,y,z,richtung}; wert=kosten; }
  }
  for(const v of geo.vulkane) {
    const von=new THREE.Vector3(...v.d).normalize();
    const ost=new THREE.Vector3(1,0,0).projectOnPlane(von).normalize();
    for(let j=0;j<12;j++) {
      const aus=ost.clone().applyAxisAngle(von,j*Math.PI/6);
      suche(von,von.clone().addScaledVector(aus,v.rad*2).normalize());
    }
  }
  if(wert>100) suche(orte.kueste,orte.meer);
  // Bei einem vollständig untergetauchten Hotspot die nächstgelegene Küste suchen.
  if(!beste) suche(orte.berg,orte.meer);
  return beste;
}

export function kegel(richtung) {
  const formen=[[0,0,104,46],[0,0,52,15],[0,0,14,-6],[0,16,14,-4]];
  // Radiale Rippen und zwei tiefere Rinnen, keine festen Flussbahnen.
  for(let i=0;i<11;i++) {
    const a=2*Math.PI*(i+.48)/11;
    for(const r of [30,56,78]) {
      const w=a+.1*Math.sin(i+r*.05);
      formen.push([r*Math.sin(w),r*Math.cos(w),r*.26+5,2+2*Math.cos(i*8+r*.02)]);
    }
  }
  return formen.map(([x,z,r,dh])=>[richtung(x,z),r,dh]);
}
