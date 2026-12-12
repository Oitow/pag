import test from 'node:test';
import assert from 'node:assert/strict';
import {createSchichten} from '../labore/erde/js/elemente-fluss.js';

const n=15, mitte=112;
const schichten=(boden=new Float32Array(n*n))=>createSchichten({n,dx:1,boden,
  wasser:new Float32Array(n*n).fill(-Infinity),mitGuss:true});
const summe=a=>a.reduce((s,x)=>s+x,0);

test('Wasserguss kühlt nur bei Kontakt und verbraucht sein eigenes Volumen',()=>{
  const f=schichten();
  f.zufluss(mitte,1);
  f.zufluss(mitte,.1,'wasser');
  f.zufluss(mitte+4,.3,'wasser');
  f.schritt();
  assert.ok(Math.abs(f.verdampft-.1)<1e-6);
  assert.ok(f.erstarrt>.2 && f.erstarrt<.21);
  assert.ok(Math.abs(summe(f.guss)+f.verdampft+f.abfluss+f.versickert-.4)<1e-6);
});

test('Wasser läuft ins Tal, eine erhöhte Schwelle trennt die Quellen',()=>{
  function lauf(wall) {
    const h=Float32Array.from({length:n*n},(_,i)=>i%n===7 ? wall : 14-i%n);
    const f=schichten(h);
    f.zufluss(mitte+2,.65);
    f.zufluss(mitte-2,1.8,'wasser');
    for(let i=0;i<160;i++) f.schritt();
    assert.ok(Math.abs(f.abfluss+f.verdampft+f.versickert+summe(f.guss)-1.8)<1e-5);
    assert.ok(Math.abs(f.erstarrt+summe(f.lava)-.65)<1e-5);
    return f.verdampft;
  }
  assert.ok(lauf(7)>0);
  assert.ok(lauf(8)>0); // Die Schicht überströmt die niedrige Schwelle.
  assert.equal(lauf(12),0);
});
