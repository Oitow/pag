// Schichtstufen und Tafelberge: Sandstein/Kalk in trockenem, warmem Klima. Steilkanten, flache Kuppen, Terrassen.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trockenVon, swVon } from './hilfen.js?v=20261210-formen4';

export function createSchichtstufen({ seed }) {
  const n = createNoise3D(seed * 7 + 211);
  return {
    name: 'schichtstufen',
    welle: 150,
    gewicht(ort) {
      if (ort.feuchte > 0.4 || ort.temp < 8 || ort.h > 2400) return 0;                // schneller Ausschluss
      const klima = glatt(0.45, 0.2, ort.feuchte) * glatt(6, 13, ort.temp);
      const stein = Math.min(1, swVon(ort)[0] + swVon(ort)[1]);
      return trockenVon(ort) * klima * stein * (1 - glatt(0.2, 0.55, ort.gebirge)) * (1 - glatt(1900, 2600, ort.h));
    },
    dh(x, y, z, ort, feinste) {
      const m = 0.5 + 0.5 * n(x / 1700 + 3.1, y / 1700, z / 1700 - 1.9);       // Tafelmaske 0…1
      const tisch = glatt(0.5, 0.58, m);                                        // schmale Steilkante, flache Kuppe
      const stufe = glatt(0.36, 0.42, m) * 0.35 + glatt(0.43, 0.47, m) * 0.25;  // zwei Terrassen am Fuß
      let h = 60 * (tisch * 0.4 + stufe) * (0.7 + 0.3 * n(x / 5200, y / 5200 + 7, z / 5200)); // Höhe je Block verschieden
      if (feinste < 40) h += tisch * 1.2 * n(x / 30, y / 30, z / 30);             // Verwitterung auf der Kuppe
      return Math.max(-5, Math.min(60, h - 12));
    },
  };
}
