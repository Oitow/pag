import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStollen } from '../labore/erde/js/stollen.js';

const R = 100000, oben = new THREE.Vector3(0, 1, 0);
const gang = (r, z = 0) => [-4, R, z, 4, R, z, r];
const ort = (h, z = 0) => new THREE.Vector3(0, R + h, z);
function stollen(...k) {
  const planet = { radius: R, probe: () => ({ h: 12, wasser: -100 }) };
  return createStollen({ THREE, planet, zustand: { k } });
}

test('Sprung im Gang stoppt den Kopf noch im selben Schritt, in hoher Kammer bleibt er frei', () => {
  const pos = ort(1.11), kammer = stollen(gang(2.6)), tunnel = stollen(gang(1.3));
  assert.equal(kammer.schiebe(pos, oben).decke, false);
  assert.ok(Math.abs(pos.y - R - 1.11) < 1e-6);
  assert.equal(tunnel.schiebe(pos, oben).decke, true);
  assert.ok(Math.abs(pos.y + 0.12 + 0.3 - R - 1.3) < 0.001);
  assert.ok(Math.abs(tunnel.boden(pos) + 1.05) < 0.002);
});

test('Zielstrahl durchschlägt keine zwei Zentimeter dünne Trennwand zwischen Gängen', () => {
  const s = stollen(gang(1.3), gang(1.3, 2.62));
  const treffer = s.strahl(ort(0), new THREE.Vector3(0, 0, 1));
  assert.ok(treffer?.stollen);
  assert.ok(Math.abs(treffer.p.z - 1.3) < 0.002);
});

test('Kammerwand unmittelbar an der Reichweitengrenze bleibt erreichbar', () => {
  const s = stollen(gang(2.6)), d = new THREE.Vector3(0, 0, 1);
  assert.equal(s.strahl(ort(0), d, 2.599), null);
  assert.ok(Math.abs(s.strahl(ort(0), d, 2.6)?.p.z - 2.6) < 0.002);
});

test('Kammer verbreitert den Tunnel ohne Absatz, zu wenig Überdeckung sperrt den Ausbau', () => {
  const pos = ort(0.65), vor = new THREE.Vector3(0,0,1);
  const s = stollen(gang(1.3));
  s.update(pos, false);
  const ziel = s.strahl(pos, vor).p;
  const plan = s.plane(ziel, vor, true);
  assert.equal(plan.r, 2.6);
  assert.ok(s.abstand(0,R,2) > 0);
  s.eingriff(plan);
  assert.ok(s.abstand(0,R,2) < 0);
  assert.ok(Math.abs(s.boden(pos) + 1.05) < 0.002);
  const flach = createStollen({ THREE, planet: { radius:R, probe:()=>({h:2}) }, zustand:{k:[gang(1.3)]} });
  flach.update(pos,false);
  assert.match(flach.plane(ziel,vor,true).fehler, /dünn/);
});

import { createPlanetNacht } from '../labore/erde/js/planet-nacht.js';
test('Standort nach Neuladen in der Kammer, bei fehlendem Hohlraum auf dem Berg', () => {
  const cam = ort(0), k = { cam, R, AUGE:1.7, spieler:{}, oben:oben.clone(), vorn:new THREE.Vector3(1,0,0),
    stollen:stollen(gang(2.6)), boden:()=>12, setzeGehen(){}, sonneZu(){} };
  const n = createPlanetNacht(k);
  const stand = { cam:ort(0.65).toArray() };
  n.stelleGespeichertenOrt(stand);
  assert.ok(Math.abs(cam.y - R - 0.65) < 0.002);
  k.stollen = stollen();
  n.stelleGespeichertenOrt(stand);
  assert.ok(Math.abs(cam.y - R - 13.7) < 0.002);
});

test('Entfernte Stollen werden lokal nachgeladen, benachbarte Naturhöhlen erneuern alte Netze', () => {
  const jobs = [];
  const s = createStollen({ THREE, planet:{radius:R,probe:()=>({h:1})}, sende:j=>{jobs.push(j);return true;},
    zustand:{k:[gang(1.3),gang(1.3,-500)]} });
  function lade(z) {
    for(let i=0;i<11;i++) s.update(ort(0,z),false);
    const liste = jobs.splice(0);
    for(const job of liste) s.fertig({...job,index:[]});
    return liste;
  }
  const nah = lade(0);
  assert.ok(nah.length && nah.every(j=>j.k.length===1 && j.k[0][2]===0));
  s.hoehleFertig('neu',{kapseln:[{a:[-3,R,0],b:[3,R,0],r:1.6}]});
  const neu = lade(0);
  assert.ok(neu.some(j=>j.k.length===2 && j.v>nah[0].v));
  assert.ok(lade(-500).some(j=>j.k[0][2]===-500));
  assert.ok(lade(0).some(j=>j.k.length===2));
});
