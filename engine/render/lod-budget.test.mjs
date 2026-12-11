import test from 'node:test';
import assert from 'node:assert/strict';
import { planeLodBudget } from './lod-budget.js';

const baum = (id, prioritaet, wunsch = 0) => ({ id, prioritaet, wunsch, kosten: [90, 30, 2] });
const stufen = ({ eintraege }) => eintraege.map(({ objekt, stufe }) => [objekt.id, stufe]);

test('Günstige Silhouetten bleiben beim Detail-Upgrade erhalten', () => {
  const plan = planeLodBudget([baum(2, 20), baum(1, 50), baum(3, 5)], 95);
  assert.deepEqual(stufen(plan), [[1, 0], [2, 2], [3, 2]]);
  assert.equal(plan.dreiecke, 94);
});

test('Zuweisung ist bei gleicher Priorität unabhängig von der Eingabereihenfolge', () => {
  const a = baum(3, 15);
  const b = baum(1, 15);
  assert.deepEqual(stufen(planeLodBudget([a, b], 2)), [[1, 2]]);
  assert.deepEqual(stufen(planeLodBudget([b, a], 2)), [[1, 2]]);
});

test('Wunschstufe und instanzspezifische Kosten begrenzen die Verfeinerung', () => {
  const a = { ...baum(1, 30, 1), kosten: [240, 80, 2] };
  const b = { ...baum(2, 20), kosten: [90, 10, 2] };
  const plan = planeLodBudget([a, b], 95);
  assert.deepEqual(stufen(plan), [[1, 1], [2, 1]]);
  assert.equal(plan.dreiecke, 90);
  assert.equal(a.wunsch, 1);
});

test('breit: erst alle auf die zweitgünstigste Stufe, dann Details nach Priorität', () => {
  const viele = [baum(1, 50), baum(2, 40), baum(3, 30), baum(4, 20, 2)];   // 4 will nur das Foto
  // ohne breit: 1 bekommt das teuerste (90), 2 und 3 bleiben Foto
  assert.deepEqual(stufen(planeLodBudget(viele, 100)), [[1, 0], [2, 2], [3, 2], [4, 2]]);
  // mit breit: 1–3 einfache Stufe (je 30), Rest reicht nicht für Details; 4 bleibt beim Wunsch Foto
  const plan = planeLodBudget(viele, 100, { breit: true });
  assert.deepEqual(stufen(plan), [[1, 1], [2, 1], [3, 1], [4, 2]]);
  assert.equal(plan.dreiecke, 92);
});
