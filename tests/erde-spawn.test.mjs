import test from 'node:test';
import assert from 'node:assert/strict';
import { findePlanetSpawn, landepunktVon, leseLandepunkt, planetSpawn } from '../labore/erde/js/planet-spawn.js';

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
