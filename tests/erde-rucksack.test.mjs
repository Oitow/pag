import test from 'node:test';
import assert from 'node:assert/strict';
import { createInventar } from '../engine/gameplay/inventar.js';
import { taschenInhalt, verwendung } from '../labore/erde/js/rucksack.js';

test('Rucksack summiert Stapel, behält die wirkliche Belegung und die Inventarreihenfolge', () => {
  const inv = createInventar({ plaetze: 6, stapel: 3 });
  inv.gib('holz',5); inv.gib('axt',1); inv.gib('beeren',3);
  const vorher = inv.zustand();
  assert.equal(taschenInhalt(inv.plaetze).length,3);
  assert.equal(taschenInhalt(inv.plaetze,'Material')[0].n,5);
  assert.equal(taschenInhalt(inv.plaetze,'Ausrüstung')[0].name,'Steinaxt');
  assert.equal(taschenInhalt(inv.plaetze,'Proviant')[0].id,'beeren');
  assert.equal(inv.frei(),2);
  assert.deepEqual(inv.zustand(),vorher);
});

test('Hinweise nutzen Essensrisiko, Rezepte und Werkzeugstufen des Spiels', () => {
  assert.match(verwendung('fleisch'),/35 % Übelkeit/);
  assert.match(verwendung('eisenhacke'),/Stufe 4/);
  assert.match(verwendung('stoecke'),/Steinaxt/);
});
