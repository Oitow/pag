import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKugelRaster } from './kugelraster.js';

const R = 100_000, norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const ab = (a, b) => R * Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
const versetzt = (d, dx, dy, dz) => norm([d[0] + dx / R, d[1] + dy / R, d[2] + dz / R]);

test('jede Richtung liegt in genau ihrer Zelle; richtung() der Zellenstelle führt zurück', () => {
  const k = createKugelRaster({ radius: R, zelle: 8 });
  let s = 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let n = 0; n < 2000; n++) {
    const d = norm([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]), z = k.zelleVon(d);
    const m = k.richtung(z.f, z.i, z.j);
    assert.ok(ab(d, m) < 8, `Mitte ${ab(d, m).toFixed(1)} m weg`);
    const u = r(), v = r(), p = k.richtung(z.f, z.i, z.j, u, v);
    assert.equal(k.zelleVon(p).key, z.key);
  }
});

test('zellen(): deckt den Umkreis lückenlos ab, auch an Würfelkanten und -ecken, ohne Doppelte', () => {
  const k = createKugelRaster({ radius: R, zelle: 8 });
  const ecke = norm([1, 1, 1]), kante = norm([1, 1, 0.2]);
  for (const d of [norm([0.2, 0.9, 0.1]), kante, ecke, [0, 0, -1]]) {
    const liste = k.zellen(d, 48), keys = new Set(liste.map((z) => z.key));
    assert.equal(keys.size, liste.length);
    for (let w = 0; w < 64; w++) {
      const a = (w / 64) * 2 * Math.PI, m = 40 * ((w % 8) + 1) / 8;
      const p = versetzt(d, ...[Math.cos(a) * m, Math.sin(a) * m, (w % 3 - 1) * m * 0.5]);
      if (ab(p, d) > 48) continue;
      assert.ok(keys.has(k.zelleVon(p).key), `Lücke bei ${ab(p, d).toFixed(0)} m`);
    }
    assert.ok(liste.length < 320, `${liste.length} Zellen`);
  }
});
