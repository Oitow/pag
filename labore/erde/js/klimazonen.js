// Klimazonen (reine Logik, ohne THREE, läuft auch im Worker): 10 erkennbare Gegenden *innerhalb* der 10 Grundbiome.
// Eine Zone braucht ihr Klima-Fenster + ein Ortsmerkmal (Küste, Höhe, Tiefland) + großräumige Flecken (Zonen-Rauschen,
// ~9 km) → nicht überall, sondern als Gegenden mit weichem Rand. Außerhalb gilt das Grundbiom wie bisher.
// Plan und Verträge: docs/plaene/KLIMAZONEN.md (K0). Gleicher Seed → gleiche Zonen.
import { createNoise3D } from '../../../engine/core/noise.js';
import { hashSeed } from '../../../engine/core/rng.js';
import { BIOM } from './klima.js?v=20261211-j0';

const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Weiches Trapez 0…1: unter a / über d nichts, zwischen b und c voll. */
const fenster = (x, a, b, c, d) => glatt(a, b, x) * (1 - glatt(c, d, x));

/**
 * Felder je Zone (fest laut Plan, + Zusätze):
 * boden = lineare Albedo-Zielfarbe, bodenStaerke = wie weit die Grundfarbe dorthin geht,
 * baeume = [art, gewicht, hMin, hMax] (Höhe in m), unterwuchs = [art, Wahrscheinlichkeit je Kandidat, Skala],
 * dichte = Faktor auf die Walddichte, wald = Mindest-Walddichte in der Zone (z. B. Taiga unter der normalen Baumgrenze),
 * gras = Faktor Gras-Büschel, grasTon = Färbung der Halme, schnee = Schnee auf Bäumen 0…1,
 * dunst/licht = Stimmung (K5; dunst.dichte 1 = normal, 7 ≈ 150 m Sicht im Nebelwald), fern = Farbe der Fernwald-Punkte (kachel-bau), passt(p) = Klima-Fenster × Ortsmerkmal 0…1, schwelle = Zonen-Rauschen ab hier (−1…1, kleiner = häufiger).
 */
