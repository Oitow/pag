import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { legeDorf, ueberlappt, zuEbene, zuLokal, PLATZ_R, RASTER } from '../labore/erde/js/dorfprobe-plan.js';
import { createDorfprobe } from '../labore/erde/js/dorfprobe.js';

const hang = k => (x, z) => 3 + k * x + 0.3 * Math.sin(z * 0.2);

test('Dorf: deterministisch, 6 Gebäude, keine Überlappung, Türen zeigen zum Platz', () => {
  const a = legeDorf({ seed: 7, hoehe: hang(0.04) }), b = legeDorf({ seed: 7, hoehe: hang(0.04) });
  assert.ok(a); assert.equal(a.gebaeude.length, 6);
  assert.deepEqual(a.gebaeude.map(g => [g.x, g.z, g.y]), b.gebaeude.map(g => [g.x, g.z, g.y]));
  for (const [i, g] of a.gebaeude.entries()) {
    assert.ok(Math.abs(Math.hypot(g.dx, g.dz) - 1) < 1e-9);
    const [tx, tz] = zuEbene(g, g.bauplan.eingang.x, g.T * RASTER / 2 + 0.9);
    assert.ok(Math.hypot(tx, tz) < 14, 'Tür nahe am Platz');
    assert.ok((g.x * g.dx + g.z * g.dz) < 0, 'Tür zeigt zur Mitte');
    const [lx, lz] = zuLokal(g, ...zuEbene(g, 1.2, -0.7)); assert.ok(Math.abs(lx - 1.2) + Math.abs(lz + 0.7) < 1e-9);
    for (const o of a.gebaeude.slice(i + 1)) {
      const r = x => ({ x: x.x, z: x.z, ax: x.dz, az: -x.dx, bx: x.dx, bz: x.dz, hb: x.B * 1.5, ht: x.T * 1.5 });
      assert.ok(!ueberlappt(r(g), r(o)));
    }
  }
});

test('Dorf: Hangneigung begrenzt – zu steil gibt null, sonst Sockel in Grenzen', () => {
  assert.equal(legeDorf({ seed: 7, hoehe: hang(0.6) }), null);
  assert.equal(legeDorf({ seed: 7, hoehe: () => NaN }), null);
  for (const g of legeDorf({ seed: 3, hoehe: hang(0.08) })?.gebaeude ?? []) assert.ok(g.sockel >= 0.15 && g.sockel <= 2.6);
});

// Reinlaufen: von der Platzmitte durch die Tür, die Treppe hoch – über dieselben Haken wie im Spiel (schiebe/bodenUnter).
test('Dorfprobe: Figur läuft durch die Tür ins Haus und die Treppe hinauf', () => {
  const R = 100_000, planet = { radius: R, probe: () => ({ h: 12, wasser: 0, vulkan: 0 }), oberflaeche: () => 12 };
  const scene = new THREE.Scene(), d = createDorfprobe(scene, planet, [new THREE.Vector3(0, 0, 1)]);
  assert.ok(d); assert.equal(d.info.gebaeude, 6);
  const AUGE = 1.7;
  let treppen = 0;
  for (const b of d.bauten.filter(x => x.g.bauplan.geschosse > 1)) {
    const e = b.g.bauplan.eingang, ht = b.g.T * RASTER / 2;
    const cam = new THREE.Vector3(), lokalZuWelt = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(b.q).add(b.mitte);
    cam.copy(lokalZuWelt(e.x, AUGE, ht + 3));
    // Ziel: Mitte des Erdgeschosses, dann zur Treppe; Schritt 0.15 m, jeweils schieben und Boden nachführen.
    const ziele = [[e.x, ht + 0.4], [e.x, ht - 1.5]];
    const gehe = (zx, zz) => {
      for (let i = 0; i < 80; i++) {
        const l = cam.clone().sub(b.mitte).applyQuaternion(b.qi), dx = zx - l.x, dz = zz - l.z, n = Math.hypot(dx, dz);
        if (n < 0.1) break;
        l.x += dx / n * Math.min(0.15, n); l.z += dz / n * Math.min(0.15, n);
        cam.copy(lokalZuWelt(l.x, l.y, l.z));
        d.schiebe(cam, AUGE);
        const boden = d.bodenUnter(cam, AUGE);
        if (boden !== null) { const up = cam.clone().normalize(); cam.setLength(R + boden + AUGE); void up; }
      }
    };
    for (const z of ziele) gehe(...z);
    const l = cam.clone().sub(b.mitte).applyQuaternion(b.qi);
    assert.ok(Math.abs(l.x - e.x) < 0.8 && l.z < ht - 0.5, `drinnen angekommen (${b.g.art}: ${l.x.toFixed(2)}, ${l.z.toFixed(2)})`);
    assert.ok(l.y > 0.5 + AUGE - 0.35 && l.y < 0.5 + AUGE + 0.35, `Diele trägt (${l.y.toFixed(2)})`);
    // Treppe hoch (Taverne, Seed 7 – Stützen in den Zellecken umgehen): über die Mitte zur Fußseite, dann die Stufen hinauf.
    if (b.g.art === 'taverne') {
      const tr = b.geb.treppen.find(t => t.g === 0), [di, dj] = [[0, 1], [1, 0], [0, -1], [-1, 0]][tr.dreh];
      const fx = tr.x + di * (tr.lauf / 2 + 1), fz = tr.z + dj * (tr.lauf / 2 + 1);
      gehe(e.x, 0); gehe(fx, 0); gehe(fx, fz); gehe(tr.x - di * 1.0, tr.z - dj * 1.0); gehe(tr.x - di * 2.2, tr.z - dj * 2.2);
      const o = cam.clone().sub(b.mitte).applyQuaternion(b.qi);
      assert.ok(o.y > 0.5 + 3 + AUGE - 0.5, `Obergeschoss erreicht (${b.g.art}: y=${o.y.toFixed(2)})`);
    }
    treppen++;
  }
  assert.ok(treppen >= 1);
  d.dispose();
});
