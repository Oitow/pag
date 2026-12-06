import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { findeFlussrast,createFlussrast } from '../labore/erde/js/wildgrund-flussrast.js';
import { createFundtasche } from '../labore/erde/js/wildgrund-fundtasche.js';
import { findeFlusskehre } from '../labore/erde/js/flusskehre.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';

test('Flussrast findet deterministisch trockenen Boden neben der bestehenden Uferstation',()=>{
  const seed=7,radius=100000,gitter=createGeoGitter(192),geo=berechneGeologie({seed,radius,G:gitter});
  const planet=createPlanetHoehe({seed,radius,geo,G:gitter}), f=findeFlusskehre({planet,geo,gitter});
  const station=f.stationen[2], fluss=f.landmarke.richtung, platz=findeFlussrast(planet,station,fluss);
  assert.ok(platz && platz.entfernung>=3.6 && platz.entfernung<=17 && platz.ufer<=54);
  assert.deepEqual(platz,findeFlussrast(planet,station,fluss));
  const p=planet.probe(...platz.richtung,1);
  assert.ok(!p.fluss && p.h>p.wasser+1.2 && p.h===platz.boden);
  assert.equal(findeFlussrast({radius,probe:()=>({h:40,wasser:41,lava:0,vulkan:0})},station,fluss),null);
  const scene=new THREE.Scene(), rast=createFlussrast({THREE,scene,planet,seed,platz,fluss});
  assert.equal(rast.gruppe.children.length,1);
  assert.ok(rast.info.dreiecke>300 && rast.info.dreiecke<1100);
  assert.ok(rast.trefferAnker.distanceTo(new THREE.Vector3(...platz.richtung).multiplyScalar(radius+platz.boden))<2);
  rast.update(rast.trefferAnker,true);
  assert.equal(rast.gruppe.visible,true);
  rast.update(rast.trefferAnker.clone().multiplyScalar(1.002),true);
  assert.equal(rast.gruppe.visible,false);
  rast.dispose();assert.equal(scene.children.length,0);
});
test('Zweite Fundtasche verwendet die konfigurierte Beute, nicht das Seil aus Wildstart',()=>{
  let id;
  const scene=new THREE.Scene(), anker=new THREE.Vector3(100050,0,0);
  const f=createFundtasche({THREE,scene,anker,gegenstand:'holzkohle',inventar:{gib(x,n){id=x;assert.equal(n,1);return 0;}}});
  assert.equal(f.nehmen(),true);
  assert.equal(id,'holzkohle');
  assert.equal(f.nehmen(),false);
  f.dispose();
});
