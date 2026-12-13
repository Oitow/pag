import test from 'node:test';
import assert from 'node:assert/strict';
import { bilanz, erstelleTalprofil } from '../labore/erde/js/talprofil.js';

test('Talprobe trennt langsame Einzelbilder vom P95 und erfasst Auflösungswechsel', () => {
  const b = bilanz(Array.from({length: 20}, (_,i) => ({
    ms: i ? 10 : 60, calls: i ? 100 : 120, triangles: 500, pixel: i ? .75 : 1
  })));
  assert.equal(b.fps, 80);
  assert.equal(b.p95, 10);
  assert.equal(b.ruckler, 1);
  assert.equal(b.calls, 101);
  assert.deepEqual([b.pixelMin,b.pixelMax], [.75,1]);
});

test('Talprobe exportiert vier Messfenster ohne Aufwärmzeit', t => {
  const links = [];
  globalThis.document = {
    createElement(tag) {
      const el = {style:{}, append() {}};
      if (tag === 'a') links.push(el);
      return el;
    },
    body: {append() {}}, addEventListener() {}, removeEventListener() {}
  };
  globalThis.location = {href: 'test'};
  t.after(() => { delete globalThis.document; delete globalThis.location; });
  const tal = {gegner: 0, feuerprobe() {}, einklappen() {}, wirke(art) {
    if (art === 'horde') this.gegner += 48;
    else return 'Hurrikan';
  }};
  const lauf = erstelleTalprofil(1337);
  for (let i = 0; i < 4000; i++) if (lauf(tal,10,{calls:20,triangles:100},1)) break;
  const {daten} = JSON.parse(decodeURIComponent(links[0].href.split(',')[1]));
  assert.deepEqual(daten.map(d => d.anzahl), [0,48,192,192]);
  assert.ok(daten.every(d => d.bilder === 600 && d.fps === 100));
});
