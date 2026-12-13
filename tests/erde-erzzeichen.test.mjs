import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createErzzeichen } from '../labore/erde/js/erzzeichen.js';

function probe(seed) {
  const R = 100000, cam = new THREE.Vector3(0,R+12,0), anker = new THREE.Group();
  let graben, abgemeldet = false, boden = {h:10, wasser:0, temp:16, feuchte:0.6, eingriff:0, lava:0, gebirge:0};
  const welt = { cam, R, anker, seed, planet:{probe:()=>boden}, spieler:()=>({gehen:true}),
    journal:{onAenderung:f=>{graben=f;return ()=>{abgemeldet=true;};}} };
  const m = createErzzeichen(welt);
  const lage = () => {
    m.update(0.5);
    const [stein, erz] = anker.children[0].children;
    assert.equal(stein.count, erz.count);
    assert.deepEqual(stein.instanceMatrix.array, erz.instanceMatrix.array);
    return [...stein.instanceMatrix.array.slice(0,stein.count*16)];
  };
  return { cam, lage, boden, neu:()=>graben({op:{typ:'feld'}}), ende:()=>{m.dispose();assert.ok(abgemeldet);assert.equal(anker.children.length,0);} };
}

test('Erzzeichen kehren an die gleiche Stelle zurück, zwei gemeinsame Instanznetze', () => {
  const a = probe(1337), b = probe(7);
  const alt = a.lage();
  assert.ok(alt.length > 0 && alt.length <= 160 && alt.every(Number.isFinite));
  assert.notDeepEqual(alt,b.lage());
  a.cam.x = 340; a.lage(); a.cam.x = 0;
  assert.deepEqual(alt,a.lage());
  a.ende(); b.ende();
});

test('Keine schwebenden Zeichen nach Graben oder Überfluten', () => {
  const a = probe(1337);
  assert.ok(a.lage().length);
  a.boden.eingriff = -0.5; a.neu();
  assert.deepEqual(a.lage(),[]);
  a.boden.eingriff = 0; a.boden.wasser = 11; a.neu();
  assert.deepEqual(a.lage(),[]);
  a.ende();
});
