import { createKugelRegion } from '../../../engine/world/kugel-region.js';
import { biom } from './klima.js';

/** Dieselbe Punktprobe für Boden, Wasser und Biom, in lokalen Metern um einen Kartenanker. */
export function createRegionAbfrage(planet, mitte) {
  const projektion = createKugelRegion({ radius: planet.radius, ...mitte });
  const d = [0, 0, 0];

  function probe(x, z, aus = {}) {
    projektion.richtung(x, z, d);
    const p = planet.probe(d[0], d[1], d[2], 0.5);
    // Der Planet verwendet einen internen Puffer. Die Werte deshalb kopieren.
    aus.hoehe = p.h;
    aus.wasserTiefe = p.wasser > p.h + 0.02 ? p.wasser - p.h : 0;
    aus.lava = p.lava;
    aus.biom = biom(p.temp, p.feuchte);
    return aus;
  }

  function raster(weite, n) {
    const abstand = weite / n, daten = [];
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      daten.push(probe((x + 0.5) * abstand - weite / 2, (z + 0.5) * abstand - weite / 2));
    }
    return { daten, abstand, n };
  }

  return { ...projektion, probe, raster };
}
