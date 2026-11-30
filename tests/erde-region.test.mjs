import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegionAbfrage } from '../labore/erde/js/atlas-region.js';
import { pruefeLandepunkt } from '../labore/erde/js/atlas-landung.js';
import { BIOM } from '../labore/erde/js/klima.js';

test('Regionalraster trennt Fluss, Lava und Wald auch bei wiederverwendetem Probenpuffer', () => {
  const puffer = { h: 26, temp: 11, feuchte: 0.8, gestein: 2 };
  const planet = {
    radius: 100_000,
    probe(_x, _y, z, feinste) {
      assert.equal(feinste, 0.5);
      const ost = z * this.radius;
      puffer.wasser = ost < -5 ? 28 : -Infinity;
      puffer.lava = ost > 5 ? 1 : 0;
      return puffer;
    },
    flecken: () => 0.5,
  };
  const mitte = { breite: 0, laenge: 0 };
  const region = createRegionAbfrage(planet, mitte);
  const raster = region.raster(30, 10, 3, 1);
  assert.deepEqual(raster.daten.map(p => p.wasserTiefe), [2, 0, 0]);
  assert.deepEqual(raster.daten.map(p => p.lava), [0, 0, 1]);
  assert.equal(raster.daten[0].wald, 0);
  assert.equal(raster.daten[2].wald, 0);
  assert.ok(raster.daten[1].wald > 0.8);
  assert.equal(raster.daten[1].biom, BIOM.MISCHWALD);
  const landung = pruefeLandepunkt(planet, mitte);
  assert.equal(landung.grund, undefined);
  assert.equal(landung.hoehe, raster.daten[1].hoehe);
  assert.equal(landung.gestein, raster.daten[1].gestein);
});
