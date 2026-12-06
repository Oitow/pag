import test from 'node:test';
import assert from 'node:assert/strict';
import { createKachelDispatch } from '../labore/erde/js/kachel-dispatch.js';
import { createKachelStrom } from '../labore/erde/js/kachel-strom.js';

test('in der Hauptwarteschlange wird neu priorisiert, nicht nach alter Reihenfolge gesendet',()=>{
  const d=createKachelDispatch();
  d.einfuegen('weg', {prio:30}, 'bau'); d.einfuegen('nah', {prio:12}, 'bau'); d.einfuegen('rand',{prio:18},'bau');
  assert.equal(d.streiche('weg'),true);
  d.prioritaet('nah',{prio:42});
  assert.equal(d.nimm().key,'nah');
  assert.equal(d.streiche('nah'),false); // ein schon gesendeter Auftrag wird nicht doppelt gestartet
  assert.equal(d.nimm().key,'rand');
  assert.deepEqual(d.bericht(),{wartend:0,verworfen:1,erneut:0,gesendet:2});
});
test('Gelände zuerst, dann bekommt nahe Vegetation ein festes Zeitfenster',()=>{
  const d=createKachelDispatch();
  for(let i=0;i<5;i++)d.einfuegen('b'+i,{dist:i},'bau');
  d.einfuegen('s:fern',{dist:80},'streu');d.einfuegen('s:nah',{dist:2},'streu');
  assert.deepEqual(Array.from({length:7},()=>d.nimm().key),['b0','b1','b2','s:nah','b3','b4','s:fern']);
});
test('nicht gestartete Kachelaufträge nach Sprung blockieren keine neuen Slots',()=>{
  const d=createKachelDispatch();
  const s=createKachelStrom({bauen:k=>d.einfuegen(k.key,k,'bau'),erzeuge:x=>x,zeige:()=>{},entsorge:()=>{},parallel:2,budget:true,storniere:d.streiche,prioritaet:d.prioritaet});
  const k=(f,dist)=>({f,L:0,ix:0,iy:0,key:String(f),dist});
  s.update([k(0,0),k(1,1)]);const live=d.nimm(); // ein Auftrag läuft physisch im Worker
  const nach=s.update([k(4,5),k(5,4)]);
  assert.equal(nach.laufend,2);assert.equal(d.nimm().key,'5');assert.equal(d.nimm(),null);
  s.fertigGebaut(live.key,{});s.verarbeite();assert.equal(d.nimm().key,'4');
  assert.equal(d.bericht().verworfen,1);
});
test('verlorener Worker-Auftrag kann erneut auf gleicher Priorität eingereiht werden',()=>{
  const d=createKachelDispatch();d.einfuegen('a',{dist:3},'bau');
  const a=d.nimm();d.einfuegen(a.key,a.k,a.art,true);
  d.einfuegen('b',{dist:1},'bau');
  assert.equal(d.nimm().key,'b');
  assert.equal(d.nimm().key,'a');
  assert.equal(d.bericht().erneut,1);
});
