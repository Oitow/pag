// Basaltsäulen: sechseckig anmutende Säulenköpfe in gestuften Höhen (Voronoi-Zellen, Höhe quantisiert) an Basalthängen und Felsküsten.
// Form nach gokayfem/glsl-studies terrain/53_basalt_column_amphitheater.glsl (MIT, © 2026 Gökay Aydoğan): Zellen + Höhenstufen + Fugen.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { hash3 } from '../../../../engine/core/rng.js';
import { glatt, trockenVon, swVon, hangVon } from './hilfen.js?v=20261210-formen5';

const C = 5;
export function createBasaltsaeulen({ seed }) {
  const n = createNoise3D(seed * 7 + 1013), sd = seed * 19 + 3, dist = new Float64Array(27), stufen = new Float64Array(27);   // Arbeitsfelder je Aufruf neu beschrieben
  return {
    name: 'basaltsaeulen',
    welle: 12,
    entwurf: true,
    gewicht(ort) {
      if (ort.h > 2200 || swVon(ort)[4] < 0.3) return 0;                            // schneller Ausschluss
      const tr = trockenVon(ort);
      if (tr < 0.3) return 0;
      const fels = Math.max(glatt(0.12, 0.35, hangVon(ort)), glatt(0.05, 0.5, ort.kuesteFels));   // Hang oder Felsküste
      return tr * glatt(0.3, 0.7, swVon(ort)[4]) * fels * (1 - glatt(1500, 2200, ort.h));
    },
    dh(x, y, z, ort, feinste) {
      const fx = x / C, fy = y / C, fz = z / C, i0 = Math.floor(fx), j0 = Math.floor(fy), k0 = Math.floor(fz);
      let d1 = 1e9, d2 = 1e9;
      for (let o = 0; o < 27; o++) {                                                 // 3×3×3 Zellen: Abstand zu jedem Säulenmittelpunkt (3D-Voronoi, an der Fläche geschnitten)
        const i = i0 + (o % 3) - 1, j = j0 + (((o / 3) | 0) % 3) - 1, k = k0 + ((o / 9) | 0) - 1;
        const px = x - (i + 0.15 + 0.7 * hash3(i, j, k, sd)) * C, py = y - (j + 0.15 + 0.7 * hash3(i, j, k, sd + 1)) * C, pz = z - (k + 0.15 + 0.7 * hash3(i, j, k, sd + 2)) * C;
        const d = Math.sqrt(px * px + py * py + pz * pz);
        dist[o] = d; stufen[o] = Math.floor(hash3(i, j, k, sd + 3) * 5.999);          // 6 Höhenstufen je Säule (quantisiert)
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      let sw = 0, sk = 0;
      for (let o = 0; o < 27; o++) { const q = 1 - (dist[o] - d1) / 1.5; if (q > 0) { const w = q * q; sw += w; sk += w * stufen[o]; } }   // Säulen nahe der Kante blenden über ~1 m ineinander (steile Fuge, kein Sprung)
      const stufe = 0.3 + 0.5 * glatt(-0.2, 0.5, n(x / 70, y / 70, z / 70));        // Stufenhöhe je Gegend 0,3…0,8 m (Nachbarsäulen bleiben begehbar)
      const fuge = feinste < 4 ? 0.5 * (1 - glatt(0, 0.9, d2 - d1)) : 0;             // Fuge zwischen Säulen
      return Math.min(14, sk / sw * stufe - 1.4 - fuge);
    },
  };
}
