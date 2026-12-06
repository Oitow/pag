import test from 'node:test';
import assert from 'node:assert/strict';
import { findeGebirgspilot } from '../labore/erde/js/gebirgspilot.js';
import { findeBergaufstieg } from '../labore/erde/js/bergaufstieg.js';
import { findeGebirgshoehle } from '../labore/erde/js/gebirgshoehle.js';
import { kapsel, kapselAbstand } from '../labore/erde/js/stollen-form.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';

const seed=7, radius=100000, gitter=createGeoGitter(192);
const geo=berechneGeologie({seed,radius,G:gitter});
const planet=createPlanetHoehe({seed,radius,geo,G:gitter});
const berg=findeGebirgspilot({planet,geo,gitter});
const pfad=findeBergaufstieg(planet,berg);

test('Höhlenroute schließt trocken und ohne Sprung an die Bergschulter an',()=>{
  const h=findeGebirgshoehle(planet,pfad,seed);
  assert.ok(h && h.entfernung>=8 && h.entfernung<85);
  assert.deepEqual(h,findeGebirgshoehle(planet,pfad,seed));
  assert.deepEqual(h.route.punkte[0],pfad.punkte.at(-1));
  assert.deepEqual(h.route.punkte.at(-1),h.zugang);
  for(let i=1;i<h.route.punkte.length;i++){
    const a=h.route.punkte[i-1], b=h.route.punkte[i];
    let vorher=null;
    for(let n=0;n<=16;n++){
      const d=a.richtung.map((x,j)=>x+(b.richtung[j]-x)*n/16), l=Math.hypot(...d);
      const q=planet.probe(...d.map(x=>x/l),1);
      assert.ok(!q.fluss && q.h>q.wasser+1.2);
      if(vorher!==null)assert.ok(Math.abs(q.h-vorher)<0.48);
      vorher=q.h;
    }
  }
  assert.ok(h.hoehle.kapseln.length>=4);
  const K=h.hoehle.kapseln[0], innen=K.b;
  assert.ok(kapselAbstand(kapsel(K.a,K.b,K.r,K.boden),...innen)<-0.8);
  assert.ok(planet.probe(...h.innen,1).h-(Math.hypot(...innen)-radius)>1.9);
});
test('Ebener Boden bekommt keinen fingierten Höhleneingang',()=>{
  const flach={radius,probe:()=>({h:pfad.punkte.at(-1).boden,wasser:0,eingriff:0})};
  assert.equal(findeGebirgshoehle(flach,pfad,seed),null);
});
