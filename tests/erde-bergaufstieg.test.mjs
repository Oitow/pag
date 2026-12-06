import test from 'node:test';
import assert from 'node:assert/strict';
import { findeGebirgspilot } from '../labore/erde/js/gebirgspilot.js';
import { findeBergaufstieg, aufstiegFreihalten } from '../labore/erde/js/bergaufstieg.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';

const radius=100000, gitter=createGeoGitter(192);
const geo=berechneGeologie({seed:7,radius,G:gitter});
const planet=createPlanetHoehe({seed:7,radius,geo,G:gitter}), start=findeGebirgspilot({planet,geo,gitter});
const route=findeBergaufstieg(planet,start);

test('Pfosten verbinden einen trockenen, begrenzt steilen Fußweg auf dem echten Seed',()=>{
  assert.deepEqual(findeBergaufstieg(planet,start),route);
  assert.ok(route.hoehenmeter>=20 && route.laenge>80 && route.laenge<350);
  assert.ok(route.punkte.length>3 && route.punkte.length<42);
  for(let i=1;i<route.punkte.length;i++){
    const a=route.punkte[i-1], b=route.punkte[i], menge=20;
    let vorher=null;
    for(let n=0;n<=menge;n++){
      const d=a.richtung.map((x,j)=>x+(b.richtung[j]-x)*n/menge), l=Math.hypot(...d);
      const p=planet.probe(...d.map(x=>x/l),1);
      assert.ok(!p.fluss && p.h>p.wasser+1.2);
      if(vorher!==null)assert.ok(Math.abs(p.h-vorher)<0.45);
      vorher=p.h;
    }
  }
});

test('Nur große Objekte direkt am markierten Weg werden in der Vorschau freigehalten',()=>{
  const frei=aufstiegFreihalten(route,radius);
  const p=route.punkte[3], nahe=p.richtung.map(x=>x*(radius+p.boden));
  assert.equal(frei(...nahe,'granitblock'),true);
  assert.equal(frei(...nahe,'moospolster'),false);
  assert.equal(frei(...nahe.map((x,j)=>x+180*route.quer[j]),'fichte'),false);
  assert.equal(findeBergaufstieg({radius,probe:()=>({h:100,wasser:0})},start),null);
});
