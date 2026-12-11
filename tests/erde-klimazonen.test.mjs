// Klimazonen K0 (docs/plaene/KLIMAZONEN.md): 10 Zonen liegen als Gegenden in ihren Klima-Fenstern, gleicher Seed → gleiche Zonen,
// Sprungorte ?ort=zone-<key> führen in die Zone und dort wachsen ihre Leitpflanzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js?v=20261211-k0';
import { KLIMAZONEN, ZONE, zonenBaum, ERSATZ } from '../labore/erde/js/klimazonen.js?v=20261211-k0';
import { streuKacheln, streueKachel, streuStufe, STREU_ARTEN, STRIDE } from '../labore/erde/js/natur-streu.js?v=20261211-k0';
import { rng } from '../engine/core/rng.js';

const R = 100_000, G = createGeoGitter(192);
const welten = {};
const welt = (seed) => {
  if (!welten[seed]) { const geo = berechneGeologie({ seed, radius: R, G }); welten[seed] = { geo, planet: createPlanetHoehe({ seed, radius: R, geo, G }) }; }
  return welten[seed];
};
function stichprobe(planet, n = 12000) {
  const z = rng(4242), punkte = [];
  for (let k = 0; k < n; k++) {
    const u = z() * 2 - 1, a = z() * Math.PI * 2, r = Math.sqrt(1 - u * u), d = [r * Math.cos(a), u, r * Math.sin(a)];
    const p = planet.probe(d[0], d[1], d[2], 200);
    if (p.wasser > p.h + 0.05) continue;
    punkte.push({ d, p: { ...p }, zo: planet.zone(d[0], d[1], d[2], p) });
  }
  return punkte;
}

for (const seed of [7, 1337]) {
  test(`Seed ${seed}: jede Zone kommt vor, keine bedeckt mehr als 15 % des Landes, Klima-Fenster halten`, () => {
    const punkte = stichprobe(welt(seed).planet), anteil = KLIMAZONEN.map(() => 0);
    for (const { p, zo } of punkte) {
      if (zo.i < 0) continue;
      anteil[zo.i]++;
      if (zo.i === ZONE.schneetaiga) assert.ok(p.temp < 3, `Schneetaiga bei ${p.temp} °C`);
      if (zo.i === ZONE.dschungel || zo.i === ZONE.baobabsavanne) assert.ok(p.temp > 19, `${KLIMAZONEN[zo.i].key} bei ${p.temp} °C`);
    }
    KLIMAZONEN.forEach((z, i) => {
      if (z.key !== 'mangroven') assert.ok(anteil[i] > 0, `${z.key} fehlt`);   // Küstensaum: zu schmal für die Stichprobe
      assert.ok(anteil[i] / punkte.length < 0.15, `${z.key} zu häufig: ${(100 * anteil[i] / punkte.length).toFixed(1)} %`);
    });
  });
}

test('gleicher Seed → gleiche Zonen, anderer Seed → andere', () => {
  const a = createPlanetHoehe({ seed: 7, radius: R, geo: welt(7).geo, G }), b = welt(7).planet;
  const pa = stichprobe(a, 600), pb = stichprobe(b, 600);
  assert.deepEqual(pa.map((x) => x.zo), pb.map((x) => x.zo));
  const r7 = b.zonenRausch(0.3, 0.5, 0.81, 2), r1337 = welt(1337).planet.zonenRausch(0.3, 0.5, 0.81, 2);
  assert.notEqual(r7, r1337);
});

test('Zonen-Baumwahl: Höhen im Fenster, fehlende Arten nehmen ihren Ersatz', () => {
  const nur = new Set(['tanne', 'fichte', 'kiefer']);
  for (let k = 0; k < 200; k++) {
    const u = (k + 0.5) / 200, u2 = (k * 0.618) % 1;
    for (const zo of KLIMAZONEN) {
      const b = zonenBaum(zo, u, u2, null);
      const e = zo.baeume.find((x) => x[0] === b.art);
      assert.ok(e && b.h >= e[2] - 1e-9 && b.h <= e[3] + 1e-9, `${zo.key}: ${b.art} ${b.h}`);
    }
    const m = zonenBaum(KLIMAZONEN[ZONE.mammutwald], u, u2, nur);
    assert.ok(nur.has(m.art), `Ersatz ${m.art}`);
  }
  for (const art of Object.values(ERSATZ)) assert.ok(STREU_ARTEN.includes(art), `Ersatz ${art} ist keine Streu-Art`);
});

test('Streuung: Leitpflanzen wachsen in ihrer Zone (Bambushain, Moor, Blütenhain)', () => {
  const { planet } = welt(7), L = streuStufe(R);
  const leit = { bambushain: 'bambushorst', moorheide: 'heidekraut', bluetenhain: 'bluetenblaetter' };
  for (const [key, art] of Object.entries(leit)) {
    // Ort der Zone: der Stichpunkt mit dem höchsten Gewicht
    const kandidat = stichprobe(planet, 6000).filter((x) => x.zo.i === ZONE[key]).sort((a, b) => b.zo.w - a.zo.w)[0];
    assert.ok(kandidat, `${key}: kein Stichpunkt`);
    const ks = streuKacheln(kandidat.d.map((x) => x * R), R, L, 40).slice(0, 3);
    let n = 0;
    for (const k of ks) { const r = streueKachel(k, planet); for (let i = 0; i < r.anzahl; i++) if (STREU_ARTEN[r.daten[i * STRIDE]] === art) n++; }
    assert.ok(n >= 5, `${key}: nur ${n}× ${art}`);
  }
});
