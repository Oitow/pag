import test from 'node:test';
import assert from 'node:assert/strict';
import { createHofDetails } from '../labore/bauwerk/hof-details.js';

test('Hofdetails bleiben deterministisch und passen in zwei kompakte statische Batches', () => {
  for (const seed of [7, 8, 9, 10, 11]) {
    const a = createHofDetails(seed), b = createHofDetails(seed);
    assert.equal(a.anzahl, 9);
    assert.ok(a.dreiecke < 2200);
    assert.equal(a.props.material, a.klein.material);
    assert.equal(a.props.geometry.groups.length, 0);
    assert.equal(a.klein.geometry.groups.length, 0);
    assert.deepEqual(a.props.geometry.attributes.position.array, b.props.geometry.attributes.position.array);
    assert.deepEqual(a.klein.geometry.attributes.color.array, b.klein.geometry.attributes.color.array);
    a.dispose(); b.dispose();
  }
});
