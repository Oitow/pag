import test from 'node:test';
import assert from 'node:assert/strict';
import { createGefaess } from './gefaess.js';

const eimer = () => createGefaess({ radiusOben: 0.14, radiusUnten: 0.11, hoehe: 0.17 });
const grad = g => g * Math.PI / 180;

function kippen(e, winkel, sekunden) {
  let aus = 0;
  for (let i = 0; i < sekunden * 60; i++) { e.kippung = winkel; aus += e.schritt(1 / 60).ausWasser; }
  return aus;
}

test('Eimer fasst rund 8 Liter', () => {
  assert.ok(Math.abs(eimer().kapazitaet - 8.4) < 0.4);
});

test('halbvoller Eimer gießt erst, wenn der Spiegel über die Randkante kommt', () => {
  const e = eimer();
  e.wasser = 4;
  assert.equal(kippen(e, grad(20), 2), 0, 'bei 20° bleibt alles drin');
  const aus = kippen(e, grad(75), 3);
  assert.ok(aus > 2, `bei 75° läuft es aus (${aus.toFixed(2)} l)`);
  assert.ok(Math.abs(aus + e.wasser - 4) < 1e-9, 'Volumen bleibt erhalten');
  assert.ok(kippen(e, grad(150), 4) > 0 && e.wasser < 0.05, 'auf dem Kopf fast leer');
});

test('Ausfluss steigt mit der Kippung (Überfall h^1,5)', () => {
  const rate = winkel => { const e = eimer(); e.wasser = 7; e.kippung = winkel; e.schritt(1 / 60); e.kippung = winkel; e.schritt(1 / 60); return e.ausflussRate(); };
  assert.ok(rate(grad(60)) > rate(grad(30)));
  assert.ok(rate(grad(30)) > 0);
});

test('Schöpfen füllt bis zum Außenspiegel, Sand bleibt bis zur starken Kippung drin', () => {
  const e = eimer();
  e.sand = 2;
  let rein = 0;
  for (let i = 0; i < 120; i++) rein += e.schoepfen(0.05, 3 - rein, 1 / 60);
  assert.ok(Math.abs(rein - 3) < 1e-9, 'höchstens verfügbar');
  for (let i = 0; i < 120; i++) e.schoepfen(0.05, Infinity, 1 / 60);
  assert.ok(e.wasser > 6.2 && e.wasser < e.kapazitaet, `voll mit Wasser in den Poren: ${e.wasser.toFixed(2)}`);
  kippen(e, grad(90), 2);
  assert.ok(e.sand === 2, 'bei 90° rutscht kein Sand');
  let sand = 0;
  for (let i = 0; i < 180; i++) { e.kippung = grad(150); sand += e.schritt(1 / 60).ausSand; }
  assert.ok(sand > 1.9 && e.sand < 0.1);
});
