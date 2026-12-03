import test from 'node:test';
import assert from 'node:assert/strict';
import { bildPxProMeter, sichtgroessenStufe } from './sichtgroessen-lod.js';

test('Projektion reagiert auf Bildhöhe und Zoom', () => {
  assert.ok(Math.abs(bildPxProMeter(800, 90) - 400) < 1e-10);
  assert.ok(bildPxProMeter(800, 45) > bildPxProMeter(800, 90));
  assert.equal(sichtgroessenStufe(12 * bildPxProMeter(800, 90) / 30, [100, 40]), 0);
  assert.equal(sichtgroessenStufe(3 * bildPxProMeter(800, 90) / 30, [100, 40]), 1);
});

test('Hin- und Rückweg über eine Grenze haben unterschiedliche Umschaltpunkte', () => {
  const grenzen = [100, 40];
  assert.equal(sichtgroessenStufe(98, grenzen, 0), 0);
  assert.equal(sichtgroessenStufe(106, grenzen, 1), 1);
  assert.equal(sichtgroessenStufe(120, grenzen, 1), 0);
  assert.equal(sichtgroessenStufe(80, grenzen, 0), 1);
});

test('Kamerasprünge dürfen mehrere Stufen überspringen', () => {
  const grenzen = [100, 40];
  assert.equal(sichtgroessenStufe(170, grenzen, 2), 0);
  assert.equal(sichtgroessenStufe(8, grenzen, 0), 2);
});
