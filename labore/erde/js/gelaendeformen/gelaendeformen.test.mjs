// Geländeformen: Determinismus, Grenzen, Wasser, Stetigkeit, Abschalten (reine Logik).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGelaendeformen, FORMEN } from './index.js';
import { createHangFeld } from './hang.js';
import { createGlazial } from './glazial.js';
import { createDuenenfelder } from './duenenfelder.js';
import { createGeoGitter } from '../geo-gitter.js';

const R = 100_000;
const sw = (i) => { const a = new Float64Array(5); a[i] = 1; return a; };
// Orte, an denen je eine Form stark wirkt (Name → ort)
const ORTE = {
  erosionsrinnen: { h: 900, temp: 8, feuchte: 0.4, gebirge: 0.6, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(3) },
  schichtstufen: { h: 300, temp: 15, feuchte: 0.12, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(0) },
  duenenfelder: { h: 200, temp: 26, feuchte: 0.05, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(0) },
  karst: { h: 300, temp: 14, feuchte: 0.8, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(1) },
  glazial: { h: 1800, temp: -8, feuchte: 0.5, gebirge: 0.8, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(2), talD: 300, talW: 3, talH: 1500, talSuche() {} },   // Talachse 300 m entfernt
  inselberge: { h: 300, temp: 20, feuchte: 0.3, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(2) },
  flussformen: { h: 140, temp: 12, feuchte: 0.5, gebirge: 0.1, see: 0, kueste: 0, meer: 0, hang: 0.05, fall: Float64Array.of(0, 0, 1), sw: sw(3), talD: 120, talW: 40, talH: 125, talSuche() {} },   // 120 m neben einem Fluss (40 km² Einzugsgebiet), 15 m über der Sohle
  kuestenformen: { h: 6, temp: 12, feuchte: 0.5, gebirge: 0, see: 0, kueste: 0.6, kuesteSanft: 0.5, kuesteFels: 0.1, meer: 0, hang: 0.05, fall: Float64Array.of(0, 0, 1), sw: sw(0) },   // Strand hinter einer sanften Bucht
  turmkarst: { h: 120, temp: 24, feuchte: 0.8, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.1, fall: Float64Array.of(0, 0, 1), sw: sw(1) },
  basaltsaeulen: { h: 300, temp: 10, feuchte: 0.5, gebirge: 0.3, see: 0, kueste: 0, kuesteFels: 0, meer: 0, hang: 0.5, fall: Float64Array.of(0, 0, 1), sw: sw(4) },
  tafelberge: { h: 400, temp: 22, feuchte: 0.5, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.1, fall: Float64Array.of(0, 0, 1), sw: sw(0) },
  drumlins: { h: 150, temp: 0, feuchte: 0.5, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.05, fall: Float64Array.of(0, 0, 1), sw: sw(3) },
};
const punkt = (i) => { const a = i * 0.37, b = i * 0.91; const c = Math.cos(b); return [R * c * Math.cos(a), R * Math.sin(b), R * c * Math.sin(a)]; };
const PROBEN = { turmkarst: 4000, tafelberge: 4000, drumlins: 4000 };   // seltene Formen: mehr Stichproben, damit genug Treffer entstehen
const GRENZE = { erosionsrinnen: 5, schichtstufen: 60, duenenfelder: 24, karst: 40, glazial: 480, inselberge: 55, flussformen: 40, kuestenformen: 38, turmkarst: 160, basaltsaeulen: 6, tafelberge: 300, drumlins: 26 };

