// Prüft den Anschluss des Gelände-Journals an Wildgrund (labore/erde/js/gelaende-arten.js): alles Graben landet im Journal,
// Neuladen ergibt dieselben Höhen, alte Spielstände (eingriffe/feld/stollen getrennt) werden übernommen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEingriffe } from '../labore/erde/js/eingriffe.js';
import { createGrabFeld } from '../labore/erde/js/graben-feld.js';
import { verbindeGelaende, verbindeStollen, altesGelaende } from '../labore/erde/js/gelaende-arten.js';

const R = 100_000;
const basis = (x, y, z) => 40 + 3 * x * 1000 % 1;   // leicht welliger Boden (m über R)
function welt() {
  const eingriffe = createEingriffe({ radius: R });
  const feld = createGrabFeld({ radius: R, basis });
  const journal = verbindeGelaende({ eingriffe, feld });
  const kapseln = [];
  verbindeStollen(journal, { eingriff: (p) => (kapseln.push(p), { mund: true, b: p.b }) });
  return { eingriffe, feld, journal, kapseln };
}
const richtung = (i) => { const w = 0.3 + i * 2e-6, v = 0.2 + (i % 7) * 3e-6, l = Math.hypot(Math.cos(w), Math.sin(w), v); return [Math.cos(w) / l, Math.sin(w) / l, v / l]; };
const proben = Array.from({ length: 40 }, (_, i) => richtung(i * 5 + 0.5));

function grabeViel(w) {
  for (let i = 0; i < 200; i++) {
    const d = richtung(i);
    w.feld.setze({ typ: i % 5 ? 'weg' : 'fest', d, r: 0.55, ziel: w.feld.hoehe(...d) + (i % 5 ? -0.3 : 0.3) });
  }
  for (let i = 0; i < 10; i++) w.eingriffe.setze(richtung(i * 20), 14, -2.5);
  w.eingriffe.entferne('3/1/2#5'); w.eingriffe.entferne('3/1/2#5');   // doppelt entfernt → einmal gemerkt
  w.journal.setze('stollen', { a: [1, 2, 3], b: [4, 5, 6], r: 1.3 });
}

test('200 Schläge + 10 Krater: alles im Journal, Neuladen gibt dieselben Höhen, Spielstand klein', () => {
  const a = welt();
  grabeViel(a);
  assert.equal(a.journal.anzahl, 200 + 10 + 1 + 1);
  const text = JSON.stringify(a.journal.export());
  assert.ok(text.length < 40_000, `${text.length} Zeichen`);
  const b = welt();
  b.journal.import(JSON.parse(text));
  for (const d of proben) assert.equal(b.feld.hoehe(...d), a.feld.hoehe(...d));
  for (const d of proben) assert.equal(b.eingriffe.delta(...d), a.eingriffe.delta(...d));
  assert.deepEqual(b.eingriffe.zustand(), a.eingriffe.zustand());
  assert.deepEqual(b.feld.zustand(), a.feld.zustand());
  assert.deepEqual(b.kapseln, a.kapseln);
});

test('alter Spielstand (eingriffe/feld/stollen getrennt) wird ins Journal übernommen', () => {
  const alt = { eingriffe: createEingriffe({ radius: R }), feld: createGrabFeld({ radius: R, basis }) };
  for (let i = 0; i < 30; i++) { const d = richtung(i); alt.feld.setze({ typ: 'weg', d, r: 0.6, ziel: alt.feld.hoehe(...d) - 0.4 }); }
  alt.eingriffe.setze(richtung(3), 12, -2); alt.eingriffe.entferne('7/0/1#2');
  const stand = { eingriffe: alt.eingriffe.zustand(), feld: alt.feld.zustand(), stollen: { k: [[1, 2, 3, 4, 5, 6, 1.3]] } };
  const b = welt();
  b.journal.import(JSON.parse(JSON.stringify(altesGelaende(stand))));
  for (const d of proben) assert.equal(b.feld.hoehe(...d), alt.feld.hoehe(...d));
  assert.deepEqual(b.feld.zustand(), alt.feld.zustand());
  assert.equal(b.eingriffe.istWeg('7/0/1', 2), true);
  assert.deepEqual(b.kapseln, [{ a: [1, 2, 3], b: [4, 5, 6], r: 1.3 }]);
  assert.deepEqual(b.journal.export().ops.map((o) => o[0]).filter((t, i, l) => l.indexOf(t) === i), ['mulde', 'feld', 'weg', 'stollen']);
});
