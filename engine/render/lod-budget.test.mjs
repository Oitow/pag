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
