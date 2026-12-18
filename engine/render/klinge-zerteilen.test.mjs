import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { zerteileGeometrie, zerteileMesh } from './klinge-zerteilen.js';

test('Zylinder schräg zerteilt: zwei Hälften, beide mit geschlossenem Deckel', () => {
  const geo = new THREE.CylinderGeometry(0.2, 0.2, 1, 10);
  const { vorne, hinten } = zerteileGeometrie(geo, { punkt: { x: 0, y: 0.1, z: 0 }, normale: new THREE.Vector3(0.3, 1, 0).normalize() });
  assert.ok(vorne && hinten);
  for (const h of [vorne, hinten]) {
    const deckel = h.groups.find((gr) => gr.materialIndex === 3);
    assert.ok(deckel && deckel.count >= 3 * 10, 'Deckel (Index nach Mantel/oben/unten) hat einen Fächer über alle Kanten');
    assert.equal(h.attributes.position.count, h.attributes.normal.count);
  }
  assert.ok(vorne.boundingBox.max.y > 0.45 && vorne.boundingBox.min.y > -0.1, 'vorne = obere Hälfte');
  assert.ok(hinten.boundingBox.min.y < -0.45 && hinten.boundingBox.max.y < 0.25, 'hinten = untere Hälfte');
});

test('Ebene neben dem Mesh: kein Zerteilen; Mesh-Hälften behalten die Welt-Lage', () => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  mesh.position.set(5, 1, 0);
  assert.equal(zerteileMesh(mesh, { punkt: { x: 0, y: 1, z: 0 }, normale: { x: 1, y: 0, z: 0 } }), null);
  const teile = zerteileMesh(mesh, { punkt: { x: 5.2, y: 1, z: 0 }, normale: { x: 1, y: 0, z: 0 } });
  assert.equal(teile.length, 2);
  assert.ok(Math.abs(teile[0].position.x - 5.35) < 1e-4 && Math.abs(teile[1].position.x - 4.85) < 1e-4);
});
