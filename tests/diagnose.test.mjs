import test from 'node:test';
import assert from 'node:assert/strict';
import {bildfenster,leistung} from '../labore/gemeinsam/diagnose.js';
test('Diagnose berechnet FPS aus der verstrichenen Zeit, P95 und Spitzen separat',()=>{
 const f=bildfenster();let t=0;f.bild(t);
 for(let i=0;i<19;i++)f.bild(t+=16);
 f.bild(t+=96);
 const m=f.lesen(t);
 assert.equal(m.fps,50);
 assert.equal(m.p95,16);
 assert.equal(m.spitze,96);
 assert.match(leistung(m),/FPS Ø 50/);
});
test('Keine erfundenen Messwerte beim Start, nach Tabwechsel oder bei abgelaufenen Messungen',()=>{
 const f=bildfenster();
 assert.deepEqual(f.lesen(0),{});
 for(let i=0;i<=3000;i++)f.bild(i*10);
 assert.equal(f.lesen(30000).fps,100);
 assert.deepEqual(f.lesen(36001),{});
 f.reset();f.bild(40000);
 assert.deepEqual(f.lesen(40000),{});
});