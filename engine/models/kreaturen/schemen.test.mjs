import test from 'node:test';
import assert from 'node:assert/strict';
import { createSchemen } from './schemen.js';

const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };
const tris = (g) => g.attributes.position.count / 3;

test('drei Körper-Bilder + Augen mit Vertexfarben, höchstens 2000 Dreiecke je Schemen', () => {
  const s = createSchemen({ seed: 1 });
  assert.equal(s.frames.length, 3);
  for (const g of [...s.frames, s.augen]) assert.ok(g.attributes.position && g.attributes.normal && g.attributes.color);
  assert.ok(tris(s.frames[0]) + tris(s.augen) <= 2000, String(tris(s.frames[0])));
  s.dispose();
});

test('Maße in Metern: Füße auf 0, gebeugt ≈ 1.6 m, aufgerichtet 2.1 m, Blick +Z', () => {
  const s = createSchemen({ seed: 2 });
  for (const g of s.frames) {
    const bb = box(g);
    assert.ok(bb.min.y >= -0.05 && bb.min.y <= 0.1, 'min.y ' + bb.min.y);
    assert.ok(bb.max.y > 1.5 && bb.max.y < 1.75, 'Höhe ' + bb.max.y);
  }
  assert.ok(Math.abs(s.aufgerichtet - 2.1) < 1e-9);
  const a = box(s.augen);
  assert.ok(a.min.z > 0.3 && a.min.y > 1.2 && a.max.y < 1.5, 'Augen am Kopf vorn');
});

test('deterministisch per Seed; Bilder unterscheiden sich; hoehe skaliert', () => {
  const a = createSchemen({ seed: 5 }), b = createSchemen({ seed: 5 }), c = createSchemen({ seed: 5, hoehe: 3.2 });
  assert.deepEqual(a.frames[0].attributes.position.array, b.frames[0].attributes.position.array);
  assert.notDeepEqual(a.frames[0].attributes.position.array, a.frames[1].attributes.position.array);
  assert.ok(Math.abs(box(c.frames[0]).max.y / box(a.frames[0]).max.y - 2) < 1e-6);
});
