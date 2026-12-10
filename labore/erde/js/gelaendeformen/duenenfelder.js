// Dünenfelder: heiß + trocken. Drei überlagerte Windsysteme (Kreuzungen), jedes mit Domain-Warp, Sichelkämmen (Barchane,
// Kammlinie quer zum Wind parabelförmig verbogen), asymmetrischem Profil (flache Luv-, steile Leeseite); Höhe wechselt feldweise bis 0.
// Windrichtung = Weltrichtung auf die Oberfläche projiziert (tangential am Ort); Systeme mit fast senkrechter Richtung blenden aus.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trockenVon } from './hilfen.js?v=20261210-formen4';

const TAU = 2 * Math.PI;
// Wind (Einheitsvektor), Quer (⟂ Wind), Kammabstand, Sichelbreite, Sichelstärke, Höhe, Warp
const SYS = [
  { w: [0.8, 0.1, 0.6], q: [-0.6, 0, 0.8], lam: 200, B: 330, kap: 0.5, hoehe: 15, warp: 1.1 },
  { w: [-0.3, 0.2, 0.93], q: [0.95, 0, 0.3], lam: 130, B: 210, kap: 0.35, hoehe: 7, warp: 0.8 },
  { w: [0.55, -0.7, -0.45], q: [0.6, 0.7, 0], lam: 520, B: 700, kap: 0.2, hoehe: 10, warp: 1.4 },
];
for (const s of SYS) { const l = Math.hypot(...s.w); s.w = s.w.map((v) => v / l); const m = Math.hypot(...s.q); s.q = s.q.map((v) => v / m); }

export function createDuenenfelder({ seed }) {
  const n = createNoise3D(seed * 7 + 307);
  return {
    name: 'duenenfelder',
    welle: 60,
    gewicht(ort) {
      if (ort.feuchte > 0.23 || ort.temp < 12.6) return 0;                                // schneller Ausschluss
      return trockenVon(ort) * glatt(0.26, 0.1, ort.feuchte) * glatt(11, 19, ort.temp) * (1 - glatt(0.05, 0.3, ort.gebirge));
    },
    dh(x, y, z) {
      const il = 1 / Math.sqrt(x * x + y * y + z * z), nx = x * il, ny = y * il, nz = z * il;   // Oberflächennormale
      let h = 0;
      for (let i = 0; i < 3; i++) {
        const s = SYS[i], tan = 1 - (s.w[0] * nx + s.w[1] * ny + s.w[2] * nz) ** 2;      // sin² des Winkels zur Oberflächennormalen
        if (tan < 0.15) continue;                                                       // Wind fast senkrecht zur Fläche: kein Kamm
        const f = 0.5 + 0.5 * n(x / 1700 + i * 9, y / 1700 - 3, z / 1700 + i * 5);      // Dünenhöhe wechselt feldweise (auch ganz flach)
        const hoehe = glatt(0.3, 0.75, f) * glatt(0.15, 0.4, tan);
        if (hoehe < 0.01) continue;
        const warp = n(x / (s.lam * 2.2) + i * 3.7, y / (s.lam * 2.2), z / (s.lam * 2.2) - i) * s.warp;   // schlängelnde Kämme
        const sb = (x * s.q[0] + y * s.q[1] + z * s.q[2]) / s.B + 0.15 * warp, sl = sb - Math.floor(sb) - 0.5;   // seitliche Lage in der Sichel
        const ph = ((x * s.w[0] + y * s.w[1] + z * s.w[2]) / s.lam + warp + s.kap * 4 * sl * sl) * TAU;
        const a = Math.sin(ph) - 0.38 * Math.sin(2 * ph + 0.6) + 0.12 * Math.sin(3 * ph);   // schiefes Profil
        h += a * s.hoehe * hoehe * (0.35 + 0.65 * (1 - 4 * sl * sl));                       // Sichelspitzen niedriger als die Mitte
      }
      return Math.max(-24, Math.min(24, h));
    },
  };
}
