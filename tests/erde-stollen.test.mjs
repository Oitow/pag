// Stollen (labore/erde/js/stollen-form.js): Form mit flachem Boden, Netz dicht über Würfelgrenzen, Vorderseiten innen, Mundloch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStollenForm, kapsel, kapselAbstand, baueStollenChunk, BODEN_UNTER_ACHSE } from '../labore/erde/js/stollen-form.js';
import { createPlanetHoehe } from '../labore/erde/js/planet-hoehe.js';
import { berechneGeologie } from '../labore/erde/js/geologie.js';
import { createGeoGitter } from '../labore/erde/js/geo-gitter.js';

const R = 100_000;
const G = createGeoGitter(96);
const planet = createPlanetHoehe({ seed: 5, radius: R, geo: berechneGeologie({ seed: 5, radius: R, G }), G });

// Ort an Land + waagrechte Richtung dort
function ort() {
  for (let i = 0; i < 400; i++) {
    const a = i * 0.7, d = [Math.cos(a) * 0.6, Math.sin(a * 1.3) * 0.5, 0.62];
    const l = Math.hypot(...d), u = d.map((x) => x / l), p = planet.probe(u[0], u[1], u[2], 0.5);
    if (p.h > 20 && p.wasser < p.h - 5) {
      const t = [u[1], -u[0], 0], tl = Math.hypot(...t);
      return { u, h: p.h, t: t.map((x) => x / tl) };
    }
  }
  throw new Error('kein Land');
}
const O = ort();
const bei = (vor, tief) => O.u.map((x, i) => x * (R + O.h - tief) + O.t[i] * vor);

// alle Würfel einer Form bauen → Dreiecke in Weltkoordinaten
function netzVon(form) {
  const tri = [], verts = [];
  for (const key of form.chunks()) {
    const k = form.imChunk(key).map((q) => [...q.a, ...q.b, q.r, q.boden]);
    const n = baueStollenChunk({ key, k }, planet);
    const base = verts.length;
    for (let v = 0; v < n.pos.length / 3; v++) verts.push({ p: [n.ursprung[0] + n.pos[v * 3], n.ursprung[1] + n.pos[v * 3 + 1], n.ursprung[2] + n.pos[v * 3 + 2]], n: [n.nor[v * 3], n.nor[v * 3 + 1], n.nor[v * 3 + 2]], ueber: n.ueber[v] });
    for (let q = 0; q < n.index.length; q++) tri.push(base + n.index[q]);
  }
  return { tri, verts };
}

test('Kapsel: innen negativ, flacher Boden unter der Achse, Speichern/Laden gleich', () => {
  const a = bei(0, 6), b = bei(5, 6), k = kapsel(a, b);
  const mitte = a.map((x, i) => (x + b[i]) / 2), up = O.u;
  assert.ok(Math.abs(kapselAbstand(k, ...mitte) + BODEN_UNTER_ACHSE) < 0.01);   // Achse: Boden ist näher als die Wand
  const amBoden = (h) => kapselAbstand(k, ...mitte.map((x, i) => x - up[i] * h));
  assert.ok(amBoden(BODEN_UNTER_ACHSE - 0.02) < 0 && amBoden(BODEN_UNTER_ACHSE + 0.02) > 0);   // Boden genau dort
  assert.ok(Math.abs(amBoden(BODEN_UNTER_ACHSE + 0.3) - 0.3) < 0.02);                         // flach: Abstand = Höhe darunter
  const f = createStollenForm(); f.setze(a, b); f.setze(b, bei(9, 7));
  const g = createStollenForm({ zustand: JSON.parse(JSON.stringify(f.zustand())) });
  for (const p of [mitte, bei(7, 6.5), bei(3, 9)]) assert.equal(g.abstand(...p), f.abstand(...p));
});

