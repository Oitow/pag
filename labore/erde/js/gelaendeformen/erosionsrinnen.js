// Erosionsrinnen: Rinnen und Grate laufen hangabwärts (Richtung ort.fall aus dem Hangfeld), Stärke wächst mit der Steilheit.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trockenVon, hangVon } from './hilfen.js?v=20261210-formen4';
export function createErosionsrinnen({ seed, R }) {
  const m = createNoise3D(seed * 7 + 103);
  const LAM = 34, ST = 5;                                  // Querabstand der Rinnen (m); Streckung längs des Hangs
  return {
    name: 'erosionsrinnen',
    welle: 30, // kleinste Wellenlänge (m): gröbere Kacheln rechnen nicht
    gewicht(ort) {
      if (ort.gebirge < 0.05 && ort.h < 120) return 0;                                   // Ebenen: keine Rinnen
      const hang = Math.max(glatt(0.05, 0.4, ort.gebirge), 0.8 * glatt(120, 700, ort.h));
      const w = trockenVon(ort) * hang * (1 - glatt(2300, 2900, ort.h)) * // Gratzone: dort formt das Grat-System
         (1 - glatt(0.3, 0.55, ort.feuchte));                       // feuchte Hänge (Wald, Wiese): Pflanzen halten den Boden, keine Rinnen
      if (w < 0.12) return 0;                                                       // unter der Schwelle von index.js: Hang gar nicht erst holen
      const st = hangVon(ort);                                                            // erst jetzt das (teurere) Hangmaß holen
      return st < 0.12 ? 0 : w * glatt(0.12, 0.45, st);                                 // flach: nichts rechnen
    },
    dh(x, y, z, ort) {
      // Gestreckte Rauschfelder: längs der Fallrichtung d um ST gedehnt → lange Rinnen parallel zum Hang.
      // Die Dehnung braucht einen Ursprung: je eines der 4 Geologie-Zellzentren, weich überblendet (Gewichte der Gitter-Interpolation).
      const dx = ort.fall[0], dy = ort.fall[1], dz = ort.fall[2], gw = ort.gw, D = ort.dir;
      const n = gw ? 4 : 1;
      let sum = 0, ws = gw ? 0 : 1;
      if (gw) for (let i = 0; i < 4; i++) ws += Math.max(0, gw.w[i] - 0.15);            // Gewichte um 0,15 gekappt und neu normiert: stetig, spart Rauschabfragen
      for (let i = 0; i < n; i++) {
        const c = gw ? gw.z[i] : 0, w = gw ? Math.max(0, gw.w[i] - 0.15) / ws : 1;
        if (w <= 0) continue;
        const px = gw ? x - D[c * 3] * R : x, py = gw ? y - D[c * 3 + 1] * R : y, pz = gw ? z - D[c * 3 + 2] * R : z;
        const k = ((px * dx + py * dy + pz * dz) * (1 / ST - 1));
        const hz = c * 0.6180339 % 1, o = hz * 37, l = 1 / (LAM * (0.75 + 0.7 * hz));  // je Zelle anderer Ausschnitt, andere Rinnenbreite und -stärke
        const r = 1 - Math.abs(m((px + dx * k) * l + o, (py + dy * k) * l, (pz + dz * k) * l - o));
        sum += w * (0.6 + 0.8 * (1 - hz)) * (r * r - 0.35);
      }
      return Math.max(-5, Math.min(5, sum * 9));
    },
  };
}
