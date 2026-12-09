// Abnahme F5 (docs/plaene/FUNDAMENT.md): Seed 7 und 1337 – in 10 min Laufen (4,2 m/s) vom Startplatz liegen ≥ 3 Fundorte am Weg.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';
import { createFundorte, tangentenRahmen } from '../engine/world/fundorte.js';
import { FUNDORT_RASTER } from '../labore/erde/js/fundorte.js';

const R = 100_000, LAUF = 4.2 * 600, SICHT = 150;
// Startplätze, wie das Spiel sie wählt (?seed=N, neuer Spielstand)
const START = { 7: [-0.48808639735278847, 0.619552525726387, 0.6147571362621426], 1337: [-0.5695663291041484, 0.44839835818995355, 0.6888636360872731] };
const G = createGeoGitter(192);

for (const seed of [7, 1337]) {
  test(`Seed ${seed}: auf 10 min Fußweg liegen ≥ 3 Fundorte`, () => {
    const geo = berechneGeologie({ seed, radius: R, G }), planet = createPlanetHoehe({ seed, radius: R, geo, G });
    const nass = (x, y, z) => { const p = planet.probe(x, y, z, 0.5); return p.wasser > p.h + 0.02; };
    const fo = createFundorte({ seed, radius: R, ...FUNDORT_RASTER, hoehe: (x, y, z) => planet.oberflaeche(x, y, z, 1), wasser: nass });
    const s = START[seed], [e1, e2] = tangentenRahmen(s), orte = fo.nahe(s, LAUF + SICHT);
    const ab = (a, b) => R * Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
    const funde = [];
    for (const w of [0, 1, 2, 3]) {   // vier Richtungen; am Wasser biegt man ab (wie ein Spieler am Ufer entlang)
      let d = s.slice(), h = [0, 1, 2].map((i) => Math.cos(w * Math.PI / 2) * e1[i] + Math.sin(w * Math.PI / 2) * e2[i]);
      const weg = [d];
      for (let m = 0; m < LAUF; m += 20) {
        let n = null;
        for (let k = 0; k < 10 && !n; k++) {
          const v = d.map((x, i) => x + h[i] * 20 / R), l = Math.hypot(...v), q = v.map((x) => x / l);
          if (!nass(...q)) n = q;
          else {   // um 35° nach links drehen (Rodrigues um d)
            const a = 35 * Math.PI / 180, kx = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]];
            h = h.map((x, i) => x * Math.cos(a) + kx[i] * Math.sin(a));
          }
        }
        if (!n) break;
        const p = h[0] * n[0] + h[1] * n[1] + h[2] * n[2], hh = h.map((x, i) => x - p * n[i]), lh = Math.hypot(...hh);
        d = n; h = hh.map((x) => x / lh); weg.push(d);
      }
      const am = orte.filter((f) => weg.some((d) => ab(d, f.d) <= SICHT));
      funde.push({ weg: (weg.length - 1) * 20, n: am.length, arten: am.map((f) => f.typ) });
    }
    const gut = funde.filter((f) => f.n >= 3).length;
    console.log(`Seed ${seed}:`, funde.map((f) => `${f.weg} m → ${f.n} (${f.arten.join(', ')})`).join(' | '));
    assert.ok(gut >= 3, `nur ${gut} von 4 Richtungen mit ≥ 3 Fundorten`);
  });
}
