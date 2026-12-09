// F6 Großzauber-Pläne (reine Logik, ohne THREE): welche Gelände-Eingriffe ein Zauber wann setzt.
// Lokale Meter der Nahwelt (x Ost, z Nord, y Höhe); richtung = waagerechter Blick {x, z}. Die Erweiterung grosszauber.js
// rechnet die Punkte in Richtungen um und schreibt sie über welt.verformeViele ins Gelände-Journal → dauerhaft, Neuladen gleich.
import { rng, hashSeed } from '../../../engine/core/rng.js';

export const GROSSZAUBER = {
  meteor: { name: 'Meteor', symbol: '☄', weite: 90, minAbstand: 12, text: 'Ein Meteor stürzt herab!' },
  berg: { name: 'Berg', symbol: '⛰', weite: 70, minAbstand: 10, text: 'Die Erde hebt sich zu einem Berg' },
  wall: { name: 'Erdwall', symbol: '🧱', weite: 45, minAbstand: 4, text: 'Ein Erdwall bricht aus dem Boden' },
  riss: { name: 'Erdriss', symbol: '⚡', weite: 45, minAbstand: 3, text: 'Die Erde reißt auf' },
};
export const ARTEN = Object.keys(GROSSZAUBER);
export const METEOR_FLUG = 1.1;   // s vom Himmel bis zum Einschlag
export const NACHZUEGLER = { min: 4, max: 6, naehe: 8, weite: 25, flug: 0.65, fruehestens: 0.3, spanne: 2.5 };   // kleine Meteore nach dem Haupteinschlag (s, m)

/** Plan eines Zaubers → { schritte: [{ t, ops: [{ x, z, r, dh }], brocken, einschlag? }], dauer }.
 *  ziel = Treffpunkt am Boden {x, z}, seed = Weltseed (gleiche Eingabe → gleicher Plan). */
export function planeZauber(art, ziel, richtung, seed = 1) {
  if (!GROSSZAUBER[art]) throw new Error('Unbekannter Großzauber: ' + art);
  const l = Math.hypot(richtung.x, richtung.z) || 1, fx = richtung.x / l, fz = richtung.z / l, qx = fz, qz = -fx;
  const zf = rng(hashSeed(`grosszauber:${art}:${Math.round(ziel.x)},${Math.round(ziel.z)}`, seed));
  const schritte = [];
  if (art === 'meteor') {
    schritte.push({ t: METEOR_FLUG, ops: [], brocken: 0, einschlag: { x: ziel.x, z: ziel.z, r: 7, dh: -2.8, brocken: 18 } });
    // Nachzügler: 4–6 kleine Meteore über ~2,5 s, Ziele 8–25 m um das Hauptziel (je Slot ein Zeitfenster → t strikt steigend)
    const N = NACHZUEGLER, n = N.min + Math.floor(zf() * (N.max - N.min + 1));
    for (let i = 0; i < n; i++) {
      const w = zf() * Math.PI * 2, d = N.naehe + zf() * (N.weite - N.naehe);
      schritte.push({ t: METEOR_FLUG + N.fruehestens + (i + zf() * 0.8) * (N.spanne / n), ops: [], brocken: 0,
        einschlag: { x: ziel.x + Math.cos(w) * d, z: ziel.z + Math.sin(w) * d, r: 2 + zf(), dh: -0.6 - zf() * 0.6, brocken: 2 + Math.floor(zf() * 2), klein: true, flug: N.flug } });
    }
  } else if (art === 'berg') {
    // drei Stöße heben die Kuppe (≈ 6,6 m), ein Nebenbuckel macht sie unregelmäßig
    const nx = ziel.x + (zf() - 0.5) * 8, nz = ziel.z + (zf() - 0.5) * 8;
    for (let i = 0; i < 3; i++) schritte.push({ t: i * 0.4, brocken: 3, ops: [{ x: ziel.x, z: ziel.z, r: 11, dh: 2.2 }, { x: nx, z: nz, r: 6, dh: 0.7 }] });
  } else if (art === 'wall') {
    // 7 Buckel quer zum Blick (≈ 13 m breit), in zwei Stößen auf ≈ 3,4 m; Höhe je Buckel leicht verschieden
    const n = 7, ab = 2.1, hoch = Array.from({ length: n }, () => 1.5 + zf() * 0.4);
    for (let s = 0; s < 2; s++) {
      const ops = [];
      for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * ab; ops.push({ x: ziel.x + qx * o, z: ziel.z + qz * o, r: 2.4, dh: hoch[i] + 0.2 * s }); }
      schritte.push({ t: s * 0.3, brocken: s ? 0 : 4, ops });
    }
  } else {
    // Riss rast in Blickrichtung: 8 Gruben im Zickzack, je zwei pro Stoß
    const n = 8, ab = 2.2;
    for (let i = 0; i < n; i += 2) {
      const ops = [];
      for (let k = i; k < i + 2; k++) {
        const seit = (k % 2 ? 1 : -1) * (0.3 + zf() * 0.5);
        ops.push({ x: ziel.x + fx * k * ab + qx * seit, z: ziel.z + fz * k * ab + qz * seit, r: 1.9, dh: -2.4 - zf() * 0.4 });
      }
      schritte.push({ t: (i / 2) * 0.12, brocken: 2, ops });
    }
  }
  return { schritte, dauer: Math.max(...schritte.map((s) => s.t)) + 0.6 };
}
