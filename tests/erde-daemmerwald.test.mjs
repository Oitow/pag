import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { daemmerFaktor, findeDaemmerHain, daemmerLod } from '../labore/erde/js/daemmerwald-ort.js';
import { createPlanetDaemmerwald } from '../labore/erde/js/planet-daemmerwald.js';

const radius=100_000, start=[0,0,1];
const feucht={ radius, seed:7, probe:()=>({h:40,wasser:0,vulkan:0,temp:11,feuchte:0.80}), oberflaeche:()=>40 };

test('Dämmerwald setzt deterministisch mindestens sechs Riesen an trockenem, bewaldetem Gelände',()=>{
  const a=findeDaemmerHain(feucht,start), b=findeDaemmerHain(feucht,start);
  assert.deepEqual(a,b); assert.ok(a.baum.length>=6);
  assert.ok(a.baum.every(t=>t.boden>0 && Math.abs(Math.hypot(...t.richtung)-1)<1e-10));
  assert.equal(findeDaemmerHain({...feucht,probe:()=>({...feucht.probe(),wasser:44})},start),null);
  assert.equal(findeDaemmerHain({...feucht,probe:()=>({...feucht.probe(),feuchte:0.1})},start),null);
});

test('Atmosphäre läuft horizontal und zur Höhe hin weich aus, ohne den restlichen Planeten zu beeinflussen',()=>{
  const richtung=x=>[Math.sin(x/radius),0,Math.cos(x/radius)];
  const f=(dist,h)=>daemmerFaktor(start,...richtung(dist),radius,h);
  assert.equal(f(0,0),1); assert.equal(f(660,0),0); assert.equal(f(0,300),0);
  assert.ok(f(200,40)>f(430,70) && f(430,70)>0);
  assert.equal(daemmerFaktor(null,...start,radius,10),0);
  assert.equal(daemmerLod(52,false),1); assert.equal(daemmerLod(52,true),2);
  assert.equal(daemmerLod(1090,false),0);
});

test('Günstiges Waldmodell bleibt ohne Worker nutzbar und außerhalb der Region unsichtbar',()=>{
  const hoch={ ...feucht, probe:()=>({...feucht.probe(),h:650}),oberflaeche:()=>650 };
  const r=findeDaemmerHain(hoch,start), scene=new THREE.Scene();
  const a=createPlanetDaemmerwald(scene,r,hoch,hoch.seed);
  const c=new THREE.Vector3(...r.stand).multiplyScalar(radius+651.8);
  a.update(c);
  assert.equal(a.info.grob,r.baum.length);
  assert.ok(a.info.dreiecke>0 && a.info.dreiecke<17_000);
  const b=a.hindernisse[0]; assert.ok(a.frei(b.x,b.y,b.z) && b.r>4);
  const p=new THREE.Vector3(...r.mitte).multiplyScalar(radius+650);
  assert.ok(a.frei(p.x,p.y,p.z,'birke'));
  a.update(new THREE.Vector3(0,4000,radius));
  assert.equal(a.info.dreiecke,0);
  a.dispose(); assert.equal(scene.children.length,0);
});
