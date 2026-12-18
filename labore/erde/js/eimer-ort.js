// Vom echten Fluss- oder Seeufer einen kurzen, begehbaren Weg landeinwärts wählen.
import { Vector3 } from 'three';
export function istSuess(p, anstieg = 0) {
  return (!p.meer || p.fluss) && p.wasser + (p.fluss ? anstieg : 0) > p.h + .025;
}

export function findeLager({ planet, R, orte }) {
  const d = new Vector3(), v = new Vector3(), q = new Vector3();
  const probe = p => planet.probe(p.x,p.y,p.z,.5);
  let beste, preis = Infinity;
  for (const mitte of [orte.fluss, orte.flussAb, orte.see]) {
    const o = mitte.clone().normalize(), innen = istSuess(probe(o));
    for (let i=0; i<48; i++) {
      v.set(1,0,0).projectOnPlane(o).normalize().applyAxisAngle(o,i*Math.PI/24);
      const bei = m => d.copy(o).addScaledVector(v,m/R).normalize();
      let a=0, b=1;
      while (b<740 && istSuess(probe(bei(b)))===innen) { a=b; b*=1.33; }
      if (b>=740) continue;
      for (let j=0;j<14;j++) {
        const c=(a+b)/2;
        if (istSuess(probe(bei(c)))===innen) a=c; else b=c;
      }
      const ufer=bei((a+b)/2).clone(), land=v.clone().projectOnPlane(ufer).normalize().multiplyScalar(innen?1:-1);
      const wasser=probe(q.copy(ufer).addScaledVector(land,-.65/R).normalize());
      if (!istSuess(wasser)) continue;
      const spiegel=wasser.wasser;
      for (const winkel of [0,.45,-.45,.9,-.9,1.22,-1.22]) {
        const vor=land.clone().applyAxisAngle(ufer,winkel);
        const start=ufer.clone().addScaledVector(land,.42/R).normalize();
        let alt=spiegel, wert=Math.abs(winkel)*.7;
        for(let m=0;m<=24;m++) {
          const pr=probe(q.copy(start).addScaledVector(vor,m/R).normalize());
          const dh=Math.abs(pr.h-alt);
          if(pr.wasser>pr.h+.01 || dh>.48 || pr.lava>.01 || pr.h<.1) { wert=Infinity;break; }
          wert+=dh*.45+Math.max(0,6-pr.temp)*.03 + Math.max(0,.35-pr.feuchte)*.15;
          alt=pr.h;
        }
        if(wert<preis) {
          preis=wert;
          beste={start,vor,lager:q.clone().multiplyScalar(R+alt)};
        }
      }
    }
    if(preis<3) break;
  }
  return beste;
}
