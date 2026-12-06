import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlanetOberflaeche } from '../labore/erde/js/planet-oberflaeche.js';

test('Hangbild wechselt nur als opt-in und rüstet das Standardmaterial nicht um',()=>{
  const optionen={lochGlsl:'',licht:{}};
  const normal=createPlanetOberflaeche(optionen);
  const alt=createPlanetOberflaeche({...optionen,hangbild:false});
  const neu=createPlanetOberflaeche({...optionen,hangbild:true,planetRadius:140000});
  try {
    assert.equal(normal.material.defines.HANGBILD,undefined);
    assert.equal(normal.uniforms.uHangBild,undefined);
    assert.equal(alt.material.defines.HANGBILD,1);
    assert.equal(alt.uniforms.uHangBild.value,0);
    assert.equal(neu.uniforms.uHangBild.value,1);
    assert.equal(neu.uniforms.uHangRadius.value,140000);
    assert.equal(alt.material.customProgramCacheKey(),neu.material.customProgramCacheKey());
    assert.notEqual(normal.material.customProgramCacheKey(),neu.material.customProgramCacheKey());
  } finally { for(const v of [normal,alt,neu]) {v.material.dispose();v.uniforms.uFelsdetail.value.dispose();} }
});
