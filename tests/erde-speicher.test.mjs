// Prüft den Wildgrund-Spielstand (labore/erde/js/planet-speicher.js): Übernahme alter Stände, Sofort-Sichern, Fehlermeldung.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlanetSpeicher } from '../labore/erde/js/planet-speicher.js';

function ram(voll = false) {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (voll && !k.includes('#probe')) throw new Error('QuotaExceeded'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    m,
  };
}
function fenster() {
  const h = {};
  return {
    document: { hidden: false, addEventListener: (t, f) => { h['d' + t] = f; }, removeEventListener() {} },
    addEventListener: (t, f) => { h[t] = f; }, removeEventListener() {},
    feuere(t) { (h[t] || h['d' + t])(); },
  };
}

test('alter Stand (erde-<seed>-<r>) wird geladen und nach dem ersten Speichern entfernt', () => {
  const st = ram();
  st.setItem('erde-7-100000', JSON.stringify({ inventar: { holz: 3 } }));
  const sp = createPlanetSpeicher({ storage: st, fenster: fenster(), hole: () => ({ inventar: { holz: 4 } }) });
  assert.deepEqual(sp.stand, { inventar: { holz: 3 } });
  assert.equal(sp.jetzt(), true);
  assert.equal(st.getItem('erde-7-100000'), null);
  const neu = createPlanetSpeicher({ storage: st, fenster: fenster() });
  assert.deepEqual(neu.stand, { inventar: { holz: 4 } });
});

test('merke() bündelt, App-Wechsel sichert sofort', () => {
  const st = ram(), f = fenster();
  let n = 0;
  const sp = createPlanetSpeicher({ storage: st, fenster: f, verzoegerung: 60000, hole: () => ({ n: ++n }) });
  sp.merke(); sp.merke(); sp.merke();
  assert.equal(n, 0);
  f.document.hidden = true; f.feuere('visibilitychange');
  assert.equal(n, 1);
  assert.deepEqual(createPlanetSpeicher({ storage: st, fenster: fenster() }).stand, { n: 1 });
  sp.dispose();
});

test('voller Speicher meldet genau einmal, Testmodus speichert nie', () => {
  let fehler = 0;
  const sp = createPlanetSpeicher({ storage: ram(true), fenster: fenster(), beiFehler: () => fehler++, hole: () => ({ a: 1 }) });
  assert.equal(sp.jetzt(), false);
  sp.jetzt();
  assert.equal(fehler, 1);
  const st = ram();
  const test = createPlanetSpeicher({ storage: st, fenster: fenster(), aus: true, laden: false });
  test.merke(); test.jetzt();
  assert.equal([...st.m.keys()].filter((k) => !k.includes('#')).length, 0);
});