test('Netz tief im Berg: geschlossen über Würfelgrenzen, liegt auf der Form, Vorderseite und Normale zum Hohlraum', () => {
  const f = createStollenForm();
  f.setze(bei(-3, 9), bei(6, 9)); f.setze(bei(6, 9), bei(11, 10.5));   // Knick + Gefälle, über mehrere 8-m-Würfel
  const { tri, verts } = netzVon(f);
  assert.ok(tri.length > 3000);
  // geschlossen: jede Kante (Ecken nach Lage zusammengefasst) gehört genau zwei Dreiecken
  const id = new Map(), gid = (v) => { const k = v.p.map((x) => Math.round(x * 1e3)).join(','); if (!id.has(k)) id.set(k, id.size); return id.get(k); };
  const kanten = new Map();
  for (let q = 0; q < tri.length; q += 3) for (let e = 0; e < 3; e++) {
    const a = gid(verts[tri[q + e]]), b = gid(verts[tri[q + (e + 1) % 3]]), k = a < b ? `${a}_${b}` : `${b}_${a}`;
    kanten.set(k, (kanten.get(k) ?? 0) + 1);
  }
  assert.ok([...kanten.values()].every((n) => n === 2), 'offene oder doppelte Kanten');
  let gut = 0;
  for (let q = 0; q < tri.length; q += 3) {
    const [A, B, C] = [verts[tri[q]], verts[tri[q + 1]], verts[tri[q + 2]]];
    const u = B.p.map((x, i) => x - A.p[i]), v = C.p.map((x, i) => x - A.p[i]);
    const fn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (fn[0] * A.n[0] + fn[1] * A.n[1] + fn[2] * A.n[2] > 0) gut++;
  }
  assert.ok(gut / (tri.length / 3) > 0.98, `Vorderseiten innen: ${gut}/${tri.length / 3}`);
  assert.ok(verts.every((v) => Math.abs(f.abstand(...v.p)) < 0.06 && v.ueber < -5));
});

test('Mundloch: Kapsel durch die Oberfläche → Netz teils über dem Gelände (wird weggeworfen), teils darunter', () => {
  const f = createStollenForm();
  f.setze(bei(-4, 0.5), bei(6, 0.5));
  const { verts } = netzVon(f);
  assert.ok(verts.some((v) => v.ueber > 0.2) && verts.some((v) => v.ueber < -0.2));
  // ueber ist die Höhe über dem echten Gelände (genau nah der Oberfläche)
  const v = verts.find((x) => Math.abs(x.ueber) < 0.5), l = Math.hypot(...v.p);
  assert.ok(Math.abs(l - R - planet.probe(v.p[0] / l, v.p[1] / l, v.p[2] / l, 0.5).h - v.ueber) < 1e-3);
});

test('Höhlen: gleiche Zelle → gleiche Höhle; Gang unter Fels, Eingang stößt durchs Gelände', async () => {
  const { hoehleInZelle, zellenUm } = await import('../labore/erde/js/hoehlen.js');
  let h = null, z = null;
  for (let f = 0; f < 6 && !h; f++) for (let i = 30; i < 70 && !h; i += 3) for (let j = 40; j < 80 && !h; j += 3) { h = hoehleInZelle(planet, 5, f, i, j); z = [f, i, j]; }
  assert.ok(h, 'keine Höhle gefunden');
  assert.deepEqual(hoehleInZelle(planet, 5, ...z), h);
  assert.ok(h.kapseln.length >= 4 && zellenUm(...h.eingang.map((v) => v / R), 1).length === 9);
  const unter = (p) => { const l = Math.hypot(...p), q = planet.probe(p[0] / l, p[1] / l, p[2] / l, 1); return q.h - q.eingriff - (l - R); };
  for (const k of h.kapseln.slice(1)) assert.ok(unter(k.b) > k.r + 2.4, 'zu wenig Fels über dem Gang');
  assert.ok(unter(h.kapseln[0].a) < h.kapseln[0].r);   // Anfang: Decke über dem Gelände → Mundloch
});
