import test from 'node:test';
import assert from 'node:assert/strict';
import { baueAstbaum } from '../engine/models/natur/astbaum.js';

const Arten = ['eiche', 'buche', 'ahorn'];
const daten = (baum, n) => baum.geometrie.attributes[n].array;
function vergleiche(a, b) {
  for (const name of ['position', 'normal', 'color', 'wind']) assert.deepEqual(daten(a, name), daten(b, name));
}
function flaeche(p, k) {
  const x = p[k + 3] - p[k], y = p[k + 4] - p[k + 1], z = p[k + 5] - p[k + 2];
  const u = p[k + 6] - p[k], v = p[k + 7] - p[k + 1], w = p[k + 8] - p[k + 2];
  return Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2;
}

test('Sprays sind optional, betreffen nur Laub im Nahbereich und nur drei Arten', () => {
  for (const [art, opts] of [['eiche', {detail: 0}], ['buche', {detail: 1}], ['birke', {detail: 2}], ['ahorn', {detail: 2, jahreszeit: 'winter'}]]) {
    const a = baueAstbaum(art, 7, opts), b = baueAstbaum(art, 7, {...opts, waldrand: true});
    vergleiche(a, b);
    a.geometrie.dispose(); b.geometrie.dispose();
  }
});

test('Sprays ersetzen große Blattkarten bei gleichem Dreiecksbudget und unverändertem Stamm', () => {
  for (const art of Arten) for (const seed of [7, 37]) {
    const opts = { detail: 2, dichte: 1.08, blattGroesse: 0.78 };
    const alt = baueAstbaum(art, seed, opts), neu = baueAstbaum(art, seed, {...opts, waldrand: true});
    const p = daten(alt, 'position'), q = daten(neu, 'position');
    assert.equal(q.length, p.length, art);
    assert.equal(alt.stammRadius, neu.stammRadius, art);
    assert.deepEqual(alt.kroneMitte, neu.kroneMitte, art);
    assert.equal(alt.kroneRadius, neu.kroneRadius, art);
    assert.equal(neu.geometrie.groups.length, 0, art);
    assert.ok(neu.radius / alt.radius > 0.93 && neu.radius / alt.radius < 1.09, art);
    assert.ok(neu.hoehe / alt.hoehe > 0.95 && neu.hoehe / alt.hoehe < 1.06, art);
    const start = Math.floor(p.findIndex((v, i) => v !== q[i]) / 9) * 9;
    assert.ok(start > 0, art);
    let summeAlt = 0, summeNeu = 0;
    for (let i = start; i < p.length; i += 9) {
      summeAlt += flaeche(p, i);
      summeNeu += flaeche(q, i);
    }
    assert.ok(summeNeu / summeAlt > 0.50 && summeNeu / summeAlt < 0.90, art);
    assert.ok(q.every(Number.isFinite), art);
    alt.geometrie.dispose(); neu.geometrie.dispose();
  }
});

test('Sprays bleiben pro Seed und Jahreszeit deterministisch', () => {
  const opts = { detail: 2, jahreszeit: 'herbst', waldrand: true };
  const a = baueAstbaum('eiche', 21, opts), b = baueAstbaum('eiche', 21, opts);
  vergleiche(a, b);
  a.geometrie.dispose(); b.geometrie.dispose();
});
