import test from 'node:test';
import assert from 'node:assert/strict';
import {createZugwagen} from './zugwagen.js';

test('An der Deichsel ziehen, in der Kurve verschiedene Radwege, abstellen und zurück',()=>{
  const w=createZugwagen(),s=w.s;
  assert.ok(!w.anpacken(0,0) && w.anpacken(0,-2.45));
  for(let i=1;i<=60;i++) w.schritt(0,-2.45-i/20);
  assert.ok(s.rollweg.every(d=>Math.abs(d-3)<1e-8));
  for(let i=1;i<=60;i++) w.schritt(i/20,-5.45);
  assert.ok(s.winkel<-.5 && s.rollweg[0]>s.rollweg[1]);
  assert.ok(Math.hypot(w.griff().x-3,w.griff().z+5.45)<1e-8);
  w.abstellen();
  const ort=[s.x,s.z,s.winkel,...s.rollweg];
  for(let i=0;i<30;i++) w.schritt(30,40);
  assert.deepEqual([s.x,s.z,s.winkel,...s.rollweg],ort);
  assert.ok(w.anpacken(3,-5.45));
  w.schritt(200,-900);
  assert.equal(s.zug,false);
});

test('Blockierter Schritt bewegt weder Rad noch Ladefläche, rückwärts wieder frei',()=>{
  const w=createZugwagen({frei:(x,z)=>z>=0});
  w.anpacken(0,-2.45);
  assert.ok(w.schritt(0,-2.5).blockiert);
  assert.ok(w.s.z===0 && w.s.rollweg.every(v=>v===0));
  assert.ok(!w.schritt(0,-2.4).blockiert && w.s.rollweg.every(v=>v<0));
});
