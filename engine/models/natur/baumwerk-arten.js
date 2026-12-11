/**
 * @modul    baumwerk-arten
 * @zweck    Artdaten für Baumwerk (realistische Bäume): Wuchs, Astbildung, Dicke, Wind, Rinden- und Blatttyp je Art; Stile
 * @api      BAUMWERK_ARTEN {eiche,buche,ahorn,birke,kiefer,fichte,tanne,weide + mammutbaum,urwaldriese,baumfarn,mangrove,kirsche,baobab,krueppelkiefer} ; laubZweige/laubKrone/quirle (Spawn-Helfer) ; BAUMWERK_STILE {natural,painterly,ps2} ; BAUMWERK_STANDARD ; artName(name) -> key|null ; artVon(name) -> Artdaten ; kannBaumwerk(name) -> bool
 * @beispiel
 *   import { BAUMWERK_ARTEN, artVon } from '../../engine/models/natur/baumwerk-arten.js';
 *   const h = artVon('oak').H;   // englische Namen (oak, birch, pine, …) gehen auch
 * @tags     natur, baum, baumwerk, arten, wald
 * @version  1.2.0
 * @status   entwurf
 * @three    nein
 */

/* Längen in Metern, Mensch = 1,8 m.
   lv[ebene]: seg = Segmentlänge, wander = Richtungsrauschen, kink = Knick-Chance, trop = Licht/Schwerkraft (+ nach oben), rad = Ringsegmente
   grow = Wachstumsdauer je Ebene (Anteil am Leben), tipR/K/pipe = Röhrenmodell (Leonardo-Regel) für die Dicke
   rinde = Rindentextur (typ furchen|faser|birke|platten|glatt), blatt = Blattatlas (typ gelappt|oval|hand|nadel|wedel|bluete), flareH/profil = Stammfuß-Höhe/Stammprofil, rindeTon = Vertexfarbe je Ast */
import { ZONEN_ARTEN } from './baumwerk-arten-zonen.js';   // Kreis-Import ist ok: Helfer werden erst beim Bauen benutzt
const D = Math.PI / 180;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Laubbaum-Ebenen 1 und 2 (Eiche, Buche, Ahorn teilen sich die Feinverzweigung)
export function laubZweige(b, r, H, S, out) {
  if (b.level === 1) {
    const n = Math.round((8 + 5 * r()) * S.dens * (b.len / (0.55 * H)));
    for (let i = 0; i < n; i++) { const t = 0.12 + 0.88 * (i + 0.3 + 0.4 * r()) / n; out.push({ t, phi: i * 2.4 + r(), ang: (40 + 30 * r()) * D, len: b.len * (0.4 + 0.15 * r()) * (1 - 0.45 * t) }); }
  } else if (b.level === 2) {
    const n = Math.round((6 + 5 * r()) * S.dens * Math.min(1.6, b.len / 2.2));
    for (let i = 0; i < n; i++) { const t = 0.18 + 0.82 * (i + 0.3 + 0.4 * r()) / n; out.push({ t, phi: i * 2.4 + r(), ang: (38 + 26 * r()) * D, len: Math.min(1.8, 0.5 + b.len * 0.32 * (1 - 0.3 * t)) * (0.8 + 0.4 * r()) }); }
  }
}
// Krone eines Laubbaums: Seitenäste + Leittriebe am Stammende
export function laubKrone(seiten, leiter, b, r, H, out) {
  const nSide = seiten[0] + Math.floor(r() * seiten[1]);
  for (let i = 0; i < nSide; i++) out.push({ t: 0.55 + 0.35 * r(), phi: r() * 6.283, ang: (seiten[2] + seiten[3] * r()) * D, len: H * (seiten[4] + seiten[5] * r()), kind: 'limb' });
  const nL = leiter[0] + (r() < 0.55 ? 1 : 0) + (r() < 0.2 ? 1 : 0), ph0 = r() * 6.283;
  for (let i = 0; i < nL; i++) out.push({ t: 1, phi: ph0 + i * 6.283 / nL + (r() - 0.5) * 0.7, ang: (leiter[1] + leiter[2] * r()) * D, len: H * (leiter[3] + leiter[4] * r()), kind: 'leader' });
}
// Nadelbaum: Quirle am Stamm (breite = Länge unten, winkel = Abstand vom Stamm in Grad)
export function quirle(b, r, H, S, out, q) {
  let h = q.ab + 0.4 * r();
  while (h < b.len * 0.97) {
    const t = h / b.len, n = Math.max(q.nMin, Math.round((q.n + 2 * r()) * Math.min(1.3, S.dens))), ph = r() * 6.283;
    const L = (q.l0 + H * q.breite * Math.pow(1 - t, q.form)) * (0.85 + 0.3 * r()), up = t > q.spitze ? (t - q.spitze) * q.hoch : 0;
    for (let i = 0; i < n; i++) out.push({ t, phi: ph + i * 6.283 / n + (r() - 0.5) * 0.5, ang: (q.winkel + q.streu * r() - up) * D, len: L * (0.85 + 0.3 * r()), kind: 'whorl' });
    h += q.abstand + 0.3 * r();
  }
}

