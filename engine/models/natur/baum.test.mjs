import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPEN, erzeuge } from './baum.js';

const dreiecke = (g) => g.attributes.position.count / 3;

test('baum: TYPEN deckt den Vertrag ab', () => {
  for (const t of ['eiche', 'buche', 'birke', 'ahorn', 'weide', 'tanne', 'fichte', 'kiefer', 'pinie', 'tropenbaum', 'palme', 'akazie', 'olive', 'toterBaum'])
    assert.ok(TYPEN.includes(t), t);
  assert.throws(() => erzeuge('gibtsnicht', 1));
});

test('baum: Attribute, Dreiecksbudget je detail, Maße', () => {
  for (const t of TYPEN) {
    const n = [], nadel = t === 'tanne' || t === 'fichte';
    for (const detail of [0, 1, 2]) {
      const e = erzeuge(t, 9, { detail });
      const g = e.geometrie;
      for (const a of ['position', 'normal', 'color']) assert.ok(g.attributes[a], `${t} ${a}`);
      assert.equal(g.attributes.wind.itemSize, 1);
      assert.equal(g.attributes.wind.count, g.attributes.position.count);
      assert.ok(!g.index);
      n.push(dreiecke(g));
      for (const v of g.attributes.color.array) assert.ok(v >= 0 && v <= 1);
      for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v));
      assert.ok(e.hoehe > 2 && e.hoehe < (nadel ? 34 : 25), `${t} hoehe ${e.hoehe}`);
      assert.ok(e.radius > 0.5 && e.radius < 14, `${t} radius ${e.radius}`);
      assert.ok(e.stammRadius > 0.05 && e.stammRadius < 1, `${t} stammRadius`);
      assert.ok(g.boundingBox.min.y >= -0.3 && g.boundingBox.min.y < 0.1, `${t} Fuß ${g.boundingBox.min.y}`);
    }
    assert.ok(n[0] <= (nadel ? 770 : 500), `${t} d0: ${n[0]}`);
    assert.ok(n[1] <= (nadel ? 2300 : 1500), `${t} d1: ${n[1]}`);
    assert.ok(n[2] <= 7000, `${t} d2: ${n[2]}`);
    assert.ok(n[0] <= n[1] && n[1] <= n[2], `${t} ${n}`);
  }
});

test('baum: deterministisch, Seed ändert Form', () => {
  for (const t of TYPEN) {
    const a = erzeuge(t, 4).geometrie.attributes.position.array;
    const b = erzeuge(t, 4).geometrie.attributes.position.array;
    assert.deepEqual(a, b, t);
    const c = erzeuge(t, 5).geometrie.attributes.position.array;
    assert.notDeepEqual(a, c, t);
  }
});

test('baum: Wind unten starr, oben beweglich', () => {
  for (const t of TYPEN) {
    const e = erzeuge(t, 2), g = e.geometrie, p = g.attributes.position.array, w = g.attributes.wind.array;
    let unten = 0, oben = 0;
    for (let i = 0; i < w.length; i++) {
      // Stammfuß: bodennah und nahe der Achse
      if (p[i * 3 + 1] < 0.5 && Math.hypot(p[i * 3], p[i * 3 + 2]) < e.stammRadius * 2.5) unten = Math.max(unten, w[i]);
      oben = Math.max(oben, w[i]);
    }
    assert.ok(unten < 0.05, `${t} unten ${unten}`);
    assert.ok(oben > 0.4, `${t} oben ${oben}`);
  }
});

test('baum: Jahreszeiten und Alter', () => {
  const s = erzeuge('ahorn', 3), h = erzeuge('ahorn', 3, { jahreszeit: 'herbst' }), w = erzeuge('ahorn', 3, { jahreszeit: 'winter' });
  const mittel = (g) => { const c = g.attributes.color.array; let r = 0, gr = 0; for (let i = 0; i < c.length; i += 3) { r += c[i]; gr += c[i + 1]; } return [r, gr]; };
  const [rs, gs] = mittel(s.geometrie), [rh, gh] = mittel(h.geometrie);
  assert.ok(rh / gh > rs / gs * 1.5, 'Herbst röter');
  assert.ok(w.radius > 1);   // kahl, aber Äste da
  const tanneW = erzeuge('tanne', 3, { jahreszeit: 'winter' }), tanneS = erzeuge('tanne', 3);
  assert.equal(dreiecke(tanneW.geometrie), dreiecke(tanneS.geometrie));   // immergrün, nur Schnee
  assert.ok(erzeuge('eiche', 3, { alter: 0.2 }).hoehe < erzeuge('eiche', 3, { alter: 1 }).hoehe * 0.7);
});

test('Nadelbäume behalten beim Detailwechsel Größe, Kronenbreite und Wurzelfuß', () => {
  const fussweite = ({ geometrie }) => {
    const p = geometrie.attributes.position, boden = geometrie.boundingBox.min.y;
    let weite = 0;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) === boden) weite = Math.max(weite, Math.hypot(p.getX(i), p.getZ(i)));
    }
    return weite;
  };
  for (const typ of ['tanne', 'fichte']) {
    for (const seed of [4, 7, 19]) {
      const grob = erzeuge(typ, seed, { detail: 0 });
      const nah = erzeuge(typ, seed, { detail: 1 });
      const fein = erzeuge(typ, seed, { detail: 2 });
      assert.ok(Math.abs(grob.hoehe - nah.hoehe) < 0.025);
      assert.ok(Math.abs(grob.radius / nah.radius - 1) < 0.06);
      assert.ok(Math.abs(grob.radius / fein.radius - 1) < 0.06);
      assert.equal(grob.stammRadius, nah.stammRadius);
      assert.ok(fussweite(grob) > grob.stammRadius * 2.7);
      assert.equal(fussweite(grob), fussweite(nah));
      assert.equal(fussweite(grob), fussweite(fein));
      const oberflaeche = nah.geometrie.attributes.naturOberflaeche;
      assert.equal(oberflaeche.count, nah.geometrie.attributes.position.count);
      const typen = new Set();
      for (let i = 0; i < oberflaeche.count; i += 3) {
        typen.add(oberflaeche.getZ(i));
        assert.equal(oberflaeche.getZ(i), oberflaeche.getZ(i + 1));
        assert.equal(oberflaeche.getZ(i), oberflaeche.getZ(i + 2));
      }
      assert.deepEqual(typen, new Set([2, 1, -1]));
      assert.ok(dreiecke(grob.geometrie) <= 770);
      assert.ok(dreiecke(nah.geometrie) <= 2300);
      grob.geometrie.dispose();
      nah.geometrie.dispose();
      fein.geometrie.dispose();
    }
  }
});

test('Altbäume haben eine breitere Krone und überproportional dickere Stämme', () => {
  for (const typ of ['tanne', 'fichte']) {
    const jung = erzeuge(typ, 7, { detail: 0, alter: 0.24 });
    const alt = erzeuge(typ, 7, { detail: 2, alter: 1 });
    assert.ok(alt.hoehe > 24 && alt.hoehe > jung.hoehe * 2);
    assert.ok(alt.radius > jung.radius * 2);
    assert.ok(alt.stammRadius / jung.stammRadius > alt.hoehe / jung.hoehe);
    jung.geometrie.dispose();
    alt.geometrie.dispose();
  }
});
