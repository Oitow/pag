import test from 'node:test';
import assert from 'node:assert/strict';
import { startTagFuer, ortFuer } from '../labore/erde/js/startwahl.js';
import { createSpielzeit } from '../engine/core/zeit.js';

const ZONEN = [{ key: 'mammutwald' }, { key: 'goldwald' }, { key: 'dschungel' }];

test('Starttag liegt in der gewählten Jahreszeit der Spieluhr', () => {
  for (const [name, index] of [['fruehling', 0], ['sommer', 1], ['herbst', 2], ['winter', 3]]) {
    const uhr = createSpielzeit({ tag: startTagFuer(name) });
    assert.equal(uhr.jahreszeit, index, name);
  }
  assert.equal(startTagFuer('unsinn'), startTagFuer('sommer'));
});

test('Zufall ist mit fester Zufallsfunktion deterministisch und deckt alle Jahreszeiten ab', () => {
  assert.equal(startTagFuer('zufall', () => 0), startTagFuer('fruehling'));
  assert.equal(startTagFuer('zufall', () => 0.99), startTagFuer('winter'));
  assert.equal(startTagFuer('zufall', () => 0.3), startTagFuer('zufall', () => 0.3));
});

test('Region wird zum Ortsnamen, Gemäßigt bleibt der normale Start', () => {
  assert.equal(ortFuer('gemaessigt', Math.random, ZONEN), null);
  assert.equal(ortFuer('goldwald', Math.random, ZONEN), 'zone-goldwald');
  assert.equal(ortFuer('zufall', () => 0.5, ZONEN), 'zone-goldwald');
  assert.equal(ortFuer('zufall', () => 0.999, ZONEN), 'zone-dschungel');
  assert.equal(ortFuer('gibtesnicht', Math.random, ZONEN), null);
});
