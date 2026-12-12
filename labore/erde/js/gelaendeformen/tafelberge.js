// Tafelberge (Tepui-artig): flache Gipfelplateaus mit steilen Wänden (80…300 m) und Schuttfuß aus Sandstein, in nicht zu trockenem Land.
// Form nach gokayfem/glsl-studies terrain/24_tepui_cloud_forest.glsl (MIT, © 2026 Gökay Aydoğan): Wand, Schichtbänder, Pediment-Fächer.
// Abgrenzung zu schichtstufen.js: dort niedrige (≤ 60 m) Stufen im Trockenen; hier seltene einzelne Berge, feuchteres Klima.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trockenVon, swVon } from './hilfen.js?v=20261210-formen5';

export function createTafelberge({ seed }) {
  const n = createNoise3D(seed * 7 + 911);
  return {
    name: 'tafelberge',
    welle: 100,
    gewicht(ort) {
      if (ort.feuchte < 0.28 || ort.feuchte > 0.85 || ort.temp < 5 || ort.h > 1400 || swVon(ort)[0] < 0.4) return 0;   // schneller Ausschluss
      return trockenVon(ort) * glatt(0.4, 0.8, swVon(ort)[0]) * glatt(0.28, 0.4, ort.feuchte) * (1 - glatt(0.6, 0.85, ort.feuchte)) * glatt(5, 12, ort.temp) * (1 - glatt(0.15, 0.4, ort.gebirge)) * (1 - glatt(900, 1400, ort.h));
    },
    dh(x, y, z, ort, feinste) {
      const v = n(x / 3500 + 2.7, y / 3500, z / 3500 - 4.1);                        // Fleckenrauschen: Gipfel dort, wo v hoch ist
      if (v < 0.55) return 0;                                                       // Fuß beginnt bei 0,55, Wand bei 0,80
      const H = 80 + 220 * glatt(-0.3, 0.6, n(x / 9000, y / 9000 + 6, z / 9000));    // Höhe je Berg 80…300 m
      const fuss = glatt(0.55, 0.8, v) * H * 0.16;                                   // Schuttfuß (Pediment): flacher Fächer um den Berg
      let h = fuss, wand = glatt(0.8, 0.9, v);
      if (wand > 0) {
        const joint = n(x / 40, y / 40, z / 40) * 0.004;                              // Klüfte machen die Wandkante unregelmäßig
        wand = glatt(0.8, 0.9, v + joint);
        h += wand * (H * 0.84 + (feinste < 50 ? 3 * Math.sin(wand * 14 + 2 * n(x / 90, y / 90, z / 90)) * wand * (1 - wand) * 4 : 0));   // Schichtbänder an der Wand
        if (feinste < 50) h += wand * wand * n(x / 22, y / 22, z / 22) * 1.5;        // Verwitterung auf dem Plateau
      }
      if (h < 1) return h;
      const prox = ort.talSuche ? (ort.talSuche(ort.qx, ort.qy, ort.qz, 1.1), glatt(30, 150, ort.talD)) : 1;   // Flüsse bleiben frei
      return Math.min(300, h * prox);
    },
  };
}
