import test from 'node:test';
import assert from 'node:assert/strict';
import { kuestenProfil } from '../labore/erde/js/kuestenprofil.js';
import { createFelsdetail } from '../labore/erde/js/felsdetail.js';

test('Bucht bleibt flach, Kap bleibt markant und die Meereslinie bleibt an Ort und Stelle', () => {
  for (const fels of [0, 0.5, 1]) for (const h of [-42, -12, -0.01, 0, 0.01, 12, 42]) {
    const sanft = 1 - 0.9 * fels;
    const k = kuestenProfil(h, h, sanft, fels);
    assert.equal(Math.sign(k), Math.sign(h));
    assert.ok(Math.abs(k - kuestenProfil(h + 0.001, h + 0.001, sanft, fels)) < 0.009);
  }
  assert.ok(kuestenProfil(8, 8, 1, 0) < 5);
  assert.ok(kuestenProfil(36, 36, 0.1, 1) > 55);
  assert.equal(kuestenProfil(115, 115, 1, 1), 115);
  assert.equal(kuestenProfil(-50, -50, 1, 1), -50);
});

test('Felsdetail bleibt deterministisch, klein und mipmapfähig', () => {
  const links = createFelsdetail(), rechts = createFelsdetail();
  assert.equal(links.image.data.byteLength, 4096);
  assert.deepEqual(links.image.data, rechts.image.data);
  assert.equal(links.wrapS, links.wrapT);
  assert.ok(links.generateMipmaps);
  const a = links.image.data;
  assert.ok(Math.min(...a) < 100 && Math.max(...a) > 170);
  links.dispose(); rechts.dispose();
});
