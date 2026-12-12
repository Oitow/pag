import test from 'node:test';
import assert from 'node:assert/strict';
import {createLavafeld,createAusbruchPhysik,N,MITTE} from '../labore/erde/js/ausbruch-physik.js';

test('Schmelze läuft bergab, erstarrt im Wasser und bleibt als Masse erhalten',()=>{
  const h=Float32Array.from({length:N*N},(_,i)=>-i%N);
  h[MITTE-1]=h[MITTE]+4; // Die Wand ist höher als die freie Oberfläche der Quelle.
  const meer=new Float32Array(N*N).fill(-N/2-3);
  const f=createLavafeld(h,meer);
  f.zufluss(MITTE,3);
  for(let n=0;n<100;n++) f.schritt(0);
  assert.ok(f.meer>0);
  assert.equal(f.basalt[MITTE-1],0);
  const summe=a=>a.reduce((s,x)=>s+x,0);
  assert.ok(Math.abs(summe(f.basalt)+summe(f.lava)-3)<1e-5);
  assert.ok(f.lava.every(x=>x>=0));
});

test('Erstarrter Basalt lenkt Lava um, Regen kühlt schneller als Luft',()=>{
  const h=new Float32Array(N*N).fill(10), w=new Float32Array(N*N).fill(-Infinity);
  h[MITTE]=1; h[MITTE+1]=0; h[MITTE-1]=.9;
  const f=createLavafeld(h,w);
  f.basalt[MITTE+1]=2;
  f.zufluss(MITTE,.5);
  f.schritt(0);
  assert.ok(f.lava[MITTE-1]>0);
  assert.equal(f.lava[MITTE+1],0);
  const trocken=f.erstarrt;
  f.schritt(1);
  assert.ok(f.erstarrt>trocken*3);
});

test('Ausbruch läuft unabhängig von der Bildrate mit Land- und Wassertreffern',()=>{
  function lauf(dt) {
    const ops=[];
    const sim=createAusbruchPhysik({seed:1337, probe:(x,z)=>({h:z<0?6:-4,wasser:0}),
      verforme:liste=>ops.push(...liste), effekt:()=>{}});
    for(let i=0;i<20/dt;i++) sim.update(dt);
    assert.ok(ops.length && ops.every(op=>op.dh<0&&op.z<0));
    assert.ok(sim.info.platscher>0);
    assert.equal(sim.brocken().length,24);
    assert.ok(Math.abs(sim.info.auswurf-sim.info.basalt)<.01);
    return sim.info;
  }
  assert.deepEqual(lauf(.1),lauf(1/60));
});

test('Dieselben Würfe bei Regen und Sonne, auch nach dem ersten Wasserkontakt',()=>{
  function wurf(regen) {
    const sim=createAusbruchPhysik({seed:7,probe:()=>({h:-5,wasser:0}),verforme:()=>{},effekt:()=>{}});
    for(let i=0;i<70;i++) sim.update(.1,regen);
    return sim.brocken().slice(-8).map(k=>k.vel);
  }
  assert.deepEqual(wurf(0),wurf(.5));
});
