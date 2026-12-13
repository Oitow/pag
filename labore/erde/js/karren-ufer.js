import * as T from 'three';

// Ebener Streifen am echten Ufer. Quer zum Wasser starten, schräg am Hang
// entlang fahren. Die Strecke bleibt eine Empfehlung, es gibt keine Schienen.
export function findeWasserfahrt({planet,orte,R}) {
  const d=new T.Vector3(),v=new T.Vector3(),rechts=new T.Vector3(),probe=new T.Vector3();
  const lese=q=>planet.probe(q.x,q.y,q.z,.5);
  let beste=null,preis=Infinity;
  for(const ort of [orte.fluss,orte.flussAb,orte.see,orte.kueste,orte.wald]) {
    const o=ort.clone().normalize(),ost=new T.Vector3(1,0,0).projectOnPlane(o).normalize();
    const nass=q=>{const p=lese(q);return p.wasser>p.h+.04;};
    const mitte=nass(o);
    for(let i=0;i<24;i++) {
      v.copy(ost).applyAxisAngle(o,i*Math.PI/12);
      const bei=r=>d.copy(o).addScaledVector(v,r/R).normalize();
      let a=0,b=5;
      for(;b<550 && nass(bei(b))===mitte;b*=1.6) a=b;
      const ufer=b<550;
      if(ufer) for(let j=0;j<10;j++) {
        const c=(a+b)/2;
        if(nass(bei(c))===mitte) a=c; else b=c;
      }
      if(!ufer && (mitte || ort!==orte.wald)) continue;
      const start=bei(ufer ? (mitte?b+5:a-5):0).clone();
      // probe() verwendet denselben Rückgabepuffer für alle Messungen.
      const p={...lese(start)};
      if(p.h<.5 || p.wasser>p.h || p.lava>.03) continue;
      const land=v.clone().multiplyScalar(mitte?1:-1);
      if(ufer && !nass(probe.copy(start).addScaledVector(land,-6/R).normalize())) continue;
      for(const schwenk of [-1.53,1.53,-1.34,1.34,-.88,.88,0]) {
        const vor=land.clone().projectOnPlane(start).normalize().applyAxisAngle(start,schwenk);
        rechts.crossVectors(vor,start);
        let wert=(ufer?0:100)+(p.temp<5?12:0)+Math.max(0,.39-p.feuchte)*12,alt=p.h;
        for(let m=-3;m<=42;m+=3) {
          const hoehe=x=>lese(probe.copy(start).addScaledVector(vor,m/R).addScaledVector(rechts,x/R).normalize());
          const q={...hoehe(0)},l={...hoehe(-1.6)},r=hoehe(1.6);
          const quer=Math.abs(l.h-r.h),laengs=Math.abs(alt-q.h);
          if(q.h<.4 || q.lava>.03 || q.wasser>q.h || l.wasser>l.h || r.wasser>r.h || quer>.84 || laengs>.92) {wert=Infinity;break;}
          wert+=Math.abs(laengs-.14)+quer*.6;
          if(m===0 || m===3) wert+=quer*5+laengs*3;
          if(m===42) wert+=quer*5+laengs*2;
          alt=q.h;
          if(wert>=preis) break;
        }

        if(wert<preis) {
          preis=wert;
          beste={start,vor,ufer,hoehe:p.h};
        }
      }
    }
    if(beste && preis<4.2) break;
  }
  return beste;
}