test('Jede Form: deterministisch je Seed, dh begrenzt, wirkt am passenden Ort', () => {
  for (const make of FORMEN) {
    const f = make({ seed: 3, R }), g = make({ seed: 3, R }), h = make({ seed: 4, R });
    if (f.entwurf) continue;                                               // Form im Aufbau: noch keine Wirkung verlangt
    const ort = ORTE[f.name];
    let max = 0, verschieden = 0;
    for (let i = 0; i < (PROBEN[f.name] || 400); i++) {
      const [x, y, z] = punkt(i);
      const a = f.dh(x, y, z, ort, 1);
      assert.equal(a, g.dh(x, y, z, ort, 1));
      if (a !== h.dh(x, y, z, ort, 1)) verschieden++;
      assert.ok(Number.isFinite(a) && Math.abs(a) <= GRENZE[f.name] + 1e-9, `${f.name} dh=${a}`);
      max = Math.max(max, Math.abs(a) * f.gewicht(ort));
    }
    assert.ok(verschieden > 100, `${f.name}: Seed ändert nichts`);
    assert.ok(f.gewicht(ort) > 0.3 && max > 0.2, `${f.name} wirkt nicht (Gewicht ${f.gewicht(ort)}, max ${max})`);
  }
});

test('Gewicht 0 im Meer, See und (außer Küstenformen) an der Küste', () => {
  for (const make of FORMEN) {
    const f = make({ seed: 1, R }), o = ORTE[f.name];
    assert.equal(f.gewicht({ ...o, meer: 1 }), 0, f.name + ' Meer');
    assert.equal(f.gewicht({ ...o, see: 1 }), 0, f.name + ' See');
    if (!f.kueste) assert.equal(f.gewicht({ ...o, kueste: 0.8 }), 0, f.name + ' Küste');   // Küstenformen wirken genau dort
    assert.equal(f.gewicht({ ...o, h: -20 }), 0, f.name + ' unter Wasser');
  }
});

test('Stetigkeit: kleiner Schritt gibt kleine Änderung', () => {
  const gf = createGelaendeformen({ seed: 2, R });
  for (const name of Object.keys(ORTE)) {
    const ort = ORTE[name];
    let worst = 0;
    for (let i = 0; i < 300; i++) {
      const [x, y, z] = punkt(i);
      const d = Math.abs(gf.anwenden(x, y, z, ort, 1) - gf.anwenden(x + 0.2, y, z + 0.1, ort, 1));
      worst = Math.max(worst, d);
    }
    assert.ok(worst < 1.5, `${name}: Sprung ${worst.toFixed(2)} m auf 0,2 m`);
  }
});

test('Grobe Kacheln (feinste >= Wellenlänge) rechnen die Form nicht', () => {
  const gf = createGelaendeformen({ seed: 2, R });
  const [x, y, z] = punkt(5);
  assert.equal(gf.anwenden(x, y, z, ORTE.glazial, 400), 0);
});

test('aus schaltet Formen ab', () => {
  const alle = createGelaendeformen({ seed: 2, R });
  const ohne = createGelaendeformen({ seed: 2, R, aus: ['duenenfelder'] });
  assert.ok(!ohne.formen.includes('duenenfelder') && alle.formen.includes('duenenfelder'));
  const keine = createGelaendeformen({ seed: 2, R, aus: alle.formen });
  let diff = 0;
  for (let i = 0; i < 100; i++) {
    const [x, y, z] = punkt(i);
    assert.equal(keine.anwenden(x, y, z, ORTE.duenenfelder, 1), 0);
    diff += Math.abs(alle.anwenden(x, y, z, ORTE.duenenfelder, 1) - ohne.anwenden(x, y, z, ORTE.duenenfelder, 1));
  }
  assert.ok(diff > 1);
});

test('Hangfeld: Fallrichtung zeigt bergab, Steigung passt', () => {
  const G = createGeoGitter(16), GH = new Float64Array(6 * 16 * 16);
  for (let c = 0; c < GH.length; c++) GH[c] = 3000 * G.dir[c * 3 + 1];            // Höhe wächst zum Nordpol: 0,03 m/m am Äquator
  const hf = createHangFeld({ G, GH, R }), gw = G.neueGewichte(), ort = { hang: 0, fall: new Float64Array(3) };
  for (const [x, y, z] of [[1, 0.1, 0.2], [0.3, -0.2, 0.9], [-0.7, 0.3, 0.4]]) {
    const l = Math.hypot(x, y, z), r = [x / l, y / l, z / l];
    G.gewichte(r[0], r[1], r[2], gw);
    hf.lese(gw, ort, r[0], r[1], r[2]);
    assert.ok(ort.fall[1] < -0.5, 'Fall zeigt nicht nach Süden: ' + ort.fall[1]);
    assert.ok(Math.abs(Math.hypot(...ort.fall) - 1) < 1e-6 && Math.abs(ort.fall[0] * r[0] + ort.fall[1] * r[1] + ort.fall[2] * r[2]) < 1e-6);
    assert.ok(ort.hang > 0.01 && ort.hang < 0.06, 'hang ' + ort.hang);
  }
});

