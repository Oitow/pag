import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRunenFortschritt } from './runen-fortschritt.js';

test('Fortschritt erzwingt Wahl: Splitter nötig, Verworfenes bleibt zu, Verstärker-Plätze', () => {
  const f = createRunenFortschritt({ seed: 3, startElement: 'frost' });
  assert.deepEqual([f.formen, f.elemente], [['bolzen'], ['frost']]);
  assert.equal(f.darf({ form: 'welle', element: 'frost', verstaerker: [] }).ok, false);
  const a = f.angebot();
  assert.equal(a.optionen.length, 3);
  assert.equal(f.waehle(a.optionen[0]).ok, false);           // zu wenig Splitter
  f.gibSplitter(50);
  assert.equal(f.waehle('aura').ok, false);                  // nicht im Angebot
  assert.equal(f.waehle(a.optionen[0]).ok, true);
  assert.equal(f.waehle(a.optionen[1]).ok, false);           // Stufe weiter, alte Option verworfen
  assert.ok(!f.hat(a.optionen[1]) && f.verlauf[0].verworfen.length === 2);
  const b = f.angebot();
  assert.ok(!b.optionen.includes('frost') && b.optionen.length === 3);
  while (f.angebot()) f.waehle(f.angebot().optionen[f.angebot().art === 'meister' ? 1 : 0]);   // ohne Doppelrune
  assert.equal(f.elemente.length, 3);                       // nie alle fünf
  assert.equal(f.maxVerstaerker, 1);
  const v = f.verstaerker;
  assert.equal(f.darf({ form: 'bolzen', element: 'frost', verstaerker: v }).ok, false);
  assert.ok(f.mods.reaktion > 1);
});

test('Speichern/Laden: gleicher Stand, gleiches nächstes Angebot', () => {
  const f = createRunenFortschritt({ seed: 11, startElement: 'erde' });
  f.gibSplitter(9); f.waehle(f.angebot().optionen[2]); f.waehle(f.angebot().optionen[0]);
  const z = JSON.parse(JSON.stringify(f.zustand()));
  const g = createRunenFortschritt({ seed: 99, startElement: 'feuer' });
  assert.equal(g.lade(z), true);
  assert.deepEqual(g.angebot(), f.angebot());
  assert.deepEqual([g.splitter, g.formen, g.elemente], [f.splitter, f.formen, f.elemente]);
  assert.equal(createRunenFortschritt({ alles: true }).darf({ form: 'aura', element: 'luft', verstaerker: ['groesse', 'dauer'] }).ok, true);
});
