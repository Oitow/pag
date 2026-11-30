import assert from 'node:assert/strict';
import test from 'node:test';
import { createPlanetMessung } from '../labore/erde/js/planet-messung.js';

test('Planetenmessung zählt Bildspitzen ohne Ladezeit und Pausen im Hintergrund', () => {
  const messung = createPlanetMessung();
  assert.equal(messung.bericht().p95Ms, null);
  messung.bereit(2100);
  for (const zeit of [2120, 2136, 2156, 2206, 2301]) messung.bild(zeit);
  messung.pausieren();
  for (const zeit of [8000, 8017]) messung.bild(zeit);

  const { startMs, bilder, medianMs, p95Ms, spitzen } = messung.bericht();
  assert.deepEqual({ startMs, bilder, medianMs, p95Ms, spitzen }, {
    startMs: 2100, bilder: 5, medianMs: 20, p95Ms: 95, spitzen: 1,
  });
});
