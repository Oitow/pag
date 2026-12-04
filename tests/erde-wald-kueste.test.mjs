import assert from 'node:assert/strict';
import test from 'node:test';
import { baueKachel } from '../labore/erde/js/kachel-bau.js';
import { schluessel } from '../labore/erde/js/planet-baum.js';
import { streueKachel, STRIDE } from '../labore/erde/js/natur-streu.js';
import { kuestenBaumSkala, kuestenWaldFaktor } from '../labore/erde/js/wald-kueste.js';

const kachel = (L) => { const k = { f: 4, L, ix: 8, iy: 12 }; return { ...k, key: schluessel(k) }; };
function boden(kueste) {
  const p = { h: 6, kueste, wasser: 0, meer: 1, ufer: 0, fluss: 0, vulkan: 0, lava: 0, gebirge: 0,
    temp: 6, feuchte: 0.53, gestein: 0, fr: 0.3, fg: 0.3, fb: 0.3, eingriff: 0 };
  return { radius: 100_000, seed: 7, probe: () => p, flecken: () => 0.7,
    farbe: (_x, _y, _z, _p, _f, out) => out.fill(0.3) };
}

test('Offene Küste löscht keine Ernte-IDs, blendet Nahbäume aus und erzeugt keine Fernkronen', () => {
  const innen = streueKachel(kachel(11), boden(0));
  const kueste = streueKachel(kachel(11), boden(1));
  assert.equal(kueste.anzahl, innen.anzahl);
  assert.deepEqual(kueste.daten, innen.daten); // Index mitsamt Position und Typ bleibt erhalten.
  assert.equal(innen.waldKueste, null);
  const ausgeblendet = [...kueste.waldKueste].filter(x => x === 255).length;
  assert.ok(ausgeblendet > 5 && ausgeblendet < kueste.daten.length / STRIDE);
  assert.ok(baueKachel(kachel(8), boden(0), 16).baeume?.pos.length > 0);
  assert.equal(baueKachel(kachel(8), boden(1), 16).baeume, null);
});

test('Haine haben Lücken ohne höhere Dichte; größere Akzente bleiben selten und lokal', () => {
  const gruppen = Array.from({ length: 150 }, (_, i) => kuestenWaldFaktor(i * 3, 100000, 20, 32, 1));
  assert.ok(Math.min(...gruppen) <= 0.3 && Math.max(...gruppen) >= 0.95);
  assert.ok(gruppen.every(f => f >= 0 && f <= 1));
  assert.ok(Math.abs(kuestenWaldFaktor(60, 100000, 20, 32, 1) - kuestenWaldFaktor(60.05, 100000, 20, 32, 1)) < 0.01);
  assert.equal(kuestenWaldFaktor(60, 100000, 20, 32, 0), 1);
  assert.equal(kuestenBaumSkala(1, 0, 40, 0.99), 1);
  assert.equal(kuestenBaumSkala(1, 1, 40, 0.9), 1);
  assert.ok(kuestenBaumSkala(1, 1, 40, 0.99) >= 1.2 && kuestenBaumSkala(1, 1, 40, 1) <= 1.3);
});
