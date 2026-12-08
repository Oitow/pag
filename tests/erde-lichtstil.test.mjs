import test from 'node:test';
import assert from 'node:assert/strict';
import { wildgrundLicht, lichtProbe } from '../labore/erde/js/planet-lichtstil.js';

test('Wolken schwächen direkte Sonne und Schatten, lassen aber Fülllicht stehen', () => {
  const klar = wildgrundLicht(0.5, 0.05, 0, {});
  const bedeckt = wildgrundLicht(0.5, 0.75, 0, {});
  assert.ok(klar.sonne > 2 * bedeckt.sonne);
  assert.ok(klar.schatten > 3 * bedeckt.schatten);
  assert.ok(bedeckt.himmel > klar.himmel);
  assert.ok(bedeckt.wasserFuell > klar.wasserFuell);
});
test('Tiefer klarer Sonnenstand ist wärmer, ohne Sonne oder Schatten in der Nacht', () => {
  const tief = wildgrundLicht(0.18, 0.05, 0, {});
  const mittag = wildgrundLicht(0.7, 0.05, 0, {});
  const nacht = wildgrundLicht(-0.2, 0.05, 0, {});
  assert.ok(tief.warm > mittag.warm);
  assert.equal(nacht.sonne + nacht.schatten + nacht.fernSchatten, 0);
  assert.ok(nacht.himmel > 0 && nacht.himmel < tief.himmel);
});
test('Keine Sprünge am Horizont und Ausgabepuffer wird wiederverwendet', () => {
  const aus = {};
  assert.equal(wildgrundLicht(-0.001, 0.23, 0, aus), aus);
  const davor = aus.schatten;
  wildgrundLicht(0.001, 0.23, 0, aus);
  assert.ok(Math.abs(aus.schatten - davor) < 0.01);
  assert.ok(wildgrundLicht(0.4, 0.2, 1, {}).himmel < wildgrundLicht(0.4, 0.2, 0, {}).himmel);
});
test('Nur benannte Vergleichsprofile frieren Uhr und Wetter ein', () => {
  for (const [url, wetter] of [['lichtprobe=abend', 'klar'], ['lichtprobe=bedeckt&lichtstil=alt', 'bewoelkt']])
    assert.equal(lichtProbe(new URLSearchParams(url)).wetter, wetter);
  for (const url of ['', 'lichtprobe=1', 'lichtprobe=irgendwas'])
    assert.equal(lichtProbe(new URLSearchParams(url)), null);
});
test('Tiefe klare Sonne: Schattenseiten bekommen genug Himmelslicht (nie schwarz), Mittag unverändert', () => {
  const tief = wildgrundLicht(0.12, 0.05, 0, {});
  assert.ok(tief.himmel / tief.sonne >= 0.22, `Fülllicht/Sonne ${(tief.himmel / tief.sonne).toFixed(2)}`);
  const mittag = wildgrundLicht(0.7, 0.05, 0, {});
  assert.ok(Math.abs(mittag.himmel - (0.075 + 0.37 + 0.25 * 0)) < 0.02);
});
