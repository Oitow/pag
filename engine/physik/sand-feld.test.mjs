import test from 'node:test';
import assert from 'node:assert/strict';
import { createSandFeld } from './sand-feld.js';

const ruhen = (sand, max = 600) => { for (let i = 0; i < max && !sand.ruht; i++) sand.schritt(1 / 30); };

// Steilste Neigung zwischen direkten Nachbarn in Grad.
function steilste(sand) {
  const { nx, nz, zelle, grund, dicke } = sand.raster;
  let max = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx - 1; i++) {
    const k = j * nx + i, d = Math.abs(grund[k] + dicke[k] - grund[k + 1] - dicke[k + 1]);
    if (dicke[k] > 0 || dicke[k + 1] > 0) max = Math.max(max, Math.atan(d / zelle) * 180 / Math.PI);
  }
  return max;
}

test('Haufen rutscht auf den Schüttwinkel und behält sein Volumen', () => {
  const sand = createSandFeld({ breite: 2, tiefe: 2, zelle: 0.05 });
  sand.auftragen(0, 0, 0.1, 6);
  ruhen(sand);
  assert.ok(sand.ruht, 'Haufen kommt zur Ruhe');
  assert.ok(Math.abs(sand.gesamtLiter() - 6) < 1e-6);
  const w = steilste(sand);
  assert.ok(w <= 35.5 && w > 25, `trocken ${w.toFixed(1)}°`);
});

test('nasser Sand hält steilere Hänge als trockener', () => {
  const trocken = createSandFeld({ breite: 2, tiefe: 2, zelle: 0.05 });
  const nass = createSandFeld({ breite: 2, tiefe: 2, zelle: 0.05 });
  for (const s of [trocken, nass]) s.auftragen(0, 0, 0.1, 6);
  nass.befeuchten(0, 0, 1, 50);
  ruhen(trocken); ruhen(nass);
  assert.ok(steilste(nass) > steilste(trocken) + 5);
  assert.ok(nass.hoeheAn(0, 0) > trocken.hoeheAn(0, 0));
});

test('Ziehen macht Mulde und Wall, Volumen = Feld + Eimer', () => {
  const sand = createSandFeld({ breite: 3, tiefe: 3, zelle: 0.05, dicke: 0.2 });
  const vorher = sand.gesamtLiter();
  const eimer = sand.ziehen(-0.8, 0, 0.8, 0, 0.26, 0.08, { maxLiter: 3 });
  assert.ok(eimer > 0 && eimer <= 3, `Eimer ${eimer}`);
  assert.ok(Math.abs(sand.gesamtLiter() + eimer - vorher) < 1e-6);
  assert.ok(sand.hoeheAn(0, 0) < 0.15, 'Mulde');
  assert.ok(sand.hoeheAn(0, 0.2) > 0.2, 'Wall daneben');
  ruhen(sand);
  assert.ok(sand.hoeheAn(0, 0) < 0.19, 'Mulde bleibt nach dem Rutschen');
});

test('Abtragen nimmt nie mehr als vorhanden', () => {
  const sand = createSandFeld({ breite: 1, tiefe: 1, zelle: 0.05, grundHoehe: 0.3 });
  sand.auftragen(0, 0, 0.1, 1);
  const genommen = sand.abtragen(0, 0, 0.2, 5);
  assert.ok(Math.abs(genommen - 1) < 1e-9);
  assert.ok(sand.hoeheAn(0, 0) >= 0.3 - 1e-9, 'Grund bleibt unangetastet');
});
