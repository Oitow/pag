import assert from 'node:assert/strict';
import test from 'node:test';
import { streueKachel, STRIDE, STREU_ARTEN } from '../labore/erde/js/natur-streu.js';
import { waldbodenProfil } from '../labore/erde/js/waldboden-streuung.js';

const kachel = { f: 4, L: 11, ix: 1023, iy: 1023, key: '4/11/1023/1023' };
function welt(wasser = -Infinity, ufer = 0, temp = 11, feuchte = 0.70) {
  return {
    radius: 100_000, seed: 7, flecken: () => 0.6,
    probe: () => ({ h: 150, wasser, ufer, fluss: 0, meer: 0, kueste: 0, temp, feuchte, gebirge: 0, gestein: 0 }),
  };
}

test('Farninseln und lichte Grasflecken wechseln weich, ohne Kachel- oder Kandidatenindex', () => {
  let farnreich = 0, grasreich = 0;
  for (let x = 0; x < 640; x += 2) {
    const a = waldbodenProfil(x, 100000, 470, 0.62, 187);
    const b = waldbodenProfil(x + 0.005, 100000, 470, 0.62, 187);
    assert.ok(Math.abs(a.farn - b.farn) < 0.003 && Math.abs(a.gras - b.gras) < 0.003);
    if (a.farn > 0.93 && a.gras < 0.6) farnreich++;
    if (a.gras > 0.93 && a.farn < 0.6) grasreich++;
  }
  assert.ok(farnreich > 20 && grasreich > 20, `Farn ${farnreich}, Gras ${grasreich}`);
});

test('Opt-in verändert nur die Sichtmaske und hält Typ, Reihenfolge, Koordinaten und Ernte-IDs stabil', () => {
  const alt = streueKachel(kachel, welt());
  const neu = streueKachel(kachel, welt(), { waldboden: true });
  assert.equal(alt.waldbodenMaske, null);
  assert.deepEqual(neu.daten, alt.daten);
  assert.deepEqual(neu.waldKueste, alt.waldKueste);
  assert.equal(neu.markePos, alt.markePos);
  assert.equal(neu.anzahl, alt.anzahl);
  assert.deepEqual(neu, streueKachel(kachel, welt(), { waldboden: true }));
  assert.ok(neu.waldbodenMaske instanceof Uint8Array);
  let verdeckt = 0;
  for (let i = 0; i < neu.anzahl; i++) {
    if (!neu.waldbodenMaske[i]) continue;
    assert.ok(['grasbueschel', 'farn', 'wedelfarn'].includes(STREU_ARTEN[neu.daten[i * STRIDE]]));
    assert.notEqual(i, neu.markePos);
    verdeckt++;
  }
  assert.ok(verdeckt > 25 && verdeckt < neu.anzahl / 2, `${verdeckt}/${neu.anzahl}`);
});

test('Gewässer, nasse Ufer und waldfreie Zonen bekommen keine Gruppenmaske', () => {
  for (const w of [welt(152), welt(-Infinity, 0.8), welt(-Infinity, 0, 25, 0.06)]) {
    const alt = streueKachel(kachel, w);
    const neu = streueKachel(kachel, w, { waldboden: true });
    assert.equal(neu.waldbodenMaske, null);
    assert.deepEqual(neu.daten, alt.daten);
  }
});
