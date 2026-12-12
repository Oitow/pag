import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBauen } from '../labore/erde/js/bauen.js';
import { createGelaendeJournal } from '../engine/world/gelaende-journal.js';

function aufbau(t) {
  const element = () => ({ append() {}, appendChild() {}, addEventListener() {}, remove() {}, classList: { toggle() {} }, style: {} });
  globalThis.document = { createElement: element, head: element(), body: element() };
  globalThis.location = { search: '' };
  const welt = { THREE, anker: new THREE.Group(), seed: 1337, R: 10000, dienste: {}, journal: createGelaendeJournal(),
    cam: new THREE.Vector3(0, 10001, 0), spieler: () => ({}), knopf: element, bodenHoehe: () => 0,
    inventar: { gib() {} }, melde() {}, speichern() {} };
  const bau = createBauen(welt);
  t.after(() => { bau.dispose(); delete globalThis.document; delete globalThis.location; });
  bau.lade({ plaetze: [{ C: [0, welt.R, 0], U: [0, 1, 0], N: [0, 0, 1],
    teile: [{ id: 8, art: 'lagerfeuer', x: 0, y: 0, z: 0, rot: 0 }] }] });
  return { welt, bau };
}

test('Bauplatz einmalig laden, letzte Feuerstelle vollständig abreißen', (t) => {
  const { welt, bau } = aufbau(t);
  const stand = bau.zustand();
  assert.equal(stand.id, 9);
  bau.lade(stand);
  stand.plaetze[0].teile[0].x = 20;
  bau.update(0.01);
  const licht = welt.anker.children.find((o) => o.isPointLight);
  assert.ok(licht.intensity > 0);
  assert.equal(welt.dienste.bau.waermeBei(welt.cam), 25);
  bau.reisseAb(8);
  bau.update(0.01);
  assert.equal(licht.intensity, 0);
  assert.equal(welt.dienste.bau.waermeBei(welt.cam), 0);
  assert.equal(bau.info.plaetze.length, 0);
});

test('Speichern direkt nach dem Untergraben verhindert den Einsturz nicht', (t) => {
  const { welt, bau } = aufbau(t);
  welt.bodenHoehe = () => -4;
  welt.journal.merke('mulde', { d: [0, 1, 0], r: 5, dh: -4 });
  bau.lade(JSON.parse(JSON.stringify(bau.zustand())));
  bau.update(0.01);
  assert.equal(bau.info.plaetze.length, 0);
  assert.equal(bau.info.fallend, 1);
});

test('Auch beim Ortswechsel leuchten die drei nächsten Feuer in stabiler Reihenfolge', (t) => {
  const { welt, bau } = aufbau(t);
  const stand = bau.zustand(), pl = stand.plaetze[0];
  pl.teile = [12, 4, -4, 8, 0].map((x, id) => ({ ...pl.teile[0], x, id: id + 1 }));
  bau.lade(stand);
  const lichter = () => welt.anker.children.filter((o) => o.isPointLight).map((o) => o.position.x);
  bau.update(0.01);
  assert.deepEqual(lichter(), [0, 4, -4]);
  welt.cam.x = 11;
  bau.update(0.01);
  assert.deepEqual(lichter(), [12, 8, 4]);
});
