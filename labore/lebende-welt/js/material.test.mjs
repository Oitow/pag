import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MATERIAL,SCHLAMM,ERDE,glslMaterial,mische} from './material.js';

test('Tabelle: IDs lückenlos, Schlamm flacher als Erde, nass hält mindestens so steil wie trocken', () => {
  MATERIAL.forEach((m,i)=>{assert.equal(m.id,i);assert.ok(m.nass>=m.trocken&&m.dichte>0)});
  assert.ok(MATERIAL[SCHLAMM].trocken<MATERIAL[ERDE].trocken&&MATERIAL[SCHLAMM].fliess<1);
});
test('GLSL-Auszug: je Material ein Eintrag, keine NaN', () => {
  const g=glslMaterial();assert.ok(!/NaN|undefined/.test(g));
  assert.equal(g.match(/const float MSP\[4\]=float\[\]\(([^)]*)\)/)[1].split(',').length,MATERIAL.length);
});
test('Mischen: Mehrheit nach Masse, Zusammenhalt gewichtet, leer → alt', () => {
  const r=mische([{masse:.3,id:0,g:0},{masse:.1,id:2,g:1},{masse:.1,id:2,g:1}]);
  assert.equal(r.id,0);assert.ok(Math.abs(r.g-.4)<1e-9);
  assert.equal(mische([{masse:.5,id:0,g:0},{masse:.2,id:1,g:1},{masse:.4,id:1,g:1}]).id,1);
  assert.deepEqual(mische([],{id:3,g:.2}),{id:3,g:.2});
});
