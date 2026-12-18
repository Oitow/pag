import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTeilePool } from './klinge-teile.js';

test('geworfenes Teil landet, kippt flach, kommt zur Ruhe; Pool hält die Höchstzahl', () => {
  const szene = new THREE.Scene();
  const pool = createTeilePool({ szene, max: 3 });
  const brett = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.3));
  brett.position.set(0, 1.5, 0);
  brett.rotation.set(0.7, 0.3, 0.5);
  szene.add(brett);
  pool.wirf(brett, { geschwindigkeit: { x: 1.5, y: 2, z: 0 }, drehung: { x: 3, y: 1, z: 6 } });
  for (let i = 0; i < 60 * 8; i++) pool.update(1 / 60);
  assert.equal(pool.ruhend, 1, 'liegt still');
  assert.ok(brett.position.y > 0.03 && brett.position.y < 0.12, `liegt auf der flachen Seite (y=${brett.position.y.toFixed(3)})`);
  assert.ok(brett.position.x > 0.3, 'ist ein Stück geflogen');
  for (let i = 0; i < 4; i++) pool.wirf(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1)));
  assert.equal(pool.anzahl, 3);
  assert.equal(brett.parent, null, 'ältestes Teil ist verschwunden');
});
