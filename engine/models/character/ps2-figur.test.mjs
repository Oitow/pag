import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPs2Figur, PS2_OUTFIT_NAMEN } from './ps2-figur.js';
import { PS2_ANIMATIONEN } from './ps2-figur-anim.js';
import { KNOCHEN } from './character-rig.js';
import { createAnimator } from './character-animator.js';

const figuren = Object.fromEntries(PS2_OUTFIT_NAMEN.map((o) => [o, createPs2Figur({ seed: 5, outfit: o })]));

test('Dreiecksbudget: jedes Outfit ein Netz mit ≤ 3.000 Dreiecken', () => {
  for (const [o, f] of Object.entries(figuren)) {
    assert.ok(f.dreiecke <= 3000, `${o}: ${f.dreiecke} Dreiecke`);
    assert.ok(f.dreiecke > 800, `${o}: verdächtig wenig (${f.dreiecke})`);
    let netze = 0;
    f.gruppe.traverse((x) => { if (x.isMesh) netze++; });
    assert.equal(netze, 1, `${o}: genau ein Draw-Call`);
  }
});

test('Determinismus: gleicher Seed → gleiche Geometrie und Textur, anderer Seed → andere Textur', () => {
  const a = createPs2Figur({ seed: 11, outfit: 'wanderer' }), b = createPs2Figur({ seed: 11, outfit: 'wanderer' }), c = createPs2Figur({ seed: 12, outfit: 'wanderer' });
  assert.deepEqual(a.mesh.geometry.attributes.position.array, b.mesh.geometry.attributes.position.array);
  assert.deepEqual(a.textur.image.data, b.textur.image.data);
  assert.notDeepEqual(a.textur.image.data, c.textur.image.data);
  for (const f of [a, b, c]) f.dispose();
});

test('Gewichte: je Ecke Summe 1, nur gültige Knochen, UV im Atlas', () => {
  for (const [o, f] of Object.entries(figuren)) {
    const g = f.mesh.geometry, w = g.attributes.skinWeight.array, idx = g.attributes.skinIndex.array, uv = g.attributes.uv.array;
    for (let i = 0; i < w.length; i += 4) {
      const s = w[i] + w[i + 1] + w[i + 2] + w[i + 3];
      assert.ok(Math.abs(s - 1) < 1e-5, `${o}: Ecke ${i / 4} Summe ${s}`);
      for (let k = 0; k < 4; k++) assert.ok(idx[i + k] < KNOCHEN.length);
    }
    for (const x of uv) assert.ok(x >= 0 && x <= 1, `${o}: UV ${x}`);
  }
});

test('Knochen stabil (Namen wie character-rig) – Engine-Animator läuft auf der Figur', () => {
  for (const f of Object.values(figuren)) {
    assert.deepEqual(f.skelett.bones.map((b) => b.name), KNOCHEN);
    assert.ok(f.sockel.handR && f.sockel.kopf);
  }
  const f = figuren.wanderer, anim = createAnimator(f, { seed: 1 });
  for (let i = 0; i < 30; i++) anim.update(1 / 30, { tempo: 1.4 });
  assert.ok(Number.isFinite(f.knochen.huefteL.rotation.x) && f.knochen.huefteL.rotation.x !== 0);
});

test('Animationen: Füße sinken nicht in den Boden, Werte endlich', () => {
  const f = figuren.jaeger, p = new THREE.Vector3();
  f.gruppe.updateMatrixWorld(true);
  const ruhe = f.knochen.fussL.getWorldPosition(p).y;
  for (const name of PS2_ANIMATIONEN) for (let t = 0; t < 3; t += 0.13) {
    f.animiere(name, t);
    f.gruppe.updateMatrixWorld(true);
    const l = f.knochen.fussL.getWorldPosition(p).y, r = f.knochen.fussR.getWorldPosition(p).y, tief = Math.min(l, r);
    assert.ok(Number.isFinite(tief), `${name} t=${t}`);
    assert.ok(tief > ruhe - 0.03, `${name} t=${t.toFixed(2)}: Fuß ${tief.toFixed(3)} < Ruhe ${ruhe.toFixed(3)}`);
  }
});
