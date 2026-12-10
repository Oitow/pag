// Flussformen: Flussterrassen (flache Stufen beidseits des Tals), Schwemmkegel an Mündungen steiler Seitentäler, Altarm-Rinnen in der Aue.
// Alle Maße relativ zur Sohlenhöhe des Haupttals (ort.talH). Am Fluss (< ~1,5 × Breite + Talsohle) wirkt nichts; Bett und Talsohle
// in planet-hoehe.js überschreiben ohnehin. Nie unter die Sohle: Abtrag ist durch (Höhe über Sohle − 0,6 m) begrenzt.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trockenVon } from './hilfen.js?v=20261210-formen4';

const A_HAUPT = 3, A_NEBEN = 0.5;                                          // Einzugsfläche (km²): Haupttal / Seitenbach
const breiteVon = (a) => Math.min(140, 3 + 2.4 * Math.sqrt(a));              // wie flussBreite() in planet-hoehe.js

export function createFlussformen({ seed, R }) {
  const n = createNoise3D(seed * 7 + 601);
  let lx = 0, ly = 0, lz = 0, lD = 0;                                      // letzter Talabstand-Fund (Lipschitz-Schranke für Nachbarpunkte)
  return {
    name: 'flussformen',
    welle: 80,
    gewicht(ort) {
      if (!ort.talSuche || ort.h > 1500 || ort.gebirge > 0.65 || ort.temp < -2) return 0;      // nur Tiefland und Mittelgebirge, keine Gletscherzone
      const tr = trockenVon(ort);
      if (tr < 0.3) return 0;
      const ddx = ort.rx - lx, ddy = ort.ry - ly, ddz = ort.rz - lz;
      if (R * Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz) + 1300 < lD) return 0;   // Nachbarpunkt (Kachelbau) war weit vom Tal: dieser auch
      ort.talSuche(ort.qx, ort.qy, ort.qz, A_HAUPT);
      lx = ort.rx; ly = ort.ry; lz = ort.rz; lD = ort.talD;
      const b = breiteVon(ort.talW), zone = 220 + 45 * Math.sqrt(ort.talW);
      if (ort.talD > Math.min(zone, 900) || ort.talD < 1.4 * b) return 0;
      if (ort.h - ort.talH > 40 || ort.h < ort.talH - 1) return 0;            // zu hoch über der Sohle: kein Talboden mehr
      return tr * glatt(1.4 * b + 8, 3 * b + 50, ort.talD) * (1 - glatt(zone * 0.7, zone, ort.talD));
    },
    dh(x, y, z, ort, feinste) {
      const e = ort.h - ort.talH, d = ort.talD, a = ort.talW, b = breiteVon(a);
      let dh = 0;
      // 1. Terrassen: Sollprofil aus 3 Stufen in Abhängigkeit vom Talabstand (flacher Absatz, kurze steile Kante). Das Gelände wird dorthin
      //    gezogen, wo es ohnehin nahe an der Stufenhöhe liegt: ebene Absätze, wo der Hang sie schneiden würde.
      const v = 0.75 + 0.5 * (0.5 + 0.5 * n(x / 2600 + 7, y / 2600, z / 2600));        // Stufenmaß je Talabschnitt
      const d0 = 1.4 * b + 40, w1 = 70 * v, w2 = 100 * v, w3 = 120 * v;
      const k1 = d0 + w1, k2 = k1 + w2, k3 = k2 + w3;
      const H1 = 4.5 * v, H2 = H1 + 6.5 * v, H3 = H2 + 7 * v;
      const T = H1 * glatt(k1 - 5, k1 + 8, d) + (H2 - H1) * glatt(k2 - 6, k2 + 10, d) + (H3 - H2) * glatt(k3 - 7, k3 + 12, d);
      const wt = 1 - glatt(3, 16, Math.abs(e - T));                                   // nur, wo das Gelände nahe am Sollprofil liegt
      dh += (T + 0.35 * n(x / 60, y / 60, z / 60) - e) * wt;
      // 2. Altarme: Rinnen parallel zum Fluss, in Stücke zerrissen, nur in der flachen Aue
      if (feinste < 40 && e < 6) {
        const ph = d / 70 + 1.8 * n(x / 600 + 9, y / 600, z / 600);
        const rinne = 1 - Math.abs(Math.sin(Math.PI * ph));                     // 1 in der Rinnenmitte
        const stueck = glatt(0.05, 0.4, n(x / 350 + 5, y / 350, z / 350 + 2));
        dh -= (rinne ** 6) * stueck * (1 - glatt(3, 6, e)) * glatt(1.5, 3.5, e) * (1.2 + 1.6 * glatt(0, 4, a));
      }
      // 3. Schwemmkegel: Seitenbach (kleine Einzugsfläche) mündet von höher gelegenem Hang ins Haupttal
      if (e < 25 && d < 450) {
        const hd = d, hh = ort.talH, hW = a;
        ort.talSuche(ort.qx, ort.qy, ort.qz, A_NEBEN);
        if (ort.talW < hW * 0.5 && ort.talD < 200 && ort.talH - hh > 4) {
          const r = ort.talD / (90 + 40 * Math.sqrt(ort.talW)), mitte = Math.max(0, 1 - r * r);
          dh += 6 * mitte * mitte * (1 - glatt(180, 420, hd)) * glatt(1.4 * b + 20, 3 * b + 70, hd);
        }
        ort.talD = hd; ort.talW = hW; ort.talH = hh;                           // Haupttal zurückschreiben
      }
      return Math.max(-Math.max(0, e - 0.6), Math.min(20, dh));                 // nie unter die Sohle
    },
  };
}
