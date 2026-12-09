// G2 (docs/plaene/LICHT-GRAFIK.md): Boden- und Gesteinsfarben sind lineare Albedo. Gedämpfte Spanne:
// nichts so hell, dass es mittags weiß ausbleicht, nichts so dunkel, dass es wie ein Loch wirkt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodenFarbe } from '../labore/erde/js/klima.js';
import { GESTEIN_FARBE, GESTEIN_NAME } from '../labore/erde/js/geologie.js';

const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

test('Bodenfarben aller Klimas bleiben in der gedämpften Albedo-Spanne', () => {
  const out = [0, 0, 0];
  for (let T = -12; T <= 32; T += 4) for (let F = 0; F <= 1.001; F += 0.1) for (const v of [0, 0.5, 1]) {
    const l = lum(bodenFarbe(T, F, v, out));
    assert.ok(l >= 0.08 && l <= 0.56, `T ${T} F ${F.toFixed(1)} v ${v}: Helligkeit ${l.toFixed(2)}`);
  }
});

test('Gras ist gedämpft: frisch nicht limettengrün, trocken nicht weißlich', () => {
  const frisch = bodenFarbe(14, 0.75, 0.5, [0, 0, 0]), trocken = bodenFarbe(22, 0.2, 0.5, [0, 0, 0]);
  assert.ok(lum(frisch) <= 0.33, `frisches Gras ${lum(frisch).toFixed(2)}`);
  assert.ok(Math.max(...frisch) - Math.min(...frisch) <= 0.24, 'frisches Gras zu satt');
  assert.ok(frisch[1] > frisch[0] && frisch[1] > frisch[2], 'frisches Gras bleibt grün');
  assert.ok(lum(trocken) <= 0.42, `trockenes Gras ${lum(trocken).toFixed(2)}`);
});

test('Gesteinsfarben: Spanne 0.2…0.65, Reihenfolge hell → dunkel bleibt (Kalk hellstes, Basalt dunkelstes)', () => {
  const l = GESTEIN_FARBE.map(lum);
  l.forEach((x, i) => assert.ok(x >= 0.2 && x <= 0.65, `${GESTEIN_NAME[i]}: ${x.toFixed(2)}`));
  assert.equal(l.indexOf(Math.max(...l)), 1, 'Kalk ist das hellste Gestein');
  assert.equal(l.indexOf(Math.min(...l)), 4, 'Basalt ist das dunkelste Gestein');
});
