import test from 'node:test';
import assert from 'node:assert/strict';
import { createKugelRegion, kugelRichtung } from './kugel-region.js';

test('Lokale Meter bleiben an Längengrenzen und am Pol eindeutig', () => {
  const radius = 100_000;
  for (const mitte of [{ breite: 0, laenge: 179.99 }, { breite: 90, laenge: 50 }, { breite: -90, laenge: -100 }]) {
    const region = createKugelRegion({ radius, ...mitte });
    const anker = kugelRichtung(mitte);
    assert.deepEqual(region.position(anker), { x: 0, z: 0 });
    assert.equal(region.position(anker.map(k => -k)), null);
    const x = 480, z = -320;
    const d = region.richtung(x, z);
    assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-12);
    const ort = region.position(d);
    assert.ok(Math.hypot(ort.x - x, ort.z - z) < 1e-8);
    const skalar = d.reduce((summe, k, i) => summe + k * anker[i], 0);
    assert.ok(Math.abs(Math.acos(skalar) * radius - Math.hypot(x, z)) < 1e-7);
  }
});
