import test from 'node:test';
import assert from 'node:assert/strict';
import { findeFlusskehre } from '../labore/erde/js/flusskehre.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';

const radius=100000;
const gitter=createGeoGitter(192);
const welt=seed=>{
  const geo=berechneGeologie({seed,radius,G:gitter});
  return {geo,gitter,planet:createPlanetHoehe({seed,radius,geo,G:gitter})};
};
test('Flusskehre liefert eine trockene, zusammenhängende Talroute und eine echte Fluss-Landmarke',()=>{
  const optionen=welt(7), {planet}=optionen;
  const r=findeFlusskehre(optionen);
  assert.ok(r && r.laenge>=600 && r.laenge<900);
  assert.deepEqual(r.stationen.map(p=>p.name),['Talblick','Hangschulter','Flussufer']);
  assert.ok(r.stationen[0].boden-r.stationen.at(-1).boden>=25);
  for(const p of r.stationen){
    assert.ok(Math.abs(Math.hypot(...p.richtung)-1)<1e-8);
    assert.ok(Math.abs(p.richtung.reduce((sum,v,i)=>sum+v*p.vorn[i],0))<1e-8);
    assert.equal(p.boden,planet.hoehe(...p.richtung,1));
  }
  for(let i=0;i<r.weg.length;i++){
    const p=r.weg[i], s=planet.probe(...p.richtung,1);
    assert.ok(!s.fluss && s.h>Math.max(3,s.wasser+1.2) && s.lava<=0.015);
    if(i===0)continue;
    const a=r.weg[i-1], dist=radius*Math.hypot(...p.richtung.map((x,j)=>x-a.richtung[j]));
    assert.ok(dist<8.1 && Math.abs(p.boden-a.boden)/dist<=0.58);
  }
  const ziel=planet.probe(...r.landmarke.richtung,1);
  assert.ok(ziel.fluss && ziel.wasser>ziel.h);
  assert.equal(ziel.wasser,r.landmarke.boden);
  assert.deepEqual(findeFlusskehre(optionen),r);
});
test('Geänderte Geologie liefert einen anderen Fluss; ohne gültigen Abfluss gibt es keinen Sprung',()=>{
  const b=welt(19), r=findeFlusskehre(b);
  assert.ok(r && r.laenge>600);
  assert.ok(Math.hypot(...r.landmarke.richtung.map((x,i)=>x-findeFlusskehre(welt(7)).landmarke.richtung[i]))>0.1);
  const ohne={...b.geo,ab:new Int32Array(gitter.n).fill(-1)};
  assert.equal(findeFlusskehre({...b,geo:ohne}),null);
});
