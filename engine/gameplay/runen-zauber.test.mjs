import { test } from 'node:test';
import assert from 'node:assert/strict';
import { berechne, pruefe, reaktionZwischen, rezeptId, ausId } from './runen-zauber.js';

test('Werte deterministisch, Name erzeugt, Reihenfolge der Verstärker egal', () => {
  const a = berechne({ form: 'welle', element: 'frost', verstaerker: ['groesse'] });
  assert.equal(a.name, 'Frostwelle der Weite');
  assert.deepEqual(a, berechne({ form: 'welle', element: 'frost', verstaerker: ['groesse'] }));
  const b = berechne({ form: 'bolzen', element: 'feuer', verstaerker: ['rueckprall', 'mehrfach'] });
  assert.equal(b.name, 'Feuerbolzen der Vielen und des Echos');
  assert.equal(rezeptId(ausId(b.id)), b.id);
  assert.deepEqual(b, berechne({ form: 'bolzen', element: 'feuer', verstaerker: ['mehrfach', 'rueckprall'] }));
  // Material: Feuer zerlegt Stroh, kaum Stein; Welt: Größe bewegt mehr
  assert.ok(b.material.stroh > b.material.holz && b.material.holz > b.material.stein);
  assert.ok(a.welt.frieren > berechne({ form: 'welle', element: 'frost', verstaerker: [] }).welt.frieren);
});

test('Kosten steigen mit jedem Verstärker, ungültige Rezepte werden abgelehnt', () => {
  for (const form of ['bolzen', 'welle', 'kugel', 'wand'])
    for (const element of ['feuer', 'wasser', 'erde', 'luft', 'frost']) {
      const k0 = berechne({ form, element, verstaerker: [] }).kosten;
      const k1 = berechne({ form, element, verstaerker: ['groesse'] }).kosten;
      const k2 = berechne({ form, element, verstaerker: ['groesse', 'dauer'] }).kosten;
      assert.ok(k0 < k1 && k1 < k2, `${form}/${element}: ${k0} ${k1} ${k2}`);
    }
  assert.equal(pruefe({ form: 'aura', element: 'feuer', verstaerker: ['rueckprall'] }).ok, false);
  assert.equal(pruefe({ form: 'bolzen', element: 'feuer', verstaerker: ['groesse', 'dauer', 'mehrfach'] }).ok, false);
  assert.equal(pruefe({ form: 'bolzen', element: 'feuer', verstaerker: ['groesse', 'groesse'] }).ok, false);
  assert.throws(() => berechne({ form: 'bolzen', element: 'blitz', verstaerker: [] }));
  // Reaktionen aus element-reaktionen: Wasser+Frost = Eis, Feuer+Wasser = Dampf, Erde+Wasser = Schlamm, Luft+Feuer = Feuersturm
  assert.equal(reaktionZwischen('wasser', 'frost').name, 'einfrieren');
  assert.equal(reaktionZwischen('feuer', 'wasser').name, 'dampf');
  assert.equal(reaktionZwischen('wasser', 'erde').name, 'schlamm');
  assert.equal(reaktionZwischen('feuer', 'luft').name, 'feuersturm');
  assert.equal(reaktionZwischen('erde', 'feuer'), null);
});
