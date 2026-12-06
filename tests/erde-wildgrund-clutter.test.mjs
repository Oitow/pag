import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWildgrundClutter } from '../labore/erde/js/wildgrund-clutter.js';
import { createFundtasche } from '../labore/erde/js/wildgrund-fundtasche.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';
import { findeWildstart } from '../labore/erde/js/wildstart.js';

test('Wildstart-Requisiten bleiben auf trockenem Boden, deterministisch und in einem Draw-Batch',()=>{
  const radius=100000, seed=7, G=createGeoGitter(192), geo=berechneGeologie({seed,radius,G});
  const planet=createPlanetHoehe({seed,radius,geo,G});
  const start=findeWildstart({planet,anker:[[-0.4877873361110687,0.6197975873947144,0.6147475242614746]]});
  assert.ok(start);
  const richtung=new THREE.Vector3(...start.richtung), vorn=new THREE.Vector3(...start.vorn);
  const scene=new THREE.Scene(), cfg={THREE,scene,radius,seed,planet,richtung,vorn};
  const a=createWildgrundClutter(cfg), b=createWildgrundClutter(cfg);
  const nass=createWildgrundClutter({...cfg,planet:{probe:()=>({h:5,wasser:8})}});
  try {
    assert.deepEqual(a.info,b.info);
    assert.deepEqual(a.trefferAnker.toArray(),b.trefferAnker.toArray());
    assert.deepEqual(a.info.orte.map(p=>p.typ),['Vorräte','Töpferware','Reisegepäck']);
    for (const o of a.info.orte) {
      const p=planet.probe(...o.richtung,1);
      assert.ok(p.h>p.wasser+.8 && !p.fluss && p.h===o.hoehe);
    }
    assert.equal(a.gruppe.children.length,1);
    assert.ok(a.info.objekte>=10 && a.info.dreiecke<=1200);
    a.update(a.trefferAnker.clone().addScaledVector(richtung,500),true);
    assert.equal(a.gruppe.visible,false);
    nass.update(new THREE.Vector3());
    assert.equal(nass.info.objekte,0);
    assert.equal(nass.trefferAnker,null);
    assert.equal(nass.gruppe.visible,false);
  } finally { a.dispose(); b.dispose(); nass.dispose(); }
  assert.equal(scene.children.length,0);
});
test('Fundtasche bleibt bei vollem Inventar und liefert danach nur einmal ein Seil',()=>{
  const scene=new THREE.Scene(), anker=new THREE.Vector3(0,100040,0);
  let voll=true, spendiert=0;
  const inventar={gib(id,n){assert.equal(id,'seil'); assert.equal(n,1); if(voll)return 1; spendiert++;return 0;}};
  const f=createFundtasche({THREE,scene,anker,inventar});
  f.update(anker,true);
  assert.ok(f.finde(f.info.mitte));
  assert.equal(f.nehmen(),false);
  assert.ok(f.finde(f.info.mitte));
  voll=false;
  assert.equal(f.nehmen(),true);
  assert.equal(f.nehmen(),false);
  assert.equal(spendiert,1);
  assert.equal(f.finde(f.info.mitte),false);
  f.dispose();assert.equal(scene.children.length,0);
});
