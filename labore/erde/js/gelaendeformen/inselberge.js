// Granit-Inselberge und Felsburgen: runde Kuppen mit aufgesetzten Blöcken bei Granit.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trocken } from './hilfen.js';

export function createInselberge({ seed }) {
  const n = createNoise3D(seed * 7 + 601);
  return {
    name: 'inselberge',
    welle: 25,
    gewicht(ort) {
      if (ort.sw[2] < 0.02 || ort.h > 2500) return 0;                                    // schneller Ausschluss
      return trocken(ort) * ort.sw[2] * (1 - glatt(0.4, 0.8, ort.gebirge)) * (1 - glatt(1800, 2500, ort.h)) * (1 - 0.6 * glatt(0.6, 0.9, ort.feuchte));
    },
    dh(x, y, z, ort, feinste) {
      const v = n(x / 520 + 1.3, y / 520, z / 520);
      const kuppe = glatt(0.45, 0.8, v);
      let h = (kuppe ** 1.5) * 45;
      if (feinste < 25 && kuppe > 0.02) {                                           // Felsburg: Blöcke mit Spalten
        const b = n(x / 28, y / 28 + 2, z / 28), spalt = glatt(0.05, 0.0, Math.abs(n(x / 11 + 3, y / 11, z / 11)));
        h += kuppe * (glatt(-0.2, 0.3, b) * 7 - spalt * 2);
      }
      return Math.max(0, Math.min(55, h));
    },
  };
}