export const KLIMAZONEN = [
  { key: 'mammutwald', name: 'Mammutwald', biome: [BIOM.MISCHWALD, BIOM.NADELWALD],
    passt: (p) => fenster(p.temp, 4, 6.5, 12, 15) * glatt(0.56, 0.68, p.feuchte) * (0.7 + 0.3 * glatt(0, 0.4, p.kueste || 0)),
    schwelle: 0.08,
    boden: [0.2, 0.105, 0.06], bodenStaerke: 0.7,
    baeume: [['mammutbaum', 5, 50, 88], ['tanne', 2, 24, 40], ['fichte', 1, 20, 34]],
    unterwuchs: [['farn', 0.3, 1.35], ['wedelfarn', 0.1, 1.1], ['moospolster', 0.12, 1.2], ['liegenderStamm', 0.03, 2.2], ['baumstumpf', 0.012, 1.8], ['pilzholz', 0.02, 1], ['busch_unterholz', 0.04, 1.2], ['geroell', 0.02, 1]],
    dichte: 0.7, wald: 0, gras: 0.2, grasTon: [1, 1, 0.9], schnee: 0,
    dunst: { farbe: [0.62, 0.66, 0.5], dichte: 1.8 }, licht: { waerme: 0.6 }, fern: [0.11, 0.2, 0.12] },
  { key: 'schneetaiga', name: 'Schneetaiga', biome: [BIOM.TUNDRA, BIOM.NADELWALD],
    passt: (p) => fenster(p.temp, -9.5, -7, 0, 2.5) * glatt(0.34, 0.46, p.feuchte),
    schwelle: -0.15,
    boden: [0.86, 0.88, 0.92], bodenStaerke: 0.85,
    baeume: [['fichteSchnee', 5, 20, 40], ['tanneSchnee', 3, 24, 44], ['kieferSchnee', 2, 18, 32]],
    unterwuchs: [['zwergstrauch', 0.07, 0.9], ['schneehaufen', 0.06, 1], ['geroell', 0.02, 1], ['liegenderStamm', 0.01, 1.2]],
    dichte: 0.75, wald: 0.55, gras: 0.03, grasTon: [1.1, 1.05, 0.9], schnee: 1,
    dunst: { farbe: [0.78, 0.84, 0.95], dichte: 0.6 }, licht: { waerme: 0.3 }, fern: [0.42, 0.47, 0.48] },
  { key: 'dschungel', name: 'Dschungel', biome: [BIOM.REGENWALD],
    passt: (p) => fenster(p.temp, 19.5, 22, 45, 50) * glatt(0.66, 0.75, p.feuchte),
    schwelle: -0.1,
    boden: [0.15, 0.085, 0.045], bodenStaerke: 0.6,
    baeume: [['urwaldriese', 1.2, 40, 70], ['urwaldriese', 5, 18, 32], ['palme', 1.5, 12, 22], ['baumfarn', 2.5, 5, 10]],   // Kronendach + Überständer aus Baumwerk
    unterwuchs: [['riesenblatt', 0.22, 1.2], ['wedelfarn', 0.28, 1.3], ['busch_unterholz', 0.2, 1.4], ['bromelie', 0.04, 1], ['liegenderStamm', 0.015, 1.3], ['pilz', 0.015, 1]],
    dichte: 1.15, wald: 0, gras: 0.3, grasTon: [0.9, 1.05, 0.85], schnee: 0,
    dunst: { farbe: [0.55, 0.68, 0.5], dichte: 2.2 }, licht: { waerme: 0.5 }, fern: [0.12, 0.27, 0.09] },
  { key: 'nebelwald', name: 'Nebelwald', biome: [BIOM.MISCHWALD, BIOM.LAUBWALD, BIOM.GRASLAND],
    passt: (p) => fenster(p.temp, 9, 11, 19, 21.5) * glatt(0.52, 0.64, p.feuchte) * fenster(p.h, 800, 1100, 2300, 2700),
    schwelle: -0.2,
    boden: [0.12, 0.25, 0.07], bodenStaerke: 0.7,
    baeume: [['eiche', 3, 7, 13], ['baumfarn', 3, 4, 9], ['buche', 1, 10, 16]],
    unterwuchs: [['moospolster', 0.3, 1.4], ['bromelie', 0.08, 1], ['farn', 0.2, 1.2], ['wedelfarn', 0.12, 1], ['pilzholz', 0.03, 1], ['flechtenbank', 0.02, 1]],
    dichte: 1.1, wald: 0.5, gras: 0.4, grasTon: [0.85, 1.05, 0.8], schnee: 0,
    dunst: { farbe: [0.86, 0.9, 0.86], dichte: 7 }, licht: { waerme: 0.1 }, fern: [0.2, 0.3, 0.16] },
  { key: 'mangroven', name: 'Mangrovenküste', biome: [BIOM.REGENWALD, BIOM.SAVANNE, BIOM.LAUBWALD],
    passt: (p) => fenster(p.temp, 18.5, 21, 45, 50) * glatt(0.42, 0.56, p.feuchte) * glatt(0.02, 0.2, p.kueste || 0)
      * (1 - glatt(5, 11, p.h)) * glatt(-2.6, -1.6, p.h),
    schwelle: -0.15,
    boden: [0.2, 0.19, 0.155], bodenStaerke: 0.8,
    baeume: [['mangrove', 1, 6, 14]],
    unterwuchs: [['liegenderStamm', 0.01, 0.9], ['geroell', 0.01, 0.5]],
    dichte: 1.4, wald: 0.6, gras: 0, grasTon: [1, 1, 1], schnee: 0, imWasser: 1.6,
    dunst: { farbe: [0.75, 0.78, 0.7], dichte: 1.6 }, licht: { waerme: 0.4 }, fern: [0.14, 0.24, 0.1] },
  { key: 'bambushain', name: 'Bambushain', biome: [BIOM.LAUBWALD, BIOM.REGENWALD, BIOM.MISCHWALD],
    passt: (p) => fenster(p.temp, 11, 13, 21, 24) * glatt(0.58, 0.7, p.feuchte),
    schwelle: 0.3,
    boden: [0.34, 0.28, 0.11], bodenStaerke: 0.6,
    baeume: [['bambushorst', 6, 8, 18], ['buche', 0.3, 16, 26]],
    unterwuchs: [['laubstreu', 0.28, 1], ['moospolster', 0.1, 1], ['farn', 0.08, 1], ['busch_unterholz', 0.02, 1], ['geroell', 0.01, 1]],
    dichte: 1.4, wald: 0.5, gras: 0.3, grasTon: [1.05, 1.05, 0.8], schnee: 0,
    dunst: { farbe: [0.7, 0.82, 0.6], dichte: 1.3 }, licht: { waerme: 0.3 }, fern: [0.3, 0.4, 0.13] },
  { key: 'goldwald', name: 'Goldwald', biome: [BIOM.MISCHWALD, BIOM.LAUBWALD, BIOM.NADELWALD],
    passt: (p) => fenster(p.temp, 3, 5, 11, 13.5) * fenster(p.feuchte, 0.46, 0.56, 0.85, 0.95),
    schwelle: 0.12,
    boden: [0.3, 0.15, 0.05], bodenStaerke: 0.7,
    baeume: [['ahornHerbst', 3, 14, 24], ['birkeHerbst', 3, 12, 22], ['bucheHerbst', 2, 18, 30], ['fichte', 1, 20, 32]],
    unterwuchs: [['laubstreu', 0.34, 1.1], ['pilz', 0.05, 1], ['steinpilz', 0.03, 1.1], ['farn', 0.06, 1], ['liegenderStamm', 0.015, 1], ['busch', 0.03, 1], ['geroell', 0.015, 1]],
    dichte: 0.9, wald: 0.45, gras: 0.6, grasTon: [1.25, 1, 0.6], schnee: 0,
    dunst: { farbe: [0.85, 0.72, 0.5], dichte: 1.3 }, licht: { waerme: 0.9 }, fern: [0.46, 0.25, 0.07] },
  { key: 'bluetenhain', name: 'Blütenhain', biome: [BIOM.GRASLAND, BIOM.LAUBWALD, BIOM.MISCHWALD],
    passt: (p) => fenster(p.temp, 8, 10, 16, 18) * fenster(p.feuchte, 0.38, 0.45, 0.62, 0.7),
    schwelle: 0.22,
    boden: [0.25, 0.34, 0.12], bodenStaerke: 0.5,
    baeume: [['kirsche', 1, 6, 11]],
    unterwuchs: [['blume', 0.35, 1.1], ['bluetenblaetter', 0.12, 1], ['busch', 0.02, 1]],
    dichte: 0.4, wald: 0.14, gras: 3, grasTon: [0.95, 1.05, 0.85], schnee: 0,
    dunst: { farbe: [0.95, 0.85, 0.85], dichte: 1.1 }, licht: { waerme: 0.7 }, fern: [0.55, 0.36, 0.42] },
  { key: 'moorheide', name: 'Moor & Heide', biome: [BIOM.NADELWALD, BIOM.MISCHWALD, BIOM.GRASLAND, BIOM.TUNDRA],
    passt: (p) => fenster(p.temp, -1, 1, 8, 10) * glatt(0.54, 0.66, p.feuchte) * (1 - glatt(250, 450, p.h)) * (1 - glatt(0.12, 0.3, p.gebirge || 0)),
    schwelle: 0,
    boden: [0.19, 0.11, 0.15], bodenStaerke: 0.65,
    baeume: [['krueppelkiefer', 3, 3, 8], ['birke', 1, 4, 9]],
    unterwuchs: [['heidekraut', 0.4, 1], ['wollgras', 0.15, 1], ['moospolster', 0.1, 1], ['zwergstrauch', 0.05, 1]],
    dichte: 0.15, wald: 0.08, gras: 1, grasTon: [1.15, 1, 0.75], schnee: 0,
    dunst: { farbe: [0.8, 0.8, 0.82], dichte: 2.6 }, licht: { waerme: 0.2 }, fern: [0.16, 0.2, 0.1] },
  { key: 'baobabsavanne', name: 'Baobab-Savanne', biome: [BIOM.SAVANNE],
    passt: (p) => fenster(p.temp, 21, 23, 45, 50) * fenster(p.feuchte, 0.3, 0.38, 0.58, 0.66),
    schwelle: -0.05,
    boden: [0.37, 0.16, 0.075], bodenStaerke: 0.7,
    baeume: [['baobab', 2, 12, 22], ['akazie', 3, 6, 11]],
    unterwuchs: [['termitenhuegel', 0.012, 1], ['busch', 0.02, 1], ['ginster', 0.02, 1]],
    dichte: 0.2, wald: 0.04, gras: 1.2, grasTon: [1.35, 1.05, 0.55], schnee: 0,
    dunst: { farbe: [0.9, 0.75, 0.55], dichte: 1.4 }, licht: { waerme: 1 }, fern: [0.24, 0.26, 0.11] },
];
export const ZONE = Object.freeze(Object.fromEntries(KLIMAZONEN.map((z, i) => [z.key, i])));

