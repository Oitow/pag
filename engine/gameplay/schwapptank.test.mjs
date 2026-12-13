import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSchwapptank } from './schwapptank.js';

test('Ein kurzer Lenkimpuls lässt den halb vollen Bottich nachschwingen und dann ruhen', () => {
  const tank = createSchwapptank({ fuellung: 0.5 });
  const start = tank.liter;
  for (let i = 0; i < 12; i++) tank.schritt(2, -9.81, 0);
  assert.ok(tank.pegel(0.45, 0) > tank.pegel(-0.45, 0));
  assert.equal(tank.pegel(0, 0.45), tank.pegel(0, -0.45));
  let gegenwelle = false;
  for (let i = 0; i < 600; i++) {
    tank.schritt();
    if (tank.pegel(0.45, 0) < tank.pegel(-0.45, 0)) gegenwelle = true;
  }
  assert.ok(gegenwelle && tank.ruht);
  assert.equal(tank.liter, start);
  assert.equal(tank.aepfel.length, 6);
  for (const a of tank.aepfel) assert.ok(Math.abs(a.y - tank.pegel(a.x, a.z)) < a.radius);
  // 10 % Querneigung, 90 cm Durchmesser. In Ruhe müssen beide Ränder
  // relativ zur geneigten Ladefläche 9 cm Höhenunterschied haben.
  for (let i = 0; i < 600; i++) tank.schritt(0.981, -9.81, 0);
  assert.ok(tank.ruht);
  assert.ok(Math.abs(tank.pegel(0.45) - tank.pegel(-0.45) - 0.09) < 1e-6);
  tank.schritt();
  assert.ok(!tank.ruht);
});

test('Vollbremsung wirft Ladung nach vorn, bilanziert das Wasser und ist wiederholbar', () => {
  const tropfen = [], verloren = [];
  const tank = createSchwapptank({ seed: 7, anzahl: 9,
    onWasser: w => tropfen.push(w), onApfel: a => verloren.push(a) });
  const start = tank.liter;
  function bremsen() {
    tropfen.length = verloren.length = 0;
    for (let i = 0; i < 33; i++) tank.schritt(0, -9.81, -10);
    for (let i = 0; i < 600; i++) tank.schritt();
    const summe = tropfen.reduce((s, w) => s + w.liter, 0);
    assert.ok(summe > 0 && tank.liter > 0);
    assert.ok(Math.abs(start - summe - tank.liter) < 1e-9);
    assert.ok(Math.abs(summe - tank.verlust) < 1e-9);
    assert.ok(tropfen[0].vz < 0 && tropfen[0].z < 0);
    assert.ok(verloren.some(a => a.vz < 0 && a.z < 0));
    const alle = [...verloren, ...tank.aepfel];
    assert.equal(alle.length, 9);
    assert.equal(new Set(alle.map(a => a.id)).size, 9);
    return structuredClone({ tropfen, verloren, rest: tank.aepfel });
  }
  const vorher = bremsen();
  tank.neustart();
  assert.equal(tank.verlust, 0);
  assert.deepEqual(bremsen(), vorher);
});

test('Leere Wanne hält Kugeln auch bei gegenseitigem Kontakt am Rand zurück', () => {
  const tank = createSchwapptank({ fuellung: 0, anzahl: 9 });
  // Zwei Früchte treffen sich exakt am selben Punkt.
  const [a, b] = tank.aepfel;
  b.x = a.x; b.z = a.z;
  for (let i = 0; i < 120; i++) tank.schritt(4, -9.81, 3);
  for (let i = 0; i < 600; i++) tank.schritt();
  assert.ok(tank.ruht);
  assert.equal(tank.aepfel.length, 9);
  assert.equal(tank.verlust, 0);
  for (const a of tank.aepfel) {
    assert.equal(a.y, a.radius);
    assert.ok(Math.hypot(a.x, a.z) + a.radius <= 0.45 + 1e-9);
    for (const b of tank.aepfel) {
      if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= a.radius + b.radius - 0.001);
    }
  }
});
