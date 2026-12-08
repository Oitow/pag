import test from 'node:test';
import assert from 'node:assert/strict';
import { findePlanetSpawn, landepunktVon, leseLandepunkt, packeStandort, planetSpawn, pruefeStandort } from '../labore/erde/js/planet-spawn.js';

const MITTE = { breite: 90, laenge: 0 };
const puffer = { h: 40, wasser: -Infinity, temp: 2, feuchte: 0.5, lava: 0 };
const probePlanet = (probe) => ({ radius: 100_000, probe });

test('Koordinatenlinks öffnen weiter denselben Punkt auf der Kugel', () => {
  const planet = probePlanet(() => puffer);
  const punkt = { breite: -31.25003, laenge: -103.44001 };
  const spawn = planetSpawn(planet, leseLandepunkt('-31.25003,-103.44001'));
  const [x, y, z] = spawn.richtung;
  const zurueck = landepunktVon({ x, y, z });
  assert.ok(Math.abs(zurueck.breite - punkt.breite) < 1e-9);
  assert.ok(Math.abs(zurueck.laenge - punkt.laenge) < 1e-9);
  assert.equal(leseLandepunkt('91,0'), null);
  assert.equal(leseLandepunkt('0,'), null);
});

test('Der Spawn akzeptiert trockenen Boden und meidet Wasser, Lava und steile Kanten', () => {
  let werte = { ...puffer };
  const planet = probePlanet((x, y, z) => {
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-9);
    return werte;
  });
  assert.equal(planetSpawn(planet, MITTE).hoehe, 40);
  werte.wasser = 41;
  assert.equal(planetSpawn(planet, MITTE), null);
  werte = { ...puffer, lava: 1 };
  assert.equal(planetSpawn(planet, MITTE), null);
  werte = { ...puffer };
  planet.probe = (_x, _y, z) => Object.assign(werte, { h: 40 + z * planet.radius });
  assert.equal(planetSpawn(planet, MITTE), null);
});

test('Der Direktstart findet reproduzierbar einen trockenen Punkt neben einem nassen Anker', () => {
  const punkt = { breite: 0, laenge: 0 };
  const planet = probePlanet((_x, _y, z) => ({ ...puffer, wasser: z * 100_000 < 8 ? 41 : -Infinity }));
  assert.equal(planetSpawn(planet, punkt), null);
  const spawn = findePlanetSpawn(planet, [punkt]);
  assert.ok(spawn.richtung[2] * planet.radius > 10);
  assert.deepEqual(findePlanetSpawn(planet, [punkt]), spawn);
});

test('Gespeicherter Standort: Rundreise über Breite/Länge, tot oder kaputt gibt null', () => {
  const planet = probePlanet(() => puffer);
  const roh = [0.6, 0.48, 0.64];
  const l = Math.hypot(...roh), r = roh.map(v => v / l);
  const daten = JSON.parse(JSON.stringify(packeStandort(r, [0, 1, 0])));
  const ok = pruefeStandort(planet, daten);
  r.forEach((v, i) => assert.ok(Math.abs(ok.richtung[i] - v) < 1e-6));
  assert.equal(ok.hoehe, 40);
  assert.equal(packeStandort(r, [0, 1, 0], true), null);
  assert.equal(packeStandort([NaN, 0, 1], [0, 1, 0]), null);
  assert.equal(pruefeStandort(planet, { breite: 'x', laenge: 0, vorn: [0, 1, 0] }), null);
  assert.equal(pruefeStandort(planet, undefined), null);
});

test('Gespeicherter Standort: Wasser bis 1 m ist erlaubt, tieferes nicht', () => {
  const daten = { breite: 10, laenge: 20, vorn: [0, 1, 0] };
  assert.ok(pruefeStandort(probePlanet(() => ({ ...puffer, wasser: 40.8 })), daten));
  assert.equal(pruefeStandort(probePlanet(() => ({ ...puffer, wasser: 42 })), daten), null);
  assert.equal(pruefeStandort(probePlanet(() => ({ ...puffer, lava: 1 })), daten), null);
});
