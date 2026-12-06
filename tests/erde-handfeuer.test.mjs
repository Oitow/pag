import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandfeuer} from '../labore/erde/js/handfeuer-regeln.js';

const tasche=(inhalt={})=>({
  hat(id,n){return (inhalt[id]??0)>=n;},
  nimm(id,n){const a=Math.min(n,inhalt[id]??0);inhalt[id]=(inhalt[id]??0)-a;return a;},
  inhalt,
});
function vorbereitet(){
  const f=createHandfeuer(), inv=tasche({steine:2,stoecke:2});
  assert.equal(f.aktion(inv),'');
  assert.equal(f.aktion(inv),'');
  return f;
}
test('Steinring und Holz sind bezahlte Weltaktionen, keine automatisch brennende Feuerstelle',()=>{
  const f=createHandfeuer(),inv=tasche({steine:1,stoecke:2});
  assert.match(f.aktion(inv),/Steine/);
  assert.equal(inv.inhalt.steine,1);
  inv.inhalt.steine=2;
  assert.equal(f.aktion(inv),'');
  assert.equal(f.phase,'ring');
  assert.equal(f.aktion(inv),'');
  assert.equal(f.phase,'holz');
  assert.equal(f.hitze,0);
  assert.deepEqual(inv.inhalt,{steine:0,stoecke:0});
  assert.equal(f.halte(1,true),false);
  assert.equal(f.halte(0,false),false);
  assert.equal(f.funken,0);
  assert.equal(f.halte(1.3,true),true);
  assert.equal(f.phase,'flamme');
  assert.equal(f.hitze,1);
});
test('Regen erschwert Zünden und verbraucht den Brennstoff schneller',()=>{
  const a=vorbereitet(), b=vorbereitet();
  assert.equal(a.halte(1.3,true),true);
  assert.equal(b.halte(1.3,true,.6),false);
  assert.equal(b.halte(1,true,.6),true);
  a.update(20,0);b.update(20,.6);
  assert.ok(b.vorrat<a.vorrat);
  assert.equal(a.phase,'flamme');
  assert.equal(b.phase,'flamme');
});
test('Glut lässt sich ohne neue Zündung füttern, kalter Ring braucht wieder Stöcke',()=>{
  const f=vorbereitet();
  f.halte(1.4,true);
  f.update(69);
  assert.equal(f.phase,'glut');assert.ok(f.hitze>0&&f.hitze<.36);
  const inv=tasche({stoecke:1}); assert.equal(f.aktion(inv),'');
  assert.equal(f.phase,'flamme'); assert.equal(inv.inhalt.stoecke,0);
  f.update(75);
  assert.equal(f.phase,'kalt');assert.equal(f.hitze,0);
  assert.match(f.aktion(inv),/Stöcke/);
  inv.inhalt.stoecke=2;
  assert.equal(f.aktion(inv),'');assert.equal(f.phase,'holz');
});
