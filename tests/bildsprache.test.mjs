import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {bildstil} from '../labore/erde/js/bildsprache.js';
import {sichtAnteil} from '../labore/erde/js/bildsprache-sicht.js';

test('Weltfarben wechseln ohne Eingriff in Belichtung oder Rohansicht',()=>{
  const renderer={toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1.15};
  const b={setAttribute(){}};
  bildstil(renderer,new URLSearchParams(),b);
  assert.equal(renderer.toneMapping,T.CustomToneMapping);
  const code=T.ShaderChunk.tonemapping_pars_fragment;
  b.onclick();assert.equal(renderer.toneMapping,T.ACESFilmicToneMapping);
  bildstil(renderer,new URLSearchParams('bildstil=original'),b);
  assert.equal(renderer.toneMapping,T.ACESFilmicToneMapping);
  assert.equal(T.ShaderChunk.tonemapping_pars_fragment,code);
  assert.equal(renderer.toneMappingExposure,1.15);
  renderer.toneMapping=T.NoToneMapping;
  bildstil(renderer,new URLSearchParams('ton=aus'),b);
  assert.ok(b.hidden && renderer.toneMapping===T.NoToneMapping);
});

test('Schulterkamera hält vor dem Stamm, niedrige Steine und die Gegenrichtung bleiben frei',()=>{
  const kopf=new T.Vector3(100002,0,0),oben=new T.Vector3(1,0,0),weg=new T.Vector3(1,0,5);
  const baum={x:100000,y:0,z:3,r:.6,h:14,fest:true};
  const t=sichtAnteil(kopf,oben,weg,[baum]);
  assert.ok(t>.4 && t<.58);
  for(const o of [{fest:false},{z:-3},{z:8},{h:1},{y:4}]) assert.equal(sichtAnteil(kopf,oben,weg,[{...baum,...o}]),1);
});
