import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKippkoerper } from './kippkoerper.js';

const hang = (steig) => ({ bodenHoehe: (x) => steig * x });
const fallen = (opts, dt = 1 / 60) => {
  const schlaege = [];
  const b = createKippkoerper({ laenge: 14, dicke: 0.3, krone: 0.3, ...opts, onAufschlag: (t, p) => schlaege.push({ t, p }) });
  for (let i = 0; i < 20 / dt && b.update(dt) === 'faellt'; i++);
  return { b, schlaege };
};

test('flacher Boden: 14-m-Baum kippt in Schlagrichtung, schlägt hart auf, prallt kurz und liegt', () => {
  const { b, schlaege } = fallen({ welt: hang(0), fuss: { x: 0, y: 0, z: 0 }, richtung: { x: 3, z: 4 } });
  assert.ok(b.liegt);
  assert.ok(b.winkel > 1.5 && b.winkel <= Math.PI / 2, `Winkel ${b.winkel}`);
  const s = b.punkt(1);
  assert.ok(Math.abs(s.x / s.z - 0.75) < 1e-9 && Math.hypot(s.x, s.z) > 13.9, 'Spitze liegt in Kipprichtung');
  assert.ok(Math.abs(s.y - 0.3) < 0.01, 'liegt auf, steckt nicht drin');
  assert.ok(b.zeit > 1.5 && b.zeit < 5, `Fallzeit ${b.zeit} s`);
  assert.ok(schlaege[0].t > 10 && schlaege.length >= 2, 'harter Aufschlag + Nachprall');
  assert.ok(schlaege[1].t < schlaege[0].t * 0.5);
});

test('Hang: bergauf liegt er steiler, bergab über die Waagerechte hinaus; dicke Krone setzt früher auf', () => {
  const auf = fallen({ welt: hang(0.5), fuss: { x: 0, y: 0, z: 0 }, richtung: { x: 1, z: 0 } }).b;
  const ab = fallen({ welt: hang(-0.5), fuss: { x: 0, y: 0, z: 0 }, richtung: { x: 1, z: 0 } }).b;
  assert.ok(auf.liegt && ab.liegt);
  assert.ok(Math.abs(auf.winkel - (Math.PI / 2 - Math.atan(0.5))) < 0.06, `bergauf ${auf.winkel}`);
  assert.ok(Math.abs(ab.winkel - (Math.PI / 2 + Math.atan(0.5))) < 0.06, `bergab ${ab.winkel}`);
  const dick = fallen({ welt: hang(0), fuss: { x: 0, y: 0, z: 0 }, krone: 2.5 }).b;
  assert.ok(dick.winkel < 1.45 && dick.punkt(1).y > 2.4);
});

test('Kuppe: setzt vor dem Schwerpunkt auf und kippt darüber weiter, bis die Krone liegt; lage lädt genau so', () => {
  const kuppe = { bodenHoehe: (x) => 3 * Math.exp(-(((x - 5) / 2) ** 2)) };
  const { b } = fallen({ welt: kuppe, fuss: { x: 0, y: kuppe.bodenHoehe(0), z: 0 }, richtung: { x: 1, z: 0 }, krone: 1 });
  assert.ok(b.liegt && b.versatz > 3, `über die Kuppe gekippt (versatz ${b.versatz})`);
  const s = b.punkt(1);
  assert.ok(s.y - kuppe.bodenHoehe(s.x) < 1 + 0.35, `Krone liegt auf (${(s.y - kuppe.bodenHoehe(s.x)).toFixed(2)} m)`);
  const g = createKippkoerper({ welt: kuppe, richtung: { x: 1, z: 0 }, laenge: 14, lage: JSON.parse(JSON.stringify(b.zustand())) });
  assert.ok(g.liegt && Math.abs(g.punkt(1).x - s.x) < 1e-3 && Math.abs(g.ursprung().y - b.ursprung().y) < 1e-3);
});

test('deterministisch und bildratenfest; geladen liegt er sofort', () => {
  const a = fallen({ welt: hang(0.2), fuss: { x: 2, y: 0.4, z: -1 }, richtung: { x: -1, z: 1 } }, 1 / 60).b;
  const b = fallen({ welt: hang(0.2), fuss: { x: 2, y: 0.4, z: -1 }, richtung: { x: -1, z: 1 } }, 1 / 24).b;
  assert.equal(a.winkel, b.winkel); assert.equal(a.zeit, b.zeit);
  const z = createKippkoerper({ welt: hang(0.2), fuss: { x: 2, y: 0.4, z: -1 }, richtung: { x: -1, z: 1 }, laenge: 14, winkel: a.zustand().winkel });
  assert.equal(z.update(1), 'liegt'); assert.ok(Math.abs(z.winkel - a.winkel) < 1e-4);
});
