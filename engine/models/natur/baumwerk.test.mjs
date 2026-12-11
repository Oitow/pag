// Tests für Baumwerk: Determinismus, alle Arten bauen, Alter, LOD-Budget, Verträge der Attribute.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baueBaumwerk } from './baumwerk.js';
import { BAUMWERK_ARTEN, artVon, kannBaumwerk } from './baumwerk-arten.js';
import { baueSkelett } from './baumwerk-skelett.js';

test('gleicher Seed → gleicher Baum, anderer Seed → anderer', () => {
  const a = baueBaumwerk('eiche', 5, { detail: 0.4 }).rinde.attributes.position.array;
  const b = baueBaumwerk('eiche', 5, { detail: 0.4 }).rinde.attributes.position.array;
  const c = baueBaumwerk('eiche', 6, { detail: 0.4 }).rinde.attributes.position.array;
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('englische Namen sind Aliase, Unbekanntes → keine Baumwerk-Art', () => {
  assert.equal(artVon('oak'), BAUMWERK_ARTEN.eiche);
  assert.equal(artVon('spruce'), BAUMWERK_ARTEN.fichte);
  assert.ok(kannBaumwerk('tanne') && kannBaumwerk('pine'));
  assert.ok(!kannBaumwerk('palme'));
});

test('alle Arten: plausible Höhe, Laub vorhanden, Wind-Attribute vollständig', () => {
  for (const art of Object.keys(BAUMWERK_ARTEN)) {
    const b = baueBaumwerk(art, 11, { lod: 1 }), H = BAUMWERK_ARTEN[art].H;
    assert.ok(b.info.height > 0.6 * H && b.info.height < 1.5 * H, `${art} Höhe ${b.info.height}`);
    assert.ok(b.info.cards > 20, `${art} Laubkarten ${b.info.cards}`);
    for (const g of [b.rinde, b.laub]) for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['aWindW', 4], ['aWindP', 3]]) {
      assert.equal(g.attributes[n].itemSize, k, `${art} ${n}`);
      assert.ok(!g.attributes[n].array.some(Number.isNaN), `${art} ${n} NaN`);
    }
  }
});

test('Alter: junger Baum hat weniger Äste und ist kleiner', () => {
  const jung = baueSkelett('buche', { seed: 3, alter: 0.3 }), alt = baueSkelett('buche', { seed: 3, alter: 1 });
  const n = sk => sk.branches.filter(b => b.ex).length;
  assert.ok(n(jung) < n(alt) * 0.6, `${n(jung)} vs ${n(alt)}`);
  const h = a => baueBaumwerk('buche', 3, { lod: 1, alter: a }).info.height;
  assert.ok(h(0.3) < h(1) * 0.85, `${h(0.3)} vs ${h(1)}`);
});

test('Dreiecks-Budget: weit (lod 2) < 1,5k, mittel (lod 1) < 13k, nah (detail 0.35, rinde 0.3) < 40k (Handy)', () => {
  for (const art of Object.keys(BAUMWERK_ARTEN)) {
    const mittel = baueBaumwerk(art, 21, { lod: 1 }).info.tris, nah = baueBaumwerk(art, 21, { lod: 0, detail: 0.35, rinde: 0.3 }).info.tris;
    assert.ok(mittel < 13000, `${art} mittel ${mittel}`);
    assert.ok(nah < 40000, `${art} nah ${nah}`);
    const weit = baueBaumwerk(art, 21, { lod: 2 }).info.tris;
    assert.ok(weit < 1500, `${art} weit ${weit}`);
  }
});

test('Klimazonen-Arten: alle 7 vorhanden, bauen deterministisch, Herbst-Palette ändert nur das Laub', async () => {
  const neu = ['mammutbaum', 'urwaldriese', 'baumfarn', 'mangrove', 'kirsche', 'baobab', 'krueppelkiefer'];
  for (const a of neu) {
    assert.ok(kannBaumwerk(a), a);
    assert.deepEqual(baueBaumwerk(a, 4, { lod: 2 }).laub.attributes.position.array, baueBaumwerk(a, 4, { lod: 2 }).laub.attributes.position.array, a);
  }
  const { laubAtlas } = await import('./baumwerk-texturen.js');
  const normal = laubAtlas('ahorn', 'natural').avg, herbst = laubAtlas('ahorn', 'natural', { palette: 'herbst' }).avg;
  assert.ok(herbst.r > herbst.g && normal.g > normal.r, 'Ahorn im Herbst rot, sonst grün');
  assert.deepEqual(laubAtlas('fichte', 'natural').avg, laubAtlas('fichte', 'natural', { palette: 'herbst' }).avg);
});

test('Stelzwurzeln (Mangrove) enden im Boden, Urwaldriese-Lianen nur in lod 0/1, alte Arten ohne Lianen', () => {
  const sk = baueSkelett('mangrove', { seed: 21 }), st = sk.branches.filter(b => b.kind === 'stelze' && b.level === 1 && b.ex);
  assert.ok(st.length >= 6);
  const tief = st.filter(b => b.pts[b.pts.length - 1].y < 0.5).length;
  assert.ok(tief >= st.length * 0.6, `${tief}/${st.length} Wurzeln am Boden`);
  const t = (art, lod) => baueBaumwerk(art, 21, { lod }).info.barkTris;
  assert.ok(t('urwaldriese', 1) > 400 && !BAUMWERK_ARTEN.eiche.lianen);
});
