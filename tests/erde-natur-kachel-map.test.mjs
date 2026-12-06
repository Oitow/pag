import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { createNatur } from '../labore/erde/js/natur.js';
import { STREU_ARTEN, STRIDE } from '../labore/erde/js/natur-streu.js';

function zustand(scene, natur) {
  const hash = createHash('sha256');
  for (const mesh of scene.children[0].children) {
    if (!mesh.visible) continue;
    for (const a of [mesh.instanceMatrix, mesh.instanceColor, mesh.geometry.attributes.ueberZone]) {
      if (a) hash.update(Buffer.from(a.array.buffer, a.array.byteOffset, mesh.count * a.itemSize * a.array.BYTES_PER_ELEMENT));
    }
  }
  return { info: natur.info, kolli: natur.naheHindernisse(), puffer: hash.digest('hex') };
}

test('Streukachel-Map und bisheriges Array liefern gleiche Baum-LOD und Kollision', () => {
  const szeneA = new THREE.Scene(), szeneB = new THREE.Scene();
  const a = createNatur(szeneA), b = createNatur(szeneB);
  const kacheln = new Map(), arten = ['fichte', 'birke', 'eiche'].map(art => STREU_ARTEN.indexOf(art));
  for (let t = 0; t < 63; t++) {
    const mitte = [(t % 9 - 4) * 24, 100000, (Math.floor(t / 9) - 2) * 24];
    const daten = new Float64Array(10 * STRIDE), key = String(t);
    for (let i = 0; i < 10; i++) daten.set([arten[i % 3], (i * 3) % 23 - 11, 0, (i * 5) % 21 - 10, 0.9 + i * 0.035, i * 0.15, 1, 1, 1, 0], i * STRIDE);
    kacheln.set(key, { key, mitte, daten, anzahl: 10 });
  }
  try {
    for (const [zeit, x, blickX] of [[0, 0, 0], [1, 10, 1], [2, 10, -1]]) {
      const kamera = new THREE.Vector3(x, 100001, 0), blick = { dir: new THREE.Vector3(blickX, 0, 1).normalize(), cos: 0.35, projektion: 450, waldBudget: 300000 };
      a.update(kamera, [...kacheln.values()], zeit, true, 0, blick);
      b.update(kamera, kacheln, zeit, true, 0, blick);
      assert.ok(a.info.anzahl > 0);
      assert.ok(a.naheHindernisse().length > 0);
      assert.deepEqual(zustand(szeneA, a), zustand(szeneB, b));
    }
  } finally { a.dispose(); b.dispose(); }
});
