import assert from 'node:assert/strict';
import { test } from 'node:test';
import { baueKachel } from '../labore/erde/js/kachel-bau.js';
import { streueKachel, STREU_ARTEN, STRIDE } from '../labore/erde/js/natur-streu.js';
import { schluessel } from '../labore/erde/js/planet-baum.js';
import { MARKEN_INDEX, streuStufe, waldmarken, waldSkala, ZIEL_HOEHE } from '../labore/erde/js/waldmassstab.js';
import { createEingriffe } from '../labore/erde/js/eingriffe.js';

function probewald(seed = 7, opts = {}) {
  // Der echte Planet verwendet das Ergebnisobjekt von probe() wieder.
  const p = { temp: 6, feuchte: 0.85, h: 85, wasser: -Infinity, vulkan: 0, ufer: 0,
    gebirge: 0, gestein: 0, meer: 0, lava: 0, fluss: 0, ...opts };
  return { radius: 100_000, seed, probe: () => p, flecken: () => 0.9, farbe: (_, __, ___, ____, _____, out) => out.fill(0.3) };
}

function makroplanet(planet) {
  const L = streuStufe(planet.radius) - 2;
  for (let ix = 2; ix < 40; ix++) {
    const k = { f: 4, L, ix, iy: 12 };
    const [marke] = waldmarken(k, planet);
    if (marke) return { k: { ...k, key: schluessel(k) }, marke };
  }
  assert.fail('Kein geeigneter Waldgigant für den Test.');
}

test('Altbestand bekommt größere Kronen, trockene oder offene Plätze bleiben im Grundmaßstab', () => {
  assert.ok(waldSkala('tanne', 1, 0.9, 0.99) * ZIEL_HOEHE.tanne > 55);
  assert.ok(waldSkala('tanne', 0.12, 0.9, 0.99) < 1.31);
  assert.ok(waldSkala('birke', 1, 0.9, 0.99) < 1.31);
  assert.ok(waldSkala('tanne', 1, 0.9, 0.1) < 0.85);
});

test('Nahbaum und Fernbaum haben dieselbe Weltlage, Höhe und Zuordnung zum Spielstand', () => {
  const planet = probewald();
  const { k, marke } = makroplanet(planet);
  const [f, L, ix, iy] = marke.key.split('/').map(Number);
  const nah = streueKachel({ f, L, ix, iy, key: marke.key }, planet);
  assert.equal(nah.markePos, nah.anzahl - 1);
  assert.deepEqual(waldmarken({ f, L, ix, iy }, planet), [marke]);
  const o = nah.markePos * STRIDE;
  assert.equal(STREU_ARTEN[nah.daten[o]], marke.art);
  assert.ok(marke.hoehe >= 71 && marke.hoehe < 95);
  assert.ok(Math.abs(nah.daten[o + 4] * ZIEL_HOEHE[marke.art] - marke.hoehe) < 0.001);
  const fern = baueKachel(k, planet, 8);
  assert.deepEqual(fern.marken.keys, [marke.key]);
  assert.ok(Math.abs(fern.marken.groesse[0] - marke.hoehe) < 0.001);
  for (let i = 0; i < 3; i++) {
    const fuss = nah.mitte[i] + nah.daten[o + i + 1];
    const fernFuss = fern.mitte[i] + fern.marken.pos[i] - marke.d[i] * marke.hoehe * 0.45;
    assert.ok(Math.abs(fuss - fernFuss) < 0.002);
  }
  const eingriffe = createEingriffe({ radius: planet.radius });
  eingriffe.entferne(marke.key + '#' + MARKEN_INDEX);
  const neu = createEingriffe({ radius: planet.radius, zustand: eingriffe.zustand() });
  assert.equal(neu.istWeg(marke.key, MARKEN_INDEX), true);
  assert.equal(neu.istWeg(marke.key, 0), false);
});

test('Landmarken brauchen geeigneten Wald und trockenes Gelände', () => {
  const { k } = makroplanet(probewald());
  assert.deepEqual(waldmarken(k, probewald(7, { feuchte: 0.1 })), []);
  assert.deepEqual(waldmarken(k, probewald(7, { wasser: 86 })), []);
  assert.deepEqual(waldmarken(k, probewald(7, { vulkan: 0.8 })), []);
});
