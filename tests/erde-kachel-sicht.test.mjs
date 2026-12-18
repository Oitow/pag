import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { kachelBloecke, begrenzeKachel, sichtIndex } from '../labore/erde/js/kachel-sicht.js';
import { baueKachel } from '../labore/erde/js/kachel-bau.js';

const planet = { radius: 100000, farbe: (x,y,z,p,f,c) => c.fill(.2),
  probe: (x,y) => ({ h: 40 + Math.sin(x*2000)*9 + Math.cos(y*1800)*2, wasser: -Infinity,
    feuchte:.65, temp:10, kueste:0, ufer:0, vulkan:0, lava:0, gebirge:0, eingriff:0 }) };
const kachel = n => baueKachel({ f:4,L:11,ix:1024,iy:1024,key:'4/11/1024/1024' },planet,n);

test('Sichtblöcke enthalten alle Dreiecke samt Rand, mit identischem Umlaufsinn', () => {
  function dreiecke(idx) {
    const liste=[];
    for (let i=0;i<idx.length;i+=3) liste.push(idx.slice(i,i+3).join('/'));
    return liste.sort();
  }
  for(const n of [4,7,32]) assert.deepEqual(dreiecke(sichtIndex(n)),dreiecke(kachel(n).idx));
});

test('Beim Schwenken entfällt kein Dreieck, das die Kamera schneiden könnte', () => {
  const n=32, {pos}=kachel(n), box=kachelBloecke(n,pos), idx=sichtIndex(n);
  const geo=new THREE.BufferGeometry(), versatz=new THREE.Vector3(7,3,-48);
  const punkte=Array.from({length:pos.length/3},(_,i)=>new THREE.Vector3().fromArray(pos,3*i).add(versatz));
  const kamera=new THREE.PerspectiveCamera(65,.56,.2,900), frustum=new THREE.Frustum();
  let teils=0, leer=0;
  for(let i=0;i<36;i++) {
    kamera.position.set(12,-7,26);
    kamera.rotation.set(-.35,i*Math.PI/18,.19);
    kamera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(kamera.projectionMatrix,kamera.matrixWorldInverse));
    begrenzeKachel(geo,n,box,versatz,frustum.planes);
    const {start,count}=geo.drawRange;
    if (!count) leer++;
    else if (count<idx.length) teils++;
    for (let j=0;j<idx.length;j+=3) {
      if (j>=start && j<start+count) continue;
      assert.ok(frustum.planes.some(p => p.distanceToPoint(punkte[idx[j]])<0 &&
        p.distanceToPoint(punkte[idx[j+1]])<0 && p.distanceToPoint(punkte[idx[j+2]])<0));
    }
  }
  assert.ok(teils>0 && leer>0);
});
