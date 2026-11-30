/**
 * @modul    pflanze-busch
 * @zweck    Prozedurale Low-Poly-Büsche: busch (Laubballen + Zweige), beerenbusch (rote/blaue Beeren), ginster (Ruten mit gelben Blüten), zwergstrauch (flach, heidekrautig)
 * @api      TYPEN ; erzeuge(typ, seed, { detail = 1, jahreszeit = 'sommer', beere: 'rot'|'blau', groesse = 1 }) -> { geometrie, hoehe, radius, stammRadius }
 * @beispiel
 *   import { erzeuge } from '../../engine/models/natur/pflanze-busch.js';
 *   const { geometrie } = erzeuge('beerenbusch', 42, { jahreszeit: 'herbst' });
 *   szene.add(new THREE.Mesh(geometrie, standardMaterial()));
 * @tags     natur, pflanze, busch, strauch, beeren, ginster, heide, lowpoly, wind
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import { rng, hashSeed, range, pick, chance } from '../../core/rng.js';
import { createSammler, bogen3 } from './pflanze-basis.js';
import { bogen, farbe, mische, hell, laubFarben } from './pflanze-formen.js';

export const TYPEN = ['busch', 'beerenbusch', 'ginster', 'zwergstrauch'];

const HOLZ = farbe('#5a4130'), SCHNEE = farbe('#f2f5f8');
// Auf einem Austrieb sitzen gefaltete Blätter mit einer dunklen Unterseite.
function blatt(s, basis, winkel, laenge, breite, neigung, farbton, wind, detail) {
  const c = Math.cos(winkel), si = Math.sin(winkel);
  const punkt = (x, y, seit) => [basis[0] + c * x - si * seit, basis[1] + y, basis[2] + si * x + c * seit];
  const spitze = punkt(laenge, neigung, 0);
  const links = punkt(laenge * 0.42, neigung * 0.3 - breite * 0.22, breite);
  const rechts = punkt(laenge * 0.57, neigung * 0.4 - breite * 0.38, -breite);
  const w1 = wind + 0.05, w2 = wind + 0.15;
  if (detail < 2) {
    s.dreieckZwei(basis, links, spitze, farbton, [wind, w1, w2]);
    s.dreieckZwei(basis, spitze, rechts, hell(farbton, 0.81), [wind, w2, w1]);
    return;
  }
  const rippe = punkt(laenge * 0.46, neigung * 0.58 + breite * 0.21, 0);
  const kanteL = punkt(laenge * 0.69, neigung * 0.67, breite * 0.73);
  const kanteR = punkt(laenge * 0.75, neigung * 0.61, -breite * 0.63);
  const rand = [basis, links, kanteL, spitze, kanteR, rechts];
  const v = [wind, w1, w1 + 0.05, w2, w1 + 0.05, w1];
  for (let i = 0; i < rand.length; i++) {
    const j = (i + 1) % rand.length;
    s.dreieckZwei(rand[i], rand[j], rippe, hell(farbton, i < 3 ? 1.1 : 0.84), [v[i], v[j], w1]);
  }
}

/** Kahle Ruten (Winter): vom Boden fächerförmig nach oben, mit kleiner Gabel. */
function kahleZweige(s, r, hoehe, anzahl) {
  const spitzen = [];
  for (let i = 0; i < anzahl; i++) {
    const w = r() * Math.PI * 2, L = hoehe * range(r, 0.75, 1.05);
    const pkt = bogen3(bogen(L, range(r, 0.9, 1.35), range(r, -0.2, 0.3), 2), w);
    s.rohr(pkt, [hoehe * 0.025, hoehe * 0.015, 0], HOLZ, (t) => t * 0.5, { seiten: 3 });
    const m = pkt[1], w2 = w + range(r, -0.9, 0.9);
    s.rohr([m, [m[0] + Math.cos(w2) * L * 0.3, m[1] + L * 0.3, m[2] + Math.sin(w2) * L * 0.3]], [hoehe * 0.012, 0], HOLZ, () => 0.6, { seiten: 3 });
    spitzen.push({ punkt: mische(pkt[1], pkt[2], 0.6), wind: 0.4 });
  }
  return spitzen;
}

