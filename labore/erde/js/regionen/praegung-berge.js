// Prägungen "riesenberge" (Massive mit Graten, bis ~7000 m) und "kraterland" (Einschlagkrater 3–20 km).
import { glatt, mische } from './praegung-hilfe.js';

/** Kammform an einer Richtung: { kette (Hauptkämme 0…1), masse (Massive/Sättel), gipfel (Spitzen) }. */
function kamm(x, y, z, rs) {
  const wx = x + 0.035 * rs.fbm(x, y, z, 6, 2, 3.1), wy = y + 0.035 * rs.fbm(x, y, z, 6, 2, 4.2), wz = z + 0.035 * rs.fbm(x, y, z, 6, 2, 5.3);
  return {
    kette: glatt(0.42, 0.97, rs.grat(wx, wy, wz, 9, 4, 5.3)),          // verwirbelte Hauptkämme, breite Täler dazwischen
    masse: glatt(-0.35, 0.45, rs.fbm(x, y, z, 4, 2, 2.1)),
    gipfel: glatt(0.45, 0.95, rs.grat(x, y, z, 30, 3, 9.9)),
  };
}

/** Eine Zelle: s = Gewicht 0…1. Hebt H und hub RELATIV: lange, verwirbelte Kammketten mit Tälern dazwischen (kein Plateau). */
export function riesenberge(c, x, y, z, s, H, hub, rs) {
  const { kette, masse, gipfel } = kamm(x, y, z, rs);
  H[c] += s * (260 + kette * (5200 * (0.45 + 0.55 * masse) + 1600 * gipfel));
  hub[c] = Math.max(hub[c], s * (600 + 2400 * kette * (0.4 + 0.6 * masse)));
}

/** Nach der Erosion: die Hangglättung frisst schmale Kämme; Gipfel und Grate wieder aufsetzen (Täler bleiben, kette ≈ 0 dort). */
export function riesenbergeSpaet(c, x, y, z, s, H, rs) {
  const { kette, masse, gipfel } = kamm(x, y, z, rs);
  H[c] += s * kette * (2600 * (0.4 + 0.6 * masse) + 1400 * gipfel);
}

/** Krater-Liste über alle kraterland-Zellen: { d:[x,y,z], rad (Bogenmaß), tief (m), peak (0/1) }. */
export function erzeugeKrater(regionen, typIndex, REGION_TYPEN, rng, R) {
  const liste = [];
  for (const zl of regionen.zellen) {
    if (zl.typ !== REGION_TYPEN[typIndex]) continue;
    const [mx, my, mz] = zl.mitte;
    const a = Math.abs(my) < 0.9 ? [0, 1, 0] : [1, 0, 0];                  // Tangentenbasis
    let ux = a[1] * mz - a[2] * my, uy = a[2] * mx - a[0] * mz, uz = a[0] * my - a[1] * mx;
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = my * uz - mz * uy, vy = mz * ux - mx * uz, vz = mx * uy - my * ux;
    for (let k = 0; k < 9; k++) {
      const ang = rng() * Math.PI * 2, dist = Math.sqrt(rng()) * 0.17;
      const km = k === 0 ? 8 + rng() * 2 : 1.5 + rng() * rng() * 8;        // Radius km: ein Großer, Rest meist klein
      let x = mx + (Math.cos(ang) * ux + Math.sin(ang) * vx) * dist, y = my + (Math.cos(ang) * uy + Math.sin(ang) * vy) * dist, z = mz + (Math.cos(ang) * uz + Math.sin(ang) * vz) * dist;
      const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      liste.push({ d: [x, y, z], u: [ux, uy, uz], v: [vx, vy, vz], kerbe: rng() * 6.283, kd: 0.5 + rng() * 0.4, rad: (km * 1000) / R, tief: 120 + 0.14 * km * 1000 + rng() * 150, peak: km > 3 && rng() < 0.4 ? 1 : 0, boden: rng() < 0.5 ? 0.6 : 1 });   // 1 = Seekrater, 0.6 = trockener Kessel
    }
  }
  return liste;
}

/** Krater-Beitrag (m) an Richtung x,y,z. Boden flach, Ringwall, ggf. Zentralberg. */
export function kraterDelta(x, y, z, krater) {
  let sum = 0;
  for (const k of krater) {
    const cs = x * k.d[0] + y * k.d[1] + z * k.d[2];
    if (cs < Math.cos(k.rad * 2.2)) continue;
    const r = Math.acos(Math.min(1, cs)) / k.rad;
    if (r > 2.2) continue;
    const rx = x - k.d[0], ry = y - k.d[1], rz = z - k.d[2];             // Kerbe im Ringwall: dort liegt der Überlauf, der See bleibt unter dem Rand
    let da = Math.abs(Math.atan2(rx * k.v[0] + ry * k.v[1] + rz * k.v[2], rx * k.u[0] + ry * k.u[1] + rz * k.u[2]) - k.kerbe); if (da > Math.PI) da = 6.283 - da;
    const kerbe = 1 - k.kd * Math.exp(-((da / 0.4) ** 2));
    const ra = r < 1.05 ? 0.2 : 0.55;                                      // Wall innen steil, außen flach auslaufend
    let p = -k.tief * k.boden * (1 - glatt(0.55, 0.92, r)) + kerbe * k.tief * 0.85 * Math.exp(-(((r - 1.05) / ra) ** 2)) + k.tief * 0.08 * Math.exp(-(((r - 1.05) / 0.9) ** 2));
    if (k.peak) p += k.tief * 0.55 * Math.exp(-((r / 0.2) ** 2));
    sum += p;
  }
  return sum;
}

/** Nähe zum Krater (kleinster r über alle Krater, nur r < 2.2), als { r, k } – Hilfe für Fels, Trockenheit, Seeboden. */
function naechster(x, y, z, krater) {
  let r = 9, kk = null;
  for (const k of krater) {
    const cs = x * k.d[0] + y * k.d[1] + z * k.d[2];
    if (cs < Math.cos(k.rad * 1.4)) continue;
    const rr = Math.acos(Math.min(1, cs)) / k.rad;
    if (rr < r) { r = rr; kk = k; }
  }
  return { r, k: kk };
}

/** Ringwall-Gewicht 0…1 (Fels/Grat am Wall, für hub). */
export function kraterWall(x, y, z, krater) {
  const { r, k } = naechster(x, y, z, krater);
  return k ? Math.exp(-(((r - 1.0) / 0.3) ** 2)) : 0;
}

/** Trockener Kesselboden 0…1 (Klima: Steppe statt Wald). */
export function kraterTrocken(x, y, z, krater) {
  const { r, k } = naechster(x, y, z, krater);
  return k && k.boden < 1 ? 1 - glatt(0.8, 1.15, r) : 0;
}

/** Nach der Erosion: Seekrater wieder tief absenken (Sediment füllt sie sonst flach auf). Gibt neue Höhe zurück. */
export function kraterSeeTief(x, y, z, krater, h, s) {
  const { r, k } = naechster(x, y, z, krater);
  if (!k || k.boden < 1 || r > 0.9) return h;
  return h - s * k.tief * 0.7 * (1 - glatt(0.45, 0.9, r));
}