test('Glazial: Trog hat flachen Boden an der Talachse und steigt zur Flanke an (nie über dem Gelände)', () => {
  const f = createGlazial({ seed: 3, R }), [x, y, z] = punkt(11);
  const hoeheBei = (talD) => { const o = { ...ORTE.glazial, h: 1700, talD }; return o.h + f.dh(x, y, z, o, 1); };   // Hochfläche 200 m über der Sohle
  const boden = [0, 50, 100, 150].map(hoeheBei), flanke = [450, 600, 750, 900].map(hoeheBei);
  assert.ok(Math.max(...boden) - Math.min(...boden) < 6, 'Boden nicht flach: ' + boden.join(' '));
  assert.ok(boden[0] < 1530, 'Boden nicht abgetragen: ' + boden[0]);
  for (let i = 1; i < flanke.length; i++) assert.ok(flanke[i] > flanke[i - 1] + 5, 'Flanke steigt nicht: ' + flanke.join(' '));
  assert.ok(flanke.every((h) => h <= 1700 + 26), 'Trog über Gelände');
  assert.ok(Math.abs(f.dh(x, y, z, { ...ORTE.glazial, talD: 5000 }, 1)) < 50, 'weit weg vom Tal nur Kare/Moränen, kein Trog');
});

test('Dünen: Höhe wechselt feldweise (flache und hohe Felder), kein gleichmäßiges Wellblech', () => {
  const f = createDuenenfelder({ seed: 5, R });
  const felder = [];
  for (let a = 0; a < 24; a++) {                                                   // 24 Felder à 600 m, je 40 Stichproben
    let m = 0;
    for (let i = 0; i < 40; i++) { const p = punkt(a * 7 + 3); m = Math.max(m, Math.abs(f.dh(p[0] + i * 15, p[1], p[2] + a * 600, ORTE.duenenfelder, 1))); }
    felder.push(m);
  }
  assert.ok(Math.min(...felder) < 0.4 * Math.max(...felder) && Math.max(...felder) > 8, 'Höhen: ' + felder.map((v) => v.toFixed(0)).join(' '));
});

test('Turmkarst: nicht in kaltem oder trockenem Kalk, nicht im Gebirge', () => {
  const f = createFormen('turmkarst'), o = ORTE.turmkarst;
  assert.ok(f.gewicht(o) > 0.5);
  for (const abw of [{ temp: 5 }, { feuchte: 0.3 }, { gebirge: 0.8 }, { sw: sw(2) }]) assert.equal(f.gewicht({ ...o, ...abw }), 0, JSON.stringify(abw));
});

test('Flussnähe: Türme, Tafelberge und Drumlins schütten keinen Fluss zu', () => {
  for (const name of ['turmkarst', 'tafelberge', 'drumlins']) {
    const f = createFormen(name), am = { ...ORTE[name], talSuche() { this.talD = 0; } }, fern = { ...ORTE[name], talSuche() { this.talD = 5000; } };
    let nah = 0, weit = 0;
    for (let i = 0; i < 4000; i++) { const [x, y, z] = punkt(i); nah = Math.max(nah, f.dh(x, y, z, am, 1)); weit = Math.max(weit, f.dh(x, y, z, fern, 1)); }
    assert.ok(weit > 5 && nah < 1, `${name}: am Fluss ${nah.toFixed(1)} m, fern ${weit.toFixed(1)} m`);
  }
});
function createFormen(name) { return FORMEN.map((m) => m({ seed: 3, R })).find((f) => f.name === name); }
