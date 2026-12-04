import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTalflug } from '../labore/erde/js/talflug.js';
import { createTalzauber } from '../labore/erde/js/talzauber.js';
import { createEingriffe } from '../labore/erde/js/eingriffe.js';

const radius = 100_000;
function testplanet(wasser = 0) {
  const eingriffe = createEingriffe({ radius });
  return {
    radius, eingriffe, feld: { version: 0 },
    probe: (x, y, z) => ({ h: 60 + eingriffe.delta(x, y, z), wasser }),
  };
}

test('Talflug folgt der Kugel, hält an und richtet den Blick auf den Boden der Feuerprobe', () => {
  const planet = testplanet(), cam = new THREE.Vector3(), vorn = new THREE.Vector3();
  let nick = 0;
  const route = createTalflug({
    planet, start: new THREE.Vector3(0, 1, 0), abfluss: new THREE.Vector3(0, 1, 0.01).normalize(),
    cam, vorn, setzeFlug() {}, setzeNeigung(wert) { nick = wert; },
  });
  route.start();
  const start = cam.clone();
  for (let i = 0; i < 80; i++) route.update(0.1);
  assert.ok(start.distanceTo(cam) > 250);
  const pause = cam.clone();
  route.pause();
  route.update(2);
  assert.deepEqual(cam, pause);
  route.weiter();
  for (let i = 0; i < 350; i++) route.update(0.1);
  assert.equal(route.fertig, true);
  assert.equal(route.aktiv, false);
  assert.ok(cam.length() - radius >= 105);
  assert.ok(nick < -0.3);
  assert.ok(Math.abs(vorn.dot(cam.clone().normalize())) < 1e-8);
  route.start();
  assert.ok(start.distanceTo(cam) < 1e-7);
});

function zauberprobe(planet) {
  return createTalzauber({
    planet, seed: 7, anker: new THREE.Group(),
    cam: new THREE.Vector3(0, radius + 100, -55),
    vorn: new THREE.Vector3(0, 0, 1),
    blick: new THREE.Vector3(0, -40, 55).normalize(),
    verforme: planet.eingriffe.setze,
  });
}

test('Explosion senkt das echte Kugelgelände, Meteor erst nach dem Flug', () => {
  const planet = testplanet(), zauber = zauberprobe(planet);
  assert.match(zauber.wirke('horde'), /^48 Gegner/);
  zauber.update(0.05, 480);
  assert.equal(zauber.lebend, 48);
  zauber.wirke('explosion');
  assert.equal(zauber.krater, 1);
  const erste = planet.eingriffe.liste[0];
  assert.ok(planet.probe(...erste.d).h < 59);
  zauber.wirke('meteor');
  zauber.update(0.5, 480);
  assert.equal(planet.eingriffe.anzahl, 1);
  zauber.update(0.67, 480);
  assert.equal(planet.eingriffe.anzahl, 2);
  assert.ok(planet.probe(...erste.d).h < 54);
  assert.ok(zauber.lebend < 48);
});

test('Über Wasser spawnt keine Horde und ein Einschlag gräbt keinen Krater', () => {
  const planet = testplanet(80), zauber = zauberprobe(planet);
  assert.match(zauber.wirke('horde'), /trockenem Boden/);
  zauber.wirke('explosion');
  assert.equal(planet.eingriffe.anzahl, 0);
});

test('Zauberbuch, Elementreaktionen und Bannstein laufen auf demselben Planeten', () => {
  const planet = testplanet(), zauber = zauberprobe(planet);
  const tick = (sekunden) => { for (let i = 0; i < sekunden * 20; i++) zauber.update(0.05, 480); };
  assert.match(zauber.wirke('bannstein'), /fünf Wellen/);
  tick(0.1);
  assert.match(zauber.belagerung, /Welle 1\/5/);
  assert.ok(zauber.lebend > 0);
  for (const art of ['wasserguss', 'blitz', 'eiszeit', 'singular', 'funken', 'splitter', 'stein', 'sog', 'arkan', 'riss', 'hurrikan']) {
    assert.ok(zauber.wirke(art));
    tick(2);
  }
  zauber.wirke('schauer');
  tick(4);
  assert.equal(zauber.krater, 6);
});
