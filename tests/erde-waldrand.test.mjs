import test from 'node:test';
import assert from 'node:assert/strict';
import { findeWaldrand, waldrandSchalter, WALDRAND_METER } from '../labore/erde/js/waldrand.js';

const eben = {radius: 100000, seed: 7, probe:()=>({h:40,wasser:0,feuchte:0.68,vulkan:0})};
test('gleicher Seed findet dieselbe 60-m-Strecke mit normierten Ortsvektoren',()=>{
  const bei=findeWaldrand(eben,[0,0,1]), noch=findeWaldrand(eben,[0,0,1]);
  assert.ok(bei);
  for (const m of [0,26,54,60]) {
    assert.deepEqual(bei(m),noch(m));
    assert.ok(Math.abs(Math.hypot(...bei(m))-1)<1e-10);
  }
  const a=bei(0), b=bei(WALDRAND_METER);
  assert.ok(Math.abs(Math.hypot(...a.map((v,i)=>v-b[i]))*eben.radius-WALDRAND_METER)<0.001);
});
test('keine Prüfroute durch Wasser oder Vulkan',()=>{
  assert.equal(findeWaldrand({...eben,probe:()=>({h:12,wasser:13,feuchte:.6})},[0,0,1]),null);
  assert.equal(findeWaldrand({...eben,probe:()=>({h:35,wasser:0,vulkan:.8,feuchte:.6})},[0,1,0]),null);
});
test('ein Schalter für A/B ändert weder Standort noch Kameraweg',()=>{
  const a=waldrandSchalter(new URLSearchParams('ort=waldrand&waldpunkt=3&waldgang=1&waldboden=alt'));
  const b=waldrandSchalter(new URLSearchParams('ort=waldrand&waldpunkt=3&waldgang=1'));
  assert.deepEqual(a,{probe:true,meter:54,gang:true,neu:false});
  assert.deepEqual({...a,neu:true},b);
  assert.equal(waldrandSchalter(new URLSearchParams('waldgang=1')).gang,false);
});
