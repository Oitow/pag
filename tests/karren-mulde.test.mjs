import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { createWeltwagen } from '../labore/erde/js/karren-welt.js';
import { createNahwelt } from '../engine/world/nahwelt.js';
import { createGrabFeld } from '../labore/erde/js/graben-feld.js';
import { findeMulde } from '../labore/erde/js/karren-mulde.js';

test('Keine Mulde an Hang, Ebene, offener Rinne oder bei unbrauchbaren Proben', () => {
  for (const boden of [() => 5, (x, z) => x + z, (x, z) => Math.abs(x - z), () => NaN, () => null]) {
    assert.equal(findeMulde({ x: 0, z: 0, boden }), null);
  }
  assert.equal(findeMulde({ x: Infinity, z: 0, boden: () => 0 }), null);
});

test('Überlauf durch Kerbe begrenzt das Volumen, getrennte Nachbargrube bleibt trocken', () => {
  function boden(x, z) {
    if (Math.abs(x) < 0.5 && Math.abs(z) < 0.5) return -1;
    if (x >= 0.5 && z === 0) return -0.5;
    if (x <= -1 && x >= -1.25 && Math.abs(z) < 0.5) return -2;
    return 0;
  }
  const m = findeMulde({ x: 0, z: 0, boden });
  assert.equal(m.rand, -0.5);
  assert.equal(m.kapazitaet, 0.75 * 0.75 * 0.5 * 1000);
  assert.equal(m.pegel(-1), -1);
  assert.equal(m.pegel(m.kapazitaet / 2), -0.75);
  assert.equal(m.pegel(999), -0.5);
});

test('Schräge Wände ergeben einen volumengetreuen Pegel ohne neue Bodenproben', () => {
  let proben = 0;
  const boden = (x, z) => { proben++; return Math.min(42, 41 + x * x + z * z); };
  const m = findeMulde({ x: -1.5, z: 0, boden });
  assert.ok(m && m.x === 0 && m.z === 0 && proben < 300);
  const anfang = proben;
  for (let i = 0; i <= 100; i++) {
    const liter = i * m.kapazitaet / 100, y = m.pegel(liter);
    const summe = m.felder.reduce((v, f) => v + Math.max(0, y - f.y) * m.schritt ** 2 * 1000, 0);
    assert.ok(Math.abs(summe - liter) < 1e-8);
  }
  assert.equal(proben, anfang);
  assert.equal(findeMulde({ x: -1.6, z: 0, boden }), null);
});

test('Ein Grabstempel auf dem Kugelplaneten hält Wasser, Aufschütten beseitigt die Mulde', () => {
  const radius = 100000, d = [1, 0, 0];
  const feld = createGrabFeld({ radius, basis: () => 10 });
  const nah = createNahwelt({ radius, mitte: d, hoehe: feld.hoehe });
  const suche = () => findeMulde({ x: 0.6, z: -0.3, boden: nah.bodenHoehe });
  feld.setze({ typ: 'weg', d, r: 0.95, ziel: 9.55 });
  const m = suche();
  assert.ok(m && m.kapazitaet > 400 && m.pegel(400) > m.tief && m.pegel(400) < m.rand);
  feld.setze({ typ: 'fest', d, r: 1.6, ziel: 10 });
  nah.invalidiere();
  assert.equal(suche(), null);
});

test('Handkarren: Abbruch, Wiederaufnahme, Rand und Abfluss erhalten die Wasserbilanz', () => {
  const R=100000,start=new Vector3(1,0,0),vor=new Vector3(0,0,-1);
  const cam=start.clone().multiplyScalar(R+1.7).addScaledVector(vor,2.45);
  let tiefe=0;
  const journal={version:0};
  const nahwelt=createNahwelt({radius:R,mitte:start.toArray(),
    hoehe:(x,y,z)=>Math.hypot(y*R,z*R+4.25)<.6?-tiefe:0});
  const welt={R,cam,anker:new Group(),spieler:()=>({gehen:true,amBoden:true}),nahwelt,
    seed:7,vorn:vor,oben:start,dienste:{},journal,hindernisQuellen:[],bewegt(){},ebne(){},bodenPunkt:q=>q.setLength(R)};
  const wagen=createWeltwagen({welt,ort:{start,vor,hoehe:0,ufer:true}});
  const warte=n=>{for(let i=0;i<n;i++) wagen.folge(1/60);};
  const bilanz=()=>{
    const verlust=wagen.s.tanks.reduce((a,t)=>a+t.verlust,0);
    const summe=wagen.s.liter+verlust+(wagen.mulde?.liter??0)+wagen.abgeflossen;
    assert.ok(Math.abs(wagen.s.start-summe)<1e-6);
  };
  wagen.muldeFuellen();
  assert.ok(!wagen.pumpt && !wagen.mulde);
  tiefe=.3;journal.version++;nahwelt.invalidiere();
  wagen.muldeFuellen();
  assert.equal(wagen.pumpt,'mulde');
  warte(30);
  const teil=wagen.mulde.liter;
  assert.ok(teil>0 && teil<wagen.mulde.kapazitaet);
  cam.addScaledVector(vor,3);warte(1);
  assert.ok(!wagen.pumpt);
  cam.addScaledVector(vor,-3);warte(1);
  assert.equal(wagen.mulde.liter,teil);
  wagen.muldeFuellen();warte(240);
  assert.ok(!wagen.pumpt && wagen.s.liter>0);
  assert.ok(Math.abs(wagen.mulde.liter-wagen.mulde.kapazitaet)<1e-6);
  bilanz();
  const voll=wagen.mulde.liter;
  nahwelt.invalidiere();warte(1);
  assert.equal(wagen.mulde.liter,voll);
  nahwelt.umsetzen(R,15,-9);
  warte(1);
  assert.equal(wagen.mulde.liter,voll);
  tiefe=.1;journal.version++;nahwelt.invalidiere();warte(1);
  assert.ok(wagen.abgeflossen>0 && wagen.mulde.liter<voll);
  bilanz();
  tiefe=0;journal.version++;nahwelt.invalidiere();warte(1);
  assert.equal(wagen.mulde,null);
  bilanz();
});
