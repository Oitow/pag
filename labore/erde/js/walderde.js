// Kleine periodische Detailtextur und eine pro Kachelpunkt berechnete Walderde-Maske.
import { rng } from '../../../engine/core/rng.js';
import { biom, BIOM } from './klima.js';
import { waldDeckung } from './wald-lod.js';

const WALD = new Set([BIOM.NADELWALD, BIOM.MISCHWALD, BIOM.LAUBWALD, BIOM.REGENWALD]);
const glatt = (a,b,x) => {const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t);};
export function walderdeGewicht(p, flach, x, y, z) {
  if (p.h <= Math.max(0,p.wasser) + 0.1 || p.lava > 0.02 || Math.abs(p.eingriff || 0) > 0.05 ||
      !WALD.has(biom(p.temp,p.feuchte))) return 0;
  return glatt(0.61, 0.92, flach) * (1 - 0.96 * glatt(0.28, 0.87, p.ufer)) *
    (0.50 + 0.48 * glatt(0.12, 0.70, waldDeckung(x,y,z)));
}

// RGBA: Blattsilhouette, Erdkrümel, Blattader, neutral. Format bewusst unabhängig von Three.
export function walderdeKachel(seed=5209, size=128) {
  const d = new Uint8Array(size*size*4), rand=rng(seed);
  for (let i=0;i<d.length;i+=4) { d[i+1] = Math.floor(52+rand()*152); d[i+3]=255; }
  // Blattstempel über den Texturrand hinweg, keine Sonderkante in der Kachel.
  for (let j=0;j<124;j++) {
    const x0=rand()*size,y0=rand()*size,t=rand()*Math.PI*2,c=Math.cos(t),s=Math.sin(t);
    const l=2.2+rand()*5.6,w=l*(0.24+rand()*0.22),ton=130+rand()*120;
    const minX=Math.floor(x0-l-1),maxX=Math.ceil(x0+l+1),minY=Math.floor(y0-l-1),maxY=Math.ceil(y0+l+1);
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const dx=x+0.5-x0,dy=y+0.5-y0,u=(dx*c+dy*s)/l,v=(-dx*s+dy*c)/w;
      if(Math.abs(u)>=1)continue;
      const randBreite=0.93*Math.pow(1-Math.abs(u),0.63)*(0.94+0.06*Math.cos(23*u));
      const randAlpha=1-glatt(randBreite-0.18,randBreite+0.15,Math.abs(v));
      const i=(((y%size+size)%size)*size+(x%size+size)%size)*4;
      if(randAlpha*ton>d[i]) {
        d[i]=Math.round(randAlpha*ton);
        d[i+2]=Math.round(randAlpha*255*(1-glatt(0.06,0.28,Math.abs(v))) * (1-Math.abs(u)));
      }
    }
  }
  return d;
}
