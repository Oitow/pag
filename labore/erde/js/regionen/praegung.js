// Prägung der Fantasy-Regionen auf die Geologie: verändert einmal beim Start das grobe Kugelgitter (Höhe, Hub, Klima),
// BEVOR Abfluss, Seen und Erosion gerechnet werden → Meer, Seen und Flüsse passen von selbst zur neuen Landschaft.
// Ablauf: 1) Landanteil je Region aus den Platten → regionen.passeAnLand (Typen folgen Land/Meer, Weltbäume auf Land).
// 2) Jede Prägung wirkt über eine ausgefranste Maske (Gewicht + Rauschen), damit man keine Kreise/Sechsecke sieht,
//    und meist relativ zur vorhandenen Höhe (Küsten bleiben natürlich). Typen: praegung-berge.js, praegung-formen.js.
import { REGION_TYPEN } from './regionen.js';
import { rng as erzeugeRng } from '../../../../engine/core/rng.js';
import { glatt, mische, createRauschen } from './praegung-hilfe.js';
import { riesenberge, riesenbergeSpaet, erzeugeKrater, kraterDelta, kraterWall, kraterTrocken, kraterSeeTief } from './praegung-berge.js';
import { wasserwelt, urwald, weltbaum, schwebeland } from './praegung-formen.js';

const I = (t) => REGION_TYPEN.indexOf(t);

/** Krater-Liste wie in der Prägung (gleicher Seed) – nach passeAnLand aufrufen; für Sprungziele/Wunder. */
export const kraterVon = (regionen, seed, R = 100_000) => erzeugeKrater(regionen, I('kraterland'), REGION_TYPEN, erzeugeRng(seed * 977 + 3), R);

/** ctx = { n, dir, nb, H, hub, R, zellKante, seed } (Arrays je Gitterzelle, in place ändern).
 *  hoehe(ctx): nach Platten/Grundhöhe/Vulkanen, vor dem Klima. klima(ctx + { temp0, feuchte }): nach dem Klima, vor Abfluss/Erosion.
 *  spaet(ctx): nach der Erosion, vor der letzten Seen-Berechnung. */
export function createPraegung(regionen, { seed = 1, R = 100_000 } = {}) {
  const rs = createRauschen(seed * 13 + 5);
  const T = REGION_TYPEN.length, iB = I('riesenberge'), iK = I('kraterland'), iU = I('urwald'), iW = I('wasserwelt'), iS = I('schwebeland'), iT = I('weltbaum');
  let krater = null;
  let sGitter = null;                                  // ausgefranste Masken je Zelle und Typ, von hoehe bis spaet gemerkt
  /** Maske 0…1: Gewicht w plus Rauschen → Ränder zerfasern zu Lappen und Fingern; w = 0 bleibt 0, Kern bleibt 1. */
  const maske = (w, rau) => glatt(0.3, 0.72, w + 0.42 * rau) * glatt(0, 0.22, w);

  return {
    hoehe(ctx) {
      const { n, dir, H, hub } = ctx;
      const aus = { id: 0, typ: '', w: new Float32Array(T), kern: 1 };
      if (regionen.passeAnLand) {                      // Landanteil je Region (aus den Platten) → Typen folgen Land/Meer
        const land = new Float32Array(regionen.zellen.length), alle = new Float32Array(regionen.zellen.length);
        for (let c = 0; c < n; c += 3) {
          const id = regionen.am(dir[c * 3], dir[c * 3 + 1], dir[c * 3 + 2], aus).id;
          alle[id]++; if (H[c] > 0) land[id]++;
        }
        for (let i = 0; i < land.length; i++) land[i] = alle[i] ? land[i] / alle[i] : 0;
        regionen.passeAnLand(land);
      }
      krater = kraterVon(regionen, seed, R);
      sGitter = new Float32Array(n * T);
      for (let c = 0; c < n; c++) {
        const x = dir[c * 3], y = dir[c * 3 + 1], z = dir[c * 3 + 2];
        regionen.am(x, y, z, aus);
        const w = aus.w;
        if (w[0] > 0.999) continue;                                         // reine gewöhnliche Region: nichts zu tun
        const rau = rs.fbm(x, y, z, 16, 3, 11.1);
        const s = (i) => { const v = w[i] > 0.01 ? maske(w[i], rau) : 0; sGitter[c * T + i] = v; return v; };
        const H0 = H[c], la = glatt(-120, 120, H0);                         // la: Land vor der Prägung (Küsten bleiben, wo sie sind)
        const sB = s(iB), sK = s(iK), sU = s(iU), sW = s(iW), sS = s(iS), sT = s(iT);
        if (sB > 0) riesenberge(c, x, y, z, sB * glatt(-900, 150, H0), H, hub, rs);
        if (sK > 0) {
          const k = sK * la, land = H[c] + k * (180 + 120 * rs.fbm(x, y, z, 14, 2, 5));   // leichte Hebung, Krater darauf
          H[c] = H0 > 0 ? Math.max(land + k * kraterDelta(x, y, z, krater), Math.min(land, 40)) : land;   // Krater bleiben Land
          hub[c] = Math.max(hub[c] * (1 - 0.7 * k), k * 900 * kraterWall(x, y, z, krater));   // Fels/Grat am Ringwall
        }
        if (sW > 0) wasserwelt(c, x, y, z, sW, H, hub, rs);
        if (sU > 0) urwald(c, x, y, z, sU * la, H, hub, rs);
        if (sS > 0) schwebeland(c, x, y, z, sS * la, H, hub, rs);
        if (sT > 0) weltbaum(c, x, y, z, sT, aus.kern, H, hub, rs);
      }
    },
    klima(ctx) {
      const { n, dir, temp0, feuchte } = ctx;
      if (!sGitter || sGitter.length !== n * T) return;
      for (let c = 0; c < n; c++) {
        const s = sGitter[c * T + iU];
        if (s > 0) {
          feuchte[c] = mische(feuchte[c], 0.92, s);
          temp0[c] = mische(temp0[c], Math.min(Math.max(temp0[c], 20), 25), s * 0.8);   // mild-warm
        }
        const sk = sGitter[c * T + iK];
        if (sk > 0 && krater) feuchte[c] = mische(feuchte[c], 0.15, sk * kraterTrocken(dir[c * 3], dir[c * 3 + 1], dir[c * 3 + 2], krater));   // trockener Kesselboden: Steppe
        const sw = sGitter[c * T + iW];
        if (sw > 0) feuchte[c] = mische(feuchte[c], 0.85, sw * 0.7);
        const st = sGitter[c * T + iT];
        if (st > 0) feuchte[c] = mische(feuchte[c], Math.max(feuchte[c], 0.7), st);       // Weltbaum: grünes Umland
      }
    },
    /** Nach der Erosion, vor der letzten Seen-Berechnung: Riesenberge bekommen ihre Gipfel zurück. */
    spaet(ctx) {
      const { n, dir, H } = ctx;
      if (!sGitter || sGitter.length !== n * T) return;
      for (let c = 0; c < n; c++) {
        const s = sGitter[c * T + iB];
        if (s > 0) riesenbergeSpaet(c, dir[c * 3], dir[c * 3 + 1], dir[c * 3 + 2], s, H, rs);
        const sk = sGitter[c * T + iK];
        if (sk > 0 && krater) H[c] = kraterSeeTief(dir[c * 3], dir[c * 3 + 1], dir[c * 3 + 2], krater, H[c], sk);
      }
      sGitter = null;
    },
  };
}
