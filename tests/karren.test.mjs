import test from 'node:test';
import assert from 'node:assert/strict';
import {createKarrenPhysik} from '../labore/erde/js/karren-physik.js';

test('Küstensteg mit 15 und 60 Bildern/s, Ladungsbilanz und Neustart',()=>{
  const {s,update,reset}=createKarrenPhysik();
  function fahrt(hz,auto=true) {
    reset(auto);
    for(let i=0;i<15*hz;i++) update(1/hz,{zug:true});
    assert.equal(s.aepfel+s.lose.length,16);
    assert.ok(s.flecken>0 && s.nass.some(n=>n.r>0));
    assert.ok(s.liter>0 && s.liter<s.start && s.aepfel<16);
    return [s.phase,s.m,s.liter,s.aepfel,s.zeit];
  }
  assert.deepEqual(fahrt(15),fahrt(60));
  assert.equal(s.phase,'ziel');
  const schnell=s.liter;
  reset('sanft');
  for(let i=0;i<1800;i++) update(1/60);
  assert.ok(s.phase==='ziel' && s.liter>schnell && s.aepfel===16);
  assert.equal(fahrt(30,false)[0],'anschlag');
  reset();
  assert.ok(!s.lose.length && !s.nass.some(n=>n.r) && s.aepfel===16 && s.liter===s.start);
  assert.equal(update(5,{zug:true}),6);
});

test('Abgabe verändert nur die beförderten Liter, Äpfel bleiben beim Nachfüllen erhalten',()=>{
  const p=createKarrenPhysik(),{s}=p;
  const start=s.liter;
  const entnommen=-p.ladeUm(-800);
  assert.ok(Math.abs(entnommen-start)<1e-8 && s.liter===0);
  assert.equal(p.ladeUm(-5),0);
  for(let i=0;i<60;i++) for(const t of s.tanks) t.schritt();
  assert.ok(s.tanks.every(t=>t.aepfel.length===8 && t.verlust===0));
  const gefuellt=p.ladeUm(1200);
  assert.ok(gefuellt<700 && gefuellt>600 && Math.abs(gefuellt-s.liter)<1e-8);
  assert.equal(p.ladeUm(18),0);
});

import {Vector3,Group} from 'three';
import {createWeltwagen} from '../labore/erde/js/karren-welt.js';
import {createNahwelt} from '../engine/world/nahwelt.js';

test('Wasserfahrt auf Kugelboden bleibt auch bei 90 Hz ruhig und bilanziert die ganze Abgabe',()=>{
  function fahre(hz) {
    const R=100000,start=new Vector3(1,0,0),vor=new Vector3(0,0,-1);
    const cam=start.clone().multiplyScalar(R+1.7).addScaledVector(vor,2.45);
    const spieler=()=>({gehen:true,amBoden:true}),anker=new Group();
    const nahwelt=createNahwelt({radius:R,mitte:start.toArray(),hoehe:()=>0});
    const welt={R,cam,anker,spieler,nahwelt,seed:7,vorn:vor,oben:start,dienste:{},
      hindernisQuellen:[],bewegt(){},ebne(){},bodenPunkt:q=>q.setLength(R)};
    const wagen=createWeltwagen({welt,ort:{start,vor,hoehe:0,ufer:true}});
    wagen.greifen();
    assert.ok(wagen.zug);
    wagen.gang();
    for(let i=0;i<20*hz && wagen.w.weg<38;i++) {
      const gang={vor:1,seit:0};
      wagen.bewegung(1/hz,gang);
      cam.addScaledVector(vor,gang.vor*gang.tempo/hz).setLength(R+1.7);
      wagen.folge(1/hz);
    }
    assert.ok(wagen.w.weg>=38);
    wagen.pumpen();
    assert.ok(wagen.pumpt && !wagen.zug);
    for(let i=0;i<4*hz;i++) wagen.folge(1/hz);
    const verlust=wagen.s.tanks.reduce((a,t)=>a+t.verlust,0);
    assert.ok(!wagen.pumpt && wagen.s.liter<1e-6 && wagen.liter>0);
    assert.ok(Math.abs(wagen.s.start-verlust-wagen.liter)<1e-6);
    return wagen.liter;
  }
  assert.ok(Math.abs(fahre(60)-fahre(90))<1);
});
