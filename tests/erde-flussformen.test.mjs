// Flussformen: Terrassen, Schwemmkegel, Altarme – Grenzen, Sohle, Determinismus an echten Tälern (Seed 1337).
import test from 'node:test';
import assert from 'node:assert/strict';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { createFlussformen } from '../labore/erde/js/gelaendeformen/flussformen.js?v=20261210-formen4';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';

const seed = 1337, radius = 100000, G = createGeoGitter(192), geo = berechneGeologie({ seed, radius, G });
const mit = createPlanetHoehe({ seed, radius, geo, G }), ohne = createPlanetHoehe({ seed, radius, geo, G, formen: ['flussformen'] });
const { dir } = G, A = geo.flaeche, H = geo.hoehe;
const zellen = [];                                                          // Flusszellen im Tiefland (feste Auswahl)
for (let i = 0; i < G.n && zellen.length < 6; i += 7) if (A[i] > 15 && A[i] < 120 && H[i] > 25 && H[i] < 150 && geo.spiegel[i] <= H[i] + 1) zellen.push(i);
const nahe = (i, a, b) => { const p = [0, 1, 2].map((k) => dir[i * 3 + k] + (k === 0 ? a : k === 1 ? b : 0) / radius), l = Math.hypot(...p); return p.map((v) => v / l); };

test('Flussformen: Abweichung höchstens 40 m, Flussbett unverändert, deterministisch, wirkt im Tal', () => {
  assert.ok(zellen.length >= 3);
  let wirkt = 0;
  for (const i of zellen) for (let a = -400; a <= 400; a += 50) for (let b = -400; b <= 400; b += 50) {
    const p = nahe(i, a, b), m = mit.probe(...p, 5), o = ohne.probe(...p, 5);
    assert.ok(Math.abs(m.h - o.h) <= 40 + 1e-9, `dh=${m.h - o.h}`);
    if (m.fluss) assert.equal(m.h, o.h, 'Bett unverändert');
    if (Math.abs(m.h - o.h) > 0.3) wirkt++;
    assert.equal(mit.probe(...p, 5).h, m.h);
  }
  assert.ok(wirkt > 20, `Form wirkt kaum (${wirkt})`);
});

test('Flussformen: ohne Tal (Fantasie-Ort ohne Talachse) und im Hochgebirge gewichtslos', () => {
  const f = createFlussformen({ seed, R: radius }), basis = { h: 100, temp: 10, gebirge: 0.1, see: 0, kueste: 0, tr: 1, meer: 0 };
  assert.equal(f.gewicht({ ...basis }), 0, 'ohne talSuche');
  assert.equal(f.gewicht({ ...basis, h: 2000, talSuche() {} }), 0, 'zu hoch');
});
