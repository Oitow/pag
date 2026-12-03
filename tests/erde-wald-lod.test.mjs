import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createNatur } from '../labore/erde/js/natur.js';
import { STREU_ARTEN } from '../labore/erde/js/natur-streu.js';
import { waldDeckung, waldStufe } from '../labore/erde/js/wald-lod.js';

test('Baum-LOD berücksichtigt Größe und hält die Stufe beim Pendeln an der Grenze', () => {
  const grenzen = [13, 26, 53];
  const stufe = (abstand, hoehe, bisher, detail = 1) => waldStufe(abstand, hoehe, 0.5, grenzen, bisher, detail);
  assert.equal(stufe(15, 18, -1), 1);
  assert.equal(stufe(15, 32, -1), 0);
  assert.equal(stufe(14, 18, 0), 0);
  assert.equal(stufe(12, 18, 1), 1);
  assert.equal(stufe(10, 18, 1), 0);
  assert.equal(stufe(12, 18, -1, 0.8), 1);
  assert.equal(stufe(300, 75, 0), 3);
});

test('Waldbestände wechseln zwischen Lichtung und Baumgruppe', () => {
  const deckung = Array.from({ length: 60 }, (_, i) => waldDeckung(i * 4, 100000, 20));
  assert.ok(Math.min(...deckung) < 0.18);
  assert.ok(Math.max(...deckung) > 0.65);
  assert.ok(Math.abs(waldDeckung(80, 100000, 20) - waldDeckung(80.1, 100000, 20)) < 0.02);
});

test('Lichtungen sparen Instanzen und erhalten gespeicherte IDs sowie Landmarken', () => {
  const scene = new THREE.Scene(), cam = new THREE.Vector3(0, 100001.7, 0);
  const anzahl = 45, markePos = anzahl - 1;
  const kachel = {
    key: 'wald', mitte: [0, 100000, 0], anzahl, markePos,
    daten: new Float32Array(Array.from({ length: anzahl }, (_, i) => [
      STREU_ARTEN.indexOf('birke'), i * 0.4, 0, -4, 1, 0, 1, 1, 1, 0,
    ]).flat()),
  };
  let entfernt;
  const natur = createNatur(scene, { kleinerAtlas: true, istWeg: (key, i) => key + '#' + i === entfernt });
  try {
    const ids = () => natur.alleIm(cam, 59).map(o => o.id);
    natur.update(cam, [kachel], 1, true, 1.7);
    const vorher = ids();
    assert.ok(vorher.length > 1 && vorher.length < anzahl);
    assert.ok(vorher.includes('wald#-1'));
    assert.equal(natur.info.anzahl, vorher.length);

    entfernt = vorher.find(id => id !== 'wald#-1');
    cam.x += 8;
    natur.neu();
    natur.update(cam, [kachel], 2, true, 1.7);
    assert.deepEqual(ids(), vorher.filter(id => id !== entfernt));
    assert.equal(natur.info.anzahl, vorher.length - 1);
  } finally { natur.dispose(); }
});
