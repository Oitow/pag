import test from 'node:test';
import assert from 'node:assert/strict';
import { createBodenNetz } from '../labore/erde/js/boden-netz.js';
import { wuerfelZuKugel } from '../labore/erde/js/planet-baum.js';
import { createGehboden } from '../labore/erde/js/planet-gehboden.js';

const R = 100_000, LAND = { h: 3, wasser: -Infinity };
const richtung = wuerfelZuKugel(0, 0.75, 0.25);
const FEIN = { f: 0, L: 1, ix: 1, iy: 1 };

test('Der Gehboden folgt der Höhe im gezeichneten Dreieck und übernimmt Kachelaustausch', () => {
  const netz = createBodenNetz({ N: 1 });
  const hoehe = createGehboden({ planet: { radius: R, probe: () => LAND }, bodenNetz: netz, minStufe: 1 });

  netz.setze('fein', FEIN, [10, 14, 18, 30].map(h => R + h), null);
  assert.ok(Math.abs(hoehe(...richtung) - 17) < 1e-7);
  netz.setze('fein', FEIN, [7, 7, 7, 7].map(h => R + h), null);
  assert.equal(hoehe(...richtung), 7);
  netz.weg('fein');
  assert.equal(hoehe(...richtung), LAND.h);
});

test('Grobe Vorschau und nasse Uferkanten verwenden die Planetenprobe als Rückfall', () => {
  const netz = createBodenNetz({ N: 1 });
  const hoehe = createGehboden({ planet: { radius: R, probe: () => LAND }, bodenNetz: netz, minStufe: 1 });

  netz.setze('grob', { f: 0, L: 0, ix: 0, iy: 0 }, [R + 60, R + 60, R + 60, R + 60], null);
  assert.equal(hoehe(...richtung), LAND.h);
  assert.equal(netz.radius(...richtung), R + 60); // Natur nutzt das Netz wie zuvor.
  netz.setze('fein', FEIN, [R + 14, R + 14, R + 14, R + 14], new Uint8Array([0, 130, 0, 0]));
  assert.equal(hoehe(...richtung), LAND.h);
});

test('Wasser behält die Höhe des Gewässerbetts und fragt das Landnetz nicht ab', () => {
  const hoehe = createGehboden({
    planet: { radius: R, probe() { assert.fail('Es liegt bereits eine Probe vor.'); } },
    bodenNetz: { radius() { assert.fail('Im Wasser gilt das Gewässerbett.'); } },
    minStufe: 1,
  });
  assert.equal(hoehe(...richtung, { h: -5, wasser: 0 }), -5);
});
