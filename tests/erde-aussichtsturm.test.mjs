import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAussichtsturm, TURM_HOEHE } from '../labore/erde/js/aussichtsturm.js';
import { waehleKacheln } from '../labore/erde/js/planet-baum.js';

test('Der Turmspawn steht auf dem Deck, die Brüstung trägt nur von oben', () => {
  const radius = 100_000, grund = 135, auge = 1.7;
  const oben = new THREE.Vector3(1, 2, 3).normalize();
  const turm = createAussichtsturm({ radius, richtung: oben.toArray(), grund, blick: new THREE.Vector3(0, 0, 1), seed: 7 });
  const position = turm.spawn(auge, new THREE.Vector3());
  const vorher = position.clone();
  const deck = radius + grund + TURM_HOEHE;
  assert.ok(Math.abs(position.dot(oben) - (deck + auge)) < 1e-8);
  assert.ok(Math.abs((radius + turm.aufDeck(position, auge)) * position.clone().normalize().dot(oben) - deck) < 1e-8);

  position.copy(oben).multiplyScalar(deck + auge).addScaledVector(turm.blick, 14);
  assert.ok(turm.aufDeck(position, auge, vorher) > grund);
  assert.ok(position.clone().addScaledVector(oben, -position.dot(oben)).length() < 14);
  assert.equal(turm.aufDeck(position.clone().addScaledVector(oben, -2), auge), null);
  assert.equal(turm.aufDeck(position.clone().addScaledVector(turm.blick, 5), auge, vorher), null);
  turm.dispose();
});

test('Eine kurze Sichtweite hält die Kacheln um den Turm und spart Kacheln in der Ferne', () => {
  const radius = 100_000;
  const optionen = { R: radius, maxStufe: 13, hBoden: 100 };
  const position = [radius + 380, 0, 0];
  const normal = waehleKacheln(position, optionen).filter(kachel => !kachel.verdeckt);
  const kurz = waehleKacheln(position, { ...optionen, sichtweite: 4_000 }).filter(kachel => !kachel.verdeckt);
  assert.ok(kurz.length < normal.length);
  const naechste = kacheln => kacheln.reduce((a, b) => a.dist < b.dist ? a : b);
  assert.equal(naechste(kurz).key, naechste(normal).key);
});
