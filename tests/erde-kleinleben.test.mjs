import test from 'node:test';
import assert from 'node:assert/strict';
import { falterDichte, gluehDichte, FALTER_MAX } from '../labore/erde/js/falter.js';
import { blitzPfad, donnerVerzug, donnerStaerke, MAX_SEGMENTE } from '../labore/erde/js/blitzbahn.js';
import { rng } from '../engine/core/rng.js';
import { BIOM } from '../labore/erde/js/klima.js';

const tag = { ortszeit: 13, temp: 22, biom: BIOM.GRASLAND };
const nacht = { nacht: 1, temp: 16, biom: BIOM.MISCHWALD };

test('Falter: nur bei Tag, warm, trocken, Wiese; Blütenhain am dichtesten', () => {
  const d = falterDichte(tag);
  assert.ok(d > 0.3 && d <= 1);
  assert.equal(falterDichte({ ...tag, ortszeit: 23 }), 0);
  assert.equal(falterDichte({ ...tag, regen: 0.6 }), 0);
  assert.equal(falterDichte({ ...tag, schnee: 0.7 }), 0);
  assert.equal(falterDichte({ ...tag, temp: 2 }), 0);          // Winter/Frost
  assert.equal(falterDichte({ ...tag, wind: 1 }), 0);
  assert.equal(falterDichte({ ...tag, biom: BIOM.WUESTE }), 0);
  assert.ok(falterDichte({ ...tag, zone: 'bluetenhain' }) > d);
  assert.ok(Math.round(FALTER_MAX * falterDichte({ ...tag, zone: 'bluetenhain' })) <= 150);
});

test('Glühwürmchen: Nacht, mild, kein Regen; feuchte Zonen dichter', () => {
  const d = gluehDichte(nacht);
  assert.ok(d > 0.2);
  assert.equal(gluehDichte({ ...nacht, nacht: 0 }), 0);
  assert.equal(gluehDichte({ ...nacht, regen: 0.8 }), 0);
  assert.equal(gluehDichte({ ...nacht, temp: -3 }), 0);
  assert.equal(gluehDichte({ ...nacht, zone: 'schneetaiga' }), 0);
  assert.ok(gluehDichte({ ...nacht, zone: 'nebelwald' }) > d);
});

test('Blitzbahn: gleiche Eingabe gleiche Form, Hauptstrang Wolke → Boden, Äste, Segmentgrenze', () => {
  const a = blitzPfad(rng(5), 900, 5), b = blitzPfad(rng(5), 900, 5);
  assert.deepEqual(a, b);
  assert.ok(a.length > 14 && a.length <= MAX_SEGMENTE);
  assert.equal(a[0][1], 900);
  const haupt = a.filter((s) => s[6] === 1);
  assert.deepEqual(haupt.at(-1).slice(3, 6), [0, 0, 0]);
  assert.ok(a.some((s) => s[6] < 1), 'Verzweigungen');
  assert.ok(a.every((s) => s.every(Number.isFinite) && s[4] >= 0));
});

test('Donner: Verzögerung wächst mit der Entfernung, ferner Donner leiser', () => {
  assert.ok(Math.abs(donnerVerzug(686) - 2) < 1e-9);
  assert.ok(donnerVerzug(1e6) <= 9);
  assert.ok(donnerStaerke(100) > donnerStaerke(1500));
});
