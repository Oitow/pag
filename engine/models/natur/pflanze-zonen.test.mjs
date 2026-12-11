import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TYPEN, erzeuge } from './pflanze-zonen.js';
import { erzeugeAsset, familieVon } from './natur-assets.js';

const tris = (a) => a.geometrie.getAttribute('position').count / 3;
const GRENZE = { bambushorst: [600, 2500] };   // detail 0 / 1

test('alle Typen über erzeugeAsset erzeugbar, Attribute ohne NaN', () => {
  for (const typ of TYPEN) for (const detail of [0, 1, 2]) {
    const a = erzeugeAsset(typ, 3, { detail });
    assert.equal(familieVon(typ), 'zonen');
    for (const n of ['position', 'normal', 'color', 'wind']) {
      const arr = a.geometrie.getAttribute(n).array;
      assert.ok(arr.length > 0 && arr.every(Number.isFinite), `${typ} d${detail} ${n}`);
    }
    assert.ok(a.hoehe > 0 && a.radius > 0, typ);
  }
});

test('deterministisch pro Seed, verschieden zwischen Seeds', () => {
  for (const typ of TYPEN) {
    const p = (s) => Array.from(erzeuge(typ, s).geometrie.getAttribute('position').array).join();
    assert.equal(p(5), p(5), typ);
    assert.notEqual(p(5), p(6), typ);
  }
});

test('Dreiecksbudgets je Detail', () => {
  for (const typ of TYPEN) {
    const [t0, t1, t2] = [0, 1, 2].map((d) => tris(erzeuge(typ, 2, { detail: d })));
    assert.ok(t0 <= t1 && t1 <= t2 * 1.05, `${typ} ${t0}/${t1}/${t2}`);
    assert.ok(t1 <= 2500 && t2 <= 6000, `${typ} ${t1}/${t2}`);
    if (GRENZE[typ]) { assert.ok(t0 <= GRENZE[typ][0], `${typ} d0 ${t0}`); assert.ok(t1 <= GRENZE[typ][1], `${typ} d1 ${t1}`); }
  }
});

test('Größen in Metern plausibel, Hindernis nur beim Termitenhügel/Bambus', () => {
  const soll = { heidekraut: [0.25, 0.55], riesenblatt: [1.4, 2.7], termitenhuegel: [2, 4.2], bambushorst: [8, 18.5], bromelie: [0.3, 0.6], bluetenblaetter: [0.005, 0.05], schneehaufen: [0.5, 1.5] };
  for (const typ of TYPEN) for (let seed = 1; seed <= 6; seed++) {
    const a = erzeuge(typ, seed);
    assert.ok(a.hoehe >= soll[typ][0] && a.hoehe <= soll[typ][1], `${typ} seed ${seed}: Höhe ${a.hoehe.toFixed(2)}`);
    if (typ === 'termitenhuegel') assert.ok(a.stammRadius > 0);
    if (typ === 'bluetenblaetter' || typ === 'schneehaufen') assert.equal(a.stammRadius, 0);
  }
});
