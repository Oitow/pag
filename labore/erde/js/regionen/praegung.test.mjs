import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPraegung } from './praegung.js';
import { REGION_TYPEN } from './regionen.js';

// Mini-Stub: Zellmitten auf den Achsen, ein fester Typ je Zelle, harte Gewichte.
function stub(typen) {
  const m = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const zellen = m.map((mitte, id) => ({ id, mitte, typ: typen[id], nachbarn: [] }));
  return { zellen, weltbaeume: [], am(x, y, z, aus) {
    let b = -2, id = 0; for (const c of zellen) { const d = c.mitte[0] * x + c.mitte[1] * y + c.mitte[2] * z; if (d > b) { b = d; id = c.id; } }
    aus.w.fill(0); aus.id = id; aus.typ = zellen[id].typ; aus.w[REGION_TYPEN.indexOf(aus.typ)] = 1; aus.kern = b; return aus;
  } };
}
// Gitter: 40000 Richtungen (Fibonacci-Kugel), nb unbenutzt.
function gitter(n = 40000) {
  const dir = new Float32Array(n * 3), g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y); dir[i * 3] = r * Math.cos(g * i); dir[i * 3 + 1] = y; dir[i * 3 + 2] = r * Math.sin(g * i); }
  return { n, dir, nb: null, H: new Float32Array(n).fill(300), hub: new Float32Array(n), R: 100000, zellKante: 800, seed: 3 };
}
const lauf = (typ, seed = 3) => {
  const ctx = gitter(); ctx.seed = seed;
  createPraegung(stub(Array(6).fill(typ)), { seed, R: 100000 }).hoehe(ctx);
  return ctx;
};
const mm = (a) => { let lo = 1e9, hi = -1e9; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return [lo, hi]; };

test('gewoehnlich ändert nichts', () => {
  const c = lauf('gewoehnlich'); assert.ok(c.H.every((v) => v === 300)); assert.ok(c.hub.every((v) => v === 0));
});
test('riesenberge erreichen > 5000 m, kein NaN', () => {
  const c = lauf('riesenberge'); assert.ok(mm(c.H)[1] > 5000); assert.ok(c.H.every(Number.isFinite));
});
test('kraterland erzeugt Senken (Boden deutlich unter Rand), bleibt Land', () => {
  const c = lauf('kraterland'); const [lo, hi] = mm(c.H); assert.ok(hi - lo > 600, `Spanne ${hi - lo}`); assert.ok(lo >= 0);
});
test('weltbaum: Land im Kern; wasserwelt hat Meer und Inseln', () => {
  const [lo] = mm(lauf('weltbaum').H); assert.ok(lo > 50);
  const w = lauf('wasserwelt').H; assert.ok(w.some((v) => v < -100) && w.some((v) => v > 50));
});
test('deterministisch je Seed', () => {
  const a = lauf('schwebeland', 5).H, b = lauf('schwebeland', 5).H; assert.deepEqual(a, b);
});
