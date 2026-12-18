import test from 'node:test';
import assert from 'node:assert/strict';
import { createKochstelle } from '../labore/erde/js/eimer-regeln.js';
import { createEimerPhysik } from '../labore/erde/js/eimer-physik.js';
import { istSuess } from '../labore/erde/js/eimer-ort.js';
import { createInventar } from '../engine/gameplay/inventar.js';

test('Süßwasser am Ufer respektiert Meer, Gelände und Flussanstieg',()=>{
  assert.equal(istSuess({meer:true,fluss:false,h:-1,wasser:0}),false);
  assert.equal(istSuess({meer:false,fluss:false,h:20,wasser:19}),false);
  assert.equal(istSuess({meer:true,fluss:true,h:20,wasser:19.95},.2),true);
});

test('Zwei Stöcke, Kochzeit, Trinken und erneutes Mischen erhalten den Vorrat',()=>{
  const k=createKochstelle(), e=createEimerPhysik(), inv=createInventar();
  const leben={trinkeLiter:n=>n};
  e.neustart(8);
  assert.equal(k.giessen(e,10),8);
  assert.equal(k.trinken(leben),0);
  assert.ok(k.feuer.aktion(inv));
  inv.gib('stoecke',2);
  assert.equal(k.feuer.aktion(inv),'');
  assert.equal(inv.zaehle('stoecke'),0);
  k.update(1.3,0,true);
  assert.equal(k.feuer.phase,'flamme');
  assert.equal(k.trinken(leben),0);
  for(let i=0;i<140;i++) k.update(.1,0,false);
  assert.equal(k.trinken(leben),.5);
  assert.ok(k.ziel);
  assert.equal(k.trinken({tot:true}),0);
  e.aendereLiter(8);
  assert.equal(k.giessen(e,8),4.5);
  assert.equal(k.trinken(leben),0);
  assert.equal(k.getrunken+k.liter+e.liter,16);
  assert.equal(k.giessen(e,1),0);
  for(let i=0;i<600;i++) k.update(.1,1,false);
  assert.equal(k.feuer.phase,'kalt');
  assert.ok(k.sauber);
});

test('Hardcore blockiert direktes Trinken, begrenzt Schlucke und bleibt nach dem Tod beendet',async t=>{
  const {createUeberleben}=await import('../labore/erde/js/ueberleben.js');
  const vorher={document:globalThis.document,location:globalThis.location};
  t.after(()=>Object.assign(globalThis,vorher));
  globalThis.document={createElement:()=>({style:{},remove(){}}),body:{appendChild(){}}};
  globalThis.location={search:'?ort=hardcore'};
  const welt={dienste:{},knopf(){},melde(){},spieler:()=>({gehen:true}),zw:{uhr:{tag:1,stunde:12}},
    planet:{probe:()=>({wasser:4,h:3})}};
  const modul=createUeberleben(welt), leben=welt.dienste.ueberleben;
  assert.equal(modul.aktion('nehmen',{art:'boden',p:{x:1,y:0,z:0,length:()=>1}}).ok,false);
  const anfang=leben.wasser;
  assert.equal(leben.trinkeLiter(.5),.5);
  assert.equal(leben.wasser,anfang+.25);
  assert.ok(leben.trinkeLiter(8)<1);
  assert.equal(leben.trinkeLiter(.5),0);
  leben.schaden(100,'Kälte');
  modul.update(5);
  assert.ok(leben.tot);
  assert.equal(leben.trinkeLiter(.5),0);
  modul.dispose();
});
