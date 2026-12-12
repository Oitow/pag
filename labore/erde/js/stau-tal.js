import {createSchichten} from './elemente-fluss.js?v=stau1';
import {createStrom} from './stau-strom.js';
import {hash2} from '../../../engine/core/rng.js';

export const N=81, M=40;
export const index=(x,z)=>Math.round(x)+M+(Math.round(z)+M)*N;
export const mitte=z=>3.2*Math.sin(z*.135)+1.4*Math.sin(z*.23);
const glatt=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
// Mündendes Tal mit niedriger Aue und höherem Rand. Keine vorgegebene Wasserlinie.
export function talgrund(x,z,seed) {
  const u=Math.abs(x-mitte(z));
  const fels=.5*Math.sin(.31*x-.16*z)+.35*Math.cos(.45*z+.11*x)+.35*hash2(x,z,seed);
  const hang=glatt((u-10+fels*2)/12);
  const aue=glatt((u-2.6+fels*.6)/2.4);
  const rand=glatt((Math.hypot(x*.94,z*.85)-31)/8);
  const h=3.1-.078*z+.035*fels+aue*(1.12+.17*fels+.025*u)+hang*(4.5+2.9*fels)
    +glatt((-z-30)/6)*(5+2*fels);
  return h*(1-rand)-rand*3;
}

export function createStautal(seed) {
  const basis=Float32Array.from({length:N*N},(_,i)=>talgrund(i%N-M,Math.floor(i/N)-M,seed));
  const boden=basis.slice(), strom=createStrom(N);
  const feld=createSchichten({n:N,dx:1,boden,wasser:new Float32Array(N*N),
    strom,mitGuss:true,sickerung:.00008});
  const w=feld.guss;
  // Bereits laufender Bach beim Einstieg. Der Startvorrat zählt in der Bilanz.
  let start=0;
  for(let z=-30;z<=36;z++) for(let x=-10;x<=10;x++) {
    const i=index(x,z),tiefe=Math.max(0,4.05-.078*z-basis[i]);
    if(tiefe && basis[i]>0) {
      feld.zufluss(i,tiefe,'wasser');
      strom.z[i]=tiefe*1.1;
      start+=tiefe;
    }
  }
  let ort=0, damm=false, offen=false, zufluss=0, tick=0, rest=0, puls=0, menge=0, regen=0;
  let version=0;
  const mitteX=()=>Math.round(mitte(ort));
  const krone=()=>basis[index(mitteX(),ort)]+3.25;
  function baue(art,z=ort) {
    if(!['bauen','oeffnen','abbauen'].includes(art) || !Number.isInteger(z) || Math.abs(z)>12) return false;
    if(art==='oeffnen' && !damm) return false;
    boden.set(basis);
    ort=z; damm=art!=='abbauen'; offen=art==='oeffnen';
    const k=krone(),x0=mitteX();
    if(damm) for(let x=x0-20;x<=x0+20;x++) {
      if(offen && Math.abs(x-x0)<=3) continue;
      for(let j=-1;j<=1;j++){
        const i=index(x,ort+j);
        boden[i]=Math.max(boden[i],k-Math.abs(j)*.45);
        if(boden[i]>basis[i] && w[i]){
          // Das Bauwerk verdrängt das Wasser auf die Oberwasserseite.
          w[index(x,ort-3)]+=w[i]; w[i]=0;
          strom.x[i]=strom.x[i-1]=strom.z[i]=strom.z[i-N]=0;
        }
      }
    }
    version++;
    return true;
  }
  function schritt() {
    // Die Flut ist ein befristeter Schwall vom Oberlauf, kein künstlicher Pegelsprung.
    const schwall=puls>0?Math.min(1,puls/30,(180-puls)/15):0;
    menge=8+regen*22+88*schwall;
    if(puls>0) puls--;
    const q=menge/15;
    for(let x=-2;x<=2;x++) feld.zufluss(index(x+Math.round(mitte(-29)),-29),q/5,'wasser');
    zufluss+=q;
    feld.schritt(regen);
    tick++;
  }
  function update(dt,nass=0) {
    regen=Math.max(0,Math.min(1,nass));
    rest+=Math.min(.2,dt);
    while(rest>=1/15-1e-10){ schritt(); rest-=1/15; }
  }
  function info() {
    let volumen=0,aue=0,aus=0,ueber=0;
    for(let i=0;i<w.length;i++){
      volumen+=w[i];
      if(w[i]>.12 && Math.abs(i%N-M-mitte(Math.floor(i/N)-M))>5) aue++;
    }
    for(let x=-M;x<=M;x++){
      aus+=strom.z[index(x,ort+5)];
      if(damm && Math.abs(x-mitteX())<=20 && (!offen||Math.abs(x-mitteX())>3))
        ueber+=Math.max(0,strom.z[index(x,ort)]);
    }
    const pegel=w[index(mitteX(),ort-3)];
    return {zeit:tick/15,ort,damm,offen,pegel,aue,aus,ueber,volumen,menge,flut:puls/15,
      start,zufluss,abfluss:feld.abfluss,versickert:feld.versickert};
  }
  return {basis,feld,strom,baue,update,flut(){puls=180;},mitteX,krone,
    get version(){return version;},get info(){return info();},get zeit(){return tick/15;}};
}
