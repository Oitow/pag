import test from 'node:test';
import assert from 'node:assert/strict';
import {createStautal} from '../labore/erde/js/stau-tal.js';
import {createStrom} from '../labore/erde/js/stau-strom.js';

function lauf(t,s,regen=0){
  for(let i=0;i<5*s;i++) t.update(.2,regen);
  const a=t.info;
  assert.ok(t.feld.guss.every(h=>Number.isFinite(h)&&h>=0));
  assert.ok(Math.abs(a.start+a.zufluss-a.volumen-a.versickert-a.abfluss)<.025);
  return a;
}

test('Eine volle Mulde bleibt bei waagerechtem Spiegel in Ruhe, auch an trockenen Klippen',()=>{
  const n=7,strom=createStrom(n),h=new Float32Array(n*n).fill(5),w=h.slice().fill(0),leer=w.slice();
  h[24]=1; h[25]=2; w[24]=2; w[25]=1;
  for(let t=0;t<100;t++) strom.schritt(w,h,leer,leer,leer);
  assert.equal(w[24],2);
  assert.equal(w[25],1);
  assert.ok(strom.x.every(q=>q===0));
});

test('Damm staut, Hochwasser überflutet die Aue und überströmt die Krone. Die Bresche gibt die Welle frei',()=>{
  const t=createStautal(1337);
  const normal=lauf(t,25);
  assert.ok(normal.aue<10 && normal.aus>5);
  t.baue('bauen');
  const stau=lauf(t,10);
  assert.ok(stau.pegel>normal.pegel+.5 && stau.aus<1 && stau.ueber===0);
  t.flut();
  const hoch=lauf(t,14);
  assert.ok(hoch.ueber>1 && hoch.aue>stau.aue+200);
  t.baue('oeffnen');
  assert.ok(lauf(t,2).aus>normal.aus*5);
  assert.ok(lauf(t,30).pegel<hoch.pegel-1);
  t.baue('abbauen');
  assert.deepEqual(t.feld.boden,t.basis);
});

test('Bauplatz, Regen und Zeitteilung wirken reproduzierbar, auch nach erneutem Schließen',()=>{
  function versuch(dt,regen){
    const t=createStautal(7);
    t.baue('bauen',-7);
    for(let i=0;i<12/dt;i++)t.update(dt,regen);
    t.baue('oeffnen'); lauf(t,2);
    t.baue('bauen'); return lauf(t,4);
  }
  const nass=versuch(.1,1);
  assert.deepEqual(versuch(1/60,1),nass);
  assert.ok(nass.volumen>versuch(.1,0).volumen+100);
});
