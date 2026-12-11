/**
 * @modul    pflanze-bambus
 * @zweck    Bambushorst für Klimazonen: 10–25 schlanke Halme (8–18 m) mit sichtbaren Knoten, leicht nach außen geneigt, Blattbüschel im oberen Drittel
 * @api      bambushorst(s, r, o) – baut in einen Sammler aus pflanze-basis (o: { detail 0..2, jahreszeit })
 * @beispiel
 *   import { createSammler } from '../../engine/models/natur/pflanze-basis.js';
 *   import { bambushorst } from '../../engine/models/natur/pflanze-bambus.js';
 *   const s = createSammler({ seed: 3 }); bambushorst(s, rng(3), { detail: 1 });
 * @tags     natur, pflanze, bambus, halm, horst, dschungel, lowpoly, wind
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { range, pick } from '../../core/rng.js';
import { farbe, mische, hell } from './pflanze-formen.js';
import { seiteZu } from './pflanze-basis.js';

const HALM = ['#8da63a', '#97ac3e', '#a8b244', '#7f9a36'].map(farbe);   // grün-gelblich
const KNOTEN = farbe('#5d5a22');
const BLATT = ['#4f8a2c', '#5b9532', '#6a9c34'].map(farbe);

/** Horst: Halme als Rohr-Spindeln (Knoten = dicke Stellen), je Halm 1–3 Blattbüschel oben. */
export function bambushorst(s, r, o) {
  const d = o.detail;
  const n = [Math.round(range(r, 12, 14)), Math.round(range(r, 25, 32)), Math.round(range(r, 34, 42))][d];
  const seiten = 3, buschel = [1, 2, 3][d], blaetter = [4, 6, 9][d];
  for (let i = 0; i < n; i++) {
    const w = r() * Math.PI * 2, dist = Math.sqrt(r()) * 0.7, H = range(r, 8, 18);
    const lean = range(r, 0.05, 0.12), bow = range(r, -0.03, 0.03), r0 = range(r, 0.03, 0.05) * (0.8 + H / 40);
    const innen = d === 0 ? 3 : Math.max(3, Math.min(d === 1 ? 4 : 6, Math.round(H / 3.6)));
    const pkt = [], rad = [];
    const punkt = (h) => {
      const t = h / H, aus = lean * H * t * t * 1.4, hang = H * 0.12 * Math.pow(Math.max(0, t - 0.6) / 0.4, 2);   // oben überhängend
      return [Math.cos(w) * (dist + aus) + bow * H * t * Math.sin(w * 3), h - hang, Math.sin(w) * (dist + aus)];
    };
    for (let k = 0; k <= innen; k++) {
      const h = (k / innen) * H, t = k / innen, rr = r0 * (1 - 0.7 * t);
      pkt.push(punkt(h)); rad.push(k === innen ? 0 : rr * 1.35);   // Knoten: verdickt
      if (k < innen) { pkt.push(punkt(h + H / innen * 0.5)); rad.push(rr * 0.9); }
    }
    const f = pick(r, HALM), alt = r();
    s.rohr(pkt, rad, f, (t) => Math.pow(t, 1.6) * 0.75, {
      seiten, drehung: w,
      farbeFn: (j) => (j % 2 === 0 ? mische(KNOTEN, f, 0.45) : mische(hell(f, 0.95), [0.78, 0.7, 0.3], alt * 0.5)),
    });
    for (let b = 0; b < buschel; b++) {   // Blattbüschel im oberen Drittel
      const hb = H * (buschel === 1 ? 0.85 : 0.6 + 0.37 * (b / (buschel - 1))), p = punkt(hb), wb = w + range(r, -0.6, 0.6);
      for (let l = 0; l < blaetter; l++) {
        const wl = wb + (l / blaetter) * Math.PI * 2 + range(r, -0.3, 0.3), q = seiteZu(wl), len = range(r, 1.4, 2.4), br = 0.16;
        const spitze = [p[0] + Math.cos(wl) * len, p[1] + range(r, -0.1, 0.25) - len * 0.3, p[2] + Math.sin(wl) * len];
        const fl = hell(pick(r, BLATT), range(r, 0.85, 1.15));
        s.dreieckZwei([p[0] - q[0] * br, p[1], p[2] - q[2] * br], [p[0] + q[0] * br, p[1], p[2] + q[2] * br], spitze, fl, [0.5, 0.5, 1]);
      }
    }
  }
}
