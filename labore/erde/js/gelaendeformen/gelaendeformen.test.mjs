// Geländeformen: Determinismus, Grenzen, Wasser, Stetigkeit, Abschalten (reine Logik).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGelaendeformen, FORMEN } from './index.js';
import { createHangFeld } from './hang.js';
import { createGeoGitter } from '../geo-gitter.js';

const R = 100_000;
const sw = (i) => { const a = new Float64Array(5); a[i] = 1; return a; };
// Orte, an denen je eine Form stark wirkt (Name → ort)
const ORTE = {
  erosionsrinnen: { h: 900, temp: 8, feuchte: 0.4, gebirge: 0.6, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(3) },
  schichtstufen: { h: 300, temp: 15, feuchte: 0.12, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(0) },
  duenenfelder: { h: 200, temp: 26, feuchte: 0.05, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(0) },
  karst: { h: 300, temp: 14, feuchte: 0.8, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(1) },
  glazial: { h: 1800, temp: -8, feuchte: 0.5, gebirge: 0.8, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(2) },
  inselberge: { h: 300, temp: 20, feuchte: 0.3, gebirge: 0, see: 0, kueste: 0, meer: 0, hang: 0.4, fall: Float64Array.of(0, 0, 1), sw: sw(2) },
};
const punkt = (i) => { const a = i * 0.37, b = i * 0.91; const c = Math.cos(b); return [R * c * Math.cos(a), R * Math.sin(b), R * c * Math.sin(a)]; };
const GRENZE = { erosionsrinnen: 5, schichtstufen: 60, duenenfelder: 11, karst: 18, glazial: 45, inselberge: 55 };

test('Jede Form: deterministisch je Seed, dh begrenzt, wirkt am passenden Ort', () => {
  for (const make of FORMEN) {
    const f = make({ seed: 3, R }), g = make({ seed: 3, R }), h = make({ seed: 4, R });
    const ort = ORTE[f.name];
    let max = 0, verschieden = 0;
    for (let i = 0; i < 400; i++) {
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

test('Gewicht 0 im Meer, See und an der Küste', () => {
  for (const make of FORMEN) {
    const f = make({ seed: 1, R }), o = ORTE[f.name];
    assert.equal(f.gewicht({ ...o, meer: 1 }), 0, f.name + ' Meer');
    assert.equal(f.gewicht({ ...o, see: 1 }), 0, f.name + ' See');
    assert.equal(f.gewicht({ ...o, kueste: 0.8 }), 0, f.name + ' Küste');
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
