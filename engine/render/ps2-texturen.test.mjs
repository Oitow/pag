import test from 'node:test';
import assert from 'node:assert/strict';
import { malePixel, erzeugeTextur, PS2_TEXTUR_ARTEN } from './ps2-texturen.js';

/** Mittlere Helligkeits-Differenz zweier Spalten (oder Zeilen). */
function spaltenDiff(px, g, a, b, zeilen = false) {
  let s = 0;
  for (let i = 0; i < g; i++) {
    const ka = zeilen ? (a * g + i) * 4 : (i * g + a) * 4, kb = zeilen ? (b * g + i) * 4 : (i * g + b) * 4;
    s += Math.abs(px[ka] + px[ka + 1] + px[ka + 2] - px[kb] - px[kb + 1] - px[kb + 2]);
  }
  return s / g;
}

test('malePixel: gleicher Seed → gleiche Bytes, anderer Seed → anderes Bild', () => {
  for (const art of PS2_TEXTUR_ARTEN) {
    const a = malePixel(art, 64, 7), b = malePixel(art, 64, 7), c = malePixel(art, 64, 8);
    assert.equal(a.length, 64 * 64 * 4);
    assert.deepEqual(a, b, art);
    assert.notDeepEqual(a, c, art);
  }
});

test('malePixel: jede Art hat sichtbares Detail und volle Deckkraft', () => {
  for (const art of PS2_TEXTUR_ARTEN) {
    const px = malePixel(art, 64, 3);
    let min = 999, max = 0;
    for (let k = 0; k < px.length; k += 4) {
      const l = px[k] + px[k + 1] + px[k + 2];
      min = Math.min(min, l); max = Math.max(max, l);
      assert.equal(px[k + 3], 255);
    }
    assert.ok(max - min > (art === 'haut' ? 30 : 60), `${art}: zu flach (${max - min})`);
  }
});

test('malePixel: kachelt nahtlos – Kante links/rechts und oben/unten nicht härter als ein normaler Pixelschritt', () => {
  for (const art of PS2_TEXTUR_ARTEN) for (const g of [64, 128]) {
    const px = malePixel(art, g, 5);
    let innen = 0;
    for (let x = 1; x < g; x++) innen += spaltenDiff(px, g, x - 1, x) + spaltenDiff(px, g, x - 1, x, true);
    innen /= 2 * (g - 1);
    const naht = (spaltenDiff(px, g, g - 1, 0) + spaltenDiff(px, g, g - 1, 0, true)) / 2;
    assert.ok(naht < innen * 2.5 + 8, `${art}/${g}: Naht ${naht.toFixed(1)} vs. innen ${innen.toFixed(1)}`);
  }
});

test('malePixel: farbe ersetzt die Grundfarbe (Mittelwert wandert dorthin)', () => {
  const mittel = (px, c) => { let s = 0; for (let k = c; k < px.length; k += 4) s += px[k]; return s / (px.length / 4); };
  const blau = malePixel('stoff', 64, 1, 0x2040c0), rot = malePixel('stoff', 64, 1, '#c04020');
  assert.ok(mittel(blau, 2) > mittel(blau, 0) * 2);
  assert.ok(mittel(rot, 0) > mittel(rot, 2) * 2);
  assert.throws(() => malePixel('pudding', 64, 1), /unbekannte Art/);
});

test('erzeugeTextur: Nearest + Mipmaps + Repeat, geteilt je Schlüssel (ohne DOM als DataTexture)', () => {
  const t = erzeugeTextur('holz', { groesse: 64, seed: 2 });
  assert.equal(t, erzeugeTextur('holz', { groesse: 64, seed: 2 }));
  assert.notEqual(t, erzeugeTextur('holz', { groesse: 64, seed: 3 }));
  assert.equal(t.magFilter, 1003);            // THREE.NearestFilter
  assert.equal(t.minFilter, 1005);            // THREE.NearestMipmapLinearFilter
  assert.equal(t.generateMipmaps, true);
  assert.equal(t.wrapS, 1000);                // THREE.RepeatWrapping
});
