import test from 'node:test';
import assert from 'node:assert/strict';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';

const seed=7, radius=100000, G=createGeoGitter(192);
const geo=berechneGeologie({seed,radius,G});
const planet=createPlanetHoehe({seed,radius,geo,G});

test('Hochgrat ist abgerundet, Wasserbett und Wasserspiegel bleiben unverändert',()=>{
  const grat=planet.probe(0.5740082711232305,0.24729741468876582,0.7806141770236897,1);
  assert.ok(Math.abs(grat.h-2975.358683591255)<1e-6);
  assert.equal(grat.wasser,-Infinity);
  assert.ok(grat.gebirge>0.35);
  const fluss=planet.probe(0.6333556837979138,-0.5693384468909699,0.5241319592360831,1);
  assert.equal(fluss.fluss,1);
  assert.equal(fluss.ufer,1);
  assert.ok(Math.abs(fluss.h-615.024810387275)<1e-6);
  assert.ok(Math.abs(fluss.wasser-616.0956042026322)<1e-6);
});
