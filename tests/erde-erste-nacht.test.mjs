import test from 'node:test';
import assert from 'node:assert/strict';
import { createErsteNacht } from '../labore/erde/js/erste-nacht.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';
import { findeWildstart } from '../labore/erde/js/wildstart.js';
import { REZEPTE } from '../labore/erde/js/herstellen-daten.js';
import { TEILE } from '../labore/erde/js/bauen-regeln.js';
const lage = { gehen:true, tot:false, feuer:25, sonne:-0.4, zeit:21 };
test('Am Feuer durch eine echte Nacht bis Sonnenaufgang, ohne Vorabort',()=>{
  const n=createErsteNacht();
  assert.equal(n.bild({...lage,sonne:.2}), 'offen');
  assert.equal(n.warte(lage),true);
  assert.equal(n.bild(lage),'offen');
  assert.equal(n.bild({...lage,sonne:-.01,zeit:29}),'offen');
  assert.equal(n.bild({...lage,sonne:.021,zeit:30}),'geschafft');
  assert.equal(n.wartet,false);
});
test('Weggehen, Fliegen, Verstreichen des Limits oder Tod beenden das Warten',()=>{
  for(const a of [{gehen:false},{feuer:0},{zeit:50},{tot:true}]) {
    const n=createErsteNacht();
    assert.equal(n.warte({...lage,feuer:2}),false);
    assert.ok(n.warte(lage));
    assert.equal(n.bild({...lage,...a}),a.tot?'gescheitert':'offen');
    assert.equal(n.wartet,false);
  }
});
test('Seed 7 findet vier erreichbare Geröllstellen für Axt und Feuer',()=>{
  const radius=100000,seed=7,G=createGeoGitter(192),geo=berechneGeologie({seed,radius,G});
  const planet=createPlanetHoehe({seed,radius,geo,G});
  const anker=[[-0.4877873361110687,0.6197975873947144,0.6147475242614746]];
  const start=findeWildstart({planet,anker,steinFunde:4});
  assert.ok(start);
  assert.equal(new Set(start.funde.steinorte.map(String)).size,4);
  assert.ok(start.funde.steinorte.length*2>=REZEPTE.axt.zutaten.steine+TEILE.lagerfeuer.kosten.steine);
});
