// Prüft die Kampf-Regeln des Erde-Labors (labore/erde/js/kampf-regeln.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { kampfWaffe, schadenFaktor, bewerteAngriff, laufFaktor, ringGrad } from '../labore/erde/js/kampf-regeln.js';

test('Waffe: Fackel in der Hand schlägt Taschen-Waffe; sonst Speer > Axt > Faust', () => {
  const hat = (...ids) => (id) => ids.includes(id);
  assert.equal(kampfWaffe(hat('axt'), true).id, 'fackel');
  assert.equal(kampfWaffe(hat('axt'), true).schaden, 1);
  assert.equal(kampfWaffe(hat('axt', 'speer')).id, 'speer');
  assert.equal(kampfWaffe(hat()).engine, 'faust');
  assert.equal(kampfWaffe(hat('eisenaxt')).engine, 'axt');
});

test('Schaden: schwerer Schlag wächst mit Ladekraft, dritter Kombo-Schlag stärker', () => {
  assert.equal(schadenFaktor('leicht', 0), 1);
  assert.equal(schadenFaktor('leicht', 2), 1.3);
  assert.equal(schadenFaktor('schwer', 0, 1.8), 1.8);
});

test('Abwehr: Block halbiert, Parade vermeidet Biss ganz, Ausweichen vermeidet alles', () => {
  const block = { block: true, parade: false, unverwundbar: false };
  assert.deepEqual(bewerteAngriff(8, 'biss', block), { schaden: 4, abgewehrt: 'block', taumeln: false, blockKosten: 1 });
  const parade = bewerteAngriff(6, 'kralle', { ...block, parade: true });
  assert.equal(parade.schaden, 0); assert.equal(parade.abgewehrt, 'parade'); assert.ok(parade.taumeln);
  assert.equal(bewerteAngriff(30, 'wucht', { block: true, parade: true }).schaden, 15, 'Wucht: Parade zählt nur als Block');
  assert.equal(bewerteAngriff(30, 'wucht', { unverwundbar: true }).abgewehrt, 'ausweichen');
  assert.equal(bewerteAngriff(8, 'biss', null).schaden, 8);
});

test('Abwehr: Block hält nicht von hinten und nicht ohne Kraft', () => {
  const block = { block: true, parade: true };
  assert.equal(bewerteAngriff(8, 'biss', block, { vorn: false }).schaden, 8);
  assert.equal(bewerteAngriff(8, 'biss', block, { kraft: false }).schaden, 8);
});

test('Tempo und Ring: Block halb, erschöpft langsamer, Ring nur wenn nicht voll', () => {
  assert.equal(laufFaktor({ blockt: true }), 0.5);
  assert.equal(laufFaktor({ blockt: false, erschoepft: true }), 0.6);
  assert.equal(laufFaktor({ ausweicht: true }), 0);
  assert.equal(ringGrad(1), 0);
  assert.equal(ringGrad(0.5), 180);
});
