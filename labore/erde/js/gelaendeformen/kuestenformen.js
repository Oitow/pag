// Küstenformen: Strandwälle hinter sanften Stränden, gehobene Brandungsterrassen an Felsküsten.
// Die Höhe über dem Meer (ort.h) ist hier die Querachse zur Küste: Wälle und Terrassen hängen an Höhenbändern,
// Rauschen entlang der Küste biegt sie, öffnet Durchbrüche und lässt Terrassen auslaufen. Küstenlinie bleibt (h ≥ 0,3 m bleibt h ≥ 0,3 m).
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt } from './hilfen.js?v=20261210-formen5';

const MIN_LAND = 0.3;                                                          // Küstenlinie von planet-hoehe.js: darunter ist Wasser

export function createKuestenformen({ seed }) {
  const n = createNoise3D(seed * 7 + 607);
  const wallGew = (ort) => glatt(0.05, 0.4, ort.kueste) * glatt(0.12, 0.5, ort.kuesteSanft) * (1 - glatt(14, 26, ort.h)) * (1 - 0.7 * glatt(0.15, 0.5, ort.kuesteFels));
  const terrGew = (ort) => glatt(0.05, 0.4, ort.kueste) * glatt(0.15, 0.5, ort.kuesteFels) * (1 - glatt(110, 160, ort.h));
  return {
    name: 'kuestenformen',
    kueste: true,                                                              // läuft auch am Strand (index.js)
    welle: 40,
    gewicht(ort) {
      if (ort.meer || ort.see > 0.5 || ort.h < MIN_LAND || ort.kueste < 0.05) return 0;   // billiger Ausschluss fern der Küste
      return Math.max(wallGew(ort), terrGew(ort));
    },
    dh(x, y, z, ort) {
      const h = ort.h;
      if (h < MIN_LAND) return 0;
      const gw = wallGew(ort), gt = terrGew(ort), g = Math.max(gw, gt);
      if (g <= 1e-4) return 0;
      let d = 0;
      if (gw > 0) {
        // 2 Wälle (Strandwall, Dünenwall): Lage biegt sich entlang der Küste, Breite wechselt, Lücken = Durchbrüche
        const bog = n(x / 260, y / 260, z / 260);
        const luecke = glatt(-0.35, 0.15, n(x / 120 + 9, y / 120, z / 120));
        const luecke2 = glatt(-0.45, 0.1, n(x / 150, y / 150 - 4, z / 150 + 2));
        const w1 = (h - (2.4 + 1.0 * bog)) / 1.5, w2 = (h - (6 + 1.6 * bog)) / 2.2;
        d += gw / g * (1.6 * luecke * Math.exp(-w1 * w1) + 2.4 * luecke2 * Math.exp(-w2 * w2) * glatt(1.5, 6, h));   // Wälle ≤ ~2,5 m: Meerblick bleibt
      }
      if (gt > 0) {
        // Brandungsplattform: Hang bis zur Kliffkante wird zu einer fast ebenen Platte knapp über dem Meer (Höhe P) gekappt,
        // dahinter steigt ein steiles Kliff von P bis zur Oberkante hB (Stufe 12…40 m) und geht ins natürliche Gelände über.
        const P = 3.5 + 2.5 * (n(x / 300 + 3, y / 300, z / 300) * 0.5 + 0.5);                // Plattformhöhe 3,5…6,5 m
        const hA = 20 + 14 * (n(x / 400, y / 400 + 5, z / 400) * 0.5 + 0.5);                  // Plattform reicht bis natürliche Höhe 20…34 m
        const hB = hA + 14 + 14 * (n(x / 180, y / 180, z / 180 + 8) * 0.5 + 0.5);             // Kliff-Oberkante: natürliche Höhe
        const vorh = glatt(-0.5, 0.2, n(x / 220 - 6, y / 220, z / 220));                     // Terrasse läuft aus
        const ziel = h >= hB ? h : P * glatt(0.3, 3, h) + (h > hA ? (hB - P) * glatt(hA, hB, h) * (0.4 + 0.6 * glatt(hA, hB, h)) : 0) + 0.04 * Math.max(0, h - 3);
        d += gt / g * vorh * (Math.min(ziel, h) - h);
      }
      return Math.max(Math.min(d, 8), -Math.min(38, (h - MIN_LAND) * 0.98));                // harte Regel: Land bleibt Land
    },
  };
}
