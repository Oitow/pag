// Karst: Dolinen (runde Trichter, jede mit eigener Größe und Tiefe) und Kegelkarst (runde Kuppen) bei Kalk + nicht zu trocken.
// Dolinen: je 3D-Gitterzelle (C m) mehrere Mittelpunkte; Abstand wird nur seitlich gemessen, Punkte nahe der Oberfläche zählen.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { hash3 } from '../../../../engine/core/rng.js';
import { glatt, trockenVon, swVon } from './hilfen.js?v=20261210-formen4';

const C = 260, kegel = (v) => { const q = glatt(0.2, 0.85, v); return q * Math.sqrt(q); };   // q^1.5 statt Math.pow (schneller)
export function createKarst({ seed }) {
  const n = createNoise3D(seed * 7 + 401), sd = seed * 13 + 77;
  return {
    name: 'karst',
    welle: 40,
    gewicht(ort) {
      if (ort.feuchte < 0.24 || ort.h > 2300 || swVon(ort)[1] < 0.02) return 0;           // schneller Ausschluss
      const g = trockenVon(ort) * swVon(ort)[1] * glatt(0.24, 0.4, ort.feuchte) * glatt(2, 12, ort.temp) * (1 - glatt(0.3, 0.7, ort.gebirge)) * (1 - glatt(1500, 2300, ort.h));
      return g > 0.4 ? Math.min(1, 1.67 * (g - 0.4)) : 0;                                              // nur im Kern des Kalkgebiets, am Rand sparen wir die Rechnung
    },
    dh(x, y, z, ort, feinste) {
      const v = n(x / 1500 + 5, y / 1500, z / 1500);                              // ein Rauschen ordnet das Karstgebiet in Flecken
      const dicht = glatt(-0.2, 0.3, v), art = glatt(-0.1, -0.45, v);               // dicht: Dolinenfeld; art: Kegelkarst (runde Kuppen), dazwischen glattes Land
      let h = 0;
      if (dicht > 0.01) {
        const il = 1 / Math.sqrt(x * x + y * y + z * z), rx = x * il, ry = y * il, rz = z * il;
        const fx = x / C, fy = y / C, fz = z / C, i0 = Math.floor(fx), j0 = Math.floor(fy), k0 = Math.floor(fz);
        const di = fx - i0 < 0.5 ? -1 : 1, dj = fy - j0 < 0.5 ? -1 : 1, dk = fz - k0 < 0.5 ? -1 : 1;   // nur der Oktant um den Punkt (8 Zellen) reicht: Dolinen ≤ 0,4·C Radius, ≤ 0,5·C über/unter der Fläche
        const schale = (0.5 + 0.3 * (Math.abs(rx) + Math.abs(ry) + Math.abs(rz))) * C;
        for (let o = 0; o < 8; o++) {
          const i = i0 + (o & 1) * di, j = j0 + ((o >> 1) & 1) * dj, k = k0 + ((o >> 2) & 1) * dk;
          const rc = ((i + 0.5) * C - x) * rx + ((j + 0.5) * C - y) * ry + ((k + 0.5) * C - z) * rz;
          if (rc > schale || rc < -schale) continue;                              // ganze Zelle liegt zu weit über/unter der Fläche
          for (let p = 0; p < 2; p++) {
            const a = hash3(i, j, k, sd + p);                                      // zwei mögliche Dolinen je Zelle
            if (a < 0.12) continue;                                                // nicht jede hat eine
            const b = hash3(i, j, k, sd + p + 11), px = x - (i + 0.2 + 0.6 * b) * C;           // Lage/Größe/Tiefe aus demselben Hash; Achse für Achse früh verwerfen
            if (px > 0.65 * C || px < -0.65 * C) continue;                          // 3D-Abstand > √(0,4²+0,5²)·C: kann nicht wirken
            const c = hash3(i, j, k, sd + p + 23), d = hash3(i, j, k, sd + p + 37);
            const py = y - (j + 0.2 + 0.6 * c) * C;
            if (py > 0.65 * C || py < -0.65 * C) continue;
            const pz = z - (k + 0.2 + 0.6 * d) * C;
            const rad = px * rx + py * ry + pz * rz;                                // Abstand senkrecht zur Oberfläche
            if (rad > 0.5 * C || rad < -0.5 * C) continue;
            const u = (a - 0.12) / 0.88, r = (0.16 + 0.24 * u * u) * C, rho2 = px * px + py * py + pz * pz - rad * rad;   // Radius: viele kleine, wenige große
            if (rho2 > r * r) continue;
            const t = glatt(1, 0.12, Math.sqrt(rho2) / r);                          // runder Trichter: flacher Rand, steiles Zentrum
            h -= t * r * (0.22 + 0.2 * c) * (1 - glatt(0.3 * C, 0.5 * C, Math.abs(rad)));
          }
        }
        h *= dicht;
      }
      if (art > 0.05) h += kegel(-n(x / 210 + 8, y / 210, z / 210 - 4)) * 18 * art; // runde Kuppen
      if (feinste < 30) h += n(x / 14, y / 14, z / 14) * 0.5;                       // scharfkantige Karren
      return Math.max(-40, Math.min(18, h));
    },
  };
}
