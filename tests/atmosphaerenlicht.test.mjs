import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSonnenprofil, PROFILE } from '../labore/atmosphaerenlicht/sonnenprofil.js';

test('Mittag, goldene Stunde und Mondnacht bleiben unterscheidbar', () => {
  const abtasten = createSonnenprofil();
  const tag = structuredClone(abtasten(PROFILE.mittag));
  const abend = structuredClone(abtasten(PROFILE.abend));
  const nacht = abtasten(PROFILE.nacht);
  assert.ok(tag.haupt > abend.haupt && abend.haupt > nacht.haupt);
  assert.ok(abend.himmel.lichtFarbe[2] < tag.himmel.lichtFarbe[2]);
  assert.ok(nacht.füll > 0 && nacht.füll < tag.füll);
  assert.equal(nacht.sonnenSchein, 0);
  assert.ok(nacht.mondSchein > 0);
});

test('Dunst erhöht nur die Dichte; der Sonnenstand bleibt stabil', () => {
  const abtasten = createSonnenprofil();
  const klar = structuredClone(abtasten({ ...PROFILE.morgen, dunst: 0 }));
  const nebel = abtasten({ ...PROFILE.morgen, dunst: 1 });
  assert.ok(nebel.dichte > klar.dichte);
  assert.deepEqual(nebel.himmel.sonneRichtung, klar.himmel.sonneRichtung);
});

test('Uhrzeit läuft über Mitternacht und die Zielobjekte bleiben wiederverwendbar', () => {
  const abtasten = createSonnenprofil();
  const a = abtasten({ ...PROFILE.nacht, stunde: 1.25 });
  const kopie = structuredClone(a);
  const b = abtasten({ ...PROFILE.nacht, stunde: 25.25 });
  assert.equal(a, b);
  assert.deepEqual(kopie, b);
});
