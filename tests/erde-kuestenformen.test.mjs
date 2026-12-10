// Küstenformen: Land bleibt Land (nie unter 0,3 m), Formen wirken an sanftem und felsigem Ort.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKuestenformen } from '../labore/erde/js/gelaendeformen/kuestenformen.js';

const R = 100_000;
const punkt = (i) => { const a = i * 0.37, b = i * 0.91; const c = Math.cos(b); return [R * c * Math.cos(a), R * Math.sin(b), R * c * Math.sin(a)]; };
const ort = (h, sanft, fels) => ({ h, temp: 12, feuchte: 0.5, gebirge: 0, see: 0, kueste: 0.8, kuesteSanft: sanft, kuesteFels: fels, meer: 0 });

test('Land bleibt Land: h + dh ≥ 0,3 m, |dh| ≤ 38 m, auch mit vollem Gewicht', () => {
  const f = createKuestenformen({ seed: 5 });
  for (let h = 0.3; h < 200; h += 0.37) for (let i = 0; i < 40; i++) {
    for (const o0 of [ort(h, 0.9, 0), ort(h, 0, 0.9), ort(h, 0.5, 0.5)]) {
      const [x, y, z] = punkt(i), d = f.dh(x, y, z, o0);
      assert.ok(Number.isFinite(d) && Math.abs(d) <= 38, `dh=${d}`);
      assert.ok(h + d >= 0.3 - 1e-9, `h=${h} dh=${d}`);
    }
  }
});

test('Wälle am sanften, Terrassen am felsigen Strand; fern der Küste nichts', () => {
  const f = createKuestenformen({ seed: 5 });
  let wall = 0, terr = 0;
  for (let i = 0; i < 400; i++) {
    const [x, y, z] = punkt(i);
    for (let h = 1; h < 14; h += 1) wall = Math.max(wall, Math.abs(f.dh(x, y, z, ort(h, 0.9, 0))));
    for (let h = 25; h < 120; h += 3) terr = Math.max(terr, Math.abs(f.dh(x, y, z, ort(h, 0, 0.9))));
  }
  assert.ok(wall > 2 && terr > 4, `wall ${wall} terr ${terr}`);
  assert.equal(f.gewicht({ ...ort(5, 0.9, 0), kueste: 0 }), 0);
  assert.equal(f.gewicht({ ...ort(5, 0.9, 0), meer: 1 }), 0);
});
