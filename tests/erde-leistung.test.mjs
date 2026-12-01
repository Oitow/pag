// Wildgrund-Leistung: Bildschirm-Takt erkennen, Auflösungsstufen, Messfahrt-Auswertung (reine Logik).
import test from 'node:test';
import assert from 'node:assert/strict';
import { erkenneTakt, aufloesungsStufen, MIN_PIXEL } from '../labore/erde/js/leistung.js';
import { auswerten } from '../labore/erde/js/messfahrt.js';

test('Takt: 120-Hz-Bildschirm trotz einzelner langsamer Bilder, 60 Hz bei 30 fps', () => {
  const t120 = Array.from({ length: 200 }, (_, i) => (i % 4 ? 8.33 : 16.7));
  assert.equal(erkenneTakt(t120), 120);
  assert.equal(erkenneTakt(Array(200).fill(33.3)), 60);    // langsam = kein Beweis für einen schnellen Bildschirm
  assert.equal(erkenneTakt([8.3, 8.3]), 60);               // zu wenig Daten → vorsichtig 60
});

test('Auflösungsstufen: fallend, beginnen bei max, enden bei min', () => {
  const st = aufloesungsStufen(1.5).map((s) => s.pixel);
  assert.equal(st[0], 1.5);
  assert.equal(st[st.length - 1], MIN_PIXEL);
  for (let i = 1; i < st.length; i++) assert.ok(st[i] < st[i - 1] && st[i] > st[i - 1] * 0.8, 'Schritte ~12 %');
  assert.deepEqual(aufloesungsStufen(0.5), [{ pixel: 0.5 }]);   // max unter min: nur eine Stufe
});

test('Messfahrt-Auswertung: Mittel, 1 % tief, Ruckler', () => {
  const z = [...Array(99).fill(10), 100];
  const e = auswerten(z);
  assert.ok(Math.abs(e.fps - 1000 * 100 / 1090) < 1e-9);
  assert.equal(e.tief1, 10);          // das langsamste Prozent: 100 ms → 10 fps
  assert.equal(e.ruckler, 1);
  assert.equal(e.schlimmste, 100);
  assert.equal(auswerten([]).fps, 0);
});
