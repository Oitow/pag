import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGehen } from '../labore/erde/js/planet-gehen.js';
import { createStollen } from '../labore/erde/js/stollen.js';

const R = 100000, AUGE = 1.7;
function szene(t, planke = null, turm = null) {
  const b = { classList: { toggle() {} }, setAttribute() {} };
  const vorher = globalThis.document;
  globalThis.document = { getElementById: () => b, body: b };
  t.after(() => { if (vorher) globalThis.document = vorher; else delete globalThis.document; });
  const planet = { radius: R, probe: () => ({ h: 31, wasser: 0 }) };
  const stollen = createStollen({ THREE, planet, zustand: { k: [[-5, R, 0, 5, R, 0, 2.6]] } });
  const cam = new THREE.Vector3(0, R + 1.2, 0), spieler = { gehen: true, fallV: 4, schwimmt: false };
  const ctx = { turm, planet, stollen, loch: stollen, cam, spieler, oben: new THREE.Vector3(0, 1, 0),
    R, AUGE, boden: () => 31, neigung: 0, erwWelt: { dienste: { bau: { bodenUnter: () => planke } } } };
  return { ...ctx, modul: createGehen(ctx), wechsel: () => b.onclick() };
}

for (const planke of [null, -0.75]) {
  test('Wechsel Flug → Fuß landet unter dem Berg auf ' + (planke === null ? 'dem Kammerboden' : 'der Planke'), (t) => {
    const { cam, spieler, wechsel } = szene(t, planke);
    wechsel();
    assert.equal(spieler.gehen, false);
    wechsel();
    assert.equal(spieler.fallV, 0);
    assert.ok(Math.abs(cam.y - R - AUGE - (planke ?? -1.05)) < 0.002);
  });
}

test('Über dem Berg bleibt die Oberfläche das Ziel und das Turmdeck hat Vorrang', (t) => {
  const turm = { aufDeck: () => null };
  const { cam, wechsel } = szene(t, null, turm);
  cam.y = R + 50;
  wechsel(); wechsel();
  assert.equal(cam.y, R + 31 + AUGE);
  turm.aufDeck = () => 280;
  cam.y = R + 300;
  wechsel(); wechsel();
  assert.equal(cam.y, R + 280 + AUGE);
});

test('Der Flug gegen die Kammerdecke endet unter dem Gewölbe', (t) => {
  const { cam, wechsel, modul } = szene(t);
  wechsel();
  const altPos = cam.clone();
  cam.y = R + 2.65;
  modul.halteAmBoden(0.05, { altPos, kleben: 0, fallVAnfang: 0, warAmBoden: false });
  assert.ok(cam.y <= R + 2.6 - 0.12);
});
