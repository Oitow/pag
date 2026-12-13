import test from 'node:test';
import assert from 'node:assert/strict';
import { wildgrundLicht, lichtProbe, mondFuell, mondStaerke, MOND_LICHT } from '../labore/erde/js/planet-lichtstil.js';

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
test('Schattenseiten nie schwarz: Himmelslicht ≥ 30 % der Sonne – mittags und bei tiefer Sonne (G1)', () => {
  for (const hs of [0.12, 0.4, 0.7]) {
    const l = wildgrundLicht(hs, 0.05, 0, {});
    assert.ok(l.himmel / l.sonne >= 0.3, `hs ${hs}: Himmel/Sonne ${(l.himmel / l.sonne).toFixed(2)}`);
    assert.ok(l.sonne > 1.5 * l.himmel, `hs ${hs}: Sonne muss Hauptlicht bleiben`);
    assert.ok(l.reflex > 0.5 && l.reflex <= 1, `hs ${hs}: Bodenreflex bei Sonne ${l.reflex}`);
  }
  assert.equal(wildgrundLicht(-0.3, 0.05, 0, {}).reflex, 0, 'nachts kein Bodenreflex');
  assert.equal(wildgrundLicht(0.7, 0.05, 1, {}).reflex, 0, 'in Höhlen kein Bodenreflex');
});

test('Mondlicht: am Tag und in der Dämmerung nichts, nachts voll, Wolken und All dämpfen, ?mond= stellt die Stärke', () => {
  assert.equal(mondFuell(0.3, 0, 0), 0);
  assert.equal(mondFuell(-0.01, 0, 0), 0);                    // knapp unter dem Horizont: noch die alte Dämmerung
  assert.equal(mondFuell(-0.4, 0, 0), 1);
  let vorher = 0;
  for (let hs = 0; hs >= -0.3; hs -= 0.02) { const n = mondFuell(hs, 0, 0); assert.ok(n >= vorher - 1e-12); vorher = n; }   // ohne Sprung
  assert.ok(Math.abs(mondFuell(-0.4, 1, 0) - 0.6) < 1e-9);    // dichte Wolken: 40 % weniger
  assert.equal(mondFuell(-0.4, 0, 1), 0);                     // im All
  assert.deepEqual(['', null, '0', '1.5', '9', 'x'].map(mondStaerke), [1, 1, 0, 1.5, 3, 1]);
  assert.equal(mondFuell(-0.4, 0, 0, mondStaerke('0')), 0);   // ?mond=0 = alter Look
});
test('Mondlicht bleibt bedrohlich: Fackel in 3 m ist ein Vielfaches heller als die Nachtfüllung', () => {
  // Fackel-Punktlicht wie in fackel.js: Stärke 9, Reichweite 13 m, Abfall 1,8; Farbe 0xffa456 → rot linear 1,0
  const d = 3, fackel = 9 * (1 / d ** 1.8) * (1 - (d / 13) ** 4) ** 2;
  const mond = MOND_LICHT.himmel * Math.max(...MOND_LICHT.farbe);   // hellster Kanal, Fläche nach oben
  assert.ok(fackel > 2 * mond, `Fackel ${fackel.toFixed(2)} vs Mond ${mond.toFixed(2)}`);
  assert.ok(mond > 0.3, 'Nacht nicht mehr schwarz (alt: Himmelslicht 0,10)');
});
