import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegionen } from '../regionen/regionen.js';
import { planeBrocken, STUFEN, createSchwebebrocken } from './schwebebrocken.js';
import { planeWeltbaeume, createWeltbaum } from './weltbaum.js';
import { baueWeltbaum } from './weltbaum-form.js';

const R = 100000;
const reg = createRegionen({ seed: 7 });
const schwebe = reg.zellen.find((z) => z.typ === 'schwebeland');

test('ohne regionen: beide Wunder tun nichts', () => {
  const w = { regionen: null };
  for (const m of [createWeltbaum(w), createSchwebebrocken(w)]) { m.update(0.016); m.dispose(); }
});

test('Brocken: deterministisch, nur im Schwebeland, Höhe über Boden', () => {
  const c = schwebe.mitte.map((v) => v * (R + 10));
  const aus = { id: 0, typ: '', w: new Float32Array(8), kern: 0 };
  const idx = ['gewoehnlich', 'riesenberge', 'kraterland', 'urwald', 'wasserwelt', 'schwebeland'].indexOf('schwebeland');
  const wf = (d) => { reg.am(d[0], d[1], d[2], aus); return aus.w[idx]; };
  const a = planeBrocken(STUFEN[0], c, R, 7, wf, () => 50), b = planeBrocken(STUFEN[0], c, R, 7, wf, () => 50);
  assert.ok(a.length > 5, 'im Schwebeland gibt es Brocken');
  assert.deepEqual(a, b);
  for (const k of a) { assert.ok(k.hoch >= 80 && k.hoch <= 400); assert.ok(Math.hypot(k.x, k.y, k.z) > R + 100); }
  const fern = planeBrocken(STUFEN[0], [R + 10, 0, 0].map((v, i) => (i ? 0 : v)), R, 7, () => 0, () => 0);
  assert.equal(fern.length, 0);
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
