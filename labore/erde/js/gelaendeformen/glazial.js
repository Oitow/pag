// Glazial: U-Trogtäler entlang der Abfluss-Täler (Talachse aus der Geologie) und Kare. Flacher Boden auf Höhe der Talsohle,
// Flanken steigen als Parabel steil an (Trogschulter); das Gelände wird nur abgetragen, nie aufgeschüttet. Dazu Moränenwälle.
// Über ~2000 m (Gipfelzone, Grat-System) blendet es aus: Gipfel bleiben unangetastet.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trockenVon } from './hilfen.js?v=20261210-formen5';

const KAP = 420;                                                            // größter Abtrag (m); darüber bleibt der Grat stehen
export function createGlazial({ seed }) {
  const n = createNoise3D(seed * 7 + 503);
  return {
    name: 'glazial',
    welle: 120,
    gewicht(ort) {
      if (ort.temp > 4 || ort.h < 500 || ort.h > 2600) return 0;                                       // schneller Ausschluss
      const g = trockenVon(ort) * glatt(4, -4, ort.temp) * glatt(500, 1000, ort.h) * (1 - glatt(1900, 2600, ort.h));
      if (g < 0.12) return 0;
      ort.talSuche(ort.qx, ort.qy, ort.qz, 1.1);
      return g * (0.55 + 0.45 * glatt(0.05, 0.4, ort.gebirge));
    },
    dh(x, y, z, ort, feinste) {
      let h = 0;
      const breite = Math.min(1400, 450 + 400 * Math.sqrt(ort.talW)), u = ort.talD / breite;       // u = Abstand/Trogbreite
      if (u < 1.2) {
        const wand = Math.max(0, (u - 0.45) / 0.55), hw = 230 + 80 * n(x / 6000 + 4, y / 6000, z / 6000 - 6);   // breiter flacher Boden bis u = 0,45; Wandhöhe bei u = 1
        const env = ort.talH + 5 + hw * wand * wand * (1 + 1.6 * wand);                          // U-Profil: flacher Boden, steile Wand
        const v = ort.h - env, w = 0.5 * (v + Math.sqrt(v * v + 225));                            // weiches Max(v, 0)
        const q = w / KAP, q3 = q * q * q;
        h -= w / Math.pow(1 + q3 * q3, 1 / 6) * (1 - glatt(0.95, 1.2, u));                      // weiche Obergrenze (≈ w bis ~0,8·KAP, dann KAP)
      }
      const kv = 0.5 + 0.5 * n(x / 1100 + 11, y / 1100, z / 1100);                  // Kare: Mulden mit flachem Boden unter den Graten
      h -= glatt(0.55, 0.8, kv) * glatt(900, 1500, ort.h) * 40;
      if (feinste < 80) {                                                           // Moränenwälle am Talausgang
        const m = 1 - Math.abs(n(x / 330 + 2, y / 330, z / 330 + 9));
        h += (m ** 7) * 10 * glatt(0.0, 0.4, 1 - ort.gebirge) * glatt(2200, 1400, ort.h);
      }
      return Math.max(-KAP - 40, Math.min(25, h));
    },
  };
}
