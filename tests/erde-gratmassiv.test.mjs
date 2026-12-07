import test from 'node:test';
import assert from 'node:assert/strict';
import { beschreibeMassiv, schulterweg } from '../labore/erde/js/gratmassiv.js';
import { findeGebirgspilot } from '../labore/erde/js/gebirgspilot.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';

for(const seed of [1337,7])test('Durchgehende Schulter und steilere Rippe auf Seed '+seed,()=>{
  const radius=100000,G=createGeoGitter(192),geo=berechneGeologie({seed,radius,G});
  const opts={radius,seed,G,geo},alt=createPlanetHoehe(opts);
  const start=findeGebirgspilot({planet:alt,geo,gitter:G}),massiv=beschreibeMassiv(start,radius,alt);
  const planet=createPlanetHoehe({...opts,massiv}),weg=schulterweg(massiv,planet);
  let max=0,steil=0;
  function grad(a,b,h0,h1){return Math.abs(h1-h0)/(Math.hypot(...a.map((v,i)=>v-b[i]))*radius);}
  for(let i=1;i<weg.punkte.length;i++){
    const a=weg.punkte[i-1],b=weg.punkte[i];
    const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/2);
    let d0=a.richtung,h0=a.boden;
    for(let j=1;j<=n;j++){
      const q=d0.map((_,k)=>a.richtung[k]+(b.richtung[k]-a.richtung[k])*j/n),l=Math.hypot(...q),d=q.map(v=>v/l);
      const p=planet.probe(...d,.5);
      assert.ok(!p.fluss && p.h>p.wasser);
      max=Math.max(max,grad(d0,d,h0,p.h));h0=p.h;d0=d;
    }
  }
  let altD,altH;
  for(let i=0;i<=600;i++){
    const t=i/600,z=t*massiv.laenge,x=-.16*massiv.breite*Math.sin(Math.PI*t);
    const q=massiv.oben.map((v,j)=>v+(massiv.vorn[j]*z+massiv.quer[j]*x)/radius),l=Math.hypot(...q),d=q.map(v=>v/l);
    const h=planet.hoehe(...d,.5);if(altD)steil=Math.max(steil,grad(d,altD,h,altH));altD=d;altH=h;
  }
  assert.ok(weg.hoehenmeter>350 && max<.85 && steil>max*1.5,JSON.stringify({max,steil}));
  for(const d of [[1,0,0],[0,1,0],[0,0,1]])assert.equal(alt.hoehe(...d),planet.hoehe(...d));
  console.log({seed,laenge:weg.laenge,hoehenmeter:weg.hoehenmeter,max,steil});
});
