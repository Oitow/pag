import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegionen, REGION_TYPEN } from './regionen.js';

const bogen = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
function punkte(n, s = 5) {
  let a = s; const r = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: n }, () => { const y = r() * 2 - 1, t = r() * 6.2832, q = Math.sqrt(1 - y * y); return [q * Math.cos(t), y, q * Math.sin(t)]; });
}

test('deterministisch je Seed, anderer Seed anders', () => {
  const t = (s) => createRegionen({ seed: s }).zellen.map((c) => c.typ + c.mitte[0].toFixed(4)).join();
  assert.equal(t(7), t(7));
  assert.notEqual(t(7), t(8));
});

test('Gewichte: Summe 1 und weich (100 m Schritt, Sprung <= 0.2)', () => {
  const g = createRegionen({ seed: 7 }), a = { id: 0, typ: '', w: new Float32Array(7), kern: 1 }, b = { id: 0, typ: '', w: new Float32Array(7), kern: 1 };
  for (const [x, y, z] of punkte(3000)) {
    g.am(x, y, z, a);
    assert.ok(Math.abs(a.w.reduce((s, v) => s + v, 0) - 1) < 1e-4);
    const e = 0.001, l = Math.hypot(x + e, y, z);
    g.am((x + e) / l, y / l, z / l, b);
    for (let k = 0; k < 7; k++) assert.ok(Math.abs(a.w[k] - b.w[k]) <= 0.2);
  }
});

test('genau 3 Weltbäume, einer lebt, weit auseinander; keine Wasserwelt daneben', () => {
  for (const seed of [1, 7, 1337]) {
    const g = createRegionen({ seed }), wb = g.weltbaeume;
    assert.equal(wb.length, 3);
    assert.equal(wb.filter((w) => w.lebt).length, 1);
    assert.equal(g.zellen.filter((c) => c.typ === 'weltbaum').length, 3);
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(bogen(wb[i].mitte, wb[j].mitte) > Math.PI / 2);
    for (const w of wb) for (const n of g.zellen[w.id].nachbarn) assert.notEqual(g.zellen[n].typ, 'wasserwelt');
  }
});

test('Tempo: 300 000 Abfragen < 1 s', () => {
  const g = createRegionen({ seed: 7 }), aus = { id: 0, typ: '', w: new Float32Array(7), kern: 1 }, p = punkte(1000);
  const t0 = performance.now();
  for (let i = 0; i < 300000; i++) { const q = p[i % 1000]; g.am(q[0], q[1], q[2], aus); }
  assert.ok(performance.now() - t0 < 1000);
});

test('Typanteile grob: ~35 % gewöhnlich, alle Typen vorhanden, Nachbarn gleichen Typs selten', () => {
  const g = createRegionen({ seed: 1337 }), n = g.anzahl;
  const anteil = g.zellen.filter((c) => c.typ === 'gewoehnlich').length / n;
  assert.ok(anteil > 0.3 && anteil < 0.4);
  for (const t of REGION_TYPEN) assert.ok(g.zellen.some((c) => c.typ === t), t);
  let gleich = 0, paare = 0;
  for (const c of g.zellen) for (const m of c.nachbarn) if (c.typ !== 'gewoehnlich') { paare++; if (g.zellen[m].typ === c.typ) gleich++; }
  assert.ok(gleich / paare < 0.15, `${gleich}/${paare}`);
  assert.ok(g.zellen.every((c) => c.nachbarn.length >= 3 && c.nachbarn.length <= 9));
});

test('passeAnLand: Weltbäume auf Land, Meerzellen nur offenes Meer oder Inselmeer, Weltbaum-Liste bleibt dasselbe Array', () => {
  const g = createRegionen({ seed: 7 }), liste = g.weltbaeume;
  const land = g.zellen.map((c) => (c.mitte[0] > 0 ? 0.9 : 0.05));          // eine Halbkugel Land, die andere Meer
  g.passeAnLand(land);
  assert.equal(g.weltbaeume, liste); assert.equal(liste.length, 3); assert.equal(liste.filter((b) => b.lebt).length, 1);
  for (const b of liste) assert.ok(land[b.id] >= 0.55, `Weltbaum ${b.id} auf Meer`);
  for (const c of g.zellen) if (land[c.id] < 0.2) assert.ok(c.typ === 'gewoehnlich' || c.typ === 'wasserwelt', `${c.id}: ${c.typ}`);
  const aus = { w: new Float32Array(7) }, m = liste[0].mitte;
  assert.equal(g.am(m[0], m[1], m[2], aus).typ, 'weltbaum');                // am() nutzt die neuen Typen
});

test('Regions-Melder: meldet beim Betreten einmal, nicht im selben Gebiet erneut', async () => {
  const { createRegionMelder } = await import('./regionen-anzeige.js');
  const g = createRegionen({ seed: 7 }), m = createRegionMelder(g);
  const wb = g.weltbaeume.find((b) => b.lebt).mitte;
  assert.equal(m.pruefe(wb[0] * 1e5, wb[1] * 1e5, wb[2] * 1e5), 'Land des lebenden Weltbaums');
  assert.equal(m.pruefe(wb[0] * 1e5, wb[1] * 1e5, wb[2] * 1e5), null);
});
