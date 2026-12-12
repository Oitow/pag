import test from 'node:test';
import assert from 'node:assert/strict';
import { hochlauf, hochlaufHoehe, UFER, WASSER_UFER_GLSL, wasserUferUniforms } from './wasser-ufer.js';

test('Hochlauf ist periodisch und begrenzt', () => {
  const T = 2 * Math.PI / UFER.omega;
  for (let t = 0; t < 9; t += 0.37) {
    const h = hochlaufHoehe(t, 1.3, 0.5);
    assert.ok(h >= -1e-9 && h <= 0.5 + 1e-9);
    assert.ok(Math.abs(h - hochlaufHoehe(t + T, 1.3, 0.5)) < 1e-9);
  }
  assert.equal(hochlauf(0.6, 2, 0, 0.5), 0);   // über dem Maximum: trocken
});

test('Welle erreicht die Uferlinie, danach läuft sie hoch und zurück', () => {
  const T = 2 * Math.PI / UFER.omega;
  const hoehen = Array.from({ length: 20 }, (_, i) => hochlaufHoehe(i * T / 20, 0, 1));
  assert.ok(Math.max(...hoehen) > 0.95);
  assert.ok(Math.min(...hoehen) < 0.1);
});

test('GLSL enthält alle Bausteine, Uniforms sind vollständig', () => {
  for (const n of ['glitzern(', 'spuelsaum(', 'flachwasser(', 'schaumAlter(']) assert.ok(WASSER_UFER_GLSL.includes(n), n);
  assert.deepEqual(Object.keys(wasserUferUniforms()).sort(), ['uUferAn', 'uUferGlitz']);
  assert.equal(wasserUferUniforms({ an: false }).uUferAn.value, 0);
});
