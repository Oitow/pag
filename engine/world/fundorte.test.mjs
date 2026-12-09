import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFundorte } from './fundorte.js';

const R = 100_000;
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const D0 = norm([0.3, 0.8, 0.52]);
const ab = (a, b) => R * Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
const huegel = (H, hoch, sigma) => (x, y, z) => 20 + hoch * Math.exp(-((ab([x, y, z], H) / sigma) ** 2) / 2);

test('stabil: gleicher Seed → gleiche Fundorte und ids, egal von wo man fragt; maxNeu begrenzt die Rechenarbeit', () => {
  const opts = { seed: 7, radius: R, hoehe: huegel(D0, 40, 300), dichte: 0.9 };
  const a = createFundorte(opts), b = createFundorte(opts);
  const la = a.nahe(D0, 900), lb = b.nahe(D0, 900);
  assert.ok(la.length >= 3, `${la.length} Fundorte`);
  assert.deepEqual(lb, la);
  const P = norm(D0.map((v, i) => v + [0.003, -0.001, 0.002][i]));   // ~380 m daneben
  for (const f of a.nahe(P, 900)) { const g = b.zelle(...f.id.split(',').map(Number)); assert.deepEqual(g, f); }
  const c = createFundorte(opts), vor = c.info.gerechnet;
  c.nahe(D0, 900, { maxNeu: 2 });
  assert.ok(c.info.gerechnet - vor <= 2);
});

test('Gelände: Kuppe zieht den Fundort auf den Gipfel, flaches Land → Ebene, Wasser → nichts', () => {
  const kuppe = createFundorte({ seed: 3, radius: R, hoehe: huegel(D0, 45, 160), dichte: 1 });
  const oben = kuppe.nahe(D0, 400).filter((f) => f.form === 'kuppe');
  assert.ok(oben.some((f) => ab(f.d, D0) < 40), 'Fundort auf dem Gipfel: ' + oben.map((f) => ab(f.d, D0).toFixed(0)).join(','));
  assert.ok(oben.every((f) => ['menhir', 'steinkreis', 'turmruine'].includes(f.typ)));
  const flach = createFundorte({ seed: 3, radius: R, hoehe: () => 20, dichte: 1 }).nahe(D0, 1500);
  assert.ok(flach.length > 10 && flach.every((f) => f.form === 'ebene'));
  assert.ok(flach.some((f) => f.typ === 'hausruine') && flach.some((f) => f.typ === 'riesenknochen'));
  assert.equal(createFundorte({ seed: 3, radius: R, hoehe: () => 20, wasser: () => true, dichte: 1 }).nahe(D0, 1500).length, 0);
  assert.equal(createFundorte({ seed: 3, radius: R, hoehe: () => -5, dichte: 1 }).nahe(D0, 1500).length, 0);
});

test('alte Straßen verbinden Kultur-Fundorte paarweise, ohne Knochen, nicht zu lang', () => {
  const fo = createFundorte({ seed: 11, radius: R, hoehe: () => 20, dichte: 0.8, wegWeit: 1000 });
  const w = fo.wege(D0, 1200);
  assert.ok(w.length >= 3, `${w.length} Wege`);
  const schl = new Set();
  for (const { a, b, laenge } of w) {
    assert.ok(a !== b && laenge <= 1000 && Math.abs(laenge - ab(a.d, b.d)) < 1e-6);
    assert.ok(a.typ !== 'riesenknochen' && b.typ !== 'riesenknochen');
    const k = a.id + '|' + b.id; assert.ok(!schl.has(k)); schl.add(k);
  }
});
