import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phaenologie, jahresTemp, PHAENOLOGIE_GLSL } from './phaenologie.js';

const sin = (grad) => Math.sin(grad * Math.PI / 180);
const jahrVerlauf = (tM, fe, sb) => Array.from({ length: 100 }, (_, i) => ({ jahr: i / 100, ...phaenologie(tM, fe, sb, i / 100) }));

test('Gemäßigt Nord: Sommer belaubt, Herbst bunt, Winter kahl mit Schnee, Frühling blüht', () => {
  const v = jahrVerlauf(9, 0.6, sin(50));
  const am = (j) => v[Math.round(j * 100) % 100];
  assert.ok(am(0.35).laub > 0.99 && am(0.35).herbst < 0.01 && am(0.35).schnee === 0 && am(0.35).gruen > 0.95);
  assert.ok(am(0.85).laub < 0.01 && am(0.85).schnee > 0.9 && am(0.85).gruen < 0.1);
  assert.ok(v.some((p) => p.herbst > 0.7 && p.laub > 0.9), 'buntes Laub hängt noch');
  assert.ok(v.some((p) => p.bluete > 0.8), 'Frühlingsblüte');
  // Blüte im Frühling, Herbstfarbe im Herbst
  assert.ok(v.filter((p) => p.bluete > 0.5).every((p) => p.jahr < 0.25));
  assert.ok(v.filter((p) => p.herbst > 0.5 && p.laub > 0.5).every((p) => p.jahr > 0.45 && p.jahr < 0.75));
});

test('Südhalbkugel ist um ein halbes Jahr versetzt', () => {
  for (const j of [0.05, 0.3, 0.55, 0.8]) {
    const n = phaenologie(7, 0.5, sin(55), j), s = phaenologie(7, 0.5, -sin(55), j + 0.5);
    for (const k of ['laub', 'herbst', 'bluete', 'schnee', 'gruen']) assert.ok(Math.abs(n[k] - s[k]) < 1e-9, `${k} bei ${j}`);
  }
});

test('Tropen feucht: immer belaubt, nie Schnee, keine Herbstfarbe; Trockentropen werfen in der Trockenzeit ab', () => {
  for (const p of jahrVerlauf(26, 0.9, sin(4))) assert.ok(p.laub > 0.99 && p.herbst < 0.01 && p.schnee === 0 && p.gruen > 0.95);
  const savanne = jahrVerlauf(25, 0.5, sin(15));   // Savanne (Biom: Feuchte 0.36…0.66)
  assert.ok(Math.min(...savanne.map((p) => p.laub)) < 0.3 && Math.max(...savanne.map((p) => p.laub)) > 0.99);
  assert.ok(Math.min(...savanne.map((p) => p.gruen)) < 0.3, 'Gras wird in der Trockenzeit gelb');
});

test('Laub und Schnee folgen der Temperatur verzögert; Ewiges Eis bleibt weiß', () => {
  const tM = 9, fe = 0.6, sb = sin(50);
  let tKreuz = -1, laubKreuz = -1;
  for (let i = 0; i < 1000; i++) {
    const j = i / 1000;
    if (tKreuz < 0 && j > 0.8 && jahresTemp(tM, fe, sb, j) > 6) tKreuz = j;
    if (laubKreuz < 0 && j > 0.8 && phaenologie(tM, fe, sb, j).laub > 0.5) laubKreuz = j;
  }
  for (let i = 0; i < 1000 && (tKreuz < 0 || laubKreuz < 0); i++) {
    const j = i / 1000;
    if (tKreuz < 0 && jahresTemp(tM, fe, sb, j) > 6) tKreuz = j + 1;
    if (laubKreuz < 0 && phaenologie(tM, fe, sb, j).laub > 0.5) laubKreuz = j + 1;
  }
  assert.ok(laubKreuz - tKreuz > 0.03 && laubKreuz - tKreuz < 0.08, `Austrieb ${laubKreuz} nach Wärme ${tKreuz}`);
  for (const p of jahrVerlauf(-22, 0.5, sin(75))) assert.ok(p.schnee > 0.99 && p.laub < 0.01);
});

test('GLSL rechnet dasselbe wie JS', () => {
  // Das GLSL ist schlicht genug, um es nach JS zu übersetzen und mit phaenologie() zu vergleichen.
  const js = PHAENOLOGIE_GLSL
    .replace(/\b(?:float|vec3|vec4) (\w+)\(([^)]*)\) \{/g, (_, n, a) => `function ${n}(${a.replace(/\b(?:float|vec3|vec4) /g, '')}) {`)
    .replace(/\bfloat /g, 'let ');
  const f = new Function(`const clamp = (x, a, b) => Math.min(Math.max(x, a), b), sin = Math.sin, cos = Math.cos, min = Math.min,
    max = Math.max, abs = Math.abs, vec4 = (...a) => a;\n${js}\nreturn { jzPhaeno, jzGruen, jzTemp };`)();
  for (const [tM, fe, br] of [[9, 0.6, 50], [-6, 0.4, 68], [25, 0.2, 15], [24, 0.58, 12], [16, 0.8, -38], [2, 0.05, 45]]) {
    const k = { x: tM, y: fe, z: sin(br) };
    for (let j = 0; j < 1; j += 0.037) {
      const p = phaenologie(tM, fe, k.z, j), g = f.jzPhaeno(k, j);
      [p.laub, p.herbst, p.bluete, p.schnee].forEach((w, i) => assert.ok(Math.abs(w - g[i]) < 1e-6, `${i} ${tM}/${br}/${j}`));
      assert.ok(Math.abs(p.gruen - f.jzGruen(k, j)) < 1e-6);
      assert.ok(Math.abs(jahresTemp(tM, fe, k.z, j) - f.jzTemp(k, j)) < 1e-5);
    }
  }
});
