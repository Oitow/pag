import test from 'node:test';
import assert from 'node:assert/strict';
import { erzeugeBauplan, stuetzGraph, getragen, einsturz, begehbar } from './bauplan.js';

const ARTEN = ['hütte', 'haus', 'taverne', 'turm', 'ruine'];
const alle = () => ARTEN.flatMap(art => Array.from({ length: 12 }, (_, s) => erzeugeBauplan({ seed: s + 1, art })));

test('deterministisch per Seed, anderer Seed anders', () => {
  for (const art of ARTEN) assert.deepEqual(erzeugeBauplan({ seed: 5, art }), erzeugeBauplan({ seed: 5, art }));
  assert.notDeepEqual(erzeugeBauplan({ seed: 1, art: 'haus' }), erzeugeBauplan({ seed: 2, art: 'haus' }));
});

test('genau 1 Tür zur Wegseite (+z), Fenster auf ≥ 2 Seiten, Treppe je Geschosswechsel', () => {
  for (const p of alle()) {
    const tueren = p.teile.filter(t => t.oeffnung === 'tuer');
    assert.equal(tueren.length, 1, p.art + p.seed);
    assert.equal(tueren[0].seite, 's'); assert.equal(tueren[0].g, 0);
    assert.ok(new Set(p.teile.filter(t => t.oeffnung === 'fenster').map(t => t.seite)).size >= 2, p.art + p.seed);
    assert.equal(p.teile.filter(t => t.typ === 'treppe').length, p.geschosse - 1, p.art + p.seed);
  }
});

test('Eingang erreicht ≥ 90 % der Bodenfläche, auch über Treppen', () => {
  for (const p of alle()) if (p.art !== 'ruine') assert.ok(begehbar(p).anteil >= 0.9, `${p.art} ${p.seed}: ${begehbar(p).anteil}`);
  const hoch = erzeugeBauplan({ seed: 3, art: 'turm', geschosse: 4 });
  assert.equal(begehbar(hoch).erreicht, begehbar(hoch).gesamt);
});

test('nichts schwebt: jedes Teil hat Halt und hängt am Fundament (Ruinen nach Einsturz)', () => {
  for (const p of alle()) {
    const g = stuetzGraph(p), ok = getragen(p, p.kaputt), weg = new Set(p.kaputt);
    for (const t of p.teile) {
      if (t.typ !== 'fundament') assert.ok(g.get(t.id).length > 0, `${p.art} ${t.typ} ${t.id} ohne Auflage`);
      if (!weg.has(t.id)) assert.ok(ok.has(t.id), `${p.art} ${p.seed}: ${t.typ} ${t.id} schwebt`);
    }
    assert.ok(p.teile.filter(t => t.typ === 'fundament').every(t => !weg.has(t.id)));
  }
});

test('Einsturz: alle Wände eines Hauses weg → Dach fällt, Fundament bleibt', () => {
  const p = erzeugeBauplan({ seed: 9, art: 'haus', geschosse: 1 });
  const faellt = new Set(einsturz(p, p.teile.filter(t => t.typ === 'wand' || t.typ === 'stuetze').map(t => t.id)));
  for (const t of p.teile) {
    if (t.typ === 'dach') assert.ok(faellt.has(t.id));
    if (t.typ === 'fundament' || t.typ === 'requisit') assert.ok(!faellt.has(t.id));
  }
  assert.deepEqual(einsturz(p, []), []);
});
