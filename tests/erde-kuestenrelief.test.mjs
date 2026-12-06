import test from 'node:test';
import assert from 'node:assert/strict';
import { kuestenRelief } from '../labore/erde/js/kuestenprofil.js';

test('Küstenrelief lässt Strand, Hochfläche, geschützte Buchten und sehr grobe Kacheln in Ruhe', () => {
  for (const [h, fels, feinste] of [[-2, 1, 1], [0, 1, 1], [13, 1, 1], [120, 1, 1], [45, 0.02, 1], [45, 1, 98]]) {
    assert.equal(kuestenRelief(h, fels, feinste, 500, -1234, 3210, 7), 0);
  }
  for (let h = 13; h < 120; h++) {
    assert.ok(h + kuestenRelief(h, 1, 1, 0, 0, 0, 11) > 0);
  }
});

test('Exponiertes Gelände bekommt begrenzte, deterministische und weich auslaufende Kehlen und Schultern', () => {
  const r = 7, gruppe = [];
  for (let x = 0; x <= 1000; x += 8) for (let z = 0; z <= 500; z += 8) {
    const delta = kuestenRelief(48, 0.86, 1, x, 500, z, r);
    gruppe.push(delta);
    assert.ok(Math.abs(delta) <= 21);
    assert.equal(delta, kuestenRelief(48, 0.86, 1, x, 500, z, r));
    const nachbar = kuestenRelief(48, 0.86, 1, x + 0.02, 500, z, r);
    assert.ok(Math.abs(delta - nachbar) < 0.02);
  }
  assert.ok(Math.min(...gruppe) < -3 && Math.max(...gruppe) > 3);
  assert.ok(Math.abs(kuestenRelief(48, 0.02001, 1, 23, 45, 76, 7)) < 1e-6);
  assert.ok(Math.abs(kuestenRelief(48, 1, 97.99, 23, 45, 76, 7)) < 1e-6);
});
