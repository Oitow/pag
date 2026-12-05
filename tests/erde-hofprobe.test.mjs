import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { findeHofplatz, HOFSTRECKE, HOEFE, hofDetailStufen, hofStreckenpunkt } from '../labore/erde/js/hofprobe-plan.js';
import { createHofprobe } from '../labore/erde/js/hofprobe.js';
const d = new THREE.Vector3(0,0,1);
const terrain = { radius: 100_000, probe: () => ({ h: 12, wasser:0, vulkan:0 }), oberflaeche: () => 12 };

test('Hofsuche ist deterministisch und lehnt Wasser und steile, unebene Plätze ab', () => {
  const a = findeHofplatz(terrain, [d]), b = findeHofplatz(terrain, [d]);
  assert.deepEqual(a.auf.toArray(), b.auf.toArray());
  assert.deepEqual(a.x.toArray(), b.x.toArray());
  assert.equal(findeHofplatz({ ...terrain, probe: () => ({ h: 3, wasser:4, vulkan:0 }) }, [d]), null);
  const x = (z,y) => y+z;
  assert.equal(findeHofplatz({ ...terrain, probe: (u,v,w) => ({ h: 40000 + terrain.radius * x(u,v), wasser:0, vulkan:0 }) }, [d]), null);
});

test('Referenzflug benutzt dieselben Kontrollpunkte unabhängig von der Detailstufe', () => {
  assert.deepEqual(hofStreckenpunkt(-1), HOFSTRECKE[0]);
  assert.deepEqual(hofStreckenpunkt(2), HOFSTRECKE.at(-1));
  assert.deepEqual(hofStreckenpunkt(1/3), HOFSTRECKE[1]);
  assert.ok(hofStreckenpunkt(0.5)[1] < HOFSTRECKE[1][1]);
});

test('Clutter hat eine Aus-Stellung und Ein-/Ausblendbereiche mit Hysterese', () => {
  const werte = [[12,true,0,2],[28,true,1,1],[28,true,2,2],[33,true,2,1],[101,true,0,0],
    [101,true,1,1],[115,true,1,0],[4,false,2,0]];
  for (const [ab,ein,vorher,erw] of werte) assert.equal(hofDetailStufen(ab,ein,vorher),erw);
});

test('Die Hofprobe lässt Öffnungen frei und führt Boden, Wand und Deko getrennt', () => {
  const scene = new THREE.Scene(), h = createHofprobe(scene, terrain, [d], { details:false });
  assert.ok(h); const cam = d.clone().multiplyScalar(terrain.radius+18);
  h.aktualisieren(cam); assert.equal(h.info.hoefe, HOEFE.length); assert.equal(h.info.requisiten, 54);
  assert.equal(h.info.grob, 0); h.setzeDetails(true); h.aktualisieren(cam); assert.equal(h.info.grob, 6);
  scene.updateMatrixWorld(true);
  const hof = scene.children[0].children[0];
  const welt = (x,y,z) => hof.localToWorld(new THREE.Vector3(x,y,z)).add(cam);
  const tuer = welt(0,1.9,1.5), kopie = tuer.clone();
  h.schiebe(tuer,1.7); assert.ok(tuer.distanceTo(kopie)<1e-5);
  const wand=welt(1.09,1.9,1.5), vorher=wand.clone();
  h.schiebe(wand,1.7); assert.ok(wand.distanceTo(vorher)>0.1);
  const deck=h.bodenUnter(welt(0,2.4,0),1.7);
  assert.ok(deck > 12.5 && deck < 13.2);
  h.dispose(); assert.equal(scene.children.length,0);
});
