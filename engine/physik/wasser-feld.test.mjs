import test from 'node:test';
import assert from 'node:assert/strict';
import { createWasserFeld } from './wasser-feld.js';

const flach = () => 0;

test('Volumen bleibt beim Fließen erhalten und läuft in die Senke', () => {
  const senke = (x, z) => 0.03 * Math.min(1, Math.hypot(x - 0.5, z));
  const feld = createWasserFeld({ breite: 3, tiefe: 3, zelle: 0.1, boden: senke, verdunstung: { mmProStunde: 0, versickerungMmProStunde: 0 } });
  feld.wasserHinzu(-1, -1, 6);
  for (let i = 0; i < 60 * 20; i++) feld.schritt(1 / 60);
  assert.ok(Math.abs(feld.gesamtLiter() - 6) < 1e-6, `gesamt ${feld.gesamtLiter()}`);
  assert.ok(feld.tiefeAn(0.5, 0) > feld.tiefeAn(-1, -1), 'Wasser sammelt sich unten');
});

test('flache Pfütze (≈2 mm) trocknet in etwa einer Stunde', () => {
  const feld = createWasserFeld({ breite: 2, tiefe: 2, zelle: 0.1, boden: flach });
  for (let x = -0.45; x < 0.5; x += 0.1) for (let z = -0.45; z < 0.5; z += 0.1) feld.wasserHinzu(x, z, 0.02);
  const start = feld.gesamtLiter();
  feld.zeitraffer = 120;                       // 30 s echt = 1 h Spielzeit
  for (let i = 0; i < 30 * 15; i++) feld.schritt(1 / 30);
  assert.ok(feld.gesamtLiter() > start * 0.2, 'nach 30 min noch Wasser da');
  for (let i = 0; i < 30 * 20; i++) feld.schritt(1 / 30);
  assert.ok(feld.gesamtLiter() < 0.01, `nach 70 min trocken, noch ${feld.gesamtLiter()} l`);
  assert.ok(feld.naesseAn(0, 0) > 0, 'Boden bleibt nach dem Wasser noch nass');
  const b = feld.bilanz();
  assert.ok(Math.abs(b.hinzu - b.verdunstet - b.versickert - b.gesamt) < 1e-6);
});

test('Entziehen nimmt höchstens, was da ist', () => {
  const feld = createWasserFeld({ breite: 1, tiefe: 1, zelle: 0.1, boden: flach });
  feld.wasserHinzu(0, 0, 2);
  const genommen = feld.wasserEntziehen(0, 0, 0.3, 5);
  assert.ok(Math.abs(genommen - 2) < 1e-9);
  assert.ok(feld.gesamtLiter() < 1e-9);
});

test('deterministisch: gleicher Ablauf, gleiches Ergebnis', () => {
  const lauf = () => {
    const f = createWasserFeld({ breite: 2, tiefe: 2, zelle: 0.1, boden: (x, z) => 0.01 * x });
    f.wasserHinzu(0.3, 0.2, 3);
    for (let i = 0; i < 300; i++) f.schritt(1 / 60);
    return Array.from(f.raster.tiefe).join(',');
  };
  assert.equal(lauf(), lauf());
});
