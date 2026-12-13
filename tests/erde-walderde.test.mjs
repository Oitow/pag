import test from 'node:test';
import assert from 'node:assert/strict';
import { baueKachel } from '../labore/erde/js/kachel-bau.js';
import { walderdeGewicht, walderdeKachel, wiesenFarbe } from '../labore/erde/js/walderde.js';

test('aktive Walderde nur auf bewaldeter, trockener und nicht frisch umgegrabener Fläche',()=>{
  const p={h:11,wasser:-1,ufer:0,temp:12,feuchte:0.72,lava:0};
  assert.ok(walderdeGewicht(p,0.97,22,10000,18)>0.42);
  for(const a of [{wasser:14},{lava:0.9},{eingriff:-1},{temp:-20},{feuchte:0.07}])
    assert.equal(walderdeGewicht({...p,...a},1,22,10000,18),0);
  assert.equal(walderdeGewicht(p,0.58,22,10000,18),0);
  assert.ok(walderdeGewicht({...p,ufer:0.93},1,22,10000,18)<0.05);
});
test('lokal gebaute RGBA-Kachel ist reproduzierbar und enthält Blätter, freie Nadeln, Krümel und Moos',()=>{
  const klassisch=walderdeKachel();
  const a=walderdeKachel(5209,128,true), b=walderdeKachel(5209,128,true);
  for(let i=3;i<klassisch.length;i+=4)assert.equal(klassisch[i],255);
  assert.equal(a.length,128*128*4);
  assert.deepEqual(a,b);assert.notDeepEqual(a,walderdeKachel(9,128,true));
  let blatt=0, nadel=0, ader=0, leer=0, moos=0, ohneMoos=0;
  for(let i=0;i<a.length;i+=4){
    blatt += a[i]>50; ader += a[i]>50 && a[i+2]>70; leer += a[i]===0;
    nadel += a[i]<20 && a[i+2]>70; moos += a[i+3]>180; ohneMoos += a[i+3]<45;
  }
  assert.ok(blatt>2200 && ader>300 && leer>3000 && nadel>400);
  assert.ok(moos>750 && ohneMoos>2500, `Moos ${moos}, ohne ${ohneMoos}`);
});
test('die optionale Kachelmaske lässt Mesh, Gras und Wasserdaten unverändert',()=>{
  const p={h:16,wasser:0,ufer:0,temp:12,feuchte:0.72,lava:0,vulkan:0,gebirge:0,meer:0,eingriff:0,kueste:0,fr:.3,fg:.4,fb:.2};
  const planet={radius:100000,seed:7,probe:()=>p,farbe:(_x,_y,_z,_p,_f,out)=>out.fill(0.35)};
  const k={f:4,L:11,ix:800,iy:950,key:'4/11/800/950'};
  const a=baueKachel(k,planet,8), b=baueKachel(k,planet,8,true);
  assert.equal(a.walderde,null);
  assert.equal(b.walderde.length,a.hohl.length);
  assert.ok(b.walderde[0]>100 && b.walderde.at((8+1)**2)===b.walderde[0]);
  for(const f of ['pos','nor','idx','gras','nass','col','land','radien'])assert.deepEqual(a[f],b[f]);
});

test('Wiesen variieren ortsfest und sparen Strand, Eingriffe und Schnee aus', () => {
  const basis = [0.31,0.34,0.16];
  function farbe(x, daten={}, start=basis) {
    const f = start.slice();
    wiesenFarbe({h:15, wasser:0, ufer:0, temp:16, feuchte:0.29, lava:0, ...daten}, 1, x, 100000, 18, 0.72, f);
    return f;
  }
  const wiese = farbe(24);
  assert.notDeepEqual(wiese, basis);
  assert.deepEqual(farbe(24), wiese);
  assert.notDeepEqual(farbe(80), wiese);
  for (const ort of [{wasser:16},{ufer:0.91},{eingriff:-1},{temp:-6},{lava:1},{feuchte:0.05}])
    assert.deepEqual(farbe(24,ort),basis);
  const schnee = [0.91,0.92,0.93];
  assert.deepEqual(farbe(24,{},schnee),schnee);
});
