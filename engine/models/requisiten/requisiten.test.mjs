import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { REQUISITEN, createRequisit } from './requisiten.js';
import { atlasDaten } from './requisiten-textur.js';

const alle = () => REQUISITEN.flatMap((d) => Array.from({ length: d.varianten }, (_, v) => [d.name, v]));

test('mindestens 20 Teile, jedes ≤ 600 Dreiecke mit Kollision und gültigem Material', () => {
  assert.ok(REQUISITEN.length >= 20, `nur ${REQUISITEN.length} Teile`);
  for (const [name, v] of alle()) {
    const q = createRequisit(name, { variante: v });
    assert.ok(q.dreiecke > 20 && q.dreiecke <= 600, `${name}/${v}: ${q.dreiecke} Dreiecke`);
    assert.ok(q.kollision.length > 0 && q.masse > 0, `${name}/${v}: Kollision/Masse fehlt`);
    assert.ok(['holz', 'metall', 'stoff', 'ton', 'stein', 'stroh'].includes(q.material), `${name}: Material ${q.material}`);
    for (const a of ['position', 'normal', 'uv', 'color']) assert.ok(q.mesh.geometry.attributes[a], `${name}: ${a} fehlt`);
    assert.ok(q.mesh.geometry.attributes.position.array.every(Number.isFinite), `${name}: NaN in Positionen`);
    q.dispose();
  }
});

test('deterministisch per Seed (Geometrie und Atlas), anderer Seed weicht ab', () => {
  const pos = (s) => { const q = createRequisit('fass', { seed: s }); const a = Array.from(q.mesh.geometry.attributes.color.array); q.dispose(); return a; };
  assert.deepEqual(pos(5), pos(5));
  assert.notDeepEqual(pos(5), pos(6));
  assert.deepEqual(atlasDaten(3).farbe.slice(0, 4096), atlasDaten(3).farbe.slice(0, 4096));
});

test('Holzeimer fasst 8 l ± 15 %, Öffnung passt zur Geometrie', () => {
  const e = createRequisit('eimer');
  const o = e.oeffnung;
  assert.ok(Math.abs(o.volumen - 8) <= 8 * 0.15, `Volumen ${o.volumen.toFixed(2)} l`);
  const bb = e.mesh.geometry.boundingBox;
  assert.ok(o.radius < bb.max.x && o.mitte.y <= bb.max.y && o.innenHoehe < o.mitte.y, 'Öffnung liegt nicht im Eimer');
  const z = createRequisit('zuber'), zb = z.mesh.geometry.boundingBox;
  assert.ok(Math.abs(zb.max.x - zb.min.x - 1.2) < 0.08 && Math.abs(zb.max.z - zb.min.z - 0.6) < 0.06, 'Zuber nicht ~1,2 × 0,6 m');
  e.dispose(); z.dispose();
});

test('Zerbrechen: 3–6 Brocken je Teil, fliegen, landen auf dem Boden, Gefäß meldet Inhalt', () => {
  for (const [name, v] of alle()) {
    const welt = new THREE.Group();
    let gemeldet = null;
    const q = createRequisit(name, { variante: v, inhalt: { art: 'wasser', liter: 3 }, onInhalt: (e) => { gemeldet = e; } });
    welt.add(q.gruppe);
    const br = q.zerbrechen({ x: 0, y: q.masse * 2, z: q.masse });
    assert.ok(br.length >= 3 && br.length <= 6, `${name}/${v}: ${br.length} Brocken`);
    assert.equal(q.zerbrechen(5), br, 'zweites Zerbrechen baut nichts Neues');
    assert.equal(gemeldet?.liter, 3, `${name}: Inhalt nicht gemeldet`);
    for (let i = 0; i < 600; i++) q.schritt(1 / 60, 0);
    for (const b of br) {
      assert.ok(b.ruht, `${name}: Brocken ruht nicht`);
      const box = new THREE.Box3().setFromObject(b.mesh, true);
      assert.ok(Math.abs(box.min.y) < 0.02, `${name}: Brocken schwebt/sinkt (${box.min.y.toFixed(3)})`);
    }
    q.dispose();
    assert.equal(welt.children.length, 0, `${name}: dispose räumt nicht auf`);
  }
});
