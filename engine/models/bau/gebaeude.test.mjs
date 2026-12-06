import test from 'node:test';
import assert from 'node:assert/strict';
import { erzeugeBauplan, SOCKEL } from '../../world/bauplan.js';   // Test darf schichtübergreifend importieren
import { createKollisionsWelt } from '../../world/kollision.js';
import { createGebaeude } from './gebaeude.js';

// Figur als Punkt mit Radius: läuft in kleinen Schritten, steigt Stufen, wird von Wänden ausgeschoben.
function laufe(kw, von, nach, schritte = 120) {
  let { x, z } = von, y = kw.bodenHoehe(x, z, von.y ?? 0);
  for (let i = 1; i <= schritte; i++) {
    x += (nach.x - von.x) / schritte; z += (nach.z - von.z) / schritte;
    const s = kw.hindernisse(x, z, 0.3, { y, hoehe: 1.8 });
    if (s) { x += s.x; z += s.z; }
    y = kw.bodenHoehe(x, z, y);
  }
  return { x, y, z };
}
const setup = (art, seed, platz = {}) => {
  const plan = erzeugeBauplan({ seed, art, geschosse: art === 'hütte' ? 1 : 2 });
  const g = createGebaeude({ plan, ...platz }), kw = createKollisionsWelt({ welt: { bodenHoehe: () => 0, wasserHoehe: () => -1 } });
  for (const k of g.kollision) kw.fuege(k);
  return { plan, g, kw };
};

test('Budget und Determinismus: ≤ 1200 + 600 Dreiecke je Rasterzelle·Geschoss, gleicher Seed = gleiche Geometrie', () => {
  for (const art of ['hütte', 'haus', 'taverne', 'turm']) {
    const a = setup(art, 4).g, b = setup(art, 4).g;
    assert.equal(a.dreiecke, b.dreiecke);
    const p = setup(art, 4).plan;
    assert.ok(a.dreiecke > 0 && a.dreiecke <= 1200 + 600 * p.breite * p.tiefe * p.geschosse, `${art}: ${a.dreiecke}`);
  }
});

test('Figur läuft durch die Tür hinein und die Treppe hoch', () => {
  for (const seed of [1, 2, 3, 5, 8]) {
    const { plan, kw } = setup('haus', seed), e = plan.eingang;
    const drin = laufe(kw, { x: e.x, z: e.z + 2 }, { x: e.x, z: e.z - 1.6 });
    assert.ok(drin.z < e.z - 1.2, `seed ${seed}: an der Tür hängen geblieben (${drin.z.toFixed(2)})`);
    assert.ok(Math.abs(drin.y - SOCKEL) < 0.2, `seed ${seed}: Bodenhöhe innen ${drin.y}`);
    const t = plan.teile.find(p => p.typ === 'treppe'), w = t.dreh * Math.PI / 2, dx = Math.sin(w), dz = Math.cos(w);
    const oben = laufe(kw, { x: t.x + dx * 2.0, y: SOCKEL, z: t.z + dz * 2.0 }, { x: t.x - dx * 2.6, z: t.z - dz * 2.6 }, 200);
    assert.ok(oben.y > SOCKEL + 3, `seed ${seed}: Treppe nicht hochgekommen (y=${oben.y.toFixed(2)})`);
  }
});

test('Wände halten: von innen gegen eine Seitenwand kommt man nicht hinaus; gedrehtes Gebäude genauso', () => {
  for (const winkel of [0, 0.7]) {
    const { plan, kw } = setup('hütte', 3, { x: 20, z: -5, winkel }), c = Math.cos(winkel), s = Math.sin(winkel);
    const welt = (lx, lz) => ({ x: 20 + lx * c + lz * s, z: -5 - lx * s + lz * c });
    const ziel = laufe(kw, { ...welt(0, 0), y: SOCKEL }, welt(plan.breite * 1.5 + 2, 0));
    const lx = (ziel.x - 20) * c - (ziel.z + 5) * s;
    assert.ok(lx < plan.breite * 1.5, `winkel ${winkel}: durch die Wand (${lx.toFixed(2)})`);
  }
});

test('Ruine: kaputte Teile fehlen in Geometrie und Kollision; Dach weg', () => {
  const plan = erzeugeBauplan({ seed: 6, art: 'ruine' }), g = createGebaeude({ plan });
  const ids = new Set(g.kollision.map(k => k.daten.teil));
  for (const id of plan.kaputt) assert.ok(!ids.has(id));
  assert.equal(g.dach.attributes.position, undefined);
  assert.ok(g.innen(0, 1, 0) && !g.innen(50, 1, 0));
});
