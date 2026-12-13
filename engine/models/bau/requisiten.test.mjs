import test from 'node:test';
import assert from 'node:assert/strict';
import { REQUISIT_ARTEN, createRequisit, createTuerBlatt } from './requisiten.js';
import { pruefeAsset, pruefeDeterminismus } from './bau-pruefung.mjs';
import { erzeugeBauplan, SOCKEL } from '../../world/bauplan.js';

test('jede Art baut: Budget ≤ 400, Kollision innen, Interaktions-Anker, Determinismus', () => {
  assert.ok(REQUISIT_ARTEN.length >= 10);
  for (const art of REQUISIT_ARTEN) for (const stil of ['holz', 'fachwerk', 'stein']) {
    const a = createRequisit({ art, seed: 2, stil, variante: 1 });
    assert.ok('interaktion' in a.anker, art + ': anker.interaktion fehlt');
    pruefeAsset(a, { budget: 400, tol: 0.15, leucht: ['kamin', 'laterne'].includes(art), anker: art === 'kamin' || art === 'laterne' ? ['licht'] : [] });
    if (['fass', 'kiste'].includes(art)) assert.ok(createRequisit({ art }).bruchstuecke.length >= 3, art + ' Bruchstücke');
  }
  for (const art of REQUISIT_ARTEN) pruefeDeterminismus(({ seed }) => createRequisit({ art, seed }));
  assert.throws(() => createRequisit({ art: 'ufo' }), RangeError);
});

test('Truhe hat Deckel mit Angel hinten; Türblatt: Angel im Ursprung, 1.06 m breit', () => {
  const t = createRequisit({ art: 'truhe' });
  assert.ok(t.deckel.geometrie.attributes.position.count > 0 && t.deckel.pivot.z < 0);
  const d = createTuerBlatt({ stil: 'stein' });
  d.geometrie.computeBoundingBox();
  const bb = d.geometrie.boundingBox;
  assert.ok(bb.min.x >= -0.05 && bb.max.x > 1.0 && bb.max.x < 1.12 && bb.max.y > 2.0 && bb.max.y <= 2.2, JSON.stringify(bb));
  assert.ok(d.dreiecke <= 400);
});

test('Bauplan: Requisiten stehen nie auf Treppen-Antritt, vor der Tür bleibt die Gasse frei, Fuß der Treppe ist erreichbar', () => {
  const ARTEN = ['hütte', 'haus', 'taverne', 'turm', 'ruine'], R = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  let anzahl = 0;
  for (const art of ARTEN) for (let seed = 1; seed <= 10; seed++) {
    const p = erzeugeBauplan({ seed, art }), e = p.eingang;
    const reqs = p.teile.filter(t => t.typ === 'requisit');
    anzahl += reqs.length;
    for (const t of p.teile.filter(t => t.typ === 'treppe')) {
      const fuss = [t.i + R[t.dreh][0], t.j + R[t.dreh][1]];
      assert.ok(!reqs.some(q => q.g === t.g && q.i === fuss[0] && q.j === fuss[1]), `${art} ${seed}: Requisit auf Treppenfuß`);
    }
    for (const q of reqs.filter(q => q.g === 0 && Math.abs(q.x - e.x) < 0.8 && q.z > e.z - 3 && q.z < e.z))
      assert.fail(`${art} ${seed}: ${q.art} versperrt die Tür (x ${q.x}, z ${q.z})`);
    assert.deepEqual(erzeugeBauplan({ seed, art }).teile, p.teile);
    for (const q of reqs) assert.ok(q.y >= SOCKEL);
  }
  assert.ok(anzahl > 50, 'zu wenige Requisiten: ' + anzahl);
});