export const BAUMWERK_ARTEN = {
  eiche: {
    label: 'Eiche', H: 17, years: 180, tipR: 0.0042, K: 5.2, pipe: 2.0, flare: 0.95, lobes: 7, trunkTaper: 0.3, maxLevel: 3, prune: 0,
    lv: [{ seg: 0.3, wander: 0.035, kink: 0, trop: 0.02, rad: 18 }, { seg: 0.5, wander: 0.16, kink: 0.3, kinkAmt: 0.5, trop: 0.028, rad: 11 },
         { seg: 0.32, wander: 0.24, kink: 0.22, kinkAmt: 0.35, trop: -0.012, rad: 6 }, { seg: 0.2, wander: 0.3, kink: 0, trop: 0.05, rad: 3 }],
    grow: [0.22, 0.36, 0.28, 0.16], delay: [0, 0.01, 0.015, 0.015], wind: [0.006, 0.05, 0.09, 0.07],
    leafMin: 2, leafAlong: false, spray: 0.1, card: 0.78, cardUp: 0.25, droop: 0, gap: 0.34, gapScale: 0.42, fold: 0.14, asym: 0.3,
    rinde: { typ: 'furchen', seed: 11, furchen: 9, ton: [1, 1, 1], kachel: 1.0 },
    blatt: { typ: 'gelappt', atlas: 1, n: [8, 3], laenge: [0.2, 0.08], mitteKurz: 0.25, breite: 0.36, knick: 0, stiel: '#4a3a24',
             hsl: { natural: [98, 42, 30], painterly: [112, 44, 27], ps2: [100, 50, 28] } },
    trunk: (r, H) => H * (0.28 + 0.1 * r()),
    spawn(b, r, H, S, out) { if (b.level === 0) laubKrone([1, 2.6, 64, 16, 0.46, 0.16], [3, 30, 28, 0.5, 0.15], b, r, H, out); else laubZweige(b, r, H, S, out); }
  },
  buche: {
    label: 'Buche', H: 24, years: 160, tipR: 0.0038, K: 4.6, pipe: 2.0, flare: 0.55, lobes: 5, trunkTaper: 0.25, maxLevel: 3, prune: 0.12,
    lv: [{ seg: 0.32, wander: 0.02, kink: 0, trop: 0.025, rad: 16 }, { seg: 0.45, wander: 0.1, kink: 0.15, kinkAmt: 0.3, trop: 0.04, rad: 10 },
         { seg: 0.3, wander: 0.18, kink: 0.12, kinkAmt: 0.25, trop: 0, rad: 6 }, { seg: 0.2, wander: 0.22, kink: 0, trop: 0.03, rad: 3 }],
    grow: [0.26, 0.34, 0.26, 0.14], delay: [0, 0.01, 0.015, 0.015], wind: [0.006, 0.05, 0.09, 0.07],
    leafMin: 2, leafAlong: false, spray: 0.09, card: 0.76, cardUp: 0.1, droop: 0.15, gap: 0.22, gapScale: 0.45, fold: 0.12, asym: 0.2,
    rinde: { typ: 'glatt', seed: 51, farbe: [0.4, 0.41, 0.38], striche: false },
    blatt: { typ: 'oval', atlas: 4, n: [9, 3], laenge: [0.17, 0.05], mitteKurz: 0, breite: 0.42, knick: 0.2, stiel: '#4a3a24',
             hsl: { natural: [95, 48, 26], painterly: [105, 46, 26], ps2: [96, 52, 26] } },
    trunk: (r, H) => H * (0.38 + 0.1 * r()),
    spawn(b, r, H, S, out) { if (b.level === 0) laubKrone([1, 2, 52, 14, 0.4, 0.14], [4, 24, 22, 0.52, 0.12], b, r, H, out); else laubZweige(b, r, H, S, out); }
  },
  ahorn: {
    label: 'Ahorn', H: 20, years: 150, tipR: 0.004, K: 5.0, pipe: 2.0, flare: 0.7, lobes: 6, trunkTaper: 0.3, maxLevel: 3, prune: 0.05,
    lv: [{ seg: 0.3, wander: 0.03, kink: 0, trop: 0.022, rad: 16 }, { seg: 0.48, wander: 0.13, kink: 0.2, kinkAmt: 0.4, trop: 0.034, rad: 10 },
         { seg: 0.32, wander: 0.2, kink: 0.16, kinkAmt: 0.3, trop: -0.004, rad: 6 }, { seg: 0.2, wander: 0.26, kink: 0, trop: 0.05, rad: 3 }],
    grow: [0.24, 0.35, 0.27, 0.15], delay: [0, 0.01, 0.015, 0.015], wind: [0.006, 0.05, 0.09, 0.08],
    leafMin: 2, leafAlong: false, spray: 0.1, card: 0.82, cardUp: 0.18, droop: 0.05, gap: 0.25, gapScale: 0.42, fold: 0.13, asym: 0.25,
    rinde: { typ: 'furchen', seed: 61, furchen: 14, ton: [1.12, 1.12, 1.16], kachel: 0.9 },
    blatt: { typ: 'hand', atlas: 5, n: [6, 2], laenge: [0.3, 0.08], mitteKurz: 0.15, breite: 0.5, knick: 0, stiel: '#5a3a24',
             hsl: { natural: [86, 50, 33], painterly: [100, 48, 32], ps2: [88, 54, 32] } },
    trunk: (r, H) => H * (0.3 + 0.08 * r()),
    spawn(b, r, H, S, out) { if (b.level === 0) laubKrone([0, 2, 56, 14, 0.4, 0.14], [4, 26, 26, 0.52, 0.14], b, r, H, out); else laubZweige(b, r, H, S, out); }
  },
  birke: {
    label: 'Birke', H: 16, years: 80, tipR: 0.0032, K: 4.2, pipe: 2.0, flare: 0.35, lobes: 4, trunkTaper: 0.6, maxLevel: 3, prune: 0.33,
    lv: [{ seg: 0.4, wander: 0.02, kink: 0, trop: 0.012, rad: 12 }, { seg: 0.4, wander: 0.1, kink: 0.1, kinkAmt: 0.25, trop: -0.035, rad: 7 },
         { seg: 0.28, wander: 0.14, kink: 0, trop: -0.09, rad: 4 }, { seg: 0.18, wander: 0.12, kink: 0, trop: -0.22, rad: 3 }],
    grow: [0.36, 0.3, 0.22, 0.14], delay: [0, 0.01, 0.01, 0.01], wind: [0.012, 0.08, 0.13, 0.07],
    leafMin: 2, leafAlong: false, spray: 0.09, card: 0.55, cardUp: -0.1, droop: 0.55, gap: 0.3, gapScale: 0.5, fold: 0.08, asym: 0.12,
    rinde: { typ: 'birke', seed: 23 },
    blatt: { typ: 'oval', atlas: 2, n: [11, 4], laenge: [0.13, 0.05], mitteKurz: 0, breite: 0.32, knick: 0.5, stiel: '#3b2a22', bogen: -1.1, proZweig: 7,
             hsl: { natural: [80, 52, 36], painterly: [82, 48, 36], ps2: [82, 58, 36] } },
    rindeTon(b, s, y, H) {   // dunkle Zweige, Äste nach außen dunkler, Stammfuß grau-schwarz
      if (b.level >= 2) return [0.5, 0.38, 0.33];
      if (b.level === 1) { const k = sstep(0.1, 0.6, s / b.cl); return [1 - 0.5 * k, 1 - 0.6 * k, 1 - 0.65 * k]; }
      const k = 1 - sstep(0.015, 0.075, y / H); return k > 0 ? [1 - 0.6 * k, 1 - 0.6 * k, 1 - 0.58 * k] : null;
    },
    trunk: (r, H) => H * 0.97,
    spawn(b, r, H, S, out) {
      if (b.level === 0) {
        const n = Math.round(24 * S.dens);
        for (let i = 0; i < n; i++) { const t = 0.26 + 0.71 * (i + 0.5 * r()) / n; const prof = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0.02, (t - 0.2) / 0.86))), 0.8) + 0.08; out.push({ t, phi: i * 2.4 + 0.3 * r(), ang: (32 + 18 * r()) * D, len: H * 0.3 * prof * (0.8 + 0.4 * r()), kind: 'limb' }); }
      } else if (b.level === 1) {
        const n = Math.round((5 + 3 * r()) * S.dens * Math.min(1.5, b.len / 3));
        for (let i = 0; i < n; i++) { const t = 0.22 + 0.78 * (i + 0.4 * r()) / n; out.push({ t, phi: i * 2.4 + r(), ang: (30 + 25 * r()) * D, len: b.len * (0.4 + 0.15 * r()) * (1 - 0.45 * t) }); }
      } else if (b.level === 2) {
        const n = Math.round((3 + 3 * r()) * S.dens);
        for (let i = 0; i < n; i++) { const t = 0.3 + 0.7 * (i + 0.4 * r()) / n; out.push({ t, phi: i * 2.4 + r(), ang: (20 + 20 * r()) * D, len: 0.45 + 0.5 * r() }); }
      }
    }
  },
  kiefer: {
    label: 'Kiefer', H: 20, years: 120, tipR: 0.0045, K: 4.6, pipe: 2.0, flare: 0.5, lobes: 5, trunkTaper: 0.8, maxLevel: 2, prune: 0.3,
    lv: [{ seg: 0.4, wander: 0.012, kink: 0, trop: 0.01, rad: 12 }, { seg: 0.35, wander: 0.06, kink: 0.08, kinkAmt: 0.2, trop: 0.004, rad: 6 },
         { seg: 0.25, wander: 0.1, kink: 0, trop: 0.035, rad: 3 }],
    grow: [0.62, 0.3, 0.18], delay: [0, 0.01, 0.01], wind: [0.009, 0.05, 0.07, 0.03],
    leafMin: 1, leafAlong: true, spray: 0.09, card: 0.85, cardUp: 0.1, droop: 0, gap: 0.25, gapScale: 0.6, fold: 0.05, asym: 0.05,
    rinde: { typ: 'platten', seed: 37, ton: [1, 1, 1], kachel: 0.9 },
    blatt: { typ: 'nadel', atlas: 3, stiel: '#4a3a24', hsl: { natural: [140, 30, 20], painterly: [172, 34, 22], ps2: [140, 36, 20] } },
    rindeTon(b, s, y, H) {   // Spiegelrinde: oberer Stamm orange
      if (b.level !== 0) return null;
      const k = sstep(0.35 * H, 0.65 * H, y); return [1 + 0.4 * k, 1 - 0.12 * k, 1 - 0.4 * k];
    },
    trunk: (r, H) => H,
    spawn(b, r, H, S, out) {
      if (b.level === 0) quirle(b, r, H, S, out, { ab: 1.0, nMin: 3, n: 4, l0: 0.5, breite: 0.33, form: 0.9, spitze: 0.85, hoch: 160, winkel: 78, streu: 18, abstand: 0.55 });
      else if (b.level === 1) {
        const n = Math.round(b.len / 0.26 * S.dens);
        for (let i = 0; i < n; i++) { const t = 0.15 + 0.85 * (i + 0.4 * r()) / Math.max(1, n); out.push({ t, phi: (i % 2 ? 0 : Math.PI) + (r() - 0.5) * 0.5, ang: (40 + 20 * r()) * D, len: (0.2 + b.len * 0.3 * (1 - 0.65 * t)) * (0.8 + 0.4 * r()) }); }
      }
    }
  },
  fichte: {
    label: 'Fichte', H: 28, years: 140, tipR: 0.004, K: 4.4, pipe: 2.0, flare: 0.6, lobes: 6, trunkTaper: 0.8, maxLevel: 2, prune: 0.1,
    lv: [{ seg: 0.4, wander: 0.008, kink: 0, trop: 0.012, rad: 12 }, { seg: 0.35, wander: 0.05, kink: 0.05, kinkAmt: 0.15, trop: -0.004, rad: 6 },
         { seg: 0.22, wander: 0.08, kink: 0, trop: -0.01, rad: 3 }],
    grow: [0.62, 0.3, 0.18], delay: [0, 0.01, 0.01], wind: [0.008, 0.045, 0.06, 0.03],
    leafMin: 1, leafAlong: true, spray: 0.1, card: 1.25, cardUp: 0, droop: 0.3, gap: 0.08, gapScale: 0.7, fold: 0.04, asym: 0.03,
    rinde: { typ: 'platten', seed: 71, ton: [0.9, 0.9, 0.95], kachel: 0.9 },   // Fichte: graubraun
    blatt: { typ: 'nadel', atlas: 6, stiel: '#3e2e22', hsl: { natural: [150, 30, 17], painterly: [170, 34, 20], ps2: [150, 36, 18] } },
    trunk: (r, H) => H,
    spawn(b, r, H, S, out) {
      if (b.level === 0) quirle(b, r, H, S, out, { ab: 0.5, nMin: 4, n: 4, l0: 0.35, breite: 0.19, form: 1.0, spitze: 0.88, hoch: 200, winkel: 88, streu: 16, abstand: 0.62 });
      else if (b.level === 1) {   // Fichte: Zweige rundum, leicht hängend
        const n = Math.round(b.len / 0.36 * S.dens);
        for (let i = 0; i < n; i++) { const t = 0.12 + 0.88 * (i + 0.4 * r()) / Math.max(1, n); out.push({ t, phi: i * 2.4 + 0.5 * r(), ang: (45 + 25 * r()) * D, len: (0.15 + b.len * 0.28 * (1 - 0.6 * t)) * (0.8 + 0.4 * r()) }); }
      }
    }
  },
  tanne: {
    label: 'Tanne', H: 30, years: 220, tipR: 0.0042, K: 4.5, pipe: 2.0, flare: 0.55, lobes: 5, trunkTaper: 0.8, maxLevel: 2, prune: 0.14,
    lv: [{ seg: 0.4, wander: 0.008, kink: 0, trop: 0.012, rad: 12 }, { seg: 0.35, wander: 0.04, kink: 0.04, kinkAmt: 0.12, trop: 0.002, rad: 6 },
         { seg: 0.22, wander: 0.06, kink: 0, trop: 0.006, rad: 3 }],
    grow: [0.62, 0.3, 0.18], delay: [0, 0.01, 0.01], wind: [0.008, 0.045, 0.06, 0.03],
    leafMin: 1, leafAlong: true, spray: 0.115, card: 1.3, cardUp: 0.05, droop: 0.08, gap: 0.08, gapScale: 0.7, fold: 0.03, asym: 0.03,
    rinde: { typ: 'glatt', seed: 83, farbe: [0.44, 0.45, 0.44], striche: true },
    blatt: { typ: 'nadel', atlas: 7, stiel: '#3e2e22', hsl: { natural: [132, 34, 19], painterly: [160, 36, 21], ps2: [134, 38, 19] } },
    trunk: (r, H) => H,
    spawn(b, r, H, S, out) {
      if (b.level === 0) quirle(b, r, H, S, out, { ab: 0.6, nMin: 4, n: 4, l0: 0.4, breite: 0.2, form: 0.85, spitze: 0.9, hoch: 160, winkel: 84, streu: 12, abstand: 0.66 });
      else if (b.level === 1) {   // Tanne: flache, zweiseitige Zweige
        const n = Math.round(b.len / 0.38 * S.dens);
        for (let i = 0; i < n; i++) { const t = 0.12 + 0.88 * (i + 0.4 * r()) / Math.max(1, n); out.push({ t, phi: (i % 2 ? 0 : Math.PI) + (r() - 0.5) * 0.4, ang: (48 + 18 * r()) * D, len: (0.18 + b.len * 0.3 * (1 - 0.62 * t)) * (0.8 + 0.4 * r()) }); }
      }
    }
  },
  weide: {   // Trauerweide am Wasser: kurzer dicker Stamm, ausladende Hauptäste, lange hängende Ruten mit schmalen Blättern
    label: 'Weide', H: 14, years: 70, tipR: 0.0034, K: 4.4, pipe: 2.0, flare: 0.8, lobes: 6, trunkTaper: 0.35, maxLevel: 3, prune: 0.05,
    lv: [{ seg: 0.3, wander: 0.05, kink: 0.1, kinkAmt: 0.3, trop: 0.02, rad: 16 }, { seg: 0.45, wander: 0.14, kink: 0.25, kinkAmt: 0.4, trop: 0.01, rad: 10 },
         { seg: 0.3, wander: 0.08, kink: 0, trop: -0.2, rad: 4 }, { seg: 0.2, wander: 0.06, kink: 0, trop: -0.42, rad: 3 }],
    grow: [0.24, 0.34, 0.26, 0.16], delay: [0, 0.01, 0.01, 0.01], wind: [0.008, 0.07, 0.16, 0.1],
    leafMin: 2, leafAlong: true, spray: 0.085, card: 0.62, cardUp: -0.5, droop: 0.95, gap: 0.2, gapScale: 0.5, fold: 0.05, asym: 0.15, laubAb: 0.25,
    rinde: { typ: 'furchen', seed: 91, furchen: 7, ton: [1.08, 1.06, 1.0], kachel: 0.9 },
    blatt: { typ: 'oval', atlas: 8, n: [11, 4], laenge: [0.16, 0.05], mitteKurz: 0, breite: 0.17, knick: 0.7, stiel: '#7a6a30', bogen: -1.6, zweige: 2, proZweig: 9,
             hsl: { natural: [80, 36, 40], painterly: [82, 40, 40], ps2: [82, 46, 40] } },
    rindeTon(b) { return b.level >= 2 ? [0.95, 0.82, 0.48] : null; },   // gelbliche Ruten
    trunk: (r, H) => H * (0.3 + 0.08 * r()),
    spawn(b, r, H, S, out) {
      if (b.level === 0) laubKrone([3, 3, 38, 22, 0.36, 0.1], [3, 16, 20, 0.42, 0.1], b, r, H, out);
      else if (b.level === 1) {
        const n = Math.round((9 + 5 * r()) * S.dens * Math.min(1.6, b.len / 4));
        for (let i = 0; i < n; i++) { const t = 0.25 + 0.75 * (i + 0.4 * r()) / n; out.push({ t, phi: i * 2.4 + r(), ang: (40 + 35 * r()) * D, len: H * (0.2 + 0.12 * r()) * (1 - 0.3 * t) }); }
      } else if (b.level === 2) {
        const n = Math.round((3 + 3 * r()) * S.dens);
        for (let i = 0; i < n; i++) { const t = 0.2 + 0.8 * (i + 0.4 * r()) / n; out.push({ t, phi: i * 2.4 + r(), ang: (20 + 20 * r()) * D, len: 0.6 + 0.9 * r() }); }
      }
    }
  },
};
Object.assign(BAUMWERK_ARTEN, ZONEN_ARTEN);
for (const [k, a] of Object.entries(BAUMWERK_ARTEN)) a.key = k;

