import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGrasTeppich } from '../labore/erde/js/gras-teppich.js';

function probe() {
  const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(65, 0.55);
  const ort = new THREE.Vector3(0, 100000, 0), aufnahmen = [];
  let ziel = null;
  const renderer = {
    shadowMap: { autoUpdate: true, needsUpdate: true },
    getRenderTarget: () => ziel, setRenderTarget: z => { ziel = z; },
    getClearColor: () => {}, getClearAlpha: () => 1, setClearColor() {}, clear() {},
    render: () => aufnahmen.push(ziel),
  };
  const gras = createGrasTeppich({ renderer, scene, camera: kamera, waldboden: true });
  const bild = (an = true) => gras.update(0.016, ort, { an });
  return { gras, bild, aufnahmen, renderer, scene, kamera };
}

test('Beide Graskarten teilen einen Durchgang und sind nach einem Stufenwechsel sofort wieder gültig', () => {
  const { gras, bild, aufnahmen, renderer, scene } = probe();
  gras.setzeStufe(2);
  bild(); bild();
  assert.equal(aufnahmen.length, 1);
  assert.equal(aufnahmen[0].textures.length, 2);
  assert.equal(renderer.getRenderTarget(), null);
  assert.equal(scene.overrideMaterial, null);
  assert.ok(renderer.shadowMap.autoUpdate && renderer.shadowMap.needsUpdate);
  let entsorgt = false;
  aufnahmen[0].addEventListener('dispose', () => { entsorgt = true; });
  gras.setzeStufe(3);
  assert.ok(entsorgt);
  bild();
  assert.equal(aufnahmen.length, 2);
  assert.notEqual(aufnahmen[1], aufnahmen[0]);
  gras.dispose();
  assert.equal(scene.children.length, 0);
});

test('Grasstatistik zählt die tatsächlich sichtbaren Halme in allen Profilen', () => {
  const { gras, bild, kamera } = probe();
  for (let stufe = 1; stufe <= 4; stufe++) {
    gras.setzeStufe(stufe);
    for (const winkel of [0, 0.84, 1.94]) {
      kamera.rotation.y = winkel;
      bild();
      const mesh = gras.gruppe.children.filter(m => m.visible);
      const n = mesh.reduce((summe,m) => summe + m.geometry.index.count / 3 * m.geometry.instanceCount, 0);
      assert.equal(gras.info.dreieckeGezeichnet, n);
      assert.ok(n > 0 && n < gras.info.dreieckeMax);
    }
    bild(false);
    assert.equal(gras.info.dreieckeGezeichnet, 0);
  }
  gras.dispose();
});
