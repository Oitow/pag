// Dünenfelder: heiß + trocken, asymmetrische Dünen (flache Luv-, steile Leeseite) quer zu fester Windrichtung.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trockenVon } from './hilfen.js?v=20261210-formen2';

export function createDuenenfelder({ seed }) {
  const n = createNoise3D(seed * 7 + 307);
  const WIND = [0.8, 0, 0.6], LAM = 95;                    // feste Windrichtung (Einheitsvektor), Abstand der Kämme
  return {
    name: 'duenenfelder',
    welle: 60,
    gewicht(ort) {
      if (ort.feuchte > 0.23 || ort.temp < 12.6) return 0;                                // schneller Ausschluss
      return trockenVon(ort) * glatt(0.26, 0.1, ort.feuchte) * glatt(11, 19, ort.temp) * (1 - glatt(0.05, 0.3, ort.gebirge));
    },
    dh(x, y, z) {
      const warp = n(x / 260, y / 260, z / 260) * 0.9; // schlängelnde Kämme
      const ph = ((x * WIND[0] + y * WIND[1] + z * WIND[2]) / LAM + warp) * 2 * Math.PI;
      const a = Math.sin(ph) - 0.38 * Math.sin(2 * ph + 0.6) + 0.12 * Math.sin(3 * ph);  // schiefes Profil
      const feld = 0.55 + 0.45 * n(x / 1300 + 9, y / 1300, z / 1300 - 3);                   // Dünenhöhe wechselt feldweise
      return Math.max(-11, Math.min(11, a * 7 * feld));
    },
  };
}
