import test from 'node:test';
import assert from 'node:assert/strict';
import { felsprobe } from '../labore/erde/js/felsprobe.js';

const gang = (pfosten = [], h = 6) => felsprobe({
  abstand: (x,y) => Math.max(Math.abs(x)-3, y-2), oberflaeche: () => h, pfosten,
});
test('Freie Breite zwischen Wand und tragenden Pfosten', () => {
  assert.ok(Math.abs(gang().frei-6) < 0.02);
  const m = gang([1, 5, -1]);
  assert.equal(m.stuetzen,2);
  assert.ok(Math.abs(m.frei-2) < 0.02);
});
test('Offene Flanke und dünne Decke', () => {
  assert.equal(gang([],1).decke,0);
  assert.ok(Math.abs(gang([],2.6).decke-0.6) < 0.11);
  assert.equal(felsprobe({abstand:()=>1}),null);
});
test('Ein zweiter Gang begrenzt die Felsdecke auch tief im Berg', () => {
  const m = felsprobe({abstand:(x,y)=>Math.min(y-2,3-y),oberflaeche:()=>80});
  assert.ok(Math.abs(m.decke-1) < 0.12);
  assert.equal(m.begrenzt,true);
});
