import { test } from 'node:test';
import assert from 'node:assert/strict';
import { poseWerte, faustLage, faustUeberBoden, REICH } from './steinwaechter-posen.js';

const WACH = [['ausholen', 1], ['schlag', 0.5], ['schlag', 1], ['knien', 0.5], ['knien', 1], ['aufstehen', 0.3], ['stampfen', 0.6], ['werfen', 0.45], ['werfen', 1], ['gehen', 1.5], ['stehen', 0]];

test('steinwaechter-posen: Kette passt zum Modell – Schlag trifft REICH vor ihm am Boden', () => {
  const f = faustLage(poseWerte('schlag', 1), 1);
  assert.ok(Math.abs(f.z - REICH) < 0.3 && f.y < 1.6, `Faust z ${f.z} y ${f.y}`);
  assert.ok(faustLage(poseWerte('stehen'), -1).x < 0 && faustLage(poseWerte('stehen'), 1).x > 0, 'links = −x');
});

test('steinwaechter-posen: Knien und Schlag steckten im Boden, danach liegt die Faust auf (flach)', () => {
  assert.ok(faustLage(poseWerte('knien', 1), 1).unten < -0.3, 'Fehlerbild: Faust im Boden');
  for (const [n, t] of WACH) {
    const w = poseWerte(n, t), k = faustUeberBoden(w, { l: 0, r: 0 });
    for (const s of [-1, 1]) {
      const unten = faustLage(k, s).unten;
      assert.ok(unten > -1e-3, `${n} ${t} Seite ${s}: ${unten}`);
      if (faustLage(w, s).unten < 0) assert.ok(unten < 0.02, `${n} ${t}: liegt auf statt zu schweben (${unten})`);
    }
  }
});

test('steinwaechter-posen: Hang unter der Faust (Boden höher als an den Füßen)', () => {
  const k = faustUeberBoden(poseWerte('knien', 1), { l: 0.8, r: 0.2 });
  const l = faustLage(k, -1).unten, r = faustLage(k, 1).unten;
  assert.ok(l > 0.8 - 1e-3 && l < 0.82, `links ${l}`);
  assert.ok(r > 0.2 - 1e-3 && r < 0.22, `rechts ${r}`);
});

test('steinwaechter-posen: nichts zu tun → dieselben Werte, Eingabe bleibt unverändert', () => {
  const w = poseWerte('stehen');
  assert.equal(faustUeberBoden(w, { l: 0, r: 0 }), w);
  const knie = poseWerte('knien', 1), kopie = { ...knie };
  const k = faustUeberBoden(knie, null);
  assert.deepEqual(knie, kopie);
  assert.notEqual(k, knie);
  assert.deepEqual(faustUeberBoden(knie, null), k);   // gleiches Ergebnis bei gleicher Eingabe
});
