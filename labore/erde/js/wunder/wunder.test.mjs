import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegionen } from '../regionen/regionen.js';
import { planeWeltbaeume, createWeltbaum } from './weltbaum.js';
import { baueWeltbaum } from './weltbaum-form.js';

const R = 100000;
const reg = createRegionen({ seed: 7 });

test('ohne regionen: Weltbaum tut nichts', () => {
  const m = createWeltbaum({ regionen: null }); m.update(0.016); m.dispose();
});

test('Weltbäume: Meer wird ausgelassen', () => {
  assert.equal(planeWeltbaeume(reg, () => -50).length, 0);
  assert.equal(planeWeltbaeume(reg, () => 120).length, 3);
});

test('Baumform: lebend hat Krone, tot nicht; deterministisch', () => {
  const l = baueWeltbaum({ seed: 5, lebt: true }), t = baueWeltbaum({ seed: 5, lebt: false });
  assert.ok(l.laub.pos.length > 0 && t.laub.pos.length === 0);
  assert.ok(l.hoehe > 600);
  assert.deepEqual(l.holz.pos, baueWeltbaum({ seed: 5, lebt: true }).holz.pos);
  assert.ok(l.breite >= l.hoehe, 'Krone mindestens so breit wie hoch');
  const tris = (b) => (b.holz.pos.length + b.laub.pos.length) / 9;
  assert.ok(tris(l) <= 6000 && tris(t) <= 6000, `Dreiecke: ${tris(l)} / ${tris(t)}`);
});
