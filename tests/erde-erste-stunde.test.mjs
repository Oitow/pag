import test from 'node:test';
import assert from 'node:assert/strict';
import { createErsteStunde, SCHRITTE } from '../labore/erde/js/erste-stunde.js';

test('normale Folge bis angekommen, neu nur beim Wechsel', () => {
  const s = createErsteStunde();
  const gesehen = [];
  const b = (l) => { const r = s.bild(l); if (r.neu) gesehen.push(r.schritt); return r; };
  assert.equal(b({ steine: 1, stoecke: 2 }).schritt, 'material');
  assert.equal(b({ steine: 2, stoecke: 2 }).schritt, 'werkzeug');
  assert.equal(b({ hatAxt: true }).schritt, 'feuer');
  assert.equal(b({ hatAxt: true, feuerBrennt: true, sonne: 0.5 }).schritt, 'nacht');
  assert.equal(b({ feuerBrennt: true, sonne: -0.5 }).schritt, 'nacht');
  assert.equal(b({ feuerBrennt: true, sonne: 0.3 }).schritt, 'morgen');
  assert.equal(b({ amFluss: true }).schritt, 'fluss');
  const ende = b({ flussUmgangen: true });
  assert.equal(ende.schritt, 'angekommen');
  assert.deepEqual(gesehen, SCHRITTE.slice(1));
  assert.equal(s.bild({}).neu, false);
});

test('Tod in der Nacht verhindert Fortschritt, danach geht es weiter', () => {
  const s = createErsteStunde({ schritt: 'nacht' });
  s.bild({ sonne: -0.5 });
  assert.equal(s.bild({ sonne: -0.5, tot: true }).schritt, 'nacht');
  assert.equal(s.bild({ sonne: 0.5, tot: true }).schritt, 'nacht');
  assert.equal(s.bild({ sonne: 0.5 }).schritt, 'nacht'); // Nacht gilt nicht als überstanden
  s.bild({ sonne: -0.5 });
  assert.equal(s.bild({ sonne: 0.5 }).schritt, 'morgen');
});

test('Sprung bei schon vorhandener Axt, nie zurück', () => {
  const s = createErsteStunde();
  const r = s.bild({ hatAxt: true });
  assert.equal(r.schritt, 'feuer');
  assert.equal(r.neu, true);
  assert.equal(s.bild({ steine: 0 }).schritt, 'feuer');
});

test('zustand()/lade() Rundreise', () => {
  const a = createErsteStunde();
  a.bild({ feuerBrennt: true, sonne: -0.5 });
  const z = JSON.parse(JSON.stringify(a.zustand()));
  const b = createErsteStunde(z);
  assert.equal(b.schritt, 'nacht');
  assert.equal(b.bild({ feuerBrennt: true, sonne: 0.5 }).schritt, 'morgen');
  b.lade({ schritt: 'quatsch' });
  assert.equal(b.schritt, 'material');
});

test('Ziel-Satz mit Restzahl, kurz genug', () => {
  const s = createErsteStunde();
  assert.equal(s.bild({ steine: 1, stoecke: 0 }).ziel, 'Sammle 1 Stein und 2 Stöcke');
  assert.equal(s.bild({ steine: 2, stoecke: 1 }).ziel, 'Sammle noch 1 Stock');
  for (const sch of SCHRITTE) {
    const r = createErsteStunde({ schritt: sch }).bild({});
    assert.ok(r.ziel.length <= 45, r.ziel);
  }
});
