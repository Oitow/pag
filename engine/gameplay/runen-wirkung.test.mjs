import { test } from 'node:test';
import assert from 'node:assert/strict';
import { berechne } from './runen-zauber.js';
import { createRunenWirkung } from './runen-wirkung.js';

/** Kleine Ersatz-Welt: Becken links (x < 0, nass), Sand rechts; zählt Aufrufe. */
function ersatz() {
  const s = { wasser: 1000, eis: 0, sand: 0, brand: 0, impulse: 0 };
  return Object.assign(s, {
    tiefeAn: (x) => (x < 0 && s.wasser > 0 ? 0.5 : 0), eisAn: (x) => (x < 0 ? s.eis : 0), brenntAn: () => false,
    wasserHinzu: (x, z, l) => { s.wasser += l; }, wasserEntziehen: (x, z, r, l) => { if (x >= 0) return 0; const g = Math.min(l, s.wasser); s.wasser -= g; return g; },
    abtragen: (x, z, r, l) => l * 0.5, auftragen: (x, z, r, l) => { s.sand += l; }, impuls: () => { s.impulse++; }, entzuenden: () => { s.brand++; },
    frieren: (x) => (x < 0 ? (s.eis = 0.3, 4) : 0), tauen: () => { const m = s.eis; s.eis = 0; return m; },
  });
}
const lauf = (rw, s = 3) => { const ev = []; for (let t = 0; t < s; t += 1 / 30) ev.push(...rw.update(1 / 30)); return ev; };

test('Reaktionen plausibel: Frost friert Becken, Feuer verdampft, Erde hebt Wall, Stroh brennt stärker als Stein', () => {
  const sim = ersatz(), treffer = [];
  const ziel = (id, x, material) => ({ id, kapseln: [{ a: { x, y: 0, z: -6 }, b: { x, y: 1.6, z: -6 }, r: 0.35, teil: 'rumpf', material }], treffer: (e) => treffer.push({ id, ...e }) });
  const ziele = [ziel('stroh', 0.5, 'stroh'), ziel('stein', 2.5, 'stein')];
  const rw = createRunenWirkung({ simulation: sim, ziele });
  const von = { x: -4, y: 0, z: 2 };

  rw.wirke(berechne({ form: 'welle', element: 'frost', verstaerker: ['groesse'] }), { von, nach: { x: -4, y: 0, z: -4 } });
  const e1 = lauf(rw);
  assert.ok(sim.eis > 0 && e1.some((e) => e.art === 'reaktion' && e.name === 'einfrieren'));

  rw.wirke(berechne({ form: 'kugel', element: 'feuer', verstaerker: [] }), { von, nach: { x: -4, y: 0, z: -3 } });
  const e2 = lauf(rw);
  assert.ok(e2.some((e) => e.art === 'reaktion' && e.name === 'schmelzen'));
  const vorher = sim.wasser;
  rw.wirke(berechne({ form: 'kugel', element: 'feuer', verstaerker: [] }), { von, nach: { x: -4, y: 0, z: -3 } });
  const e3 = lauf(rw);
  assert.ok(sim.wasser < vorher && e3.some((e) => e.art === 'welt' && e.was === 'dampf'));

  rw.wirke(berechne({ form: 'wand', element: 'erde', verstaerker: [] }), { von: { x: 4, z: 2 }, nach: { x: 4, y: 0, z: -3 } });
  lauf(rw, 0.5);
  assert.ok(sim.sand > 50);

  treffer.length = 0;
  rw.wirke(berechne({ form: 'welle', element: 'feuer', verstaerker: [] }), { von: { x: 1.5, z: 2 }, nach: { x: 1.5, y: 0, z: -6 } });
  lauf(rw, 1.5);
  const s = (id) => treffer.filter((t) => t.id === id && !t.dot).reduce((a, t) => a + t.schaden, 0);
  assert.ok(s('stroh') > 5 * s('stein') && s('stein') >= 0, `${s('stroh')} vs ${s('stein')}`);
  assert.ok(lauf(rw, 1.2).some((e) => e.art === 'treffer' && e.dot && e.zielId === 'stroh'));   // brennt nach
});
