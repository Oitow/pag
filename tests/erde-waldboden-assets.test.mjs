import test from 'node:test';
import assert from 'node:assert/strict';
import { erzeuge as boden } from '../engine/models/natur/pflanze-boden.js';
import { erzeuge as unterwuchs } from '../engine/models/natur/pflanze-unterwuchs.js';
import { erzeuge as totholz } from '../engine/models/natur/totholz.js';

const formen = [[boden, 'farn', 176], [unterwuchs, 'moospolster', 106], [totholz, 'liegenderStamm', 200]];
const anzahl = (asset) => asset.geometrie.getAttribute('position').count / 3;
const daten = (asset, name) => asset.geometrie.getAttribute(name).array;
test('Günstige LOD und der Vergleichsschalter behalten alte Modellform und Farben', () => {
  for (const [bau, typ] of formen) for (const detail of [0, 1]) {
    const a = bau(typ, 7, { detail, moos: 0.6 });
    const b = bau(typ, 7, { detail, moos: 0.6, waldboden: detail === 0 });
    for (const name of ['position', 'color', 'normal']) assert.deepEqual(daten(a, name), daten(b, name), typ + '/' + name);
    a.geometrie.dispose(); b.geometrie.dispose();
  }
});
test('Neue Nähe nutzt genau eine Geometrie, bleibt unter den Dreiecksgrenzen und ändert die Stammdicke nicht', () => {
  for (const [bau, typ, max] of formen) for (const seed of [1, 2, 7, 42, 97]) {
    const a = bau(typ, seed, { detail: 1, moos: 0.6 });
    const b = bau(typ, seed, { detail: 1, moos: 0.6, waldboden: true });
    assert.ok(anzahl(b) > anzahl(a) && anzahl(b) <= max, typ);
    assert.ok(b.radius <= a.radius * 1.15 && b.hoehe <= a.hoehe + 0.045, typ);
    assert.equal(b.stammRadius, a.stammRadius, typ);
    assert.equal(b.geometrie.groups.length, 0, typ);
    assert.ok(daten(b, 'position').every(Number.isFinite), typ);
    a.geometrie.dispose(); b.geometrie.dispose();
  }
});
test('Wiederholbar mit Jahreszeiten, gültigem Wind und echter Variantenstreuung', () => {
  for (const [bau, typ] of formen) {
    const opts = { detail: 1, moos: 0.6, waldboden: true, jahreszeit: 'winter' };
    const a = bau(typ, 9, opts), b = bau(typ, 9, opts), c = bau(typ, 10, opts);
    assert.deepEqual(daten(a, 'position'), daten(b, 'position'), typ);
    assert.notDeepEqual(daten(a, 'position'), daten(c, 'position'), typ);
    const w = a.geometrie.getAttribute('wind');
    if (w) {
      assert.equal(w.count, a.geometrie.getAttribute('position').count);
      assert.ok(w.array.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
      if (typ === 'farn') assert.ok(w.array.some(x => x > 0.9));
    }
    a.geometrie.dispose(); b.geometrie.dispose(); c.geometrie.dispose();
  }
});
