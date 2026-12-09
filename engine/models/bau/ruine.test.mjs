import test from 'node:test';
import assert from 'node:assert/strict';
import { createRuine as baue } from './ruine.js';
import * as bauplan from '../../world/bauplan.js';
const createRuine = (o) => baue({ bauplan, ...o });
import { pruefeAsset, pruefeDeterminismus } from './bau-pruefung.mjs';

test('Ruine/Turm: gleicher seed gleiche Form, Budget, Maße in Metern', () => {
  for (const art of ['ruine', 'turm']) {
    pruefeDeterminismus(createRuine, { art });
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) for (const verfall of [0.1, 0.5, 0.9]) {
      const a = createRuine({ seed, art, verfall });
      assert.ok(a.masse.breite > 2 && a.masse.breite < 14 && a.masse.hoehe < 16, `${art} ${seed}: Maße ${JSON.stringify(a.masse)}`);
      pruefeAsset(a, { budget: 5000, tol: 0.05 });
    }
  }
});
test('Ruine: mehr Verfall = mehr kaputte Teile; Turm verliert das Dach', () => {
  const n = (verfall) => [1, 2, 3, 4, 5, 6].reduce((s, seed) => s + createRuine({ seed, art: 'turm', verfall }).kaputt.length, 0);
  assert.ok(n(0.9) > n(0.1), 'verfall wirkt');
  const t = createRuine({ seed: 2, art: 'turm', verfall: 0 });
  assert.ok(t.kaputt.length > 0 && t.kollision.length > 0);
});
