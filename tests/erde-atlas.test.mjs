import test from 'node:test';
import assert from 'node:assert/strict';
import { kartenPosition, landepunktVon, leseLandepunkt, pruefeLandepunkt, punktAufKarte, richtungVon } from '../labore/erde/js/atlas-landung.js';

test('Kartenpunkt, Landelink und Kugelrichtung beziehen sich auf dieselbe Position', () => {
  const punkt = { breite: -31.25003, laenge: -103.44001 };
  const { x, y } = kartenPosition(punkt);
  const gewaehlt = punktAufKarte(x, y);
  const ausLink = leseLandepunkt([gewaehlt.breite, gewaehlt.laenge].map(wert => wert.toFixed(5)).join(','));
  assert.deepEqual(ausLink, punkt);
  const [dx, dy, dz] = richtungVon(ausLink);
  const zurueck = landepunktVon({ x: dx, y: dy, z: dz });
  assert.ok(Math.abs(zurueck.breite - punkt.breite) < 1e-9);
  assert.ok(Math.abs(zurueck.laenge - punkt.laenge) < 1e-9);
  assert.equal(leseLandepunkt('91,0'), null);
  assert.equal(leseLandepunkt('0,'), null);
});

test('Die Landung akzeptiert trockenen, ebenen Boden und prüft Wasser, Lava und Hang', () => {
  const planet = { radius: 100_000 };
  const punkt = { breite: 90, laenge: 0 };
  const probe = { h: 40, wasser: -Infinity, temp: 2, feuchte: 0.5, gestein: 2, lava: 0 };
  planet.probe = (x, y, z) => {
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-9);
    return probe;
  };
  assert.equal(pruefeLandepunkt(planet, punkt).hoehe, 40);
  assert.equal(pruefeLandepunkt(planet, punkt).grund, undefined);
  probe.wasser = 41;
  assert.match(pruefeLandepunkt(planet, punkt).grund, /Wasser/);
  probe.wasser = -Infinity;
  probe.lava = 1;
  assert.match(pruefeLandepunkt(planet, punkt).grund, /Lava/);
  probe.lava = 0;
  planet.probe = (_x, _y, z) => Object.assign(probe, { h: 40 + z * planet.radius });
  assert.match(pruefeLandepunkt(planet, punkt).grund, /steil/);
});
