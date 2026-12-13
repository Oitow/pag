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

test('RAM-Ersatz löscht bei gesperrtem Speicher keinen alten Spielstand', () => {
  const storage = ram();
  storage.setItem('erde-7-100000', '{"holz":9}');
  storage.setItem = () => { throw Error('gesperrt'); };
  const sp = createPlanetSpeicher({ storage, fenster: fenster() });
  assert.equal(sp.jetzt(), false);
  assert.equal(storage.getItem('erde-7-100000'), '{"holz":9}');
});

test('älterer Tab überschreibt oder löscht keine neueren Eingriffe', () => {
  const storage = ram(), f = fenster(), fehler = [];
  const alt = createPlanetSpeicher({ storage, fenster: f, beiFehler: g => fehler.push(g) });
  const neu = createPlanetSpeicher({ storage, fenster: fenster(), hole: () => ({ holz: 5 }) });
  assert.ok(neu.jetzt());
  assert.ok(neu.jetzt());
  alt.merke();
  f.feuere('pagehide');
  assert.equal(alt.loesche(), false);
  assert.deepEqual(fehler, ['konflikt']);
  assert.equal(createPlanetSpeicher({ storage, fenster: fenster() }).stand.holz, 5);
});

test('defekte und zukünftige Stände bleiben unverändert', () => {
  for (const roh of ['{', '{"v":99,"d":{}}']) {
    const storage = ram();
    storage.setItem('wildgrund:7-100000', roh);
    const sp = createPlanetSpeicher({ storage, fenster: fenster() });
    assert.equal(sp.jetzt(), false);
    assert.equal(storage.getItem('wildgrund:7-100000'), roh);
  }
});
