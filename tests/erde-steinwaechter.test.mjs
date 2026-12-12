import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWaechter, hatWaechter, wurfBahn, K } from '../labore/erde/js/steinwaechter-regeln.js';

const lauf = (w, sek, ctx, dt = 0.05) => { const e = []; for (let t = 0; t < sek; t += dt) e.push(...w.step(dt, ctx)); return e; };

test('Steinwächter: nicht jeder Steinkreis, aber etwa jeder zweite, deterministisch', () => {
  const ids = Array.from({ length: 200 }, (_, i) => 'steinkreis:' + i), a = ids.filter((i) => hatWaechter(1337, i));
  assert.deepEqual(a, ids.filter((i) => hatWaechter(1337, i)));
  assert.ok(a.length > 70 && a.length < 130, 'Anzahl ' + a.length);
});

test('Steinwächter: erwacht nur nachts und nur nahe am Kreis', () => {
  const nah = { sx: 20, sz: 0, dunkel: 1 };
  assert.equal(lauf(createWaechter({ seed: 1 }), 5, { ...nah, dunkel: 0 }).length, 0);
  assert.equal(lauf(createWaechter({ seed: 1 }), 5, { ...nah, sx: 60 }).length, 0);
  const w = createWaechter({ seed: 1 });
  assert.equal(lauf(w, 0.2, nah)[0]?.typ, 'erwacht');
  lauf(w, 3.2, nah); assert.equal(w.s.zustand, 'jagen');
});

test('Steinwächter: Schlag-Kreislauf mit Aufprall am Ziel, verwundbar nur kniend, 20 Axttreffer', () => {
  const w = createWaechter({ seed: 2, wach: true, tagEgal: true });
  w.s.kurs = 0;
  const ctx = { sx: 5, sz: 0, dunkel: 1 }, gesehen = new Set(), e = [];
  for (let t = 0; t < 8 && !w.verwundbar; t += 0.05) { e.push(...w.step(0.05, ctx)); gesehen.add(w.s.zustand); }
  assert.ok(['ausholen', 'schlag', 'knien'].every((z) => gesehen.has(z)), [...gesehen].join());
  const ap = e.find((x) => x.typ === 'aufprall');
  assert.ok(ap && Math.abs(ap.x - K.REICH) < 0.5 && ap.r === K.AUFPRALL_R);
  assert.equal(w.schade(2).tot, false);
  let letzter; for (let i = 0; i < 19; i++) letzter = w.schade(2);
  assert.ok(letzter.tot && w.s.zustand === 'tot');
  assert.equal(w.step(0.05, ctx)[0].typ, 'besiegt');
  const k = createWaechter({ seed: 2, wach: true, tagEgal: true });
  assert.equal(k.schade(2).treffer, false);
});

test('Steinwächter: Morgengrauen oder Leine → zurück, schlafen, heilen; unter 30 % schneller', () => {
  const w = createWaechter({ seed: 3, wach: true });
  w.s.x = 30; w.s.leben = 10;
  lauf(w, 2, { sx: 60, sz: 0, dunkel: 0.1 });
  assert.equal(w.s.zustand, 'heimkehr');
  lauf(w, 30, { sx: 60, sz: 0, dunkel: 0.1 });
  assert.equal(w.s.zustand, 'schlaf'); assert.ok(w.s.leben > 10);
  const l = createWaechter({ seed: 3, wach: true, tagEgal: true }); l.s.x = 69.5; l.s.kurs = 0;
  lauf(l, 1, { sx: 100, sz: 0, dunkel: 1 }); assert.equal(l.s.zustand, 'heimkehr');
  const a = createWaechter({ seed: 3, wach: true, tagEgal: true }), b = createWaechter({ seed: 3, wach: true, tagEgal: true }); b.s.leben = 5; a.s.kurs = b.s.kurs = 0;
  lauf(a, 2, { sx: 40, sz: 0, dunkel: 1 }); lauf(b, 2, { sx: 40, sz: 0, dunkel: 1 });
  assert.ok(b.s.x > a.s.x * 1.3);
});

test('Steinwächter: Wurfbahn landet am Ziel', () => {
  const a = { x: 0, y: 8, z: 0 }, b = { x: 20, y: 0, z: -9 }, v = wurfBahn(a, b, 1.6);
  const T = 1.6, y = a.y + v.vy * T - 0.5 * 9.81 * T * T;
  assert.ok(Math.abs(a.x + v.vx * T - b.x) < 1e-9 && Math.abs(y - b.y) < 1e-9);
});
