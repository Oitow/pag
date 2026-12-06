import test from 'node:test';
import assert from 'node:assert/strict';
import { createInventar } from '../engine/gameplay/inventar.js';
import { createRezepte } from '../engine/gameplay/rezepte.js';
import { createAktionen } from '../labore/erde/js/aktionen.js';
import { REZEPTE } from '../labore/erde/js/herstellen-daten.js';
import { ZIELE } from '../labore/erde/js/tagebuch-daten.js';

test('Vom leeren Inventar über Busch und Geröll bis zur ersten Baumernte', () => {
  const inventar = createInventar({ plaetze: 30, stapel: 999 });
  const rohstoffe = [];
  const aktionen = createAktionen({
    planet: { radius: 100000 }, eingriffe: { entferne(id) { rohstoffe.push(id); } },
    natur: {}, inventar,
  });
  const rezepte = createRezepte();
  rezepte.definiereAlle(REZEPTE);

  const baum = { art: 'eiche', s: 1, id: 'baum' };
  const vorher = aktionen.nehmen(baum);
  assert.equal(vorher.ok, false);
  assert.match(vorher.text, /Axt nötig/);
  assert.equal(inventar.zaehle('holz'), 0);
  assert.deepEqual(rohstoffe, []);
  assert.equal(rezepte.stelleHer('axt', inventar), null);

  assert.equal(aktionen.nehmen({ art: 'busch', id: 'busch', s: 1 }).ok, true);
  assert.equal(aktionen.nehmen({ art: 'geroell', id: 'geroell', s: 1 }).ok, true);
  assert.deepEqual(rezepte.stelleHer('axt', inventar), { id: 'axt', anzahl: 1 });
  assert.equal(inventar.zaehle('stoecke'), 0);
  assert.equal(inventar.zaehle('steine'), 0);
  assert.equal(aktionen.werkzeug().axt, 1);

  assert.equal(aktionen.nehmen(baum).ok, true);
  assert.ok(inventar.zaehle('holz') > 0);
  assert.deepEqual(rohstoffe, ['busch', 'geroell', 'baum']);
});

test('Tagebuch nutzt Rezeptkosten und nennt die Axt vor dem Baumfällen', () => {
  const abfolge = ZIELE.slice(0, 3);
  assert.deepEqual(abfolge.map(z => z.id), ['sammeln', 'axt', 'holz']);
  const zutaten = Object.fromEntries(abfolge[0].schritte.map(s => [s.ding, s.anzahl]));
  assert.deepEqual(zutaten, REZEPTE.axt.zutaten);
  assert.equal(abfolge[1].schritte[0].ding, REZEPTE.axt.ergebnis);
  assert.equal(REZEPTE.axt.station, undefined);
});
