import assert from 'node:assert/strict';
import test from 'node:test';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';
import { findeKuestenpanorama } from '../labore/erde/js/planet-panoramen.js';

test('Küstensprung findet für denselben Planeten dieselbe freie Kameraposition über dem Meer', () => {
  const seed = 7, radius = 100000, gitter = createGeoGitter(64);
  const geo = berechneGeologie({ seed, radius, G: gitter });
  const planet = createPlanetHoehe({ seed, radius, geo, G: gitter });
  const eingabe = { planet, geo, gitter };
  const bild = findeKuestenpanorama(eingabe);
  assert.ok(bild);
  assert.deepEqual(findeKuestenpanorama(eingabe), bild);

  const boden = planet.probe(...bild.richtung, 1);
  assert.ok(boden.meer && boden.h < boden.wasser && bild.hoehe > boden.wasser);
  assert.ok(Number.isFinite(bild.neigung));
  assert.ok(Math.abs(Math.hypot(...bild.richtung) - 1) < 1e-9);
  assert.ok(Math.abs(Math.hypot(...bild.vorn) - 1) < 1e-9);
  assert.ok(Math.abs(bild.richtung.reduce((sum, v, i) => sum + v * bild.vorn[i], 0)) < 1e-9);
});

test('Die Suche liefert ohne Küstenkandidaten keine Position', () => {
  const gitter = createGeoGitter(8);
  const geo = { hoehe: new Float32Array(gitter.n).fill(-100), zellKante: 1000 };
  const planet = { radius: 100000, probe() { assert.fail('Die Feinsuche braucht zuerst eine grobe Küste'); } };
  assert.equal(findeKuestenpanorama({ planet, geo, gitter }), null);
});
