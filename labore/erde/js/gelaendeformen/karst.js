// Karst: Dolinen (Trichter) und Kegelkarst (runde Kuppen) bei Kalk + feucht.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trocken } from './hilfen.js';

export function createKarst({ seed }) {
  const n = createNoise3D(seed * 7 + 401);
  return {
    name: 'karst',
    welle: 60,
    gewicht(ort) {
      if (ort.sw[1] < 0.02 || ort.feuchte < 0.38 || ort.h > 2300) return 0;           // schneller Ausschluss
      return trocken(ort) * ort.sw[1] * glatt(0.38, 0.65, ort.feuchte) * glatt(2, 12, ort.temp) * (1 - glatt(0.3, 0.7, ort.gebirge)) * (1 - glatt(1500, 2300, ort.h));
    },
    dh(x, y, z, ort, feinste) {
      const art = glatt(-0.2, 0.2, n(x / 4000 + 2, y / 4000, z / 4000));          // 0 = Dolinenfeld, 1 = Kegelkarst
      let h = 0;
      if (art < 0.95) h += -glatt(0.35, 0.8, n(x / 130, y / 130 + 3, z / 130)) * 16 * (1 - art * 0.7);  // Trichter mit flachem Rand
      if (art > 0.05) h += (glatt(0.2, 0.85, -n(x / 210 + 8, y / 210, z / 210 - 4)) ** 1.6) * 18 * art; // runde Kuppen
      if (feinste < 30) h += n(x / 14, y / 14, z / 14) * 0.5;                       // scharfkantige Karren
      return Math.max(-18, Math.min(18, h));
    },
  };
}
