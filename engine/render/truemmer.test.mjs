import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTruemmer } from './truemmer.js';

const box = (x = 0, y = 5, z = 0) => new THREE.BoxGeometry(1, 0.4, 1).translate(x, y, z);
const neu = (max) => createTruemmer({ szene: new THREE.Scene(), material: new THREE.MeshBasicMaterial(), max });

test('truemmer: fällt auf den Boden und friert dort ein', () => {
  const t = neu(40), [m] = t.fuege([box()], { von: new THREE.Vector3(0, 5, 0.1), kraft: 2 });
  for (let i = 0; i < 60 * 40 && t.aktiv; i++) t.update(1 / 60);
  assert.equal(t.aktiv, 0);
  assert.ok(m.position.y >= 0.1 && m.position.y < 0.5);
});

test('truemmer: Obergrenze – nie mehr als max aktiv, Ältere liegen am Boden', () => {
  const t = neu(5), alt = t.fuege([box(), box(1), box(2)])[0];
  t.fuege(Array.from({ length: 10 }, (_, i) => box(i * 0.3)));
  assert.ok(t.aktiv <= 5);
  assert.ok(alt.position.y < 0.5);
});

test('truemmer: gleiche Eingabe = gleiche Lage (deterministisch)', () => {
  const lauf = () => { const t = neu(40), m = t.fuege([box(1, 4, 2), box(0, 6, 0)], { von: new THREE.Vector3(0, 3, 0), kraft: 5 }); for (let i = 0; i < 100; i++) t.update(1 / 60); return m.map(x => x.position.toArray()); };
  assert.deepEqual(lauf(), lauf());
});
