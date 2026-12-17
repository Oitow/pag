// Die Revierkarte fragt den flachen PAG-Weltgenerator direkt ab.
import {createWorld, FLAG} from '../../engine/world/worldgen/worldgen.js';
import {createNoise2D,fbm2} from '../../engine/core/noise.js';
import {hashSeed} from '../../engine/core/rng.js';

export function karte(seed) {
 const n=224;
 let before,eroded;
 const stufen=[
  {name:'probe1',nach:'hoehe',run(w){before=w.hoehe.slice()}},
  {name:'probe2',nach:'erosion',run(w){eroded=w.hoehe.slice()}}
 ];
 const w=createWorld({preset:'insel',breite:n,tiefe:n,seed,wege:{aktiv:true},stufen});
 const noise=new Uint8ClampedArray(n*n),candidates=[];
 const nw=createNoise2D(hashSeed(seed,'warp')),nc=createNoise2D(hashSeed(seed,'kontinent')), H=w.optionen.hoehe;
 const sites=[w.orte.start,...w.orte.doerfer].filter(Boolean).map(k=>[k.x,k.y]);
 for(let i=0;i<n*n;i++){
  const x=i%n,y=Math.floor(i/n),u=x/n,v=y/n,f=H.warp.frequenz,st=H.warp.staerke;
  const px=u+st*fbm2(nw,u*f+5.2,v*f+1.3,3),py=v+st*fbm2(nw,u*f+1.7,v*f+9.2,3);
  noise[i]=128+190*fbm2(nc,px*H.frequenz,py*H.frequenz,H.oktaven);
  if(!/wald/i.test(w.biome[w.biom[i]].name)||w.flags[i]&(7|FLAG.WEG|FLAG.ORT))continue;
  const abstand=Math.min(...sites.map(([a,b])=>Math.hypot(x-a,y-b)));
  candidates.push([i,Math.floor(abstand),Math.ceil(w.wasserDistanz[i])]);
 }
 const hoehe=feld=>Uint8ClampedArray.from(feld,t=>128+180*t);
 return {seed,n,noise,before:hoehe(before),eroded:hoehe(eroded),height:hoehe(w.hoehe),
  wet:Uint8ClampedArray.from(w.feuchte,t=>255*t),bio:w.biom,flags:w.flags,colors:w.biome.map(t=>[t.name,t.farbe]),
  sites,roads:w.wege.map(t=>t.punkte),candidates,rivers:w.fluesse.length,lakes:w.seen.length,objs:w.objekte.anzahl};
}
