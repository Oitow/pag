// Dorfprobe (Wildgrund): reine Logik – Platzierung der Bauplan-Gebäude um einen Dorfplatz, Wege, Kamerastrecke, Platzsuche.
// Ebene = lokale Tangentialebene (x, z in Metern), Mitte des Dorfplatzes = (0, 0). Höhen kommen aus einem `hoehe(x, z)`-Rückruf.
import { erzeugeBauplan } from '../../../engine/world/bauplan.js';
import * as THREE from 'three';
import { hofRahmen } from './hofprobe-plan.js';

export const RASTER = 3;
export const PLATZ_R = 4.6;          // Radius des gepflasterten Dorfplatzes
const GASSE = 1.3;                   // Mindestabstand zwischen zwei Häusern (Gasse)
const STUFE_AUSSEN = 0.9;            // Eingangsstufe + Luft vor der Tür
const MAX_UEBER = 0.4;               // Gelände darf neben dem Haus höchstens so weit über die Türschwelle ragen
const MAX_SOCKEL = 2.4;              // höchstens so viel Steinsockel unter einer Talseite
export const AUGEN = 1.7;

// [Art, Seed-Versatz, Wunschwinkel (rad, 0 = +z der Ebene)]
export const DORF = [
  ['taverne', 11, 0.0],
  ['haus', 23, 1.1],
  ['turm', 37, 2.15],
  ['hütte', 41, 3.2],
  ['ruine', 53, 4.25],
  ['haus', 67, 5.25],
];

/** Fußabdruck eines platzierten Gebäudes als gedrehtes Rechteck (Mitte, Türrichtung, Halbmaße; Stufe inklusive). */
function rechteck(g, rand = 0) {
  const hb = g.B * RASTER / 2 + rand, ht = g.T * RASTER / 2 + rand, v = STUFE_AUSSEN / 2;
  return { x: g.x + g.dx * v, z: g.z + g.dz * v, ax: g.dz, az: -g.dx, bx: g.dx, bz: g.dz, hb, ht: ht + v };
}

/** Trennachsen-Test zweier Rechtecke: true = überlappen. */
export function ueberlappt(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [ux, uz] of [[a.ax, a.az], [a.bx, a.bz], [b.ax, b.az], [b.bx, b.bz]]) {
    const ra = Math.abs(a.ax * ux + a.az * uz) * a.hb + Math.abs(a.bx * ux + a.bz * uz) * a.ht;
    const rb = Math.abs(b.ax * ux + b.az * uz) * b.hb + Math.abs(b.bx * ux + b.bz * uz) * b.ht;
    if (Math.abs(dx * ux + dz * uz) >= ra + rb) return false;
  }
  return true;
}

/** Gebäude-lokal (lx, lz; +z = Tür) → Ebene. */
export function zuEbene(g, lx, lz) {
  return [g.x + lx * g.dz + lz * g.dx, g.z - lx * g.dx + lz * g.dz];
}

/** Ebene → Gebäude-lokal. */
export function zuLokal(g, x, z) {
  const px = x - g.x, pz = z - g.z;
  return [px * g.dz - pz * g.dx, px * g.dx + pz * g.dz];
}

/** Höhenprüfung eines Gebäudes: { y (Boden an der Tür), sockel } oder null bei zu steilem/unebenem Grund. */
function grundPruefen(g, hoehe) {
  const hb = g.B * RASTER / 2, ht = g.T * RASTER / 2, e = g.bauplan.eingang;
  const y = hoehe(...zuEbene(g, e.x, ht + STUFE_AUSSEN + 0.4));
  let max = -Infinity, min = Infinity;
  for (const fx of [-1, -0.5, 0, 0.5, 1]) for (const fz of [-1, -0.5, 0, 0.5, 1]) {
    const h = hoehe(...zuEbene(g, fx * hb, fz * ht));
    if (!Number.isFinite(h)) return null;
    max = Math.max(max, h); min = Math.min(min, h);
  }
  if (!Number.isFinite(y) || max - y > MAX_UEBER || y - min > MAX_SOCKEL) return null;
  return { y, sockel: Math.round((Math.max(0, y - min) + 0.15) * 20) / 20 };
}

/**
 * Dorf legen: jedes Gebäude auf seinem Wunschwinkel um den Platz, Tür zur Platzmitte; bei Überlappung oder steilem Grund wird
 * der Winkel/Abstand verschoben. → { gebaeude:[{ art, seed, bauplan, B, T, x, z, dx, dz, y, sockel }], wege, strecke } oder null.
 */
