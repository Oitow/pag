import test from 'node:test';
import assert from 'node:assert/strict';
import { createMenhir, createSteinkreis } from './menhir.js';
import { pruefeAsset, pruefeDeterminismus } from './bau-pruefung.mjs';

test('Menhir: gleicher seed gleiche Form, ≤ 300 Dreiecke, Höhe ≈ hoehe', () => {
  pruefeDeterminismus(createMenhir);
  for (const seed of [1, 2, 3]) {
    const m = createMenhir({ seed, hoehe: 3.2 });
    assert.ok(m.masse.hoehe > 2.6 && m.masse.hoehe < 3.5, `Höhe ${m.masse.hoehe}`);
    pruefeAsset(m, { budget: 300, tol: 0.05 });
  }
});
test('Steinkreis: Durchmesser in Metern, ≤ 3500 Dreiecke, Steine + Altar als Kollision', () => {
  pruefeDeterminismus(createSteinkreis);
  const k = createSteinkreis({ seed: 3, durchmesser: 14, anzahl: 9 });
  assert.ok(k.masse.breite > 12 && k.masse.breite < 17, `Breite ${k.masse.breite}`);
  assert.ok(k.kollision.length >= 10, 'Steine + Altar');
  pruefeAsset(k, { budget: 3500, tol: 0.08 });
});
