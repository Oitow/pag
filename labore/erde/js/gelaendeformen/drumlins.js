// Drumlins und Oser: stromlinienförmige Hügel (6…25 m) in einer Richtung je Gegend, dazu gewundene Oser (5…10 m) im kalten Tiefland.
// Form nach gokayfem/glsl-studies terrain/26_autumn_drumlins.glsl und 59_drumlin_esker_crosscut.glsl (MIT, © 2026 Gökay Aydoğan).
import { createNoise3D } from '../../../../engine/core/noise.js';
import { hash3 } from '../../../../engine/core/rng.js';
import { glatt, trockenVon } from './hilfen.js?v=20261210-formen5';

const C = 300;
export function createDrumlins({ seed }) {
  const n = createNoise3D(seed * 7 + 1217), sd = seed * 23 + 9;
  return {
    name: 'drumlins',
    welle: 60,
    entwurf: true,
    gewicht(ort) {
      if (ort.temp > 5 || ort.h > 800 || ort.h < 10 || ort.feuchte < 0.12 || ort.gebirge > 0.35) return 0;   // schneller Ausschluss
      return trockenVon(ort) * glatt(5, 1, ort.temp) * (1 - glatt(500, 800, ort.h)) * (1 - glatt(0.12, 0.35, ort.gebirge)) * glatt(0.12, 0.25, ort.feuchte);
    },
    dh(x, y, z, ort, feinste) {
      const il = 1 / Math.sqrt(x * x + y * y + z * z), rx = x * il, ry = y * il, rz = z * il;
      const feld = glatt(-0.6, -0.1, n(x / 7000 + 3, y / 7000, z / 7000));          // Drumlinfelder in Flecken
      let h = 0;
      if (feld > 0.02) {
        let dx = n(x / 12000, y / 12000 + 5, z / 12000), dy = n(x / 12000 - 7, y / 12000, z / 12000), dz = n(x / 12000, y / 12000, z / 12000 + 9);
        const dr = dx * rx + dy * ry + dz * rz;                                       // Eisfließrichtung: Rauschvektor in die Tangentialebene gelegt
        dx -= dr * rx; dy -= dr * ry; dz -= dr * rz;
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (l > 0.05) {
          dx /= l; dy /= l; dz /= l;
          const sx = ry * dz - rz * dy, sy = rz * dx - rx * dz, sz = rx * dy - ry * dx;   // Querrichtung
          const fx = x / C, fy = y / C, fz = z / C, i0 = Math.floor(fx), j0 = Math.floor(fy), k0 = Math.floor(fz);
          const di = fx - i0 < 0.5 ? -1 : 1, dj = fy - j0 < 0.5 ? -1 : 1, dk = fz - k0 < 0.5 ? -1 : 1;
          for (let o = 0; o < 8; o++) {
            const i = i0 + (o & 1) * di, j = j0 + ((o >> 1) & 1) * dj, k = k0 + ((o >> 2) & 1) * dk;
            const a = hash3(i, j, k, sd);
            if (a < 0.2) continue;
            const px = x - (i + 0.2 + 0.6 * hash3(i, j, k, sd + 1)) * C;
            if (px > 0.5 * C || px < -0.5 * C) continue;
            const py = y - (j + 0.2 + 0.6 * hash3(i, j, k, sd + 2)) * C;
            if (py > 0.5 * C || py < -0.5 * C) continue;
            const pz = z - (k + 0.2 + 0.6 * hash3(i, j, k, sd + 3)) * C;
            const rad = px * rx + py * ry + pz * rz;
            if (rad > 0.5 * C || rad < -0.5 * C) continue;
            const along = px * dx + py * dy + pz * dz, side = px * sx + py * sy + pz * sz;
            const u = (a - 0.2) / 0.8, b = 22 + 22 * hash3(i, j, k, sd + 4), la = along > 0 ? 130 + 40 * u : 55 + 20 * u;   // stumpfes Stoßende, langer Schweif in Fließrichtung
            const q = 1 - (along * along) / (la * la) - (side * side) / (b * b);
            if (q <= 0) continue;
            h = Math.max(h, (6 + 19 * u * u) * q * q * (3 - 2 * q) * (1 - 0.35 * glatt(0, 1, along / la)));
          }
          h *= feld;
        }
      }
      const e = n(x / 800 + 11, y / 800, z / 800 + 2), osMaske = glatt(-0.1, 0.35, n(x / 4500 + 8, y / 4500, z / 4500));   // Oser: Nulldurchgang eines Rauschens = gewundene Linie
      const ae = Math.abs(e);
      if (ae < 0.03 && osMaske > 0.02) {
        const r = 1 - glatt(0, 0.03, ae);
        h += osMaske * r * (5 + 5 * glatt(-0.3, 0.5, n(x / 300, y / 300, z / 300)));  // Kamm 5…10 m, Höhe wechselt längs
      }
      if (h < 0.5) return h;
      const prox = ort.talSuche ? (ort.talSuche(ort.qx, ort.qy, ort.qz, 1.1), glatt(25, 120, ort.talD)) : 1;   // Flüsse bleiben frei
      return Math.min(26, h * prox);
    },
  };
}
