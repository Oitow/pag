import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSteinwaechter, REICH } from './steinwaechter.js';

const messe = (r, name, t) => {
  r.pose(name, t); r.gruppe.updateMatrixWorld(true);
  return { box: new THREE.Box3().setFromObject(r.gruppe), brust: r.brust.getWorldPosition(new THREE.Vector3()), faust: r.faust[1].getWorldPosition(new THREE.Vector3()) };
};

test('steinwaechter: Budget und Größe (≤ 12 Draw-Calls, ≤ 15 000 Dreiecke, ~11 m)', () => {
  const r = createSteinwaechter({ seed: 3 });
  assert.ok(r.drawCalls <= 12, 'Draw-Calls ' + r.drawCalls);
  assert.ok(r.dreiecke <= 15000, 'Dreiecke ' + r.dreiecke);
  const { box } = messe(r, 'stehen');
  assert.ok(box.max.y > 10.5 && box.max.y < 12, 'Höhe ' + box.max.y);
  assert.ok(Math.abs(box.min.y) < 0.3, 'steht auf dem Boden');
  r.dispose();
});

test('steinwaechter: knien – Brust-Rune ~2,5 m erreichbar; Schlag trifft REICH vor ihm am Boden', () => {
  const r = createSteinwaechter({ seed: 3 });
  const k = messe(r, 'knien', 1);
  assert.ok(k.brust.y > 1.8 && k.brust.y < 3.0, 'Brust ' + k.brust.y);
  const s = messe(r, 'schlag', 1);
  assert.ok(Math.abs(s.faust.z - REICH) < 0.6 && s.faust.y < 1.6, `Faust z ${s.faust.z} y ${s.faust.y}`);
  r.dispose();
});

test('steinwaechter: zerfall deterministisch, große und kleine Blöcke', () => {
  const a = createSteinwaechter({ seed: 5 }).zerfall(), b = createSteinwaechter({ seed: 5 }).zerfall(), c = createSteinwaechter({ seed: 6 }).zerfall();
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.ok(a.some((x) => x.gross) && a.some((x) => !x.gross));
});
