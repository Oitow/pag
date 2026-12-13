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
import {materialRegel,createGrosseWelt} from './welt-gen.js';
import {SAND,ERDE,KIES} from './material.js';
test('Materialregel: Dünen Sand, Hänge Erde, Flussbett/Ufer Kies', () => {
  assert.equal(materialRegel(.5,.5,false,false),SAND);assert.equal(materialRegel(.08,0,false,true),ERDE);
  assert.equal(materialRegel(.22,0,false,false),KIES);assert.equal(materialRegel(.08,0,true,false),KIES);assert.equal(materialRegel(0,0,false,false),SAND);
});
test('Große Welt: saatM deterministisch, gleiche Regel wie Start-Zone, Flussbett Kies', () => {
  const w=createGrosseWelt({seed:5,N,CS,tropfen:2000}),o=new Float32Array(4);
  const M=w.zoneM(1000,1000),M2=createGrosseWelt({seed:5,N,CS,tropfen:2000}).zoneM(1000,1000);assert.deepEqual(M,M2);
  assert.deepEqual([...w.saatM(1003*CS,1007*CS,o,0)],[...M.subarray((7*N+3)*4,(7*N+3)*4+4)]);
  const z=1800,x=w.flussX(z);assert.equal(w.saatM(x,z,o,0)[0],KIES);
  const ids=new Set();for(let i=0;i<M.length;i+=4)ids.add(M[i]);assert.ok([...ids].every(v=>v===SAND||v===ERDE||v===KIES));
});