function busch(s, r, o, beeren) {
  const winter = o.jahreszeit === 'winter';
  const hoehe = range(r, 0.9, 1.6) * o.groesse, breite = hoehe * range(r, 0.8, 1.1);
  const pal = laubFarben(o.jahreszeit);
  const ton = mische([1, 1, 1], pick(r, [[1.08, 1.04, 0.8], [0.9, 1.02, 1.08], [1, 1, 1]]), r());
  pal.grund = pal.grund.map((g) => hell([g[0] * ton[0], g[1] * ton[1], g[2] * ton[2]], 1));
  const windFn = (y) => Math.min(0.82, 0.08 + 0.55 * Math.max(0, y / hoehe));
  const spitzen = winter ? kahleZweige(s, r, hoehe, [4, 13, 20][o.detail]) : [];
  const beerenAnsatz = [];
  if (!winter) {
    const anzahl = [4, 6, 9][o.detail], laub = beeren ? [4, 8, 12][o.detail] : [5, 11, 15][o.detail];
    const start = r() * Math.PI * 2;
    for (let i = 0; i < anzahl; i++) {
      const zentral = i === 0, winkel = start + i * 2.39996 + range(r, -0.2, 0.2);
      const h = hoehe * (zentral ? 0.94 : range(r, 0.56, 0.87));
      const auslage = breite * (zentral ? range(r, 0.08, 0.23) : range(r, 0.4, 0.76));
      const c = Math.cos(winkel), si = Math.sin(winkel);
      const fuss = [c * auslage * 0.05, -0.04, si * auslage * 0.05];
      const mitte = [c * auslage * 0.44, h * 0.64, si * auslage * 0.44];
      const spitze = [c * auslage, h, si * auslage];
      s.rohr([fuss, mitte, spitze], [hoehe * 0.022, hoehe * 0.013, 0], HOLZ, (t) => windFn(t * h) * 0.72, { seiten: 3 });
      const gruen = pick(r, pal.grund);
      for (let j = 0; j < laub; j++) {
        const t = (j + 0.65) / laub;
        const az = winkel + (j % 2 ? -1 : 1) * range(r, 0.5, 1.83);
        const u = 0.34 + 0.66 * t;
        const basis = u < 0.5 ? mische(fuss, mitte, u * 2) : mische(mitte, spitze, u * 2 - 1);
        const blattWind = windFn(u * h) * 0.72;
        const l = hoehe * (0.39 - 0.19 * t) * range(r, 0.76, 1.22);
        const f = mische(mische(pal.dunkel, gruen, 0.52 + t * 0.38), pal.hell, range(r, 0.04, 0.23));
        blatt(s, basis, az, l, l * range(r, 0.34, 0.49), l * range(r, 0.06, 0.37), f, blattWind, o.detail);
        if (beeren && j >= Math.floor(laub / 2)) {
          const punkt = [basis[0] + Math.cos(az) * l * 0.38, basis[1] - l * 0.13, basis[2] + Math.sin(az) * l * 0.38];
          beerenAnsatz.push({ punkt, wind: blattWind + 0.05 });
        }
      }
    }
  }
  if (beeren) {
    const rot = o.beere ? o.beere === 'rot' : chance(r, 0.55);
    const bf = farbe(rot ? '#b9223e' : '#454680'), bh = farbe(rot ? '#f25a61' : '#7b85bc');
    const anzahl = winter ? [0, 4, 10][o.detail] : [5, 12, 22][o.detail] + (o.jahreszeit === 'herbst' ? 3 : 0);
    const ansaetze = winter ? spitzen : beerenAnsatz;
    for (let i = 0; i < anzahl; i++) {
      const { punkt, wind } = ansaetze[Math.floor(i * ansaetze.length / anzahl)];
      const br = hoehe * range(r, 0.024, 0.042);
      s.ballen(punkt, [br, br, br], 4, 2, (ny) => (ny > 0.3 ? bh : bf), () => wind, 0.1);
    }
  }
  return { stammRadius: breite * 0.3 };
}

