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

test('Fern-Altbaum steht auf dem gezeichneten Boden der groben Kachel, nicht auf der echten Höhe', () => {
  // Welliges Gelände: Eine grobe Kachel (4 Zellen) schneidet die Wellen ab, wie ferne Kacheln echte Grate abschneiden.
  const basis = probewald();
  const welle = (x, y) => 85 + 40 * Math.sin(x * 600) * Math.sin(y * 600);
  const planet = { ...basis, probe: (x, y, z) => ({ ...basis.probe(), h: welle(x, y) }) };
  const { k } = makroplanet(planet);
  const grob = { f: k.f, L: k.L - 3, ix: k.ix >> 3, iy: k.iy >> 3 };
  const b = baueKachel({ ...grob, key: schluessel(grob) }, planet, 4);
  assert.ok(b.marken && b.marken.keys.length > 0);
  let echtWeg = 0;
  for (let m = 0; m < b.marken.keys.length; m++) {
    const p = [0, 1, 2].map((c) => b.marken.pos[m * 3 + c] + b.mitte[c]);
    const l = Math.hypot(...p), d = p.map((x) => x / l);
    const fuss = l - b.marken.groesse[m * 2] * 0.45 + 0.3;
    // Strahl vom Mittelpunkt durch das gezeichnete Netz (Möller-Trumbore, nur Gitter-Dreiecke)
    let boden = null;
    for (let t = 0; t < 4 * 4 * 6 && boden === null; t += 3) {
      const [A, B, C] = [0, 1, 2].map((e) => [0, 1, 2].map((c) => b.pos[b.idx[t + e] * 3 + c] + b.mitte[c]));
      const e1 = B.map((v, i) => v - A[i]), e2 = C.map((v, i) => v - A[i]);
      const kr = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
      const pu = kr(d, e2), det = e1[0] * pu[0] + e1[1] * pu[1] + e1[2] * pu[2], s0 = A.map((v) => -v);
      const u = (s0[0] * pu[0] + s0[1] * pu[1] + s0[2] * pu[2]) / det, q = kr(s0, e1);
      const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
      if (u >= 0 && v >= 0 && u + v <= 1) boden = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
    }
    assert.ok(boden !== null);
    // < 0,6 m: flache 640-m-Dreiecke hängen auf der Kugel bis ~0,5 m durch (echte Fernkacheln: 77-m-Zellen, < 1 cm)
    assert.ok(Math.abs(fuss - boden) < 0.6, `Fuß ${fuss.toFixed(2)} vs. Boden ${boden.toFixed(2)}`);
    if (Math.abs(fuss - (planet.radius + welle(d[0], d[1]))) > 3) echtWeg++;
  }
  assert.ok(echtWeg > 0, 'Testgelände zu glatt: Netz und echte Höhe unterscheiden sich nirgends');
});
