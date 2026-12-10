// Prägung der Fantasy-Regionen auf die Geologie: verändert einmal beim Start das grobe Kugelgitter (Höhe, Hub, Klima),
// BEVOR Abfluss, Seen und Erosion gerechnet werden → Meer, Seen und Flüsse passen von selbst zur neuen Landschaft.
// Typen: riesenberge/kraterland (praegung-berge.js), wasserwelt/urwald/weltbaum/schwebeland (praegung-formen.js).
import { REGION_TYPEN } from './regionen.js';
import { rng as erzeugeRng } from '../../../../engine/core/rng.js';
import { glatt, mische, createRauschen } from './praegung-hilfe.js';
import { riesenberge, erzeugeKrater, kraterDelta } from './praegung-berge.js';
import { wasserwelt, urwald, weltbaum, schwebeland } from './praegung-formen.js';

const I = (t) => REGION_TYPEN.indexOf(t);

/** ctx = { n, dir, nb, H, hub, R, zellKante, seed } (Arrays je Gitterzelle, in place ändern).
 *  hoehe(ctx): nach Platten/Grundhöhe/Vulkanen, vor dem Klima. klima(ctx + { temp0, feuchte }): nach dem Klima, vor Abfluss/Erosion. */
export function createPraegung(regionen, { seed = 1, R = 100_000 } = {}) {
  const rs = createRauschen(seed * 13 + 5);
  const T = REGION_TYPEN.length, iU = I('urwald');
  const krater = erzeugeKrater(regionen, I('kraterland'), REGION_TYPEN, erzeugeRng(seed * 977 + 3), R);
  let wGitter = null, kernGitter = null;               // Gewichte je Zelle, zwischen hoehe und klima gemerkt
  const sharf = (w) => glatt(0.08, 0.85, w);           // Kern wirkt voll, Rand weich

  return {
    hoehe(ctx) {
      const { n, dir, H, hub } = ctx;
      wGitter = new Float32Array(n * T); kernGitter = new Float32Array(n);
      const aus = { id: 0, typ: '', w: new Float32Array(T), kern: 1 };
      for (let c = 0; c < n; c++) {
        const x = dir[c * 3], y = dir[c * 3 + 1], z = dir[c * 3 + 2];
        regionen.am(x, y, z, aus);
        wGitter.set(aus.w, c * T); kernGitter[c] = aus.kern;
        const w = aus.w;
        if (w[1] > 0.01) riesenberge(c, x, y, z, sharf(w[1]), H, hub, rs);
        if (w[2] > 0.01) {
          const s = sharf(w[2]);
          const land = mische(H[c], 750 + 150 * rs.fbm(x, y, z, 14, 2, 5), s);            // trockene Ebene, Land garantiert
                    H[c] = Math.max(land + s * kraterDelta(x, y, z, krater), Math.min(land, 40));          // Krater bleiben Land; Seen im Boden kommen vom Abfluss
          hub[c] *= 1 - 0.7 * s;
        }
        if (w[4] > 0.01) wasserwelt(c, x, y, z, sharf(w[4]), H, hub, rs);
        if (w[iU] > 0.01) urwald(c, x, y, z, sharf(w[iU]), H, hub, rs);
        if (w[5] > 0.01) schwebeland(c, x, y, z, sharf(w[5]), H, hub, rs);
        if (w[6] > 0.01) weltbaum(c, x, y, z, glatt(0.25, 0.8, w[6]), aus.kern, H, hub, rs);
      }
    },
    klima(ctx) {
      const { n, temp0, feuchte } = ctx;
      if (!wGitter || wGitter.length !== n * T) return;
      for (let c = 0; c < n; c++) {
        const s = sharf(wGitter[c * T + iU]);
        if (s > 0) {
          feuchte[c] = mische(feuchte[c], 0.92, s);
          temp0[c] = mische(temp0[c], Math.min(Math.max(temp0[c], 20), 25), s * 0.8);   // mild-warm
        }
        const sw = sharf(wGitter[c * T + 4]);
        if (sw > 0) feuchte[c] = mische(feuchte[c], 0.85, sw * 0.7);
      }
      wGitter = null; kernGitter = null;
    },
  };
}
