import { test } from 'node:test';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import { createBauGebaeude, zuGebaeude } from './bau-gebaeude.js';
import { dreheLokal } from '../../render/bau-instanzen.js';
import { erzeugeBauplan, SOCKEL } from '../../world/bauplan.js';
import { createKollisionsWelt } from '../../world/kollision.js';
import { createMotor } from '../../gameplay/character-motor.js';

const LAGE = { x: 6, z: -4, winkel: 0.7 };
const welt = () => createKollisionsWelt({ welt: { bodenHoehe: () => 0, wasserHoehe: () => null } });
const zuWelt = (lx, lz) => { const w = dreheLokal(LAGE.winkel, lx, lz); return { x: LAGE.x + w.x, z: LAGE.z + w.z }; };

/** Läuft per Absicht geradeaus auf ein lokales Ziel zu; Ergebnis = lokale Endlage + Höhe. */
function laufe(motor, lx, lz, sekunden = 6) {
  const ziel = zuWelt(lx, lz);
  for (let t = 0; t < sekunden; t += 1 / 60) {
    const p = motor.zustand.pos, dx = ziel.x - p.x, dz = ziel.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.15) break;
    const s = Math.min(1, d / 0.6) * 0.6;
    motor.update(1 / 60, { x: dx / d * s, z: dz / d * s });
  }
  for (let i = 0; i < 20; i++) motor.update(1 / 60, {});
  const p = motor.zustand.pos;
  return { ...zuGebaeude(LAGE, p.x, p.z), y: p.y };
}
function bau(opts) {
  const kollision = welt(), plan = erzeugeBauplan(opts);
  return { plan, kollision, geb: createBauGebaeude({ plan, kollision, ...LAGE }) };
}
const figur = (kollision, lx, lz, y = 0) => { const p = zuWelt(lx, lz); return createMotor({ welt: kollision, pos: { x: p.x, y, z: p.z }, kollisionsId: 'spieler' }); };

test('Figur läuft über die Stufe durch die Tür hinein und kommt nicht durch Wände', () => {
  for (const seed of [3, 7, 11]) {
    const { plan, kollision, geb } = bau({ seed, art: 'haus' }), e = plan.eingang;
    const motor = figur(kollision, e.x, e.z + 2.5);
    const innen = laufe(motor, e.x, e.z - 1.5);                 // Mitte der Türzelle
    assert.ok(Math.abs(innen.z - (e.z - 1.5)) < 0.3 && Math.abs(innen.x - e.x) < 0.3, `Seed ${seed}: nicht reingekommen ${JSON.stringify(innen)}`);
    assert.ok(Math.abs(innen.y - SOCKEL) < 0.05, `Seed ${seed}: steht nicht auf dem Fundament (${innen.y})`);
    const halbB = plan.breite * 1.5, halbT = plan.tiefe * 1.5;
    for (const [dx, dz] of [[-40, 0], [40, 0], [0, -40]]) {
      laufe(motor, e.x, e.z - 1.5, 3);
      const p = laufe(motor, e.x + dx, e.z - 1.5 + dz, 4);
      assert.ok(Math.abs(p.x) < halbB && Math.abs(p.z) < halbT, `Seed ${seed}: durch die Wand Richtung ${dx},${dz} → ${JSON.stringify(p)}`);
    }
    geb.dispose();
  }
});

test('Figur steigt jede Treppe ins nächste Geschoss', () => {
  for (const opts of [{ seed: 7, art: 'haus', geschosse: 2 }, { seed: 42, art: 'turm' }, { seed: 7, art: 'taverne' }]) {
    const { plan, kollision, geb } = bau(opts);
    assert.equal(geb.treppen.length, plan.geschosse - 1);
    for (const tr of geb.treppen) {
      const [fi, fj] = [[0, 1], [1, 0], [0, -1], [-1, 0]][tr.dreh], [si, sj] = [fj, -fi];   // vorne / seitlich
      const fuss = tr.lauf - 1.5, boden = tr.y;
      let motor;
      if (tr.vorneFrei) {   // von vorn aus der Nachbarzelle
        motor = figur(kollision, tr.x + fi * (fuss + 0.9), tr.z + fj * (fuss + 0.9), boden);
      } else {              // Fuß an Wand/Loch: neben dem Fuß absetzen und seitlich auf die unterste Stufe
        motor = figur(kollision, tr.x + fi * (fuss + 0.05) + si * 0.95, tr.z + fj * (fuss + 0.05) + sj * 0.95, boden);
        laufe(motor, tr.x + fi * (fuss + 0.05), tr.z + fj * (fuss + 0.05), 3);
      }
      const oben = laufe(motor, tr.x - fi * 3.2, tr.z - fj * 3.2, 6);
      const soll = SOCKEL + (tr.g + 1) * 3 + 0.2, w = zuWelt(oben.x, oben.z);
      assert.ok(Math.abs(oben.y - soll) < 0.1, `${opts.art} Treppe ${tr.g} (vorne frei: ${tr.vorneFrei}): Höhe ${oben.y.toFixed(2)} statt ${soll}`);
      assert.equal(geb.innen(w.x, oben.y, w.z), tr.g + 1);
    }
    geb.dispose();
  }
});

