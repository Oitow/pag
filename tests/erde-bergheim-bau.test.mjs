import { zielO, zielD } from "../labore/erde/js/planet-ziel.js?v=20261210-zielen1";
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
  const welt = { THREE, planet, anker: new THREE.Group(), seed: 1337, R, dienste: {}, journal, stollen,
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

test('Über der Oberfläche zählt am Mundloch das Außenraster', t => {
  const { bau, welt } = kammer(t, 2.6);
  welt.planet.probe = () => ({ h: 0 });
  welt.bodenPunkt = (d, out) => out.copy(d).setLength(welt.R);
  welt.bodenHoehe = () => 0;
  let geebnet = 0;
  welt.ebne = () => geebnet++;
  assert.equal(bau.aktion('bauen').ok, true);
  assert.equal(geebnet, 1);
  assert.ok(!bau.zustand().plaetze[0].innen);
  let abfragen = 0;
  welt.stollen.abstand = () => { abfragen++; return Infinity; };
  assert.equal(welt.dienste.bau.bodenUnter(welt.cam), null);
  assert.equal(abfragen, 0);
});

test('Abriss erreicht keine Bauteile durch die Felswand einer Nachbarkammer', t => {
  const { bau, welt } = kammer(t, 1.4);
  const R = welt.R;
  welt.stollen.eingriff({ a: [4, R + 1.05, -2], b: [4, R + 1.05, 7], r: 1.4 });
  bau.lade({ plaetze: [{ C: [4, R, 0], U: [0,1,0], N: [0,0,1], innen: true,
    teile: [{ id: 1, art: 'wand', x: 0, y: 0, z: 0, rot: 1 }] }] });
  zielO.copy(welt.cam);
  zielD.set(1,0,0);
  assert.equal(bau.aktion('graben').ok, false);
  assert.equal(bau.info.plaetze.length, 1);
  welt.stollen.eingriff({ a: [0, R + 1.05, 0], b: [4, R + 1.05, 0], r: 1.4 });
  assert.equal(bau.aktion('graben').ok, true);
});

test('Blick vom Eingang in die Kammer planiert nicht den Berg darüber', t => {
  const { bau, welt, kosten } = kammer(t, 2.6);
  welt.planet.probe = (x, y, z) => ({ h: z * welt.R < 1 ? 0 : 20 });
  welt.bodenPunkt = (d, out) => out.copy(d).setLength(welt.R + 20);
  assert.equal(bau.aktion('bauen').ok, false);
  assert.equal(kosten(), 0);
});
