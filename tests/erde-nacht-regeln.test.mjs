import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dunkelheit, istNacht, hellAn, randPunkt, NACHT_AB } from '../labore/erde/js/nacht-regeln.js';

const sinG = (g) => Math.sin(g * Math.PI / 180);

test('Dunkelheit: Tag 0, tiefe Nacht 1, Dämmerung dazwischen und monoton', () => {
  assert.equal(dunkelheit(sinG(30)), 0);
  assert.equal(dunkelheit(sinG(-20)), 1);
  let vorher = -1;
  for (let g = 5; g >= -10; g -= 0.5) { const d = dunkelheit(sinG(g)); assert.ok(d >= vorher); vorher = d; }
  assert.ok(dunkelheit(sinG(-3)) > 0.4 && dunkelheit(sinG(-3)) < 0.8);
});

test('istNacht liest Sonne gegen Ortsnormale', () => {
  const oben = { x: 0, y: 1, z: 0 };
  assert.equal(istNacht({ zw: { sonne: { x: 0, y: 0.8, z: 0.6 } }, oben }), false);
  assert.equal(istNacht({ zw: { sonne: { x: 0, y: -0.5, z: 0.866 } }, oben }), true);
  assert.equal(istNacht({}), false);
  assert.ok(dunkelheit(-0.5) >= NACHT_AB);
});

test('hellAn: innen voll, Rand weich, außen dunkel; hellste Quelle zählt', () => {
  const q = [{ x: 0, y: 0, z: 0, r: 10 }, { x: 30, y: 0, z: 0, r: 4 }];
  assert.equal(hellAn({ x: 5, y: 0, z: 0 }, q), 1);
  const rand = hellAn({ x: 8, y: 0, z: 0 }, q);
  assert.ok(rand > 0 && rand < 1);
  assert.equal(hellAn({ x: 15, y: 0, z: 0 }, q), 0);
  assert.equal(hellAn({ x: 30.5, y: 0, z: 0 }, q), 1);
  assert.equal(hellAn({ x: 1, y: 0, z: 0 }, []), 0);
});

test('randPunkt schiebt aus allen Lichtkreisen heraus', () => {
  const q = [{ x: 0, y: 0, z: 0, r: 10 }, { x: 14, y: 0, z: 0, r: 6 }];
  const p = randPunkt({ x: 9, y: 0.5, z: 0 }, q, 1);
  assert.equal(hellAn(p, q), 0);
  const frei = randPunkt({ x: 0, y: 40, z: 0 }, q, 1);
  assert.deepEqual(frei, { x: 0, y: 40, z: 0 });
});
