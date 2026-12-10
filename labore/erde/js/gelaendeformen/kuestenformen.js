// Küstenformen: Strandwälle hinter sanften Stränden, gehobene Brandungsterrassen an Felsküsten.
// Die Höhe über dem Meer (ort.h) ist hier die Querachse zur Küste: Wälle und Terrassen hängen an Höhenbändern,
// Rauschen entlang der Küste biegt sie, öffnet Durchbrüche und lässt Terrassen auslaufen. Küstenlinie bleibt (h ≥ 0,3 m bleibt h ≥ 0,3 m).
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt } from './hilfen.js?v=20261210-formen4';

const MIN_LAND = 0.3;                                                          // Küstenlinie von planet-hoehe.js: darunter ist Wasser

export function createKuestenformen({ seed }) {
  const n = createNoise3D(seed * 7 + 607);
  const wallGew = (ort) => glatt(0.05, 0.4, ort.kueste) * glatt(0.12, 0.5, ort.kuesteSanft) * (1 - glatt(14, 26, ort.h)) * (1 - 0.7 * glatt(0.15, 0.5, ort.kuesteFels));
  const terrGew = (ort) => glatt(0.05, 0.4, ort.kueste) * glatt(0.15, 0.5, ort.kuesteFels) * glatt(18, 30, ort.h) * (1 - glatt(120, 170, ort.h));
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
        const w1 = (h - (3.2 + 1.4 * bog)) / 1.7, w2 = (h - (8.5 + 2.4 * bog)) / 2.4;
        d += gw / g * (4.5 * luecke * Math.exp(-w1 * w1) + 6.5 * luecke2 * Math.exp(-w2 * w2) * glatt(1.5, 6, h));
      }
      if (gt > 0) {
        // Brandungsterrasse: Hang wird zu einem Absatz abgeflacht (Trittfläche), darüber steigt der Hang wieder an
        const dick = 9 + 6 * (n(x / 300 + 3, y / 300, z / 300) * 0.5 + 0.5);                // Stufenhöhe 9…15 m
        const c = 34 + 10 * n(x / 400, y / 400 + 5, z / 400);                                 // Höhe der Trittfläche
        const da = 1.7 * dick, an = c + da + 14 + 20 * (n(x / 180, y / 180, z / 180 + 8) * 0.5 + 0.5);
        const vorh = glatt(-0.5, 0.2, n(x / 220 - 6, y / 220, z / 220));                     // Terrasse läuft aus
        const absatz = glatt(c, c + da, h) * (1 - glatt(an, an + 0.8 * dick, h));
        d -= gt / g * vorh * dick * absatz;
      }
      return Math.max(Math.min(d, 30), -(h - MIN_LAND) * 0.98);                // harte Regel: Land bleibt Land
    },
  };
}
