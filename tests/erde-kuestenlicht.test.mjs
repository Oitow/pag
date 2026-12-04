import test from 'node:test';
import assert from 'node:assert/strict';
import { kuestenLichtModus, kuestenSonnenvektor, kuestenDunst } from '../labore/erde/js/kuestenlicht.js';

test('Küstenlicht ist nur in den beiden expliziten Küsten-Vergleichsansichten aktiv', () => {
  const modus = (s) => kuestenLichtModus(new URLSearchParams(s));
  assert.equal(modus('ort=fjord&licht=alt'), 'alt');
  assert.equal(modus('ort=kueste&licht=kueste'), 'kueste');
  for (const s of ['', 'ort=fjord', 'ort=kueste&licht=hell', 'ort=talflug&licht=kueste', 'ort=kueste&licht=alt&landung=start']) {
    assert.equal(modus(s), null, s);
  }
});
test('Sonnenvektor: normiert, links, hinter der Kamera und 21 Grad über dem Horizont', () => {
  const [x, y, z] = kuestenSonnenvektor({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 });
  assert(x < -0.8 && z > 0);
  assert(Math.abs(Math.hypot(x, y, z) - 1) < 1e-12);
  assert(Math.abs(y - Math.sin(Math.PI * 21 / 180)) < 1e-12);

  // Gleicher Aufbau an einem um 90 Grad gedrehten Ort auf der Kugel.
  const [xx, yy, zz] = kuestenSonnenvektor({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
  assert(Math.abs(xx - y) < 1e-12 && Math.abs(yy + x) < 1e-12 && Math.abs(zz - z) < 1e-12);
});
test('Zusatzdunst ist begrenzt und nimmt über dem Meer mit der Höhe ab', () => {
  assert.equal(kuestenDunst(-100), kuestenDunst(0));
  assert(kuestenDunst(0) >= kuestenDunst(200));
  assert(kuestenDunst(200) > kuestenDunst(4000));
  assert(kuestenDunst(4000) > 0);
});
