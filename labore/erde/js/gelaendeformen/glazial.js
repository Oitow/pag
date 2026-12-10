// Glazial: Kare (Mulden mit Rand), abgeflachte U-Trogtäler und Moränenwälle bei kalt + hoch.
// Über ~2000 m (Gipfelzone, Grat-System) blendet es aus: Gipfel bleiben unangetastet.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trockenVon } from './hilfen.js?v=20261210-formen2';

export function createGlazial({ seed }) {
  const n = createNoise3D(seed * 7 + 503);
  return {
    name: 'glazial',
    welle: 120,
    gewicht(ort) {
      if (ort.temp > 4 || ort.h < 500 || ort.h > 2600) return 0;                                       // schneller Ausschluss
      return trockenVon(ort) * glatt(4, -4, ort.temp) * glatt(500, 1100, ort.h) * (1 - glatt(1900, 2600, ort.h)) * (0.35 + 0.65 * glatt(0.1, 0.5, ort.gebirge));
    },
    dh(x, y, z, ort, feinste) {
      const t = Math.abs(n(x / 2600 + 4, y / 2600, z / 2600 - 6));                 // Nulllinie = Talachse
      const trog = 1 - glatt(0.04, 0.22, t);                                        // flacher Boden, steile Wände
      const kv = 0.5 + 0.5 * n(x / 1100 + 11, y / 1100, z / 1100);
      const kar = glatt(0.55, 0.8, kv) * glatt(900, 1500, ort.h);
      const rand = Math.exp(-(((kv - 0.55) / 0.05) ** 2)) * 12;                      // Karschwelle
      let h = -trog * 28 - kar * 34 + rand;
      if (feinste < 80) {                                                           // Moränenwälle am Talausgang
        const m = 1 - Math.abs(n(x / 330 + 2, y / 330, z / 330 + 9));
        h += (m ** 7) * 10 * glatt(0.0, 0.4, 1 - ort.gebirge) * glatt(2200, 1400, ort.h);
      }
      return Math.max(-45, Math.min(30, h));
    },
  };
}
