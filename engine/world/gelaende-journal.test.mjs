import test from 'node:test';
import assert from 'node:assert/strict';
import { createGelaendeJournal } from './gelaende-journal.js';

// Kleine Testwelt: Höhen-Gitter, das Gruben (weg) und Hügel (auf) als Summe kennt – Reihenfolge-unabhängig genug zum Prüfen
function welt() {
  const h = new Map(), log = [];
  const art = (vz) => ({
    anwenden: (d, { laden }) => { h.set(d.x, (h.get(d.x) ?? 0) + vz * d.t); log.push([vz, d.x, laden]); return h.get(d.x); },
    aufheben: (d) => h.set(d.x, (h.get(d.x) ?? 0) - vz * d.t),
    packe: (d) => [d.x, d.t], entpacke: ([x, t]) => ({ x, t }),
  });
  return { h, log, arten: { grube: art(-1), huegel: art(1) } };
}

test('setze wendet an, merkt und meldet; Export → Import spielt in gleicher Reihenfolge nach (laden: true)', () => {
  const a = welt(), j = createGelaendeJournal({ arten: a.arten }), ereignisse = [];
  j.onAenderung((e) => ereignisse.push(e.art + ':' + e.op.typ));
  assert.equal(j.setze('grube', { x: 1, t: 0.5 }).ergebnis, -0.5);
  j.setze('huegel', { x: 1, t: 2 }); j.setze('grube', { x: 4, t: 1 });
  assert.deepEqual(ereignisse, ['neu:grube', 'neu:huegel', 'neu:grube']);
  const z = JSON.parse(JSON.stringify(j.export()));
  const b = welt(), k = createGelaendeJournal({ arten: b.arten });
  assert.equal(k.import(z), 3);
  assert.deepEqual([...b.h], [...a.h]);
  assert.deepEqual(b.log.map((e) => e[1]), [1, 1, 4]);
  assert.ok(b.log.every((e) => e[2] === true));
});

test('entferne hebt auf; Eingriffe mit Dauer laufen über update() ab', () => {
  let uhr = 10;
  const a = welt(), j = createGelaendeJournal({ arten: a.arten, jetzt: () => uhr }), weg = [];
  j.onAenderung((e) => { if (e.art === 'weg') weg.push(e.op.id); });
  const { id } = j.setze('grube', { x: 2, t: 3 });
  const riss = j.setze('grube', { x: 5, t: 1 }, { dauer: 8 }).id;
  assert.equal(j.entferne(id), true); assert.equal(a.h.get(2), 0);
  assert.equal(j.entferne(id), false);
  uhr = 17.9; assert.equal(j.update(), 0);
  uhr = 18; assert.equal(j.update(), 1);
  assert.equal(a.h.get(5), 0); assert.deepEqual(weg, [id, riss]); assert.equal(j.anzahl, 0);
});

test('Arten, die beim Laden fehlen, warten und werden beim Registrieren in Reihenfolge nachgeholt; unbekannte bleiben im Export', () => {
  const a = welt(), j = createGelaendeJournal({ arten: a.arten });
  j.setze('grube', { x: 1, t: 1 });
  const z = j.export();
  z.ops.push(['stollen', [7, 8, 9]], ['zukunft', { egal: true }], ['huegel', [1, 4]]);
  const b = welt(), k = createGelaendeJournal({ arten: b.arten });
  k.import(z);
  assert.equal(b.h.get(1), 3);                                  // grube + huegel sofort
  const kapseln = [];
  k.registriere('stollen', { anwenden: (d, { laden }) => kapseln.push([d, laden]) });
  assert.deepEqual(kapseln, [[[7, 8, 9], true]]);
  assert.deepEqual(k.export().ops.map((o) => o[0]), ['grube', 'stollen', 'zukunft', 'huegel']);
  assert.deepEqual(k.export().ops[2][1], { egal: true });
});

test('kaputter Spielstand bricht nichts: falsche Einträge und Fehler beim Anwenden werden übersprungen', () => {
  const a = welt();
  a.arten.grube.entpacke = ([x, t]) => { if (!Number.isFinite(x)) throw new Error('kaputt'); return { x, t }; };
  const j = createGelaendeJournal({ arten: a.arten });
  const warn = console.warn; console.warn = () => {};
  try { j.import({ ops: [null, ['grube'], [3, [1, 1]], ['grube', ['x', 1]], ['grube', [2, 0.5]]] }); }
  finally { console.warn = warn; }
  assert.equal(j.anzahl, 1); assert.equal(a.h.get(2), -0.5);
  assert.equal(createGelaendeJournal().import(undefined), 0);
});

test('Spielstand bleibt klein: 200 Grabschläge + 10 Krater auf der Kugel < 30 KB JSON', () => {
  const r9 = (v) => +v.toFixed(9);
  const j = createGelaendeJournal({ arten: {
    feld: { anwenden: () => {}, packe: (o) => [o.typ === 'weg' ? 0 : 1, ...o.d.map(r9), o.r, o.ziel], entpacke: ([t, a, b, c, r, ziel]) => ({ typ: t ? 'auf' : 'weg', d: [a, b, c], r, ziel }) },
    mulde: { anwenden: () => {}, packe: (e) => [...e.d.map(r9), e.r, e.dh], entpacke: ([a, b, c, r, dh]) => ({ d: [a, b, c], r, dh }) },
  } });
  for (let i = 0; i < 200; i++) { const w = i * 1e-5; j.setze('feld', { typ: 'weg', d: [Math.cos(w), Math.sin(w), 0.0001 * i], r: 0.55, ziel: 412.37 - i * 0.01 }); }
  for (let i = 0; i < 10; i++) j.setze('mulde', { d: [0.3, 0.9, 0.31 + i * 1e-4], r: 14, dh: -2.5 });
  const groesse = JSON.stringify(j.export()).length;
  assert.ok(groesse < 30_000, `${groesse} Zeichen`);
});

test('Viele gleichzeitige Abläufe erhalten Reihenfolge, Folgefristen und neue Eingriffe aus Hörern', () => {
  let zeit = 0;
  const j = createGelaendeJournal({ jetzt: () => zeit }), weg = [];
  for (let i = 0; i < 10_000; i++) j.merke('riss', i, { dauer: i % 2 ? 1 : 0 });
  j.onAenderung(({ art, op }) => {
    if (art !== 'weg') return;
    weg.push(op.daten);
    if (op.daten === 9999) j.merke('rest', 10000, { dauer: 2 });
  });
  zeit = 1;
  assert.equal(j.update(), 5000);
  assert.deepEqual(weg, Array.from({ length: 5000 }, (_, i) => 9999 - 2 * i));
  assert.deepEqual(j.ops.map(o => o.daten), Array.from({ length: 5001 }, (_, i) => i * 2));
  zeit = 3;
  assert.equal(j.update(), 1);
  assert.equal(weg.at(-1), 10000);
});

test('Auch 0 und false als gepackte Werte werden sofort und bei später Anmeldung entpackt', () => {
  const werte = [], art = { entpacke: wert => ({ wert }), anwenden: d => werte.push(d) };
  const j = createGelaendeJournal({ arten: { feld: art } });
  j.import({ ops: [['feld', 0], ['stollen', false]] });
  j.registriere('stollen', art);
  assert.deepEqual(werte, [{ wert: 0 }, { wert: false }]);
});
