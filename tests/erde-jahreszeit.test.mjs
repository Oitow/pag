// Jahreszeiten in Wildgrund (Plan docs/plaene/JAHRESZEITEN.md): Einordnung der Arten, Standard-Start.
// Klima je Streu-Kachel prüft erde-planet.test.mjs (Natur-Streuung).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jzArt, phaenologie } from '../labore/erde/js/jahreszeit.js';
import { ZIEL_HOEHE } from '../labore/erde/js/waldmassstab.js';
import { STREU_ARTEN } from '../labore/erde/js/natur-streu.js';

test('Jede Baumart hat eine Jahreszeiten-Einordnung (neue Arten nicht vergessen)', () => {
  const baeume = STREU_ARTEN.filter((a) => (ZIEL_HOEHE[a] ?? 0) >= 5 && a !== 'toterBaum');
  assert.ok(baeume.length > 15);
  for (const a of baeume) assert.notEqual(jzArt(a).typ, 'ohne', a);
  assert.equal(jzArt('fichteSchnee').minSchnee, 1);
  assert.equal(jzArt('granitblock').typ, 'ohne');
});

test('Standard-Start im Sommer: gemäßigte Nordbreite voll belaubt, ohne Schnee', () => {
  const p = phaenologie(9, 0.6, Math.sin(50 * Math.PI / 180), (9 - 1 + 9 / 24) / 28);
  assert.ok(p.laub > 0.99 && p.schnee === 0 && p.herbst < 0.01);
});