export function legeDorf({ seed = 7, hoehe = () => 0, arten = DORF } = {}) {
  const gesetzt = [];
  for (const [art, versatz, wunsch] of arten) {
    const s = seed * 131 + versatz, bauplan = erzeugeBauplan({ seed: s, art });
    const B = bauplan.breite, T = bauplan.tiefe;
    let ok = null;
    for (let stufe = 0; stufe < 10 && !ok; stufe++) for (const dw of [0, 0.12, -0.12, 0.26, -0.26, 0.4, -0.4, 0.55, -0.55]) {
      const a = wunsch + dw, r = PLATZ_R + STUFE_AUSSEN + T * RASTER / 2 + 0.6 + stufe * 1.2;
      const g = { art, seed: s, bauplan, B, T, x: Math.sin(a) * r, z: Math.cos(a) * r, dx: -Math.sin(a), dz: -Math.cos(a) };
      if (gesetzt.some(o => ueberlappt(rechteck(g, GASSE / 2), rechteck(o, GASSE / 2)))) continue;
      const grund = grundPruefen(g, hoehe);
      if (grund) { ok = { ...g, ...grund }; break; }
    }
    if (!ok) return null;
    gesetzt.push(ok);
  }
  const wege = gesetzt.map(g => ({ von: zuEbene(g, g.bauplan.eingang.x, g.T * RASTER / 2 + STUFE_AUSSEN), bis: [0, 0] }));
  return { gebaeude: gesetzt, wege, strecke: dorfStrecke(gesetzt, hoehe) };
}

/** Kamerastrecke [x, z, Höhe über Gelände, Zielx, Zielz, Zielhöhe]: Anflug, Platz, Gasse zur Tür, Eintritt, Innenraum. */
export function dorfStrecke(gebaeude, hoehe) {
  const g = gebaeude.find(b => b.art === 'taverne') ?? gebaeude[0], e = g.bauplan.eingang, ht = g.T * RASTER / 2;
  const [tx, tz] = zuEbene(g, e.x, ht + STUFE_AUSSEN), [vx, vz] = zuEbene(g, e.x, ht + 7), [wx, wz] = zuEbene(g, e.x, ht - 2.2);
  const [ix, iz] = zuEbene(g, e.x, 0), [ex, ez] = zuEbene(g, e.x, ht + 12);
  const drinnen = (x, z) => g.y + 0.5 + AUGEN - hoehe(x, z);
  return [
    [0, -46, 26, 0, 0, 2],
    [ex, ez, AUGEN, ix, iz, 2.2],
    [vx, vz, AUGEN, tx, tz, 1.7],
    [tx, tz, AUGEN, wx, wz, 1.9],
    [wx, wz, drinnen(wx, wz), ix, iz, drinnen(wx, wz)],
  ];
}

export function dorfStreckenpunkt(strecke, t) {
  const k = Math.max(0, Math.min(1, t)) * (strecke.length - 1);
  const i = Math.min(strecke.length - 2, Math.floor(k)), a = k - i;
  return strecke[i].map((x, j) => x + (strecke[i + 1][j] - x) * a);
}

/** Dorfplatz auf der Kugel suchen: erster geeigneter Ort um die Anker, an dem das ganze Dorf auf trockenem Grund steht. */
export function findeDorfplatz(planet, anker, seed = 7) {
  const R = planet.radius, u = new THREE.Vector3();
  for (const mitte of anker) {
    const gross = hofRahmen(mitte, R);
    for (const dist of [0, 120, 300, 600, 1000, 1700, 2600]) {
      for (let i = 0, n = dist ? 10 : 1; i < n; i++) {
        const a = i * 2 * Math.PI / n, d = gross.richtung(Math.cos(a) * dist, Math.sin(a) * dist);
        const rahmen = hofRahmen(d, R);
        const probe = (x, z) => { rahmen.richtung(x, z, u); return planet.probe(u.x, u.y, u.z, 1); };
        const trocken = (x, z) => { const p = probe(x, z); return p.h > Math.max(0, p.wasser) + 1.1 && p.vulkan < 0.28; };
        if (![[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16], [12, 12], [-12, -12], [12, -12], [-12, 12], [0, -40]].every(p => trocken(...p))) continue;
        const hoehe = (x, z) => (trocken(x, z) ? probe(x, z).h : NaN);
        const dorf = legeDorf({ seed, hoehe });
        if (dorf) return { ...rahmen, dorf, mitte: probe(0, 0).h };
      }
    }
  }
  return null;
}
