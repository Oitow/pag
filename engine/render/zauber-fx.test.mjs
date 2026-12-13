import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { rng } from '../core/rng.js';
import { createPartikelPool } from './zauber-fx-pool.js';
import { blitzBahn } from './zauber-fx-effekte.js';
import { createZauberFx } from './zauber-fx.js';

test('Pool: Partikel laufen ab, Obergrenze hart', () => {
  const p = createPartikelPool(5);
  for (let i = 0; i < 9; i++) p.emit({ pos: [0, 0, 0], leben: 0.2 });
  assert.equal(p.anzahl, 5);
  p.update(0.1); assert.equal(p.anzahl, 5);
  p.update(0.15); assert.equal(p.anzahl, 0);
});

test('Blitzbahn: Endpunkte bleiben, deterministisch', () => {
  const a = [0, 0, 0], b = [6, 2, 0];
  const x = blitzBahn(a, b, rng(4)), y = blitzBahn(a, b, rng(4));
  assert.equal(x.length, 17);
  assert.deepEqual(x[0], a); assert.deepEqual(x[16], b);
  assert.deepEqual(x, y);
});

function lauf(name, seed, max = 2000) {
  const fx = createZauberFx({ szene: new THREE.Scene(), max, seed });
  fx.starte(name, { von: { x: 0, y: 1, z: 0 }, nach: { x: 8, y: 0, z: 0 }, einschlag: true });
  let spitze = 0, s = 0;
  for (let i = 0; i < 60 * 8; i++) { fx.update(1 / 60); spitze = Math.max(spitze, fx.aktiv); if (i === 30) s = fx.aktiv; }
  const ende = fx.aktiv; fx.dispose();
  return { spitze, s, ende };
}

test('alle Effekte: laufen ab, bleiben unter der Obergrenze, deterministisch', () => {
  for (const n of ['feuerball', 'einschlag', 'eisnova', 'kettenblitz', 'heilung', 'meteor']) {
    const a = lauf(n, 3, 500), b = lauf(n, 3, 500);
    assert.deepEqual(a, b, n);
    assert.ok(a.s > 0, n + ' sichtbar');
    assert.ok(a.spitze <= 500 + 3, n + ' Obergrenze');   // + laufende Effekte
    assert.equal(a.ende, 0, n + ' räumt auf');
  }
});

test('Unbekannter Effekt wird abgelehnt', () => {
  const fx = createZauberFx({ szene: new THREE.Scene() });
  assert.equal(fx.starte('gibtsnicht'), false);
});
