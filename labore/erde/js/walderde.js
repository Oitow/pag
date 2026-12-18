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

// Helle Grasflächen und schattige Baumgruppen gehen ineinander über.
// Nur die vorhandenen Eckfarben beim Kachelbau ändern.
// Meterkoordinaten und derselbe Bestand wie bei den Bäumen vermeiden Nähte.
export function wiesenFarbe(p, flach, x, y, z, gras, farbe) {
  if (gras < 0.06 || p.h <= Math.max(0, p.wasser)+0.4 || p.lava > 0.02 ||
      Math.abs(p.eingriff || 0) > 0.05 || p.ufer >= 0.8 || p.temp < -1 ||
      p.feuchte < 0.17 || Math.min(farbe[0],farbe[1],farbe[2]) > 0.64) return;
  const anteil = glatt(0.7,0.96,flach) * (1-glatt(0.1,0.8,p.ufer)) * glatt(0.06,0.64,gras);
  const deckung = waldDeckung(x,y,z);
  const trocken = 1-glatt(0.17,0.52,p.feuchte);
  const rinne = glatt(0.18,0.73,deckung);
  const stroh = trocken * (1-rinne);
  farbe[0] *= 1 + anteil * (0.18*stroh - 0.33*rinne);
  farbe[1] *= 1 - anteil * (0.06*stroh + 0.13*rinne);
  farbe[2] *= 1 - anteil * (0.24*stroh + 0.08*rinne);
}

// RGBA: Blattsilhouette, Erdkrümel, Nadel/Blattader, Moos. Format unabhängig von Three.
export function walderdeKachel(seed=5209, size=128, stil=false) {
  const d = new Uint8Array(size*size*4), rand=rng(seed);
  if (!stil) {
    for (let i=0;i<d.length;i+=4) { d[i+1] = Math.floor(52+rand()*152); d[i+3]=255; }
  } else {
    const korn = rng(seed ^ 0x2d764483), grid = 16, feld = Float32Array.from({ length: grid*grid }, korn);
    const an = (x,y) => feld[(y%grid)*grid + (x%grid)];
    const mix = (a,b,t) => a+(b-a)*t;
    function fleck(x,y,f) {
      const sx=(x+0.5)*f/size, sy=(y+0.5)*f/size, a=Math.floor(sx), b=Math.floor(sy);
      const u=glatt(0,1,sx-a), v=glatt(0,1,sy-b);
      // Nur Frequenzen verwenden, die sich über den Rand mit derselben Feldgröße wiederholen.
      const wrap = (i) => i % f;
      return mix(mix(an(a,b),an(wrap(a+1),b),u),mix(an(a,wrap(b+1)),an(wrap(a+1),wrap(b+1)),u),v);
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=(y*size+x)*4, klumpen=fleck(x,y,16), weich=fleck(x,y,8), punkt=korn();
      d[i+1]=Math.round(34+145*klumpen+49*punkt);
      d[i+3]=Math.round(255*glatt(0.31,0.73,0.63*weich+0.25*klumpen+0.12*punkt));
    }
  }
  // Blattstempel über den Texturrand hinweg, keine Sonderkante in der Kachel.
  for (let j=0;j<124;j++) {
    const x0=rand()*size,y0=rand()*size,t=rand()*Math.PI*2,c=Math.cos(t),s=Math.sin(t);
    const l=2.2+rand()*5.6,w=l*(0.24+rand()*0.22),ton=130+rand()*120;
    // Aus dem vorhandenen Winkel eine zweite, reproduzierbare Variation gewinnen.
    // So ändern sich die Streuorte und die alte Vergleichskachel nicht.
    const krumm=stil ? 0.26*Math.sin(7*t) : 0;
    const minX=Math.floor(x0-l-1),maxX=Math.ceil(x0+l+1),minY=Math.floor(y0-l-1),maxY=Math.ceil(y0+l+1);
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const dx=x+0.5-x0,dy=y+0.5-y0,u=(dx*c+dy*s)/l,v=(-dx*s+dy*c)/w - krumm*(1-u*u);
      if(Math.abs(u)>=1)continue;
      const randBreite=0.93*Math.pow(1-Math.abs(u),0.63)*(0.94+0.06*Math.cos(23*u))*(stil ? 1-0.25*u : 1);
      const randAlpha=1-glatt(randBreite-0.18,randBreite+0.15,Math.abs(v));
      const i=(((y%size+size)%size)*size+(x%size+size)%size)*4;
      if(stil) {
        // Dunkler Kontaktsaum, hellere Wölbung. Im Krümelkanal, ohne weitere Abfrage im Spiel.
        const saum=(1-glatt(randBreite,randBreite+0.66,Math.abs(v)))*(1-randAlpha);
        d[i+1]=Math.round(Math.min(255,d[i+1]*(1-0.40*saum)+randAlpha*24));
      }
      if(randAlpha*ton>d[i]) {
        d[i]=Math.round(randAlpha*ton);
        d[i+2]=Math.round(randAlpha*255*(1-glatt(0.06,0.28,Math.abs(v))) * (1-Math.abs(u)));
      }
    }
  }
  if (!stil) return d;
  // Locker gestreute, leicht gebogene Nadeln. Die Blattader im selben Kanal verbleibt unter Blättern.
  const nadeln = rng(seed ^ 0x56b846d1);
  for (let j=0;j<196;j++) {
    const x0=nadeln()*size,y0=nadeln()*size,t=nadeln()*Math.PI*2,c=Math.cos(t),s=Math.sin(t);
    const l=2.2+nadeln()*4.4,bogen=(nadeln()-0.5)*1.8,ton=98+nadeln()*137;
    for(let y=Math.floor(y0-l-2);y<=Math.ceil(y0+l+2);y++)for(let x=Math.floor(x0-l-2);x<=Math.ceil(x0+l+2);x++){
      const dx=x+0.5-x0,dy=y+0.5-y0,u=(dx*c+dy*s)/l;
      if(Math.abs(u)>=1)continue;
      const v=-dx*s+dy*c-bogen*(1-u*u), k=1-glatt(0.21,0.93,Math.abs(v));
      const i=(((y%size+size)%size)*size+(x%size+size)%size)*4;
      if(d[i]<32)d[i+2]=Math.max(d[i+2],Math.round(k*ton*(1-glatt(0.71,1,Math.abs(u)))));
    }
  }
  return d;
}
