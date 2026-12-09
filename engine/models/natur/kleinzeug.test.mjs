import test from 'node:test';
import assert from 'node:assert/strict';
import { kleinzeugForm, KLEINZEUG_ARTEN } from './kleinzeug.js';

const MAX = { ast: 1.4, knochen: 0.45, schaedel: 0.4, scherbe: 0.3, pflaster: 0.8, muenze: 0.06 };
test('Kleinzeug: jede Art ≤ 60 Dreiecke, Fuß bei y = 0, plausible Größe in Metern', () => {
  for (const art of KLEINZEUG_ARTEN) for (const seed of [1, 2, 3]) {
    const f = kleinzeugForm(art, seed), g = f.geometrie;
    g.computeBoundingBox();
    assert.ok(g.attributes.position.count / 3 <= 60, `${art}: ${g.attributes.position.count / 3} Dreiecke`);
    assert.ok(Math.abs(g.boundingBox.min.y) < 1e-6 && g.boundingBox.max.y < 0.2, `${art}: y ${g.boundingBox.max.y}`);
    assert.ok(f.radius > 0.01 && f.radius < MAX[art], `${art}: Radius ${f.radius}`);
    assert.ok(g.attributes.color.count > 0 && g.attributes.normal.count > 0);
    g.dispose();
  }
});
test('Kleinzeug: gleicher seed gleiche Form, anderer seed andere; unbekannte Art wirft', () => {
  const a = kleinzeugForm('ast', 4).geometrie.attributes.position.array, b = kleinzeugForm('ast', 4).geometrie.attributes.position.array, c = kleinzeugForm('ast', 5).geometrie.attributes.position.array;
  assert.deepEqual(Array.from(a), Array.from(b));
  assert.notDeepEqual(Array.from(a), Array.from(c));
  assert.throws(() => kleinzeugForm('drache'), RangeError);
});
