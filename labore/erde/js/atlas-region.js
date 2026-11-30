import { createKugelRegion } from '../../../engine/world/kugel-region.js';
import { biom, waldDichte } from './klima.js';

/** Liest das Gelände des laufenden Planeten in lokalen Metern. Alle Werte stammen aus derselben Probe. */
export function createRegionAbfrage(planet, mitte) {
  const projektion = createKugelRegion({ radius: planet.radius, ...mitte });
  const d = [0, 0, 0];

  function probe(x, z, feinste = 0.5, aus = {}) {
    projektion.richtung(x, z, d);
    const p = planet.probe(d[0], d[1], d[2], feinste);
    // Die Planetenprobe nutzt intern einen Puffer. Die Abfrage gibt stabile Werte zurück.
    aus.hoehe = p.h;
    aus.wasserTiefe = p.wasser > p.h + 0.02 ? p.wasser - p.h : 0;
    aus.lava = p.lava;
    aus.temp = p.temp;
    aus.feuchte = p.feuchte;
    aus.gestein = p.gestein;
    aus.biom = biom(p.temp, p.feuchte);
    return aus;
  }

  function raster(breite, tiefe, spalten, zeilen) {
    const dx = breite / spalten, dz = tiefe / zeilen, daten = [];
    let tief = Infinity, hoch = -Infinity;
    for (let j = 0; j < zeilen; j++) for (let i = 0; i < spalten; i++) {
      const p = probe((i + 0.5) * dx - breite / 2, (j + 0.5) * dz - tiefe / 2);
      p.wald = p.wasserTiefe || p.lava ? 0 : waldDichte(p.temp, p.feuchte, planet.flecken(d[0], d[1], d[2]));
      daten.push(p);
      if (!p.wasserTiefe) {
        tief = Math.min(tief, p.hoehe);
        hoch = Math.max(hoch, p.hoehe);
      }
    }
    return { daten, spalten, zeilen, dx, dz, tief, hoch };
  }

  return { ...projektion, probe, raster };
}