test('drinnen: Dach, obere Geschosse und die Wand zur Kamera aus, draußen alles an', () => {
  const { geb } = bau({ seed: 42, art: 'turm' }), mitte = zuWelt(0, 0), vorKamera = zuWelt(0, 9);
  const alle = geb.drawCalls;
  assert.equal(geb.update({ x: mitte.x, y: SOCKEL, z: mitte.z }, { ...vorKamera, y: 9 }), 0);
  assert.equal(geb.dach.visible, false);
  assert.deepEqual(geb.geschosse.map(e => e.visible), geb.geschosse.map((_, g) => g === 0));
  const eg = geb.geschosse[0].children;
  assert.equal(eg.find(m => m.name === 's').visible, false);              // Kamera steht vor der Südwand
  assert.ok(eg.filter(m => m.name !== 's').every(m => m.visible));
  assert.equal(geb.update({ x: mitte.x, y: SOCKEL + 3.2, z: mitte.z }), 1);
  assert.equal(geb.geschosse[1].visible && !geb.geschosse[2].visible, true);
  assert.equal(geb.update(zuWelt(0, 20)), -1);
  assert.equal(geb.drawCalls, alle);
  geb.dispose();
});

test('Ruine: kaputte Teile ohne Kollision; gleicher Plan = gleiche Geometrie', () => {
  const a = bau({ seed: 5, art: 'ruine' }), b = bau({ seed: 5, art: 'ruine' });
  assert.ok(a.plan.kaputt.length > 0 && !a.geb.dach);
  for (const id of a.plan.kaputt) assert.equal(a.geb.teilKoerper.has(id), false);
  assert.equal(a.geb.dreiecke, b.geb.dreiecke);
  const pos = g => g.geschosse[0].children[0].geometry.attributes.position.array, pa = pos(a.geb), pb = pos(b.geb);
  assert.deepEqual(pa.slice(0, 300), pb.slice(0, 300));
  a.geb.dispose(); b.geb.dispose();
});

test('Budget je Zelle hält, dispose räumt die Kollision ab', () => {
  for (const art of ['hütte', 'haus', 'taverne', 'turm']) {
    const { plan, kollision, geb } = bau({ seed: 1, art });
    const zellen = plan.breite * plan.tiefe * plan.geschosse;
    assert.ok(geb.dreiecke <= 750 * zellen + 1500, `${art}: ${geb.dreiecke} Dreiecke für ${zellen} Zellen`);
    assert.ok(kollision.anzahl > 0);
    geb.dispose();
    assert.equal(kollision.anzahl, 0);
  }
});

test('Verträge P4/P5: setzeKaputt baut neu, Ebenen bleiben, Anker und Bruchstücke stimmen', () => {
  const { plan, kollision, geb } = bau({ seed: 7, art: 'taverne' });
  const eg = geb.geschosse[0], fremd = new THREE.Group();   // „Requisit“ eines anderen Moduls
  eg.add(fremd);
  const anker = geb.anker;
  assert.ok(anker.some(a => a.typ === 'tuer') && anker.some(a => a.typ === 'requisit' && a.art));
  const wand = plan.teile.find(p => p.typ === 'wand' && p.g === 0 && !p.oeffnung);
  const mitte = geb.teilMitte(wand.id), stuecke = geb.bruchstuecke(wand.id);
  assert.ok(mitte && stuecke.length >= 1);
  stuecke[0].computeBoundingBox();
  assert.ok(stuecke[0].boundingBox.distanceToPoint(new THREE.Vector3(mitte.x, mitte.y, mitte.z)) < 2);
  const vorher = kollision.anzahl, koerper = geb.teilKoerper.get(wand.id).length;
  geb.setzeKaputt([wand.id]);
  assert.equal(geb.teilKoerper.has(wand.id), false);
  assert.equal(kollision.anzahl, vorher - koerper);
  assert.equal(geb.geschosse[0], eg);
  assert.equal(fremd.parent, eg);
  assert.ok(geb.kaputt.includes(wand.id));
  for (const s of stuecke) s.dispose();
  geb.dispose();
  assert.equal(kollision.anzahl, 0);
});
