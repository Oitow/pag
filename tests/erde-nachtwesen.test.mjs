import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoechstzahl, zielzahl, darfErscheinen, erscheinPlatz, entscheide, quellenAusFeuer, treffer, nachtTag, SPAWN_MIN, SPAWN_MAX } from '../labore/erde/js/nachtwesen-regeln.js';

test('Anzahl: Nacht 1 höchstens 1, danach steigend, Handy ≤ 4, PC ≤ 6; Wald mehr als Grasland', () => {
  assert.equal(hoechstzahl(1, false), 1);
  assert.equal(zielzahl(1, true, 3, true), 1);
  assert.equal(hoechstzahl(9, true), 4);
  assert.equal(hoechstzahl(9, false), 6);
  assert.ok(zielzahl(5, false, 3, false) > zielzahl(5, false, 5, false));
  for (let n = 1; n < 12; n++) assert.ok(zielzahl(n, true, 3, true) <= 4);
});

test('Erscheinen: nur nachts, nicht in den ersten 20 s, nur im Dunkeln und an Land', () => {
  const ok = { dunkel: 1, sekSeitLaden: 30, hell: 0, wasser: false };
  assert.ok(darfErscheinen(ok));
  assert.ok(!darfErscheinen({ ...ok, dunkel: 0.2 }));
  assert.ok(!darfErscheinen({ ...ok, sekSeitLaden: 10 }));
  assert.ok(!darfErscheinen({ ...ok, hell: 0.3 }));
  assert.ok(!darfErscheinen({ ...ok, wasser: true }));
  assert.equal(nachtTag(5, 23), 5);
  assert.equal(nachtTag(6, 2), 5);
});

test('Erscheinplatz: deterministisch per Seed, 30–60 m, anderer Platz anderer Wert', () => {
  const a = erscheinPlatz(1337, 2, 0), b = erscheinPlatz(1337, 2, 0), c = erscheinPlatz(1337, 2, 1);
  assert.deepEqual(a, b);
  assert.notEqual(a.winkel, c.winkel);
  for (let i = 0; i < 50; i++) { const p = erscheinPlatz(7, 1, i, i % 3); assert.ok(p.abstand >= SPAWN_MIN && p.abstand <= SPAWN_MAX); }
});

test('Zustände: lauern → nähern → angriff; Licht = fliehen; Morgen = vergehen; Spieler im Licht = lauern', () => {
  const l = { zustand: 'lauern', dunkel: 1, abstand: 30, hellSelbst: 0, hellSpieler: 0, stoss: false, test: false, lauerT: 0, zurueckT: 0, fliehT: 0 };
  assert.equal(entscheide(l), 'naehern');
  assert.equal(entscheide({ ...l, zustand: 'naehern', abstand: 2 }), 'angriff');
  assert.equal(entscheide({ ...l, zustand: 'naehern', hellSelbst: 0.8 }), 'fliehen');
  assert.equal(entscheide({ ...l, zustand: 'naehern', stoss: true }), 'fliehen');
  assert.equal(entscheide({ ...l, zustand: 'naehern', hellSpieler: 0.9 }), 'lauern');
  assert.equal(entscheide({ ...l, dunkel: 0.1 }), 'vergehen');
  assert.equal(entscheide({ ...l, dunkel: 0.1, test: true }), 'naehern');
  assert.equal(entscheide({ ...l, zustand: 'fliehen', fliehT: 2 }), 'fliehen');
  assert.equal(entscheide({ ...l, zustand: 'fliehen' }), 'lauern');
});

test('Handfeuer-Ersatzquellen und Treffer: Axt (2) braucht 3 Schläge bei Leben 5', () => {
  assert.equal(quellenAusFeuer({ phase: 'flamme', ort: [1, 2, 3] })[0].r, 12);
  assert.equal(quellenAusFeuer({ phase: 'glut', ort: [1, 2, 3] })[0].r, 6);
  assert.deepEqual(quellenAusFeuer({ phase: 'aus', ort: null }), []);
  let t = treffer(5, 2); assert.ok(!t.tot); t = treffer(t.leben, 2); assert.ok(!t.tot); t = treffer(t.leben, 2); assert.ok(t.tot);
});
