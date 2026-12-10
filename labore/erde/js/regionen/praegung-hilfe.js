// Gemeinsame Hilfen der Prägungen (reine Logik): glatt, Rauschen auf Richtungen.
import { createNoise3D } from '../../../../engine/core/noise.js';

export const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mische = (a, b, t) => a + (b - a) * t;

/** → { fbm(x,y,z,f,okt,v), grat(x,y,z,f,okt,v) }; f = Frequenz je Einheitskugel (f=10 ≈ 60 km Wellenlänge). grat: 0…1, Kämme = 1. */
export function createRauschen(seed) {
  const r = createNoise3D(seed);
  const fbm = (x, y, z, f, okt = 3, v = 0) => {
    let s = 0, a = 1, no = 0;
    for (let o = 0; o < okt; o++) { s += a * r(x * f + v, y * f - v, z * f + o * 3.7); no += a; a *= 0.5; f *= 2; }
    return s / no;
  };
  const grat = (x, y, z, f, okt = 3, v = 0) => {
    let s = 0, a = 1, no = 0;
    for (let o = 0; o < okt; o++) { const g = 1 - Math.abs(r(x * f + v, y * f - v, z * f + o * 3.7)); s += a * g * g; no += a; a *= 0.5; f *= 2; }
    return s / no;
  };
  return { fbm, grat };
}
