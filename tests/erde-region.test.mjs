import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegionAbfrage } from '../labore/erde/js/planet-region.js';
import { planetSpawn } from '../labore/erde/js/planet-spawn.js';
import { BIOM } from '../labore/erde/js/klima.js';

test('Minikarte und Figur lesen Wasser, Lava und Höhe aus derselben präzisen Planetenprobe', () => {
  const puffer = { h: 26, temp: 11, feuchte: 0.8 };
  const planet = {
    radius: 100_000,
    probe(_x, _y, z, feinste) {
      assert.equal(feinste, 0.5);
      const ost = z * this.radius;
      puffer.wasser = ost < -5 ? 28 : -Infinity;
      puffer.lava = ost > 5 ? 1 : 0;
      return puffer;
    },
  };
  const mitte = { breite: 0, laenge: 0 };
  const region = createRegionAbfrage(planet, mitte);
  const raster = region.raster(30, 3);
  const zeile = raster.daten.slice(3, 6);
  assert.deepEqual(zeile.map(p => p.wasserTiefe), [2, 0, 0]);
  assert.deepEqual(zeile.map(p => p.lava), [0, 0, 1]);
  assert.equal(zeile[1].biom, BIOM.MISCHWALD);
  assert.equal(planetSpawn(planet, mitte).hoehe, zeile[1].hoehe);
});
