import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BRENN_MIN, STARKREGEN, rate, brenne, flackern, createFackelListe } from '../labore/erde/js/fackel-regeln.js';

test('Brenndauer: Regen verkürzt, Dach schützt, starker Regen und Wasser löschen', () => {
  const f = { rest: BRENN_MIN };
  assert.equal(brenne(f, 10), null); assert.equal(f.rest, BRENN_MIN - 10);
  const g = { rest: BRENN_MIN }; brenne(g, 10, { regen: 0.6 });
  assert.ok(g.rest < f.rest && rate(0.6) > 1);
  const h = { rest: BRENN_MIN }; brenne(h, 10, { regen: 1, dach: true });
  assert.equal(h.rest, BRENN_MIN - 10);
  assert.equal(brenne({ rest: 50 }, 1, { regen: STARKREGEN }), 'regen');
  assert.equal(brenne({ rest: 50 }, 1, { nass: true }), 'wasser');
  assert.equal(brenne({ rest: 1 }, 5), 'aus');
});

test('Stecken und Nehmen: nur eine Fackel in der Hand, aufheben braucht freie Hand', () => {
  const l = createFackelListe();
  const a = l.anzuenden(); assert.ok(a); assert.equal(l.anzuenden(), null);
  l.stecken([10, 0, 0]); assert.equal(l.hand, null);
  const b = l.anzuenden(); assert.ok(b);
  assert.equal(l.nehmen(0), null);              // Hand belegt
  l.stecken([30, 0, 0]);
  assert.equal(l.naechste([11, 0, 0], 3), 0);
  assert.equal(l.naechste([100, 0, 0], 3), -1);
  assert.equal(l.nehmen(0), a); assert.equal(l.hand, a); assert.equal(a.ort, null);
});

test('Licht-Auswahl: Handfackel zuerst, höchstens n, sonst die nächsten gesteckten', () => {
  const l = createFackelListe();
  for (let i = 0; i < 6; i++) { l.anzuenden(); l.stecken([i * 10, 0, 0]); }
  l.anzuenden();
  const m = l.mitLicht([40, 0, 0], 4);
  assert.equal(m.length, 4); assert.equal(m[0], l.hand);
  assert.deepEqual(m.slice(1).map((f) => f.ort[0]).sort((a, b) => a - b), [30, 40, 50]);
});

test('Spielstand: Roundtrip behält Rest, Ort und Hand', () => {
  const l = createFackelListe(); l.anzuenden(100); l.stecken([1, 2, 3]); const h = l.anzuenden(); h.rest = 42;
  const k = createFackelListe(); k.lade(JSON.parse(JSON.stringify(l.zustand())));
  assert.equal(k.liste.length, 2); assert.deepEqual(k.liste[0].ort, [1, 2, 3]); assert.equal(k.hand.rest, 42);
  k.lade([{ rest: 0 }, null, { rest: 5 }]); assert.equal(k.liste.length, 1);
});

test('Flackern bleibt im Rahmen und ist deterministisch', () => {
  for (let t = 0; t < 20; t += 0.1) { const v = flackern(t, 1.3); assert.ok(v > 0.75 && v < 1.25); assert.equal(v, flackern(t, 1.3)); }
});
