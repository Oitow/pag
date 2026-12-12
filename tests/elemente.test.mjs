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

import * as THREE from 'three';
import {createWeltElemente} from '../labore/erde/js/elemente-welt.js';
import {createTalzauber} from '../labore/erde/js/talzauber.js';
import {zielO,zielD} from '../labore/erde/js/planet-ziel.js?v=20261210-zielen1';

function insel(){
  const R=100000;
  const planet={radius:R,eingriffe:{version:0},feld:{version:0},probe:()=>({h:5,wasser:0})};
  const welt={R,planet,seed:7,anker:new THREE.Group(),cam:new THREE.Vector3(0,R+6.7,0),
    spieler:()=>({gehen:true}),dienste:{},zw:{windWelt:new THREE.Vector3(1,0,0),wetter:{wind:.4,regen:0}}};
  return {...welt,elemente:createWeltElemente(welt)};
}

test('Am Pol tragen die Schichten, Hitze wirkt am Boden und ein Eingriff erreicht die laufende Quelle',()=>{
  const {elemente:a,cam,anker,dienste,planet}=insel();
  let hitze=0;
  dienste.ueberleben={schaden:n=>hitze+=n};
  a.quelle(cam,'lava');
  a.update(.2,480);
  assert.ok(hitze>0 && a.basalt(0,1,0)>0);
  assert.equal(a.basalt(0,-1,0),0);
  assert.equal(a.info.wasserKontakt,0);
  planet.probe=()=>({h:-1,wasser:0});
  planet.eingriffe.version++;
  a.update(.2,480);
  assert.ok(a.info.wasserKontakt>0);
  a.leeren();
  assert.equal(a.basalt(0,1,0),0);
  assert.equal(anker.children.length,0);
});

test('Vierte Quelle verdrängt nur ruhende Felder, reines Wasser gibt sein Netz frei',()=>{
  const {elemente:a,cam,anker}=insel();
  const ziel=i=>cam.clone().add(new THREE.Vector3(100*i,0,0));
  for(let i=0;i<3;i++) assert.ok(a.quelle(ziel(i),'lava',1,2));
  assert.equal(a.quelle(ziel(3),'wasser'),false);
  for(let i=0;i<20;i++) a.update(.2,480);
  assert.ok(a.quelle(ziel(3),'wasser'));
  for(let i=0;i<60;i++) a.update(.2,480);
  assert.equal(a.info.felder,2);
  assert.equal(anker.children.length,2);
});

test('Meteor und Wasserguss treffen zeitversetzt dieselbe Stelle in der Kugelwelt',()=>{
  const {planet,cam,anker,elemente:a}=insel();
  cam.y+=25;
  zielO.copy(cam); zielD.set(0,-1,0);
  const zauber=createTalzauber({planet,cam,anker,seed:7,elemente:a,
    vorn:new THREE.Vector3(0,0,1),blick:zielD,verforme:()=>{}});
  zauber.wirke('meteor');
  zauber.update(.5,480);
  assert.equal(a.info.felder,0);
  zauber.update(.67,480);
  a.update(.2,480);
  assert.ok(a.basalt(0,1,0)>0);
  zauber.wirke('wasserguss');
  for(let i=0;i<20;i++){zauber.update(.05,480);a.update(.05,480);}
  assert.equal(a.info.felder,1);
  assert.ok(a.info.verdampft>0);
});
