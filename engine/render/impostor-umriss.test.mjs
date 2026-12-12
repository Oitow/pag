// impostor-umriss: konservativ, konvex, begrenzt, kleiner als das Rechteck, robust bei Sonderfällen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { umrissPolygon, umrissFlaeche, kandidaten, umrissMitGehrung } from './impostor-umriss.js';
import { rng } from '../core/rng.js';

// Punkt liegt im konvexen Polygon (gegen den Uhrzeigersinn), Toleranz eps
function drin(poly, x, y, eps = 1e-4) {
  const n = poly.length >> 1;
  for (let i = 0; i < n; i++) {
    const ax = poly[2 * i], ay = poly[2 * i + 1], bx = poly[2 * ((i + 1) % n)], by = poly[2 * ((i + 1) % n) + 1];
    const l = Math.hypot(bx - ax, by - ay);
    if (l < 1e-9) continue;                                                    // wiederholte Ecke
    if (((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / l < -eps) return false;
  }
  return true;
}
const wolke = (seed, n, form) => { const r = rng(seed), p = []; for (let i = 0; i < n; i++) p.push(...form(r)); return p; };
const kegel = (r) => { const y = r() * 10, w = (10 - y) * 0.35; return [(r() * 2 - 1) * w, y - 5]; };   // Fichte im Bild

test('umschließt alle Punkte samt Rand, höchstens 8 Ecken, konvex, in ±grenze', () => {
  for (let s = 1; s <= 12; s++) {
    const p = wolke(s, 300 + s * 200, s % 2 ? kegel : (r) => { const a = r() * 6.283, d = Math.sqrt(r()) * 4; return [Math.cos(a) * d * 1.3, Math.sin(a) * d]; });
    const poly = umrissPolygon(p, { ecken: 8, rand: 0.1, grenze: 6 });
    assert.ok(poly && poly.length === 16, `Seed ${s}: kein Polygon`);
    for (let i = 0; i < p.length; i += 2) assert.ok(drin(poly, p[i], p[i + 1]), `Seed ${s}: Punkt ${i / 2} draußen`);
    for (const v of poly) assert.ok(Math.abs(v) <= 6 + 1e-4);
    // Rand: Punkte 0,09 m außerhalb der äußersten Punkte liegen noch drin (Kreisrand rund um die Hülle)
    for (let i = 0; i < p.length; i += 40) for (const [dx, dy] of [[0.09, 0], [-0.09, 0], [0, 0.09], [0, -0.09]]) {
      if (Math.abs(p[i] + dx) < 6 && Math.abs(p[i + 1] + dy) < 6) assert.ok(drin(poly, p[i] + dx, p[i + 1] + dy, 1e-3));
    }
  }
});

test('Kegel (Fichte): Umriss ≤ 75 % des umschließenden Rechtecks', () => {
  const p = wolke(7, 5000, kegel);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
  const r = 0.05, rechteck = (x1 - x0 + 2 * r) * (y1 - y0 + 2 * r);
  const anteil = umrissFlaeche(umrissPolygon(p, { rand: r, grenze: 8 })) / rechteck;
  assert.ok(anteil <= 0.75 && anteil > 0.45, `Anteil ${anteil.toFixed(3)}`);
});

test('Vorauswahl: Hülle der Kandidaten enthält jeden Punkt', () => {
  const p = wolke(3, 4000, kegel), k = kandidaten(p, 48);
  assert.ok(k.length <= 48 * 8);
  const poly = umrissPolygon(k, { ecken: 64, rand: 0 });   // fast die volle Hülle der Kandidaten
  for (let i = 0; i < p.length; i += 2) assert.ok(drin(poly, p[i], p[i + 1], 1e-3));
});

test('Sonderfälle: leer → null, ein Punkt und eine Linie → kleines Polygon um die Punkte', () => {
  assert.equal(umrissPolygon([]), null);
  const eins = umrissPolygon([1, 2], { rand: 0.2 });
  assert.ok(eins && drin(eins, 1, 2) && umrissFlaeche(eins) < 0.2);
  const linie = umrissPolygon([0, 0, 1, 1, 2, 2, 3, 3], { rand: 0.1, grenze: 5 });
  assert.ok(linie && drin(linie, 0, 0) && drin(linie, 3, 3) && drin(linie, 1.5, 1.5));
});

test('Gehrung: Ecke + d·m versetzt den Umriss um d nach außen (Punkte im Abstand < d bleiben drin)', () => {
  const p = wolke(5, 2000, kegel), poly = umrissPolygon(p, { rand: 0.05, grenze: 8 }), g = umrissMitGehrung(poly), d = 0.4;
  const weit = new Float32Array(poly.length);
  for (let i = 0; i < poly.length / 2; i++) { weit[2 * i] = g[4 * i] + d * g[4 * i + 2]; weit[2 * i + 1] = g[4 * i + 1] + d * g[4 * i + 3]; }
  const r = rng(9);
  for (let i = 0; i < 400; i++) {   // Punkte knapp außerhalb des alten Umrisses (Kantenmitte + 0,38 m nach außen)
    const e = Math.floor(r() * (poly.length / 2)), f = (e + 1) % (poly.length / 2), t = r();
    const ax = poly[2 * e], ay = poly[2 * e + 1], bx = poly[2 * f], by = poly[2 * f + 1], l = Math.hypot(bx - ax, by - ay);
    if (l < 1e-6) continue;
    const x = ax + t * (bx - ax) + 0.38 * (by - ay) / l, y = ay + t * (by - ay) - 0.38 * (bx - ax) / l;
    assert.ok(drin(weit, x, y, 1e-3) && !drin(poly, x, y, 1e-3));
  }
});
