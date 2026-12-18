import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrahl } from './strahl.js';
import { createGefaess } from './gefaess.js';

test('Umgießen: was Eimer A verliert, landet in Eimer B (Volumenerhalt)', () => {
  const a = createGefaess(), b = createGefaess(), strahl = createStrahl({ max: 600, seed: 3 });
  a.wasser = 6;
  // A hängt bei z = 0 in 0,6 m Höhe, B steht 0,25 m weiter auf dem Boden, Öffnung bei y = 0,17.
  let amBoden = 0;
  const welt = {
    bodenHoehe: () => 0, flaechen: [],
    gefaesse: [{ x: 0, y: 0.17, z: 0.3, r: 0.13, nimm: (l, art) => b.nimm(l, art) }],
    landen: p => { amBoden += p.liter; },
  };
  for (let i = 0; i < 60 * 6; i++) {
    a.kippung = Math.min(2.2, i / 60);
    const { ausWasser, tempo } = a.schritt(1 / 60);
    if (ausWasser > 0) strahl.ausstoss({ x: 0, y: 0.6, z: 0.12 }, { x: 0, y: 0, z: tempo * 0.5 }, ausWasser);
    strahl.schritt(1 / 60, welt);
    b.schritt(1 / 60);
  }
  for (let i = 0; i < 120; i++) strahl.schritt(1 / 60, welt);
  assert.ok(a.wasser < 0.1, 'A ist leer');
  assert.ok(b.wasser > 4, `B hat ${b.wasser.toFixed(2)} l`);
  assert.ok(Math.abs(a.wasser + b.wasser + amBoden + strahl.unterwegsLiter() - 6) < 1e-6);
});

test('Pool voll: Volumen geht nicht verloren', () => {
  const s = createStrahl({ max: 20, seed: 1, spritzer: false });
  for (let i = 0; i < 100; i++) s.ausstoss({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, 0.05);
  assert.equal(s.aktive, 20);
  assert.ok(Math.abs(s.unterwegsLiter() - 5) < 1e-9);
});

test('Rutsche: Wasser gleitet die Rinne hinab und fliegt am Ende ab', () => {
  const neig = 0.3, n = { x: 0, y: Math.cos(neig), z: -Math.sin(neig) };     // fällt Richtung −z
  const a = { x: 0, y: 1, z: 0 }, laenge = 3, b = { x: 0, y: 1 - Math.sin(neig) * laenge, z: -Math.cos(neig) * laenge };
  const rinne = { normale: n, punkt: a, reibung: 0.08, rinne: { a, b },
    grenzen: (x, y, z) => Math.abs(x) < 0.15 && z <= 0.05 && z >= b.z };
  const s = createStrahl({ max: 50, seed: 2, spritzer: false });
  const landungen = [];
  s.ausstoss({ x: 0.05, y: 1.3, z: -0.2 }, { x: 0, y: 0, z: 0 }, 0.01);
  for (let i = 0; i < 400 && s.aktive; i++) s.schritt(1 / 60, { bodenHoehe: () => 0, flaechen: [rinne], landen: p => landungen.push(p) });
  assert.equal(landungen.length, 1);
  assert.ok(landungen[0].z < b.z - 0.1, `landet hinter dem Rinnenende (z=${landungen[0].z.toFixed(2)})`);
  assert.ok(Math.abs(landungen[0].x) < 0.1, 'Rinne hält es mittig');
});

test('deterministisch per Seed', () => {
  const lauf = () => {
    const s = createStrahl({ seed: 9 });
    for (let i = 0; i < 30; i++) { s.ausstoss({ x: 0, y: 1, z: 0 }, { x: 0.3, y: 0, z: 1 }, 0.03); s.schritt(1 / 60, { bodenHoehe: () => 0 }); }
    return Array.from(s.partikel.x.slice(0, s.aktive)).join(',');
  };
  assert.equal(lauf(), lauf());
});
