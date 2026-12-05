import test from 'node:test';
import assert from 'node:assert/strict';
import { baueWildgrundPalme } from '../labore/erde/js/wald-palme.js';
import { fernwaldTyp } from '../labore/erde/js/wald-lod.js';
import { eignung } from '../labore/erde/js/wachstum.js';
import { erzeuge } from '../engine/models/natur/baum.js';

test('Palmen-LOD behält Stamm und Kronenhöhe, vereinfacht aber die Wedel', () => {
  for (const v of [0, 1, 2]) {
    const stufen = [0, 1, 2].map(d => baueWildgrundPalme(v, d));
    const anzahl = stufen.map(({ geometrie: g }) => g.attributes.position.count / 3);
    assert.ok(anzahl[0] <= 100 && anzahl[1] <= 200 && anzahl[2] <= 650);
    assert.ok(anzahl[0] < anzahl[1] && anzahl[1] < anzahl[2]);
    for (const { geometrie: g, stammRadius } of stufen) {
      assert.equal(stammRadius, stufen[2].stammRadius);
      assert.ok(g.boundingBox.max.y / stufen[2].geometrie.boundingBox.max.y > 0.9);
      assert.ok(g.boundingBox.max.x - g.boundingBox.min.x > 4);
      assert.ok(g.attributes.position.array.every(Number.isFinite));
    }
    const erneut = baueWildgrundPalme(v, 1).geometrie;
    assert.deepEqual(stufen[1].geometrie.attributes.position.array, erneut.attributes.position.array);
    erneut.dispose();
    for (const s of stufen) s.geometrie.dispose();
  }
  const alt = erzeuge('palme', 17, { detail: 1 }).geometrie;
  const neu = baueWildgrundPalme(0, 2).geometrie;
  assert.ok(neu.attributes.position.count / alt.attributes.position.count < 2);
  alt.dispose(); neu.dispose();
});

test('Fernwald behält Nadelbäume; Palmen stehen nur einzeln und bei passendem Klima', () => {
  const feuchtwarm = eignung('palme', 26, 0.70);
  const frost = eignung('palme', 2, 0.70);
  assert.equal(fernwaldTyp(true, feuchtwarm, 0.1, 1, 0), 0);
  assert.equal(fernwaldTyp(false, frost, 0.1, 1, 0), 1);
  assert.equal(fernwaldTyp(false, feuchtwarm, 0.1, 2.2, 0), 1);
  assert.equal(fernwaldTyp(false, feuchtwarm, 0.1, 1, 0.04), 2);
  assert.equal(fernwaldTyp(false, feuchtwarm, 0.1, 1, 0.8), 1);
});
