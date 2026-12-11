/**
 * @modul    baumwerk-arten-zonen
 * @zweck    Sieben Baumarten für Klimazonen (Baumwerk): Mammutbaum, Urwaldriese, Baumfarn, Mangrove, Kirsche, Baobab, Krüppelkiefer
 * @api      ZONEN_ARTEN {mammutbaum,urwaldriese,baumfarn,mangrove,kirsche,baobab,krueppelkiefer} (werden in BAUMWERK_ARTEN eingemischt, Format wie dort)
 * @beispiel
 *   import { baueBaumwerk } from '../../engine/models/natur/baumwerk.js';
 *   const b = baueBaumwerk('mammutbaum', 7, { lod: 1 });   // Art-H ≈ 70 m
 * @tags     natur, baum, baumwerk, arten, klima, zonen
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { laubKrone, laubZweige, quirle } from './baumwerk-arten.js';

const D = Math.PI / 180;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const ZONEN_ARTEN = {
  mammutbaum: {   // Küstenmammutbaum: riesiger zimtroter Faserstamm, unten astfrei, kurze hängende Äste, schmal-kegelige Krone
    label: 'Mammutbaum', H: 70, years: 800, tipR: 0.0036, K: 8, pipe: 2.0, flare: 0.9, flareH: 0.035, lobes: 7, trunkTaper: 0.55, maxLevel: 2, prune: 0,
    lv: [{ seg: 1.4, wander: 0.004, kink: 0, trop: 0.004, rad: 20 }, { seg: 0.7, wander: 0.05, kink: 0.05, kinkAmt: 0.15, trop: -0.012, rad: 6 },
         { seg: 0.35, wander: 0.07, kink: 0, trop: -0.02, rad: 3 }],
    grow: [0.62, 0.3, 0.18], delay: [0, 0.01, 0.01], wind: [0.005, 0.04, 0.06, 0.03],
    leafMin: 1, leafAlong: true, spray: 0.2, card: 1.5, cardUp: -0.05, droop: 0.22, gap: 0.1, gapScale: 0.5, fold: 0.04, asym: 0.03,
    rinde: { typ: 'faser', seed: 101, furchen: 12, ton: [1, 1, 1], kachel: 1.4 },
    blatt: { typ: 'nadel', atlas: 9, nadelN: 110, nadelLen: 0.7, stiel: '#4a2a1c', hsl: { natural: [128, 36, 22], painterly: [150, 36, 24], ps2: [130, 40, 22] } },
    profil: u => 1 + 3.2 * (1 - sstep(0, 0.6, u)),   // Stamm unten viel dicker, nach oben schlank
    trunk: (r, H) => H * 0.97,
    spawn(b, r, H, S, out) {
      if (b.level === 0) quirle(b, r, H, S, out, { ab: H * 0.4, nMin: 3, n: 3, l0: 1.2, breite: 0.12, form: 0.9, spitze: 0.9, hoch: 150, winkel: 98, streu: 22, abstand: 1.7 });
      else if (b.level === 1) {
        const n = Math.round(b.len / 0.42 * S.dens);
        for (let i = 0; i < n; i++) { const t = 0.12 + 0.88 * (i + 0.4 * r()) / Math.max(1, n); out.push({ t, phi: i * 2.4 + 0.5 * r(), ang: (50 + 25 * r()) * D, len: (0.3 + b.len * 0.3 * (1 - 0.6 * t)) * (0.8 + 0.4 * r()) }); }
      }
    }
  },
  urwaldriese: {   // tropischer Überständer: gerader heller Stamm, Brettwurzeln, flache Schirmkrone mit großen ledrigen Blättern
    label: 'Urwaldriese', H: 45, years: 400, tipR: 0.0044, K: 12, pipe: 2.0, flare: 4.2, flareH: 0.085, lobes: 6, trunkTaper: 0.25, maxLevel: 3, prune: 0,
    lv: [{ seg: 1.0, wander: 0.006, kink: 0, trop: 0.01, rad: 24 }, { seg: 0.9, wander: 0.07, kink: 0.06, kinkAmt: 0.2, trop: 0.002, rad: 9 },
         { seg: 0.6, wander: 0.15, kink: 0.1, kinkAmt: 0.25, trop: -0.012, rad: 5 }, { seg: 0.3, wander: 0.2, kink: 0, trop: 0.02, rad: 3 }],
    grow: [0.4, 0.3, 0.18, 0.12], delay: [0, 0.01, 0.015, 0.015], wind: [0.004, 0.04, 0.07, 0.06],
    leafMin: 2, leafAlong: false, spray: 0.26, card: 1.9, cardUp: 0.1, droop: 0.05, gap: 0.3, gapScale: 0.3, fold: 0.1, asym: 0.1,
    lianen: { n: [4, 6], dicke: 0.04, boden: 1.2 },
    rinde: { typ: 'glatt', seed: 113, farbe: [0.62, 0.55, 0.46], striche: false },
    blatt: { typ: 'oval', atlas: 10, n: [5, 2], laenge: [0.34, 0.1], mitteKurz: 0, breite: 0.3, knick: 0.1, stiel: '#4a3a24', proZweig: 4,
             hsl: { natural: [112, 50, 28], painterly: [124, 48, 29], ps2: [114, 54, 28] } },
    trunk: (r, H) => H * (0.78 + 0.04 * r()),
    spawn(b, r, H, S, out) {
      if (b.level === 0) {   // Schirm: Hauptäste nur im obersten Fünftel, flach ausladend
        const n = 9 + Math.floor(r() * 3);   // zwei flache Schichten (t ≈ 0.84 und 0.96), fast waagerecht
        for (let i = 0; i < n; i++) out.push({ t: (i % 2 ? 0.96 : 0.84) + 0.03 * r(), phi: i * 6.283 / n + r() * 0.6, ang: (76 + 12 * r()) * D, len: H * (0.3 + 0.12 * r()), kind: 'limb' });
        out.push({ t: 1, phi: r() * 6.283, ang: 40 * D, len: H * 0.14, kind: 'leader' });
      } else if (b.level === 1) {
        const n = Math.round((8 + 4 * r()) * S.dens * Math.min(1.5, b.len / (0.3 * H)));
        for (let i = 0; i < n; i++) { const t = 0.2 + 0.8 * (i + 0.3 + 0.4 * r()) / n; out.push({ t, phi: i * 2.4 + r(), ang: (62 + 24 * r()) * D, len: b.len * (0.28 + 0.14 * r()) * (1 - 0.4 * t) }); }
      } else laubZweige(b, r, H, S, out);
    }
  },
  baumfarn: {   // dünner Faserstamm, oben ein Schopf aus großen, nach außen gebogenen Wedeln
    label: 'Baumfarn', H: 5.5, years: 40, tipR: 0.0036, K: 7.5, pipe: 2.0, flare: 0.2, lobes: 4, trunkTaper: 0.25, maxLevel: 1, prune: 0,
    lv: [{ seg: 0.3, wander: 0.025, kink: 0.05, kinkAmt: 0.1, trop: 0.01, rad: 10 }, { seg: 0.28, wander: 0.025, kink: 0, trop: -0.1, rad: 3 }],
    grow: [0.55, 0.45], delay: [0, 0.01], wind: [0.01, 0.07, 0.1, 0.12],
    leafMin: 1, leafAlong: true, spray: 0.13, card: 0.95, cardUp: 0.05, droop: 0.15, gap: 0, gapScale: 0.5, fold: 0.15, asym: 0,
    rinde: { typ: 'faser', seed: 127, furchen: 22, ton: [0.62, 0.75, 0.7], kachel: 0.5 },
    blatt: { typ: 'wedel', atlas: 11, fiedern: 15, laenge: [0.2, 0.05], stiel: '#3d3a1c', hsl: { natural: [92, 46, 28], painterly: [100, 46, 28], ps2: [94, 52, 28] } },
    trunk: (r, H) => H * (0.88 + 0.06 * r()),
    spawn(b, r, H, S, out) {
      if (b.level !== 0) return;
      const n = Math.round((11 + 7 * r()) * Math.min(1.2, S.dens)), ph0 = r() * 6.283;
      for (let i = 0; i < n; i++) out.push({ t: 0.985 - 0.04 * (i % 3), phi: ph0 + i * 2.4 + 0.3 * r(), ang: (28 + 52 * ((i * 0.37) % 1)) * D, len: H * (0.38 + 0.14 * r()), kind: 'wedel' });
    }
  },
  mangrove: {   // kurzer Stamm auf bogigen Stelzwurzeln, dichte runde Krone aus ledrigen ovalen Blättern
    label: 'Mangrove', H: 10, years: 60, tipR: 0.0052, K: 10, pipe: 2.0, flare: 0.5, lobes: 6, trunkTaper: 0.2, maxLevel: 3, prune: 0,
    lv: [{ seg: 0.25, wander: 0.05, kink: 0.08, kinkAmt: 0.2, trop: 0.012, rad: 12 }, { seg: 0.3, wander: 0.05, kink: 0.06, kinkAmt: 0.15, trop: 0.01, rad: 7 },
         { seg: 0.25, wander: 0.18, kink: 0.1, kinkAmt: 0.3, trop: 0.012, rad: 5 }, { seg: 0.2, wander: 0.22, kink: 0, trop: 0.03, rad: 3 }],
    grow: [0.26, 0.34, 0.26, 0.14], delay: [0, 0.01, 0.015, 0.015], wind: [0.006, 0.05, 0.09, 0.07],
    leafMin: 2, leafAlong: false, spray: 0.1, card: 0.62, cardUp: 0.12, droop: 0.05, gap: 0.2, gapScale: 0.5, fold: 0.1, asym: 0.2, laubAb: 0.36,
    rinde: { typ: 'platten', seed: 131, ton: [0.8, 0.72, 0.62], kachel: 0.7 },
    blatt: { typ: 'oval', atlas: 12, n: [8, 3], laenge: [0.2, 0.06], mitteKurz: 0, breite: 0.44, knick: 0.1, stiel: '#4a3a24', proZweig: 6,
             hsl: { natural: [96, 46, 26], painterly: [106, 46, 27], ps2: [98, 50, 26] } },
    kindLv: { 'stelze:1': { trop: -0.1, wander: 0.03, kink: 0, rad: 8 } },   // Stelzwurzeln steigen schräg auf und biegen im Bogen zum Boden
    dick: { stelze: 1.4 },
    rindeTon(b) { return b.kind === 'stelze' ? [0.85, 0.7, 0.55] : null; },
    trunk: (r, H) => H * (0.3 + 0.06 * r()),
    spawn(b, r, H, S, out) {
      if (b.level === 0) {
        const nS = 7 + Math.floor(r() * 3);   // Stelzwurzeln: starten schräg nach unten-außen, enden unter y = 0
        for (let i = 0; i < nS; i++) out.push({ t: 0.35 + 0.45 * r(), phi: i * 6.283 / nS + 0.4 * r(), ang: (58 + 18 * r()) * D, len: H * (0.5 + 0.15 * r()), kind: 'stelze' });
        laubKrone([4, 2, 46, 22, 0.42, 0.12], [3, 28, 20, 0.36, 0.1], b, r, H, out);
      } else if (b.kind === 'stelze') {
        if (b.level === 1) for (let i = 0; i < 9; i++) out.push({ t: 0.1 + 0.085 * i, phi: i * 2.5 + r(), ang: (50 + 20 * r()) * D, len: b.len * 0.25, kind: 'stelze' });
      } else laubZweige(b, r, H, S, out);
    }
  },
  kirsche: {   // breit ausladende Blütenkrone, dunkle glänzende Rinde mit hellen Querstrichen
    label: 'Kirsche', H: 9, years: 60, tipR: 0.0036, K: 5, pipe: 2.0, flare: 0.5, lobes: 5, trunkTaper: 0.3, maxLevel: 3, prune: 0.05,
    lv: [{ seg: 0.25, wander: 0.04, kink: 0.05, kinkAmt: 0.2, trop: 0.012, rad: 14 }, { seg: 0.4, wander: 0.14, kink: 0.2, kinkAmt: 0.4, trop: 0.012, rad: 8 },
         { seg: 0.28, wander: 0.2, kink: 0.14, kinkAmt: 0.3, trop: 0.002, rad: 5 }, { seg: 0.18, wander: 0.26, kink: 0, trop: -0.01, rad: 3 }],
    grow: [0.24, 0.35, 0.27, 0.14], delay: [0, 0.01, 0.015, 0.015], wind: [0.006, 0.05, 0.09, 0.08],
    leafMin: 2, leafAlong: false, spray: 0.075, card: 0.66, cardUp: 0.2, droop: 0.1, gap: 0.08, gapScale: 0.5, fold: 0.1, asym: 0.2,
    laubAo: 0.95, laubTon: [1.08, 0.9, 0.98],
    rinde: { typ: 'glatt', seed: 149, farbe: [0.22, 0.12, 0.1], striche: true, stricheHell: true, keinMoos: true },
    blatt: { typ: 'bluete', atlas: 13, laenge: [0.09, 0.04], stiel: '#7a4a3e',
             hsl: { natural: [347, 92, 88], painterly: [344, 86, 85], ps2: [347, 92, 88] } },
    trunk: (r, H) => H * (0.26 + 0.08 * r()),
    spawn(b, r, H, S, out) { if (b.level === 0) laubKrone([3, 2, 58, 20, 0.52, 0.18], [2, 36, 26, 0.5, 0.15], b, r, H, out); else laubZweige(b, r, H, S, out); }
  },
  baobab: {   // Affenbrotbaum: Flaschenstamm, nur oben dicke Aststummel, wenig kleines Laub
    label: 'Baobab', H: 18, years: 1200, tipR: 0.0046, K: 26, pipe: 2.0, flare: 0.5, flareH: 0.03, lobes: 9, trunkTaper: 0.05, maxLevel: 2, prune: 0,
    lv: [{ seg: 0.45, wander: 0.012, kink: 0, trop: 0.01, rad: 22 }, { seg: 0.55, wander: 0.1, kink: 0.15, kinkAmt: 0.3, trop: 0.012, rad: 8 },
         { seg: 0.35, wander: 0.2, kink: 0.12, kinkAmt: 0.3, trop: 0.02, rad: 4 }],
    grow: [0.5, 0.3, 0.2], delay: [0, 0.01, 0.015], wind: [0.004, 0.04, 0.07, 0.05],
    leafMin: 2, leafAlong: false, spray: 0.16, card: 0.7, cardUp: 0.2, droop: 0.05, gap: 0.3, gapScale: 0.5, fold: 0.1, asym: 0.1,
    rinde: { typ: 'glatt', seed: 163, farbe: [0.5, 0.42, 0.4], striche: false },
    blatt: { typ: 'hand', atlas: 14, n: [5, 2], laenge: [0.22, 0.06], mitteKurz: 0.15, breite: 0.4, knick: 0, stiel: '#5a3a24',
             hsl: { natural: [92, 44, 30], painterly: [104, 44, 30], ps2: [94, 50, 30] } },
    profil: u => 1 + 2.5 * (1 - sstep(0.55, 1, u)) * (1 - 0.18 * u) * (1 + 0.1 * Math.sin(u * 5)),   // Flasche: sehr dick unten, oben schmal
    trunk: (r, H) => H * (0.58 + 0.06 * r()),
    spawn(b, r, H, S, out) {
      if (b.level === 0) {
        const n = 7 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) out.push({ t: 0.9 + 0.1 * r(), phi: i * 6.283 / n + r() * 0.6, ang: (34 + 28 * r()) * D, len: H * (0.24 + 0.1 * r()), kind: 'limb' });
      } else if (b.level === 1) {
        const n = 4 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) out.push({ t: 0.5 + 0.5 * (i + 0.4 * r()) / n, phi: i * 2.4 + r(), ang: (30 + 30 * r()) * D, len: b.len * (0.35 + 0.2 * r()) });
      }
    }
  },
  krueppelkiefer: {   // Moorkiefer: klein, krummer geknickter Stamm, lichte unregelmäßige Krone
    label: 'Krüppelkiefer', H: 7, years: 200, tipR: 0.0042, K: 7, pipe: 2.0, flare: 0.5, lobes: 5, trunkTaper: 0.5, maxLevel: 2, prune: 0.3,
    lv: [{ seg: 0.3, wander: 0.06, kink: 0.16, kinkAmt: 0.4, trop: 0.008, rad: 10 }, { seg: 0.3, wander: 0.08, kink: 0.1, kinkAmt: 0.3, trop: 0.004, rad: 6 },
         { seg: 0.22, wander: 0.14, kink: 0, trop: 0.01, rad: 3 }],
    grow: [0.55, 0.32, 0.2], delay: [0, 0.01, 0.01], wind: [0.01, 0.06, 0.08, 0.04],
    leafMin: 1, leafAlong: true, spray: 0.1, card: 1.7, cardUp: 0.12, droop: 0, gap: 0.2, gapScale: 0.6, fold: 0.02, asym: 0.3,
    rinde: { typ: 'platten', seed: 179, ton: [0.8, 0.78, 0.78], kachel: 0.6 },
    blatt: { typ: 'nadel', atlas: 15, stiel: '#3e2e22', hsl: { natural: [118, 28, 22], painterly: [140, 30, 24], ps2: [120, 34, 22] } },
    trunk: (r, H) => H * (0.72 + 0.06 * r()),
    spawn(b, r, H, S, out) {
      if (b.level === 0) {
        const n = Math.round((12 + 3 * r()) * Math.min(1.2, S.dens));   // Schirm: Äste nur im obersten Drittel, fast waagerecht, nach oben länger
        for (let i = 0; i < n; i++) { const t = 0.68 + 0.32 * (i + 0.5 * r()) / n; out.push({ t, phi: i * 2.4 + r(), ang: (80 + 18 * r()) * D, len: H * (0.24 + 0.14 * r()), kind: 'limb' }); }
      } else if (b.level === 1) {
        const n = Math.round(b.len / 0.3 * S.dens);
        for (let i = 0; i < n; i++) { const t = 0.2 + 0.8 * (i + 0.4 * r()) / Math.max(1, n); out.push({ t, phi: i * 2.4 + r(), ang: (35 + 35 * r()) * D, len: (0.2 + b.len * 0.25 * (1 - 0.6 * t)) * (0.7 + 0.5 * r()) }); }
      }
    }
  }
};
