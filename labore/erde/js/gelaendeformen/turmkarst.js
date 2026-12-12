// Turmkarst (Guilin-artig): steile Kalktürme mit flachem Fuß dazwischen, nur im Kegelkarst-Gebiet von karst.js (selbes Rauschen).
// Form nach gokayfem/glsl-studies terrain/06_tower_karst.glsl (MIT, © 2026 Gökay Aydoğan): Turmmittelpunkte je Zelle, Höhe 40…150 m, steiler Mantel.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { hash3 } from '../../../../engine/core/rng.js';
import { glatt, trockenVon, swVon } from './hilfen.js?v=20261210-formen5';

const C = 190;
export function createTurmkarst({ seed }) {
  const nk = createNoise3D(seed * 7 + 401), n = createNoise3D(seed * 7 + 811), sd = seed * 17 + 5;   // nk = Gebietsrauschen von karst.js
  return {
    name: 'turmkarst',
    welle: 45,
    gewicht(ort) {
      if (ort.feuchte < 0.5 || ort.temp < 15 || ort.h > 900 || ort.gebirge > 0.5 || swVon(ort)[1] < 0.3) return 0;   // schneller Ausschluss
      return trockenVon(ort) * glatt(0.3, 0.7, swVon(ort)[1]) * glatt(0.5, 0.66, ort.feuchte) * glatt(15, 20, ort.temp) * (1 - glatt(0.2, 0.5, ort.gebirge)) * (1 - glatt(400, 900, ort.h));
    },
    dh(x, y, z, ort, feinste) {
      if (nk(x / 1500 + 5, y / 1500, z / 1500) > -0.06) return 0;                  // Dolinenfeld oder glattes Land: dort stehen keine Türme
      const il = 1 / Math.sqrt(x * x + y * y + z * z), rx = x * il, ry = y * il, rz = z * il;
      const fx = x / C, fy = y / C, fz = z / C, i0 = Math.floor(fx), j0 = Math.floor(fy), k0 = Math.floor(fz);
      const di = fx - i0 < 0.5 ? -1 : 1, dj = fy - j0 < 0.5 ? -1 : 1, dk = fz - k0 < 0.5 ? -1 : 1;
      let h = 0, hoechster = 0;
      for (let o = 0; o < 8; o++) {
        const i = i0 + (o & 1) * di, j = j0 + ((o >> 1) & 1) * dj, k = k0 + ((o >> 2) & 1) * dk;
        const a = hash3(i, j, k, sd);
        if (a < 0.15) continue;                                                      // nicht jede Zelle hat einen Turm
        const px = x - (i + 0.2 + 0.6 * hash3(i, j, k, sd + 1)) * C;
        if (px > 0.41 * C || px < -0.41 * C) continue;
        const py = y - (j + 0.2 + 0.6 * hash3(i, j, k, sd + 2)) * C;
        if (py > 0.41 * C || py < -0.41 * C) continue;
        const pz = z - (k + 0.2 + 0.6 * hash3(i, j, k, sd + 3)) * C;
        const rad = px * rx + py * ry + pz * rz, rho2 = px * px + py * py + pz * pz - rad * rad;
        const u = (a - 0.15) / 0.85, hT = 40 + 110 * u, rT = 20 + 18 * hash3(i, j, k, sd + 4), W = 0.2 * hT;   // Höhe 40…150 m, Dachradius 20…38 m, Mantelbreite W (Hang ≤ ~76°)
        const reich = rT + 1.25 * W;
        if (rho2 > reich * reich) continue;
        const d = Math.sqrt(rho2);
        const t = hT * (0.9 * glatt(rT + W, rT, d) + 0.1 * glatt(reich, rT + 0.5 * W, d));   // Dach flach, Mantel steil, kleiner Schuttfuß
        if (t > h) { h = t; hoechster = hT; }
      }
      if (h < 1) return h;
      if (feinste < 25) h += n(x / 9, y / 9, z / 9) * 3 * Math.min(1, h / hoechster * 1.2);   // Rippen und Felsrauheit am Turm
      const prox = ort.talSuche ? (ort.talSuche(ort.qx, ort.qy, ort.qz, 1.1), glatt(40, 140, ort.talD)) : 1;   // Flüsse bleiben frei
      return Math.min(160, h * prox);
    },
  };
}