function ginster(s, r, o) {
  const hoehe = range(r, 1.0, 1.8) * o.groesse;
  const ruten = [7, 16, 24][o.detail], bluete = o.jahreszeit === 'sommer';
  const gruen = [farbe('#3f6b2a'), farbe('#4d7a2f'), farbe('#35602a')], gelb = [farbe('#f7d21c'), farbe('#ffe23a'), farbe('#eab50f')];
  const segs = o.detail === 0 ? 1 : 2;
  for (let i = 0; i < ruten; i++) {
    const w = r() * Math.PI * 2, L = hoehe * range(r, 0.7, 1.08);
    const pkt = bogen3(bogen(L, range(r, 1.05, 1.45), range(r, 0.25, 0.6), segs), w, [Math.cos(w) * 0.04, -0.05, Math.sin(w) * 0.04]);
    const g = pick(r, gruen);
    const radien = pkt.map((_, k) => (k === segs ? 0 : hoehe * 0.03 * (1 - k / (segs + 1))));
    s.rohr(pkt, radien, g, (t) => t * 0.9, { seiten: 3, farbeFn: (k) => hell(g, 0.75 + 0.2 * k) });
    if (!bluete && o.jahreszeit !== 'herbst') continue;
    const nb = [1, 2, 3][o.detail];
    for (let b = 0; b < nb; b++) {
      const t = 0.97 - b * 0.22 - r() * 0.1, k = t * segs, i0 = Math.min(segs - 1, Math.floor(k)), f = k - i0;
      const p = pkt[i0].map((v, j) => v + (pkt[i0 + 1][j] - v) * f);
      const gr = hoehe * (bluete ? 0.055 : 0.03) * range(r, 0.8, 1.2);
      const fb = bluete ? pick(r, gelb) : farbe('#3a2a1c');
      s.ballen(p, [gr, gr * 1.3, gr], 3, 2, (ny) => (ny > 0 ? hell(fb, 1.1) : fb), () => t * 0.9, 0.25);
    }
  }
  if (o.detail > 0) s.ballen([0, hoehe * 0.22, 0], [hoehe * 0.2, hoehe * 0.22, hoehe * 0.2], 6, 3, (ny) => hell(gruen[2], 0.7 + ny * 0.2), (y) => y / hoehe, 0.2);
  return { stammRadius: hoehe * 0.12 };
}

function zwergstrauch(s, r, o) {
  const hoehe = range(r, 0.25, 0.42) * o.groesse, breite = hoehe * range(r, 1.4, 1.9);
  const lila = o.jahreszeit === 'sommer' ? [farbe('#b06aaa'), farbe('#c17dbb'), farbe('#9a5596')]
    : o.jahreszeit === 'herbst' ? [farbe('#8a4a32'), farbe('#9c6a3a')] : [farbe('#6b5747'), farbe('#5c4e42')];
  const grund = [farbe('#5d6b38'), farbe('#6b6a3e'), farbe('#56603a')];
  const n = [6, 12, 18][o.detail], blattpaare = [1, 2, 3][o.detail];
  const phase = r() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const winkel = phase + i * 2.39996 + range(r, -0.23, 0.23);
    const d = breite * (i === 0 ? 0.05 : range(r, 0.38, 1.08));
    const h = hoehe * (i === 0 ? 0.98 : range(r, 0.55, 1.03));
    const pkt = bogen3([[d * 0.24, -0.015], [d * 0.69, h * 0.47], [d, h]], winkel);
    const g = pick(r, grund), b = pick(r, lila);
    s.rohr(pkt, [hoehe * 0.038, hoehe * 0.027, 0], g, (t) => t * 0.45, { seiten: 3 });
    for (let j = 0; j < blattpaare; j++) {
      const u = (j + 0.5) / blattpaare;
      const mitte = mische(pkt[1], pkt[2], u);
      const l = hoehe * (0.33 - u * 0.15);
      const f = o.jahreszeit === 'winter' && i % 4 === 0 ? mische(b, SCHNEE, 0.58) : b;
      for (const seite of [-1, 1]) {
        const az = winkel + seite * (0.67 + u * 0.73);
        blatt(s, mitte, az, l * range(r, 0.81, 1.16), l * 0.36, l * 0.35, u > 0.38 ? f : g, 0.22 + u * 0.22, o.detail);
      }
    }
  }
  return { stammRadius: 0 };
}

/** Busch erzeugen (Vertrag: docs/plaene/NATUR-ASSETS.md). */
export function erzeuge(typ, seed = 1, opts = {}) {
  if (!TYPEN.includes(typ)) throw new Error(`pflanze-busch: unbekannter Typ '${typ}'`);
  const o = { detail: 1, jahreszeit: 'sommer', groesse: 1, ...opts };
  o.detail = Math.max(0, Math.min(2, o.detail | 0));
  const r = rng(hashSeed('busch', typ, seed));
  const s = createSammler({ seed: hashSeed('busch-farbe', typ, seed) });
  const bau = { busch: () => busch(s, r, o, false), beerenbusch: () => busch(s, r, o, true), ginster: () => ginster(s, r, o), zwergstrauch: () => zwergstrauch(s, r, o) };
  return s.ergebnis(bau[typ]());
}
