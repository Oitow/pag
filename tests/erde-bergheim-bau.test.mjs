import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBauen } from '../labore/erde/js/bauen.js';
import { createStollen } from '../labore/erde/js/stollen.js';
import { verbindeGelaende, verbindeStollen } from '../labore/erde/js/gelaende-arten.js';

function kammer(t, r) {
  const element = () => ({ append() {}, appendChild() {}, addEventListener() {}, remove() {}, classList: { toggle() {} }, style: {} });
  globalThis.document = { createElement: element, head: element(), body: element() };
  globalThis.location = { search: '' };
  const R = 100000, planet = { radius: R, probe: () => ({ h: 20 }) };
  const stollen = createStollen({ THREE, planet, gruppe: new THREE.Group() });
  const journal = verbindeGelaende({ eingriffe: {}, feld: {} });
  verbindeStollen(journal, stollen);
  stollen.eingriff({ a: [0, R + 1.05, -2], b: [0, R + 1.05, 7], r });
  let starten, kosten = 0;
  const welt = { THREE, anker: new THREE.Group(), seed: 1337, R, dienste: {}, journal, stollen,
    cam: new THREE.Vector3(0, R + 1.7, 0), oben: new THREE.Vector3(0,1,0),
    blick: new THREE.Vector3(0,0,1), vorn: new THREE.Vector3(0,0,1),
    spieler: () => ({ gehen: true }), knopf: (_, __, fn) => { starten = fn; return element(); },
    ebne: () => assert.fail('Kein Planieren am Gipfel'), bodenHoehe: () => 20,
    inventar: { gib() {}, zaehle: () => 100, nimm: (_, n) => { kosten += n; } }, melde() {}, speichern() {} };
  const bau = createBauen(welt);
  t.after(() => { bau.dispose(); delete globalThis.document; delete globalThis.location; });
  starten();
  return { bau, welt, kosten: () => kosten };
}

test('Fundament auf Kammerboden statt Gipfel, auch nach erneutem Laden', t => {
  const { bau, welt, kosten } = kammer(t, 2.6);
  assert.equal(bau.aktion('bauen').ok, true);
  assert.equal(kosten(), 6);
  const stollen = createStollen({ THREE, planet: { radius: welt.R, probe: () => ({ h: 20 }) }, gruppe: new THREE.Group() });
  const journal = verbindeGelaende({ eingriffe: {}, feld: {} });
  journal.import(JSON.parse(JSON.stringify(welt.journal.export())));
  verbindeStollen(journal, stollen);
  welt.stollen = stollen;
  bau.lade(JSON.parse(JSON.stringify(bau.zustand())));
  const pl = bau.info.plaetze[0];
  assert.ok(Math.abs(pl.C[1] - welt.R) < 0.02);
  assert.ok(Math.abs(pl.teile[0].boden) < 0.02);
  assert.equal(pl.stehen, 1);
  assert.ok(Math.abs(welt.dienste.bau.bodenUnter(new THREE.Vector3(0,welt.R + 1.7,2)) - 0.12) < 0.02);
});

test('In zu enger Galerie weder Fundament noch Materialverlust', t => {
  const { bau, kosten } = kammer(t, 1.15);
  assert.equal(bau.aktion('bauen').ok, false);
  assert.equal(kosten(), 0);
  assert.equal(bau.info.plaetze.length, 0);
});