/** Zonen-Rauschen: (dx,dy,dz, i) → −1…1, je Zone eigene Flecken (~9 km, Rand mit ~2 km Wellen). */
export function createZonenRauschen(seed, R) {
  const n = createNoise3D(hashSeed(seed, 'klimazonen'));
  return (dx, dy, dz, i = 0) => {
    const x = dx * R, y = dy * R, z = dz * R, o = i * 37.13;
    return 0.8 * n(x / 9000 + o, y / 9000 - o, z / 9000 + 0.5 * o) + 0.3 * n(x / 2200 - o, y / 2200 + o, z / 2200);
  };
}

const NICHTS = Object.freeze({ i: -1, w: 0 });
/**
 * Zone am Ort. p = probe-Ergebnis (temp, feuchte, h, kueste, gebirge …), d = Einheitsrichtung, rausch = createZonenRauschen(…).
 * → { i: Index in KLIMAZONEN oder −1, w: 0…1 weicher Rand }. Rauschen nur für Zonen, deren Klima passt (meist 0–2).
 */
export function klimazone(p, d, rausch) {
  if (p.vulkan > 0.3) return NICHTS;
  let bi = -1, bw = 0;
  for (let i = 0; i < KLIMAZONEN.length; i++) {
    const zo = KLIMAZONEN[i];
    const e = zo.passt(p);
    if (e <= bw) continue;
    const w = e * glatt(zo.schwelle, zo.schwelle + 0.22, rausch(d[0], d[1], d[2], i));
    if (w > bw) { bw = w; bi = i; }
  }
  return bw > 0.02 ? { i: bi, w: bw } : NICHTS;
}

