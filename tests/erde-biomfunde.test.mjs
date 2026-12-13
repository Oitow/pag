import test from 'node:test';
import assert from 'node:assert/strict';
import { createInventar } from '../engine/gameplay/inventar.js';
import { createRezepte } from '../engine/gameplay/rezepte.js';
import { createAktionen, gegenstandName } from '../labore/erde/js/aktionen.js';
import { GEBIETE, gebiet, beimengung } from '../labore/erde/js/biomfunde.js';
import { REZEPTE } from '../labore/erde/js/herstellen-daten.js';

test('Sieben Gebiete mit eigener Fundtiefe und verwertbarer Probe', () => {
  const rezepte = createRezepte();
  rezepte.definiereAlle(REZEPTE);
  const proben = [[-10,0],[4,0.6],[15,0.8],[13,0.4],[22,0.1],[25,0.8],[10,0.4,1]];
  assert.equal(new Set(GEBIETE.map(g=>g.stoff)).size,7);
  for (const [i,[temp,feuchte,vulkan]] of proben.entries()) {
    const p = {temp,feuchte,vulkan}, g = GEBIETE[i];
    assert.equal(gebiet(p),g);
    assert.equal(beimengung(p,g.ab-0.01),null);
    assert.equal(beimengung(p,g.ab),g);
    assert.equal(beimengung(p,g.ab+2),null);
    assert.equal(beimengung(p,g.ab+4),g);
    const inv=createInventar();
    inv.gib(g.stoff,1);
    assert.equal(gegenstandName(g.stoff),g.rohstoff);
    assert.equal(rezepte.stelleHer('verarbeite_'+g.stoff,inv).id,g.ertrag);
    assert.equal(inv.zaehle(g.stoff),0);
  }
});
test('Grabung in Waldlehm liefert Mondstein erst in der Fundschicht und meldet volle Tasche',()=>{
  let h=100;
  const inventar=createInventar({plaetze:4});
  inventar.gib('schaufel',1);
  const planet={radius:100000,probe:()=>({h,eingriff:h-100,temp:16,feuchte:0.7,gestein:0,wasser:-Infinity})};
  const feld={hoehe:()=>h,setze:o=>{h=o.ziel;return o}};
  const a=createAktionen({planet,feld,inventar,natur:{finde:()=>null}});
  const schlag=()=>a.graben({x:0,y:100000+h,z:0});
  for(let i=0;i<3;i++) assert.equal(schlag().regional,false);
  assert.equal(schlag().regional,true);
  assert.equal(inventar.zaehle('mondstein'),1);
  inventar.leere();
  for(const id of ['schaufel','holz','beeren','steine']) inventar.gib(id,1);
  h=98.65;
  const voll=schlag();
  assert.match(voll.text,/Rucksack voll/);
  assert.equal(voll.regional,false);
  assert.equal(inventar.zaehle('mondstein'),0);
});
