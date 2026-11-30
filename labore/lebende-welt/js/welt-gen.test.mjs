import {test} from 'node:test';
import assert from 'node:assert/strict';
import {erzeugeWelt} from './welt-gen.js';

const N=64,CS=1;   // klein halten: Test soll schnell laufen
test('gleicher Seed → gleiche Welt, anderer Seed → andere', () => {
  const a=erzeugeWelt({seed:7,N,CS}),b=erzeugeWelt({seed:7,N,CS}),c=erzeugeWelt({seed:8,N,CS});
  assert.deepEqual(a.A,b.A);assert.deepEqual(a.baeume,b.baeume);assert.deepEqual(a.spawn,b.spawn);
  assert.notDeepEqual(a.A,c.A);
});
test('Wasser und Sand nie negativ, Werte endlich', () => {
  const {A}=erzeugeWelt({seed:3,N,CS});
  for(let i=0;i<N*N;i++){assert.ok(A[i*4+2]>=0&&A[i*4+1]>=0);assert.ok(Number.isFinite(A[i*4]))}
});
