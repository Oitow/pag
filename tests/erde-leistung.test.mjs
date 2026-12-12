// Wildgrund-Leistung: Bildschirm-Takt erkennen, Auflösungsstufen, Messfahrt-Auswertung (reine Logik).
import test from 'node:test';
import assert from 'node:assert/strict';
import { erkenneTakt, aufloesungsStufen, aufloesungZwecklos, MIN_PIXEL } from '../labore/erde/js/leistung.js';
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

test('Auflösung zwecklos: weniger Pixel, aber kaum schneller → zurück auf scharf (Handy 28 fps bei 0,6×)', () => {
  const st = aufloesungsStufen(1.5);
  const cpu = st.map(() => 0); cpu[0] = 35; cpu[4] = 34;              // CPU-gebunden: 1,5× → 0,95× bringt nichts
  assert.equal(aufloesungZwecklos(cpu, st, 4), 0);
  const gpu = st.map(() => 0); gpu[0] = 35; gpu[4] = 20;              // Pixel-gebunden: deutlich schneller → weiter senken
  assert.equal(aufloesungZwecklos(gpu, st, 4), -1);
  const kurz = st.map(() => 0); kurz[0] = 35; kurz[1] = 35;           // ein Schritt (~20 % Fläche) ist noch kein Beweis
  assert.equal(aufloesungZwecklos(kurz, st, 1), -1);
  assert.equal(aufloesungZwecklos([], st, 3), -1);
});

import { createAutoAufloesung } from '../labore/erde/js/leistung.js';
function regelung(max) {
  const a = createAutoAufloesung({renderer:{setPixelRatio(){}}, dpr:2, ziel:60});
  a.setzeMax(max);
  return a;
}
test('Stabile 36 fps: Schärfe zurück, erst nach echtem Ortswechsel neu messen', () => {
  const a = regelung(1.34);
  for (let i=0;i<360;i++) a.bild(1000/36, true);
  assert.equal(a.pixel,1.34);
  assert.match(a.text(), /Test in/);
  a.bild(80000,false);
  for (let i=0;i<10;i++) a.bild(28,false);
  assert.match(a.text(), /Test in/);
  for (let i=0;i<80;i++) a.bild(28,false);
  assert.ok(a.pixel < 1.34);
  assert.doesNotMatch(a.text(), /Test in/);
});
test('Auch die kleinste Stufe erkennt nutzlose Reduktion, feste Werte bleiben fest', () => {
  const a = regelung(0.75);
  for(let i=0;i<350;i++) a.bild(30);
  assert.equal(a.pixel,0.75);
  assert.match(a.text(),/Test in/);
  a.setzeZiel('aus');
  for(let i=0;i<200;i++) a.bild(40,true);
  assert.equal(a.pixel,0.75);
});
