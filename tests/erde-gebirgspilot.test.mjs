import test from 'node:test';
import assert from 'node:assert/strict';
import { findeGebirgspilot } from '../labore/erde/js/gebirgspilot.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';

const radius=100000, gitter=createGeoGitter(192);
const welt=seed=>{
  const geo=berechneGeologie({seed,radius,G:gitter});
  return {geo,gitter,planet:createPlanetHoehe({seed,radius,geo,G:gitter})};
};
test('trockener Blickpunkt und sichtbare Gipfelhöhe stammen deterministisch aus dem echten Terrain',()=>{
  const w=welt(7), punkt=findeGebirgspilot(w);
  assert.ok(punkt);
  assert.deepEqual(punkt,findeGebirgspilot(w));
  const p=w.planet.probe(...punkt.richtung,1);
  assert.ok(p.h>p.wasser+2 && !p.fluss);
  assert.equal(p.h,punkt.boden);
  assert.equal(w.planet.probe(...punkt.ziel,1).h,punkt.gipfel);
  assert.ok(punkt.relief>=350 && punkt.relief===punkt.gipfel-punkt.boden);
  assert.ok(Math.abs(Math.hypot(...punkt.richtung)-1)<1e-8);
  assert.ok(Math.abs(punkt.richtung.reduce((s,x,i)=>s+x*punkt.vorn[i],0))<1e-8);
});
test('ohne geeignetes Gebirge liefert die Suche keinen falschen Einstieg',()=>{
  const w=welt(19);
  const anderer=findeGebirgspilot(w);
  assert.ok(anderer);
  assert.equal(findeGebirgspilot({...w,geo:{hoehe:new Float32Array(gitter.n)}}),null);
});
