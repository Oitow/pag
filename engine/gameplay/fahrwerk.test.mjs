import test from 'node:test';
import assert from 'node:assert/strict';
import {createFahrwerk} from './fahrwerk.js';

test('Einseitige Schwelle kippt den Aufbau, die Feder schwingt aus',()=>{
  const f=createFahrwerk({boden:(x,z)=> x>0 && z<-1 && z>-4 ? .19:0});
  const l=f.schritt(0,-1);
  assert.ok(l.roll>0 && l.nick>0 && l.ay<-9.81);
  for(let i=0;i<180;i++) {
    f.schritt(0,-1-i*.1,0,0,650);
    assert.ok(l.ay<=0 && Math.abs(l.hub)<.35);
  }
  assert.ok(Math.abs(l.hub)+Math.abs(l.roll)+Math.abs(l.nick)<1e-6);
  f.reset(0,-2);
  assert.ok(l.ax<0 && l.vy===0);
});
