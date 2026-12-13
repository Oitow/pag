import { test } from 'node:test';
import assert from 'node:assert/strict';
import { erzeugeBauplan } from '../world/bauplan.js';
import { createZerstoerung } from './zerstoerung.js';

const haus = () => erzeugeBauplan({ seed: 7, art: 'haus', stil: 'holz', geschosse: 1 });
const dachMitte = plan => { const d = plan.teile.filter(p => p.typ === 'dach'); return { x: d[0].x, y: d[0].y, z: d[0].z }; };

test('zerstoerung: gleicher Treffer = gleiches Ergebnis, Zustand lässt sich laden', () => {
  const plan = haus(), pu = dachMitte(plan);
  const a = createZerstoerung({ plan }).trefferAn(pu, 6, 500), b = createZerstoerung({ plan }).trefferAn(pu, 6, 500);
  assert.deepEqual(a, b);
  const z = createZerstoerung({ plan }); z.trefferAn(pu, 6, 500);
  const z2 = createZerstoerung({ plan }); z2.laden(z.zustand());
  assert.deepEqual(z2.zustand(), z.zustand());
});

test('zerstoerung: Fundament bleibt, höchstens 3 Wellen, Schaden fällt mit Abstand', () => {
  const plan = haus(), z = createZerstoerung({ plan });
  const r = z.trefferAn({ x: 0, y: 1, z: 0 }, 50, 100000);
  assert.ok(r.wellen.length >= 1 && r.wellen.length <= 3);
  const fund = new Set(plan.teile.filter(p => p.typ === 'fundament').map(p => p.id));
  assert.ok(!r.kaputt.some(id => fund.has(id)));
  assert.deepEqual(createZerstoerung({ plan }).trefferAn({ x: 500, y: 0, z: 0 }, 5, 1000), { kaputt: [], wellen: [] });
});

test('zerstoerung: Dach fällt, wenn die Wände weg sind', () => {
  const plan = haus(), z = createZerstoerung({ plan });
  const waende = plan.teile.filter(p => p.typ === 'wand').map(p => p.id);
  const dach = plan.teile.filter(p => p.typ === 'dach').map(p => p.id);
  const r = z.trefferAn({ x: 0, y: 1.5, z: 0 }, 50, 100000);
  assert.ok(waende.every(id => r.kaputt.includes(id)));
  assert.ok(dach.every(id => r.kaputt.includes(id)));
});

test('zerstoerung: Feuer schadet Holz mehr als Meteor, Stein hält mehr aus', () => {
  const zahl = (stil, art) => {
    const plan = erzeugeBauplan({ seed: 3, art: 'haus', stil, geschosse: 1 });
    return createZerstoerung({ plan }).trefferAn({ x: 0, y: 1.5, z: 0 }, 6, 90, { art }).wellen.flat().length;
  };
  assert.ok(zahl('holz', 'feuer') > zahl('holz', 'meteor'));
  assert.ok(zahl('stein', 'meteor') <= zahl('holz', 'meteor'));
});
