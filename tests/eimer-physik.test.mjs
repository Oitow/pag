import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEimerPhysik, RADIUS, HOEHE, KAPAZITAET } from '../labore/erde/js/eimer-physik.js';

function bewege(eimer, sekunden, vx = 0, vz = 0, fps = 60) {
  for (let i = 0; i < fps * sekunden; i++) eimer.update(1 / fps, { vx, vz });
}

test('Schöpfen, Trinken und Umfüllen ändern den Pegel, zählen aber nicht als Überlauf', () => {
  const e = createEimerPhysik();
  assert.equal(e.aendereLiter(12), KAPAZITAET);
  bewege(e, 6);
  assert.equal(e.pegel(RADIUS, 0), HOEHE);
  assert.equal(e.aendereLiter(-0.5), -0.5);
  assert.equal(e.aendereLiter(-8), -(KAPAZITAET - 0.5));
  bewege(e, 1, 4);
  assert.equal(e.pegel(-RADIUS, 0), 0);
  assert.equal(e.verlust, 0);
  e.dispose();
  assert.equal(e.aendereLiter(2), 0);
});

test('Beim Anlaufen schwappt Wasser zurück, nach der Kurve trägt es die alte Richtung weiter', () => {
  let abfluss = 0, erster;
  const e = createEimerPhysik({ onWasser(w) { abfluss += w.liter; erster ??= w; } });
  e.neustart(8);
  bewege(e, 2, 1.5);
  assert.ok(erster.x < 0 && erster.vx < 0);
  const vorKurve = e.liter;
  erster = null;
  bewege(e, 2, 0, 1.5);
  assert.ok(erster.x > 0 && erster.z < 0);
  assert.ok(e.liter < vorKurve);
  e.aendereLiter(-0.25);
  bewege(e, 8);
  assert.ok(Math.abs(e.verlust - abfluss) < 1e-9);
  assert.ok(Math.abs(e.liter + abfluss + 0.25 - 8) < 1e-9);
  assert.equal(e.pegel(RADIUS, 0), e.pegel(-RADIUS, 0));
  e.neustart(4);
  assert.equal(e.verlust, 0);
  assert.equal(e.pegel(), HOEHE / 2);
});

test('Auf gleicher Strecke spart behutsames Tragen Wasser, auch bei niedriger Bildrate', () => {
  function strecke(tempo, fps) {
    const e = createEimerPhysik();
    e.neustart(8);
    bewege(e, 12 / tempo, tempo, 0, fps);
    bewege(e, 12 / tempo, 0, tempo, fps);
    bewege(e, 2, 0, 0, fps);
    return e.liter;
  }
  const behutsam = strecke(1.5, 60), eilig = strecke(4, 60);
  assert.ok(behutsam > 7 && behutsam < 8);
  assert.ok(eilig > 0 && eilig < behutsam - 1);
  for (const fps of [15, 30, 90, 144]) {
    assert.equal(strecke(1.5, fps), behutsam);
    assert.equal(strecke(4, fps), eilig);
  }
});
