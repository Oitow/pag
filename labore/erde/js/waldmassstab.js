// Maße und markante Altbäume für beide Wald-Darstellungen. Dieser Teil läuft auch im Gelände-Worker.
import { hashSeed, rng } from '../../../engine/core/rng.js';
import { kachelUV, schluessel, wuerfelZuKugel } from './planet-baum.js';
import { waldDichte } from './klima.js';
import { eignung } from './wachstum.js';
import { kuestenWaldFaktor } from './wald-kueste.js';

export const ZIEL_HOEHE = {
  fichte: 29, tanne: 31, kiefer: 18, birke: 15, buche: 20, eiche: 16, ahorn: 16, weide: 9, olive: 6, pinie: 13,
  akazie: 9, palme: 14, tropenbaum: 28, toterBaum: 8, rohrkolben: 1.8, kaktus: 3, saeulenkaktus: 4,
  bambushorst: 12,   // Klimazonen: Höhen über die Skala, hier nur die Bezugsgröße (Baumwerk-Art-H)
  mammutbaum: 70, urwaldriese: 48, baumfarn: 7, mangrove: 10, kirsche: 9, baobab: 17, krueppelkiefer: 7,
  ahornHerbst: 16, birkeHerbst: 15, bucheHerbst: 20, fichteSchnee: 29, tanneSchnee: 31, kieferSchnee: 18,
};

export const STREU_FERN = 320;
export const MARKEN_BLENDE = 28;
export const MARKEN_INDEX = -1;
export const streuStufe = (R) => Math.max(0, Math.round(Math.log2((R * Math.PI / 2) / 80)));

const GROSSWUCHS = new Set(['fichte', 'tanne', 'eiche', 'buche', 'tropenbaum']);
const MARKEN_ARTEN = ['fichte', 'tanne', 'tropenbaum'];

/** Alte Bestände mischen kleinere und höhere Bäume. Einzelbäume außerhalb des Waldes bleiben im normalen Größenbereich. */
export function waldSkala(art, wald, flecken, wurf) {
  const alt = GROSSWUCHS.has(art) ? Math.max(0, wald * flecken - 0.29) * 0.48 : 0;
  if (alt > 0 && wurf > 1 - alt) return 1.46 + 0.48 * (wurf - 1 + alt) / alt;
  return 0.75 + 0.55 * wurf;
}

/** Ein möglicher Altbaum je Elternkachel (~320 m). Derselbe Baum gehört auf jeder Quadtree-Stufe nur einer Kachel. */
export function waldmarken(k, planet) {
  const R = planet.radius;
  const fein = streuStufe(R);
  const L = Math.max(0, fein - 2);
  const { u0, v0, s } = kachelUV(k);
  const teile = 2 ** (L - k.L);
  if (teile > 8 || !planet.flecken) return [];
  const x0 = Math.floor(k.ix * teile), y0 = Math.floor(k.iy * teile);
  const breite = Math.max(1, teile), vektor = [0, 0, 0];
  const raus = [];
  const abtasten = (u, v) => {
    wuerfelZuKugel(k.f, u, v, vektor);
    return planet.probe(vektor[0], vektor[1], vektor[2], 2);
  };
  for (let iy = y0; iy < y0 + breite; iy++) for (let ix = x0; ix < x0 + breite; ix++) {
    const r = rng(hashSeed(planet.seed, 'waldmarke', k.f, L, ix, iy));
    if (r() >= 0.42) continue;
    const u = -1 + 2 * (ix + 0.25 + 0.5 * r()) / 2 ** L;
    const v = -1 + 2 * (iy + 0.25 + 0.5 * r()) / 2 ** L;
    if (u < u0 || u >= u0 + s || v < v0 || v >= v0 + s) continue;
    const p = { ...abtasten(u, v) }, d = [...vektor];
    const flecken = planet.flecken(...d);
    if (p.wasser > p.h - 1 || p.ufer > 0.35 || p.vulkan > 0.3) continue;
    if (waldDichte(p.temp, p.feuchte, flecken) < 0.68) continue;
    if (kuestenWaldFaktor(d[0] * R, d[1] * R, d[2] * R, p.h, p.kueste) < 0.68) continue;
    const insGelaende = 12 / R;
    if (Math.abs(abtasten(u + insGelaende, v).h - p.h) > 5
        || Math.abs(abtasten(u, v + insGelaende).h - p.h) > 5) continue;
    // Klima entscheidet die Baumart. Im Regenwald und in kühlen, feuchten Wäldern wachsen verschiedene Riesen.
    const eignetSich = MARKEN_ARTEN.filter(art => eignung(art, p.temp, p.feuchte) >= 0.56);
    if (!eignetSich.length) continue;
    const art = eignetSich[Math.floor(r() * eignetSich.length)];
    const hoehe = 71 + 24 * r(), dreh = r() * Math.PI * 2;
    const n = 2 ** fein;
    const key = schluessel({ f: k.f, L: fein, ix: Math.floor((u + 1) / 2 * n), iy: Math.floor((v + 1) / 2 * n) });
    raus.push({ d, u, v, boden: p.h, art, hoehe, dreh, key });   // u/v: Lage auf der Würfelseite (Fernkachel setzt den Fuß aufs gezeichnete Dreieck)
  }
  return raus;
}
