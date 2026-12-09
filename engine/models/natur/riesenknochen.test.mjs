import test from 'node:test';
import assert from 'node:assert/strict';
import { createRiesenknochen } from './riesenknochen.js';
import { pruefeAsset, pruefeDeterminismus } from '../bau/bau-pruefung.mjs';

test('Riesenknochen: gleicher seed gleiche Form', () => pruefeDeterminismus(createRiesenknochen));
test('Riesenknochen: ≤ 4000 Dreiecke, Rippen ~5 m hoch, Länge zig Meter, groesse skaliert', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const k = createRiesenknochen({ seed });
    assert.ok(k.masse.hoehe > 3.3 && k.masse.hoehe < 6, `Höhe ${k.masse.hoehe}`);
    assert.ok(Math.max(k.masse.breite, k.masse.tiefe) > 7, 'lang genug für einen Riesen');
    pruefeAsset(k, { budget: 4000, tol: 0.05 });
  }
  const gross = createRiesenknochen({ seed: 1, groesse: 2 }), klein = createRiesenknochen({ seed: 1 });
  assert.ok(Math.abs(gross.masse.hoehe / klein.masse.hoehe - 2) < 0.05);
});
