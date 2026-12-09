// Erosionsrinnen: hangabwärts ausgerichtete Rinnen und Grate (ableitungsgesteuertes Erosionsrauschen).
// Die Hangrichtung kommt aus dem Gefälle eines eigenen glatten Rauschfelds (kein Zugriff aufs Gelände nötig).
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trocken } from './hilfen.js';

export function createErosionsrinnen({ seed, R }) {
  const n = createNoise3D(seed * 7 + 101), m = createNoise3D(seed * 7 + 103);
  const W = 520, EPS = 18, LAM = 46;
  return {
    name: 'erosionsrinnen',
    welle: 30, // kleinste Wellenlänge (m): gröbere Kacheln rechnen nicht
    gewicht(ort) {
      if (ort.gebirge < 0.05 && ort.h < 120) return 0;                                   // Ebenen: keine Rinnen
      const hang = Math.max(glatt(0.05, 0.4, ort.gebirge), 0.8 * glatt(120, 700, ort.h)); // Ebenen: keine Rinnen
      return trocken(ort) * hang * (1 - glatt(2300, 2900, ort.h)) * // Gratzone: dort formt das Grat-System
         (1 - 0.6 * glatt(0.5, 0.8, ort.feuchte) * (1 - ort.gebirge)) * (ort.hang !== undefined ? glatt(0.02, 0.2, ort.hang) : 1);
    },
    dh(x, y, z, ort, feinste) {
      // Tangentialbasis (e1 ⟂ Radius, e2 = r × e1): Gefälle des eigenen Rauschfelds aus nur 3 Abfragen
      const rx = x / R, ry = y / R, rz = z / R;
      let ex = ry * 0 - rz * 1, ez = rx * 1 - ry * 0;                    // up × r̂ (up = y)
      const el = Math.hypot(ex, ez) || 1; ex /= el; ez /= el;
      const fx = ry * ez, fy = rz * ex - rx * ez, fz = -ry * ex;          // e2 = r̂ × e1
      const f0 = n(x / W, y / W, z / W);
      const g1 = (n((x + ex * EPS) / W, y / W, (z + ez * EPS) / W) - f0) / EPS;
      const g2 = (n((x + fx * EPS) / W, (y + fy * EPS) / W, (z + fz * EPS) / W) - f0) / EPS;
      const gl = Math.hypot(g1, g2), st = glatt(0.00015, 0.0009, gl);     // flach: keine Richtung → ausblenden
      if (st < 0.01) return 0;
      const c = g1 / gl, s = g2 / gl;
      const dx = c * ex + s * fx, dy = s * fy, dz = c * ez + s * fz;      // Fließrichtung (Einheitsvektor, tangential)
      // Richtungsunschärfe: Grate-Rauschen entlang der Fließrichtung gemittelt → Streifen parallel zum Hang
      let sum = 0;
      const TAP = 2, SCHRITT = 28;
      for (let k = 0; k < TAP; k++) {
        const t = (k - (TAP - 1) / 2) * SCHRITT;
        const r = 1 - Math.abs(m((x + dx * t) / LAM, (y + dy * t) / LAM, (z + dz * t) / LAM));
        sum += r * r - 0.35;
      }
      return Math.max(-5, Math.min(5, (sum / TAP) * 9 * st));
    },
  };
}