/** Bodenfarbe der Zone einmischen (out = lineare Albedo, v = Fleckenrauschen 0…1). */
export function zonenBoden(z, v, out) {
  if (z.i < 0) return out;
  const zo = KLIMAZONEN[z.i], k = zo.bodenStaerke * z.w, hell = 0.88 + 0.24 * v;
  out[0] += (zo.boden[0] * hell - out[0]) * k;
  out[1] += (zo.boden[1] * hell - out[1]) * k;
  out[2] += (zo.boden[2] * hell - out[2]) * k;
  return out;
}

/** Gewichtete Baumwahl der Zone (u ∈ [0,1)) → { art, h } oder null. Ersatz-Arten, solange eine Art fehlt (`gibt` = Set der Arten). */
export const ERSATZ = { mammutbaum: 'tanne', urwaldriese: 'tropenbaum', baumfarn: 'palme', mangrove: 'weide', kirsche: 'ahorn',
  baobab: 'akazie', krueppelkiefer: 'kiefer', ahornHerbst: 'ahorn', birkeHerbst: 'birke', bucheHerbst: 'buche', bambushorst: 'busch',
  fichteSchnee: 'fichte', tanneSchnee: 'tanne', kieferSchnee: 'kiefer' };
export function zonenBaum(zo, u, u2, gibt) {
  let summe = 0;
  for (const b of zo.baeume) summe += b[1];
  let x = u * summe;
  for (const [art, g, hMin, hMax] of zo.baeume) {
    if ((x -= g) > 0) continue;
    const a = gibt && !gibt.has(art) ? ERSATZ[art] : art;
    return a ? { art: a, h: hMin + (hMax - hMin) * u2 ** 1.4 } : null;   // mehr mittlere als riesige
  }
  return null;
}
