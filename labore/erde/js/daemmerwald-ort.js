// Weltfeste Region: der gleiche Seed findet den gleichen feuchten Waldhang.
// Ohne THREE und ohne Änderungen an der eigentlichen Höhenfunktion.
import { hashSeed, rng } from '../../../engine/core/rng.js';
import { waldDichte } from './klima.js';

const clamp = t => Math.max(0, Math.min(1,t));
const weich = (a,b,x) => { const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const einheit = (x,y,z) => { const l=Math.hypot(x,y,z); return [x/l,y/l,z/l]; };
export const DAEMMER_FERN = 1050;

export function daemmerFaktor(mitte, x,y,z, radius, hoehe) {
  if (!mitte) return 0;
  const ab2 = radius ** 2 * ((mitte[0]-x)**2+(mitte[1]-y)**2+(mitte[2]-z)**2);
  if (ab2 >= 635 ** 2 || hoehe >= 225) return 0;
  return (1-weich(190,635,Math.sqrt(ab2)))*(1-weich(27,225,hoehe));
}
function rahmen(m,R,winkel) {
  let x = einheit(m[2] || 1e-8,0,-m[0]); // lokales Ost
  if (Math.abs(m[0])+Math.abs(m[2]) < 1e-7) x = [1,0,0];
  const z = [x[1]*m[2]-x[2]*m[1],x[2]*m[0]-x[0]*m[2],x[0]*m[1]-x[1]*m[0]];
  const c=Math.cos(winkel),s=Math.sin(winkel);
  const punkt=(u,v)=>einheit(...m.map((f,i)=>f*R+x[i]*(c*u+s*v)+z[i]*(-s*u+c*v)));
  return { punkt };
}
const SETZUNG = [
  [-12.6,8,1.09], [13.5,13,1.15], [-45,61,1.01], [39,86,0.93], [6,126,1.10],
  [-83,122,1.14],[74,160,1.02],[-44,192,1.16],[17,218,0.96],[-76,-41,0.92],[65,-41,0.94],
];
export function findeDaemmerHain(planet,start) {
  const R=planet.radius,r=rng(hashSeed('daemmer-hain',planet.seed)),winkel=r()*Math.PI*2;
  const gross=rahmen(start,R,winkel);
  let best=null;
  for (const ab of [0,90,185,320,500,745,1060]) {
    const n=ab?9:1;
    for(let i=0;i<n;i++) {
      const t=i*Math.PI*2/n, m=gross.punkt(Math.cos(t)*ab,Math.sin(t)*ab);
      const p=planet.probe(...m,1), dichte=waldDichte(p.temp,p.feuchte);
      if (p.h < Math.max(0,p.wasser)+4 || p.vulkan>0.25 || dichte<0.58) continue;
      for(let d=0;d<6;d++) {
        const f=rahmen(m,R,winkel+d*Math.PI/3), baum=[];
        const hPfad=[];
        let gang=true, quer=0;
        for (const z of [-43,-32,-20,-9,4,16,30,45]) {
          const pr=planet.probe(...f.punkt(0,z),1);
          if(pr.h<Math.max(0,pr.wasser)+2.5) {gang=false;break;}
          const hp=pr.h;
          if(hPfad.length && Math.abs(hp-hPfad.at(-1))>3.7){gang=false;break;}
          hPfad.push(hp);
          for(const x of [-4,4]) quer+=Math.abs(planet.oberflaeche(...f.punkt(x,z),1)-hp);
        }
        if(!gang || quer>33) continue;
        for (const [j,[x,z,s]] of SETZUNG.entries()) {
          const richtung=f.punkt(x,z), p=planet.probe(...richtung,1);
          if (p.h < Math.max(0,p.wasser)+2.5 || p.vulkan>0.28 || waldDichte(p.temp,p.feuchte)<0.51) continue;
          const h=p.h;
          if ([[9,0],[-9,0],[0,9],[0,-9]].some(([dx,dz])=>Math.abs(planet.oberflaeche(...f.punkt(x+dx,z+dz),1)-h)>6.5)) continue;
          baum.push({ richtung, boden:h, skala:s, dreh:j*2.399963+r()*0.16,j });
        }
        // Ohne zwei Rahmungsstämme entsteht kein lesbarer Eingang; lieber die nächste Stelle prüfen.
        if (baum.length<6 || !baum.some(p=>p.j===0) || !baum.some(p=>p.j===1)) continue;
        const stand=f.punkt(0,-43), davor=planet.probe(...stand,1);
        if (davor.h<Math.max(0,davor.wasser)+2) continue;
        const wert = baum.length*2+dichte*9-ab/225-quer*0.52-(Math.max(...hPfad)-Math.min(...hPfad))*0.48;
        if(!best || wert>best.wert) best={mitte:m,stand,ziel:f.punkt(0,45),baum,wert};
      }
    }
    if(best && best.baum.length>=10 && best.wert>17.5) break;
  }
  return best;
}

export function daemmerLod(abstand,nahBisher) {
  if (abstand > DAEMMER_FERN) return 0;
  return abstand < (nahBisher ? 57 : 43) ? 2 : 1;
}
