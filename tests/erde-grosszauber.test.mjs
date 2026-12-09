// F6 Großzauber-Pläne: Lage der Eingriffe zum Blick, Höhe, Zeitfolge, Determinismus (labore/erde/js/grosszauber-plan.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planeZauber, ARTEN, METEOR_FLUG } from '../labore/erde/js/grosszauber-plan.js';

const ziel = { x: 30, z: -12 }, blick = { x: 0.6, z: 0.8 };
const alleOps = (p) => p.schritte.flatMap((s) => s.ops);

test('gleiche Eingabe → gleicher Plan, anderer Seed → andere Wallhöhen', () => {
  for (const art of ARTEN) assert.deepEqual(planeZauber(art, ziel, blick, 7), planeZauber(art, ziel, blick, 7));
  assert.notDeepEqual(alleOps(planeZauber('wall', ziel, blick, 7)).map((o) => o.dh), alleOps(planeZauber('wall', ziel, blick, 8)).map((o) => o.dh));
});

test('Erdwall steht quer zum Blick, ≥ 12 m breit, ≈ 3–4 m hoch', () => {
  const ops = alleOps(planeZauber('wall', ziel, blick, 7));
  const laengs = ops.map((o) => (o.x - ziel.x) * blick.x + (o.z - ziel.z) * blick.z);
  const quer = ops.map((o) => (o.x - ziel.x) * blick.z - (o.z - ziel.z) * blick.x);
  assert.ok(laengs.every((v) => Math.abs(v) < 1e-9));
  assert.ok(Math.max(...quer) - Math.min(...quer) >= 12);
  const mitte = ops.filter((o, i) => Math.abs(quer[i]) < 1e-9).reduce((s, o) => s + o.dh, 0);
  assert.ok(mitte >= 3 && mitte <= 4.2, 'Wallhöhe ' + mitte);
});

test('Erdriss läuft in Blickrichtung vom Ziel weg, Stöße zeitlich nacheinander, nur Gruben', () => {
  const p = planeZauber('riss', ziel, blick, 7);
  const laengs = alleOps(p).map((o) => (o.x - ziel.x) * blick.x + (o.z - ziel.z) * blick.z);
  assert.ok(laengs.every((v, i) => i === 0 || v > laengs[i - 1]));
  assert.ok(laengs.at(-1) >= 14);
  assert.ok(alleOps(p).every((o) => o.dh < -2));
  assert.ok(p.schritte.every((s, i) => i === 0 || s.t > p.schritte[i - 1].t));
});

test('Berg hebt die Mitte um ≥ 6 m, Meteor schlägt genau einmal am Ziel ein', () => {
  const berg = alleOps(planeZauber('berg', ziel, blick, 7)).filter((o) => o.x === ziel.x && o.z === ziel.z);
  assert.ok(berg.reduce((s, o) => s + o.dh, 0) >= 6);
  const m = planeZauber('meteor', ziel, blick, 7);
  assert.equal(m.schritte.length, 1);
  assert.deepEqual([m.schritte[0].t, m.schritte[0].einschlag.x, m.schritte[0].einschlag.z], [METEOR_FLUG, ziel.x, ziel.z]);
  assert.ok(m.schritte[0].einschlag.dh < 0 && m.dauer > METEOR_FLUG);
});