const ALIAS = { oak: 'eiche', beech: 'buche', maple: 'ahorn', birch: 'birke', pine: 'kiefer', spruce: 'fichte', fir: 'tanne', willow: 'weide' };
/** Name (deutsch oder englisch) → Artschlüssel oder null. */
export function artName(name) { return BAUMWERK_ARTEN[name] ? name : (ALIAS[name] || null); }
/** Name → Artdaten (unbekannt → Eiche). */
export function artVon(name) { return BAUMWERK_ARTEN[artName(name) || 'eiche']; }
export function kannBaumwerk(name) { return artName(name) !== null; }

/* Stile ändern Geometrie, Laub, Shading und Textur – nie das Skelett (gleicher Seed = gleicher Baum in jedem Stil). */
export const BAUMWERK_STILE = {
  natural:   { label: 'Naturalistisch', rad: 1, ringStride: 1, card: 1, cardN: 1, fold: 1, girth: 1, quad: false, L3: true },
  painterly: { label: 'Malerisch', rad: 0.8, ringStride: 1, card: 1.6, cardN: 0.42, fold: 1.6, girth: 1.15, quad: false, L3: true },
  ps2:       { label: 'PS2 Low-Poly', rad: 0.42, ringStride: 2, card: 2.3, cardN: 0.18, fold: 0, girth: 1.1, quad: true, L3: false }
};
export const BAUMWERK_STANDARD = { species: 'eiche', seed: 1337, age: 1, height: null, girth: 1, spread: 1, dens: 1, foliage: 1 };
