import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RASTER, createWand, createBoden, createDach, createTreppe, createStuetze, createGelaender, createFundament } from './modul-teile.js';

const stile = ['holz', 'fachwerk', 'stein'];
const fab = [
  createWand, o => createWand({ ...o, oeffnung: 'tuer' }), o => createWand({ ...o, oeffnung: 'fenster' }),
  createBoden, ...['sattel','pult','zelt'].map(form => o => createDach({ ...o, form })),
  createTreppe, createStuetze, createGelaender, createFundament,
];

test('alle Teile, Baustile und Varianten bleiben im Grafikbudget und haben plausible Maße', () => {
  for (const f of fab) for (const stil of stile) for (let variante = 0; variante < 5; variante++) {
    const a = f({ stil, variante, seed: 72 }), m = a.masse, bb = a.geometrie.boundingBox;
    assert.ok(a.dreiecke > 0 && a.dreiecke <= 300, `${a.name} ${stil} ${a.dreiecke}`);
    assert.ok(m.breite > 0 && m.breite <= 4 && m.tiefe > 0 && m.tiefe <= 4 && m.hoehe > 0 && m.hoehe <= RASTER * 1.2);
    assert.ok(bb.min.y > -0.1 && bb.min.y < 0.13);
    for (const c of a.kollision) assert.ok(c.bx > 0 && c.bz > 0 && c.hoehe > 0);
    for (const n of ['position','normal','color']) assert.ok(a.geometrie.attributes[n].array.every(Number.isFinite));
    a.dispose();
  }
});

test('alle Tür- und Fensteröffnungen sind geometrisch und in der Kollision frei', () => {
  const mater = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  for (const stil of stile) for (const oeffnung of ['tuer','fenster']) for (const variante of [0,1,2,3,4]) {
    const bauteil = createWand({ stil, oeffnung, variante });
    const m = new THREE.Mesh(bauteil.geometrie, mater);
    const a = oeffnung === 'tuer' ? bauteil.anker.tuer : bauteil.anker.fenster[0];
    assert.equal(a.z, 0.15);
    assert.equal(a.breite, oeffnung === 'tuer' ? 1.1 : 1);
    assert.equal(a.hoehe, oeffnung === 'tuer' ? 2.2 : 1);
    for (const x of [-a.breite / 2 + 0.001, 0, a.breite / 2 - 0.001]) for (const y of [a.y + 0.001, a.y + a.hoehe / 2, a.y + a.hoehe - 0.001]) {
      const r = new THREE.Raycaster(new THREE.Vector3(x, y, 2), new THREE.Vector3(0, 0, -1), 0, 4);
      assert.equal(r.intersectObject(m).length, 0, `${stil} ${oeffnung} ${x} ${y}`);
      assert.ok(!bauteil.kollision.some(c => Math.abs(x - c.x) < c.bx && y > c.y0 && y < c.y0 + c.hoehe));
    }
    assert.ok(bauteil.kollision.some(c => Math.abs(1.2 - c.x) < c.bx && 1.5 > c.y0 && 1.5 < c.y0 + c.hoehe));
    bauteil.dispose();
  }
  mater.dispose();
});

test('Treppen steigen in begehbaren Stufen von höchstens 20 cm auf das nächste Rastergeschoss', () => {
  for (const stil of stile) {
    const a = createTreppe({ stil });
    let y = 0;
    for (const c of a.kollision) {
      const oben = c.y0 + c.hoehe;
      assert.ok(c.begehbar && c.bx * 2 >= 1 && oben > y && oben - y <= 0.2);
      y = oben;
    }
    assert.equal(y, RASTER); assert.equal(a.anker.austritt.y, RASTER);
    a.dispose();
  }
});

test('Seed und Variante sind reproduzierbar; 2–4 Bruchstücke ergeben das Original', () => {
  for (const f of fab) {
    const a = f({ seed: 9, variante: 2 }), b = f({ seed: 9, variante: 2 }), c = f({ seed: 9, variante: 4 });
    assert.deepEqual(a.kollision, b.kollision);
    assert.deepEqual(a.geometrie.attributes.color.array, b.geometrie.attributes.color.array);
    assert.notDeepEqual(a.geometrie.attributes.color.array, c.geometrie.attributes.color.array);
    assert.ok(a.bruchstuecke.length >= 2 && a.bruchstuecke.length <= 4);
    for (const name of ['position', 'color']) {
      assert.deepEqual(Array.from(a.geometrie.attributes[name].array), a.bruchstuecke.flatMap(g => Array.from(g.attributes[name].array)));
    }
    a.dispose(); b.dispose(); c.dispose();
  }
});
