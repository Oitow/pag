import test from 'node:test';
import assert from 'node:assert/strict';
import { createNahwelt } from './nahwelt.js';
import { createKugelRegion } from './kugel-region.js';
import { createKoerperWelt } from '../gameplay/koerper.js';

const R = 100_000;
// Gelände als Funktion der Richtung: Form in Metern um einen festen Ort (unabhängig von der Nahwelt selbst)
function gelaende(breite, laenge, form) {
  const ort = createKugelRegion({ radius: R, breite, laenge });
  return (dx, dy, dz) => { const p = ort.position([dx, dy, dz]); return form(p.x, p.z); };
}
const richtung = (breite, laenge) => {
  const a = breite * Math.PI / 180, b = laenge * Math.PI / 180;
  return [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)];
};

test('Lokal ↔ Welt: hin und zurück genau, y ist die Höhe über dem Meer (auch am Pol)', () => {
  for (const [breite, laenge] of [[0, 0], [47.3, 8.5], [89.99, -120]]) {
    const nah = createNahwelt({ radius: R, mitte: richtung(breite, laenge), hoehe: () => 0 });
    const w = nah.zuWelt(830, 412.5, -275);
    assert.ok(Math.abs(Math.hypot(...w) - (R + 412.5)) < 1e-6);
    const p = nah.zuLokal(...w);
    assert.ok(Math.hypot(p.x - 830, p.y - 412.5, p.z + 275) < 1e-6);
    // Rahmen rechtshändig (x × y = z): sonst fliegen Würfe gespiegelt und Drehungen sind keine Drehungen
    const { ursprung: o, z } = nah.rahmen(), n = nah.zuWelt(0, 0, 1);   // lokales +z muss die z-Achse des Rahmens sein
    const dz = n.map((k, i) => k - o[i]);
    assert.ok(Math.hypot(dz[0] - z[0], dz[1] - z[1], dz[2] - z[2]) < 1e-4);
  }
});

test('Höhe aus dem Zwischenspeicher passt zur Quelle; invalidiere() holt Änderungen; Bauflächen nur in Reichweite', () => {
  let hub = 0;
  const huegel = gelaende(30, 40, (x, z) => 20 + 6 * Math.sin(x / 9) * Math.cos(z / 7) + hub);
  const nah = createNahwelt({ radius: R, mitte: richtung(30, 40), hoehe: huegel, boden: () => 30 });
  for (const [x, z] of [[0, 0], [3.3, -7.1], [40.2, 12.9], [-120.7, 88.1]]) {
    const echt = huegel(...nah.oben(x, z));
    assert.ok(Math.abs(nah.bodenHoehe(x, z) - echt) < 0.01, `bei ${x}/${z}`);
  }
  hub = 2;
  assert.ok(nah.bodenHoehe(1, 1) < 25);
  nah.invalidiere();
  assert.ok(Math.abs(nah.bodenHoehe(1, 1) - huegel(...nah.oben(1, 1))) < 0.01);
  assert.equal(nah.bodenHoehe(0, 0, 29.8), 30);                  // Fuß knapp unter der Baufläche → steigt hinauf
  assert.ok(nah.bodenHoehe(0, 0, 10) < 30);                      // weit darunter → Gelände
});

test('Vertrag mit koerper: ein Stein rutscht den Hang auf der Kugel hinab und kommt in der Ebene zur Ruhe', () => {
  const hang = gelaende(-12, 75, (x) => (x < 12 ? 50 - 0.9 * x : 50 - 0.9 * 12));
  const nah = createNahwelt({ radius: R, mitte: richtung(-12, 75), hoehe: hang });
  const physik = createKoerperWelt({ welt: nah });
  const stein = physik.neu({ pos: { x: 0, z: 0 }, radius: 0.2 });
  assert.ok(Math.abs(stein.pos.y - (50 + 0.2)) < 0.05);
  for (let i = 0; i < 60 * 12 && !stein.ruht; i++) physik.update(1 / 60);
  assert.ok(stein.pos.x > 12, `liegt bei x = ${stein.pos.x.toFixed(2)}`);
  assert.ok(stein.ruht);
  assert.ok(Math.abs(stein.pos.y - (50 - 10.8 + 0.2)) < 0.05);
});

test('Hindernisse aus Weltkoordinaten schieben lokal hinaus, darüber hinweg nicht', () => {
  const nah = createNahwelt({ radius: R, mitte: richtung(10, 10), hoehe: () => 5, hindernisse: () => [stamm] });
  const fuss = nah.zuWelt(5, 5, 0);
  const stamm = [{ x: fuss[0], y: fuss[1], z: fuss[2], r: 1, h: 2 }];
  const s = nah.hindernisse(4.5, 0, 0.3);
  assert.ok(s && s.x < -0.7 && Math.abs(s.z) < 1e-3);
  assert.equal(nah.hindernisse(4.5, 0, 0.3, { y: 7.5, hoehe: 0.6 }), null);
  assert.equal(nah.hindernisse(-3, 0, 0.3), null);
});

test('Umsetzen: Punkte behalten ihre Lage auf dem Planeten, folge() erst ab der Grenze', () => {
  const nah = createNahwelt({ radius: R, mitte: richtung(52, 13), hoehe: () => 0, umsetzenAb: 1000 });
  const stein = { x: 950, y: 3, z: -40 }, welt = nah.zuWelt(stein.x, stein.y, stein.z);
  let aufrufe = 0;
  nah.onUmsetzen((neu) => { aufrufe++; neu(stein); });
  assert.equal(nah.folge(...nah.zuWelt(900, 0, 0)), false);
  assert.equal(nah.folge(...nah.zuWelt(1100, 0, 0)), true);
  assert.equal(aufrufe, 1);
  assert.ok(Math.abs(Math.hypot(stein.x, stein.z) - Math.hypot(150, 40)) < 0.05 && stein.x < -140);   // Nordrichtung dreht sich leicht mit
  const jetzt = nah.zuWelt(stein.x, stein.y, stein.z);
  assert.ok(Math.hypot(jetzt[0] - welt[0], jetzt[1] - welt[1], jetzt[2] - welt[2]) < 1e-6);
});
