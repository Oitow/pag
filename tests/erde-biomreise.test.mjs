import test from 'node:test';
import assert from 'node:assert/strict';
import { createInventar } from '../engine/gameplay/inventar.js';
import { createBiomreise } from '../labore/erde/js/biomreise.js';

const gebiete = ['Nord', 'Süd'].map(name => ({ id: name, name, stoff: name + 'stein', hinweis: name + 'stein ab 3 m' }));
function reise() {
  const spieler = { gehen: true }, meldungen = [];
  let region = 0;
  const inventar = createInventar();
  const welt = {
    inventar, cam: { x: 0, y: 0, z: 100 }, dienste: {}, spieler: () => spieler,
    planet: { probe(x,y,z) { assert.equal(z, 1); return gebiete[region]; } },
    melde: t => meldungen.push(t), speichern() {},
  };
  const modul = createBiomreise(welt, probe => probe);
  function zeit(n, ort = region) { region = ort; for (let i=0; i<n; i++) modul.update(0.5); }
  return { spieler, meldungen, modul, dienst: welt.dienste.biomreise, inventar, zeit };
}

test('Keine Entdeckung beim Überflug, im Wasser oder bei pendelnder Grenze', () => {
  const {spieler, meldungen, dienst, zeit} = reise();
  spieler.gehen = false; zeit(8);
  spieler.gehen = spieler.schwimmt = true; zeit(8);
  spieler.schwimmt = false; zeit(2); zeit(2,1); zeit(2,0);
  assert.equal(dienst.entdeckt, 0);
  zeit(1); zeit(50);
  assert.deepEqual(meldungen, ['Entdeckt · Nord · Nordstein ab 3 m']);
});

test('Gebietsbonus benötigt den richtigen Fund und bleibt nach Verbrauch und Laden erhalten', () => {
  const {inventar, meldungen, modul, dienst, zeit} = reise();
  zeit(3);
  inventar.gib('Südstein', 1);
  assert.equal(dienst.tempo, 1);
  inventar.nimm('Südstein', 1);
  inventar.gib('Nordstein', 1);
  inventar.nimm('Nordstein', 1);
  assert.equal(dienst.tempo, 1.15);
  assert.equal(meldungen.length, 1);
  zeit(6);
  assert.match(meldungen.at(-1), /15 %/);
  const neu = reise();
  neu.modul.lade(JSON.parse(JSON.stringify(modul.zustand())));
  neu.zeit(3);
  assert.equal(neu.dienst.tempo, 1.15);
  neu.zeit(3,1);
  assert.equal(neu.dienst.tempo, 1);
  assert.equal(neu.dienst.entdeckt, 2);
});

test('Vorhandene Proben werden erst im passenden Gebiet gewertet', () => {
  const {modul, inventar, dienst, zeit} = reise();
  modul.lade({ bekannt: null, erschlossen: ['Nord'] });
  inventar.gib('Südstein',1); zeit(3,0);
  assert.equal(dienst.erschlossen, 0);
  zeit(3,1);
  assert.equal(dienst.erschlossen, 1);
  zeit(3,0); modul.dispose();
  inventar.gib('Nordstein', 1);
  assert.equal(dienst.erschlossen, 1);
});

test('Aschenkrone meldet die echte Tiefenschicht und öffnet Wege bei Gluteisen', () => {
  const welt = { spieler: () => ({ gehen: true }), cam: { x: 100, y: 0, z: 0 },
    planet: { probe: () => ({ temp: 20, feuchte: 0.4, vulkan: 1, h: 500 }) },
    dienste: {}, inventar: createInventar(), speichern() {}, melde(t) { this.text = t; } };
  const modul = createBiomreise(welt);
  for (let i=0; i<100; i++) modul.update(1/60);
  assert.match(welt.text, /Aschenkrone.*Gluteisen ab 3,5 m/);
  welt.inventar.gib('gluteisen',1);
  assert.equal(welt.dienste.biomreise.tempo, 1.15);
  modul.dispose();
});
