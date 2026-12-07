import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlussPegel, furt } from '../labore/erde/js/fluss-pegel.js';

test('Regen hebt den Pegel verzögert, danach fällt er über Stunden', () => {
  const p = createFlussPegel();
  p.update(1, 1);
  const frueh = p.anstieg;
  assert.ok(frueh > 0 && frueh < 0.3);
  p.update(5, 1);
  const hoch = p.anstieg;
  assert.ok(hoch > frueh * 2);
  p.update(24, 0);
  assert.ok(p.anstieg < hoch * 0.5);
});

test('Anstieg bleibt zwischen 0 und maxAnstieg', () => {
  const p = createFlussPegel({ maxAnstieg: 1 });
  p.update(500, 1);
  assert.ok(p.anstieg <= 1 && p.anstieg > 0.9);
  p.update(500, 0);
  assert.ok(p.anstieg >= 0 && p.anstieg < 0.01);
});

test('Furt-Schwellen: knietief gehbar, hüfttief langsam, tief + Strömung nicht gehbar', () => {
  assert.equal(furt({ tiefe: 0, stroemung: 1 }).tempo, 1);
  const knie = furt({ tiefe: 0.4, stroemung: 0.5 });
  const huefte = furt({ tiefe: 0.9, stroemung: 0.5 });
  const tief = furt({ tiefe: 1.2, stroemung: 0.8 });
  assert.ok(knie.gehbar && huefte.gehbar && !tief.gehbar);
  assert.ok(huefte.tempo < knie.tempo && huefte.abdrift > knie.abdrift);
  assert.ok(tief.gefahr > huefte.gefahr && tief.gefahr > 0.6);
});

test('zustand/lade übernimmt den Pegel', () => {
  const a = createFlussPegel(); a.update(8, 1);
  const b = createFlussPegel(); b.lade(JSON.parse(JSON.stringify(a.zustand())));
  assert.equal(b.anstieg, a.anstieg);
});
