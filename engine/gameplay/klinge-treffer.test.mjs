import test from 'node:test';
import assert from 'node:assert/strict';
import { pruefeSchwung, createKlinge } from './klinge-treffer.js';

// Senkrechte Kapsel bei x=0, z=1 (vor dem Schwinger); die Klinge liegt waagerecht in z-Richtung und fegt in x.
const pfosten = (material, r = 0.06, extra = {}) => ({ id: 'p', kapseln: [{ a: { x: 0, y: 0, z: 1 }, b: { x: 0, y: 2, z: 1 }, r, teil: 'rumpf', material, ...extra }] });
const fege = (ziel, tempo, { schneide = { x: 1, y: 0, z: 0 }, unterschritte = 0 } = {}) => {
  const dt = 1 / 60, weg = tempo * dt;
  return pruefeSchwung({ griff0: { x: -weg / 2, y: 1, z: 0.2 }, spitze0: { x: -weg / 2, y: 1, z: 1.4 },
    griff1: { x: weg / 2, y: 1, z: 0.2 }, spitze1: { x: weg / 2, y: 1, z: 1.4 }, schneide0: schneide, schneide1: schneide,
    dt, ziele: [ziel], unterschritte });
};

test('schneller Schwung tunnelt nicht durch dünne Kapseln', () => {
  const ziel = pfosten('fleisch', 0.03);
  assert.equal(fege(ziel, 240, { unterschritte: 1 }), null, 'ohne Unterschritte springt die Klinge darüber hinweg');
  const e = fege(ziel, 240);
  assert.ok(e, 'mit Unterschritten wird der Kontakt gefunden');
  assert.equal(e.ziel, 'p');
  assert.ok(Math.abs(e.punkt.x) < 0.1 && Math.abs(e.punkt.z - 1) < 0.1, 'Kontaktpunkt liegt an der Kapsel');
});

test('Stein prallt immer ab, egal wie fest – Rückstoß mit Funken', () => {
  for (const tempo of [2, 8, 20, 60, 200]) {
    const e = fege(pfosten('stein', 0.3), tempo);
    assert.equal(e.art, 'abprall', `Tempo ${tempo}`);
    assert.ok(e.rueckstoss > 0.4 && e.funken);
  }
});

test('flacher Schlag schneidet nicht, derselbe Schlag mit der Schneide schon', () => {
  const ziel = pfosten('stroh', 0.18);
  assert.equal(fege(ziel, 15, { schneide: { x: 0, y: 1, z: 0 } }).art, 'abprall');
  assert.notEqual(fege(ziel, 15).art, 'abprall');
});

test('Abtrennung erst über der Schwelle; Rüstung und abtrennbar:false verhindern sie', () => {
  const arm = pfosten('fleisch', 0.05);
  assert.equal(fege(arm, 4).art, 'schnitt');
  assert.equal(fege(arm, 15).art, 'abtrennung');
  assert.notEqual(fege(pfosten('fleisch', 0.05, { abtrennbar: false }), 40).art, 'abtrennung');
  assert.equal(fege(pfosten('fleisch', 0.05, { ruestung: 'metall' }), 40).art, 'abprall');
  const leicht = fege(arm, 4), schwer = fege(pfosten('fleisch', 0.05, { abtrennbar: false }), 9);
  assert.ok(schwer.tiefe > leicht.tiefe, 'mehr Wucht = tieferer Schnitt');
});

test('Holz: Klinge bleibt stecken bis zum Herausziehen; Ablauf ist deterministisch', () => {
  const lauf = () => {
    const k = createKlinge({ waffe: 'schwert' });
    const ziel = pfosten('holz', 0.12);
    const log = [];
    for (let i = 0; i <= 12; i++) {
      const x = -0.6 + i * 0.1;
      const e = k.bewege({ x, y: 1, z: 0.2 }, { x, y: 1, z: 1.4 }, { x: 1, y: 0, z: 0 }, 1 / 60, [ziel]);
      log.push(e ? [e.art, +e.wucht.toFixed(6), +e.punkt.x.toFixed(6)] : null);
    }
    return { log, steckt: !!k.steckt, raus: k.herausziehen(), danach: k.steckt };
  };
  const a = lauf();
  assert.deepEqual(a.log.filter(Boolean).map((x) => x[0]), ['stecken'], 'genau ein Treffer, danach hängt die Klinge fest');
  assert.equal(a.steckt, true);
  assert.equal(a.raus, true);
  assert.equal(a.danach, null);
  assert.deepEqual(lauf(), a);
});
