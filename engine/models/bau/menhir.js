/**
 * @modul    menhir
 * @zweck    Uralte Standsteine als Low-Poly-Asset: schiefer, unregelmäßiger Menhir mit Flechten und Spiralritzung; Steinkreis mit umgestürzten Steinen und Altarstein
 * @api      createMenhir({ seed = 1, hoehe = 3.2 }) ; createSteinkreis({ seed = 1, durchmesser = 14, anzahl = 9 }) -> asset { geometrie, kollision, dreiecke, masse, dispose }
 * @beispiel
 *   import { createMenhir, createSteinkreis } from '../../engine/models/bau/menhir.js';
 *   const m = createMenhir({ seed: 4 });   // Fuß leicht im Boden (−0.2 m), y oben, Meter
 *   const k = createSteinkreis({ seed: 2, durchmesser: 12, anzahl: 8 });
 * @tags     bau, menhir, steinkreis, megalith, uralt, asset, lowpoly, verwittert
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { createMeshBuilder, tMatrix } from '../../render/mesh-builder.js';
import { rng, hashSeed, hash3, range, pick, chance, shuffle } from '../../core/rng.js';
import { FARBEN as F, kasten, kreis, asset } from './bau-basis.js';

const STEIN = ['#a39e92', '#948f84', '#aca79a', '#9b968b'];
const FLECHTE = ['#7b8a4a', '#8e9a5a', '#5f7a43', '#a2a066'];
const MOOS = '#566f3d', RITZ = '#3a3732';

/** Unregelmäßiger, nach oben schmaler Block mit schräger Kuppe; Fuß bei y = 0. Verformung nur aus Position → Nähte bleiben dicht. */
function steinGeo(seed, h, rad, tiefe) {
  const g = new THREE.CylinderGeometry(rad * 0.55, rad, h, 7, 3);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = hash3(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50), seed), k2 = hash3(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50), seed + 7);
    const f = 0.78 + 0.44 * k;
    p.setXYZ(i, x * f, y + (y > h * 0.99 ? (k2 - 0.5) * 0.12 * h - x * 0.25 + 0.05 * h : (y > 0.01 ? (k2 - 0.5) * 0.05 * h : 0)), z * f * tiefe);
  }
  g.computeVertexNormals();
  return g;
}
/** Teile in ein Koordinatensystem M (Matrix4) einfügen: Geometrie transformieren, dann farbig verschmelzen. */
const mit = (b, M) => (geo, farbe, t = {}) => {
  geo.applyMatrix4(M.clone().multiply(tMatrix(t)));
  b.add(geo, farbe, { jitter: t.jitter });
  geo.dispose();
};

/** Ein Menhir (Fuß bei y = 0 im Koordinatensystem von `add`): Stein, Moosfuß, Flechtenflecken, Spiralritzung. */
function menhirBauen(add, r, seed, h, { flechten = 5, spirale = true } = {}) {
  const rad = 0.4 + 0.09 * h, tiefe = range(r, 0.6, 0.85), farbe = pick(r, STEIN);
  add(steinGeo(seed, h, rad, tiefe), farbe);
  add(new THREE.CylinderGeometry(rad * 1.0, rad * 1.12, 0.4, 7, 1, true).translate(0, 0.12, 0).scale(1, 1, tiefe + 0.05), MOOS, { jitter: 0.12 });
  const flaeche = (y) => rad * (1 - 0.45 * y / h) * 0.98;     // grober Halbmesser in Höhe y
  for (let i = 0; i < flechten; i++) {
    const a = range(r, -1.3, 1.3) + (i % 3 === 2 ? Math.PI : 0), y = range(r, 0.3, h * 0.85), q = flaeche(y), s = range(r, 0.14, 0.3);
    add(new THREE.IcosahedronGeometry(s, 0), pick(r, FLECHTE), { x: Math.sin(a) * q, z: Math.cos(a) * q * tiefe, y, ry: a, sz: 0.4, sy: range(r, 0.7, 1.2), jitter: 0.1 });
  }
  if (spirale) {
    const a0 = range(r, -0.3, 0.3), cy = h * 0.55;
    for (let k = 0; k < 8; k++) {
      const w = 0.4 + k * 0.62, rr = 0.05 + 0.024 * k, u = Math.cos(w) * rr, y = cy + Math.sin(w) * rr, a = a0 + u / flaeche(y);
      add(new THREE.BoxGeometry(0.12, 0.07, 0.06), RITZ, { x: Math.sin(a) * flaeche(y) * 1.05, z: Math.cos(a) * flaeche(y) * tiefe * 1.05, y, ry: a, rz: w + Math.PI / 2, jitter: 0.05 });
    }
  }
  return rad;
}
const masseAus = (g) => {
  g.computeBoundingBox();
  const bb = g.boundingBox;
  return { breite: bb.max.x - bb.min.x, tiefe: bb.max.z - bb.min.z, hoehe: bb.max.y };
};

export function createMenhir({ seed = 1, hoehe = 3.2 } = {}) {
  const r = rng(hashSeed('menhir', seed)), b = createMeshBuilder({ seed: hashSeed('menhir-b', seed), jitter: 0.07 });
  const M = new THREE.Matrix4().makeTranslation(0, -0.2, 0).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(range(r, -0.07, 0.07), range(r, -0.5, 0.5), range(r, -0.09, 0.09))));
  const rad = menhirBauen(mit(b, M), r, hashSeed('m', seed), hoehe, { flechten: 6 });
  const g = b.geometry();
  return asset({ name: 'menhir', geometrie: g, kollision: [kreis(0, 0, rad * 0.65, hoehe)], masse: masseAus(g) });
}

export function createSteinkreis({ seed = 1, durchmesser = 14, anzahl = 9 } = {}) {
  const r = rng(hashSeed('steinkreis2', seed)), b = createMeshBuilder({ seed: hashSeed('steinkreis2-b', seed), jitter: 0.07 });
  const R = durchmesser / 2, n = Math.max(3, Math.round(anzahl)), kollision = [];
  const liegen = new Set(shuffle(r, Array.from({ length: n }, (_, i) => i)).slice(0, Math.max(1, Math.round(n * 0.25))));
  for (let i = 0; i < n; i++) {
    const a = (i + range(r, -0.12, 0.12)) * 2 * Math.PI / n, d = R * range(r, 0.94, 1.06), x = Math.sin(a) * d, z = Math.cos(a) * d;
    const h = range(r, 2.2, 3.6), opt = { flechten: 3, spirale: chance(r, 0.25) }, ry = r() * 6.28;
    const T = new THREE.Matrix4().makeTranslation(x, 0, z), Ry = new THREE.Matrix4().makeRotationY(ry);
    if (liegen.has(i)) {
      const q = (r() < 0.5 ? 1 : -1) * (Math.PI / 2 - range(r, 0.05, 0.18));
      const M = T.clone().setPosition(x, 0.34, z).multiply(Ry).multiply(new THREE.Matrix4().makeRotationZ(q)).multiply(new THREE.Matrix4().makeTranslation(0, -h / 2, 0));
      menhirBauen(mit(b, M), r, hashSeed('k', seed, i), h, opt);
      for (const s of [-1, 0, 1]) kollision.push(kreis(x + Math.cos(ry) * s * h / 3, z - Math.sin(ry) * s * h / 3, 0.45, 0.9));
    } else {
      const M = T.clone().setPosition(x, -0.2, z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(range(r, -0.08, 0.08), ry, range(r, -0.1, 0.1))));
      const rad = menhirBauen(mit(b, M), r, hashSeed('k', seed, i), h, opt);
      kollision.push(kreis(x, z, rad * 0.9, h));
    }
  }
  // Altarstein in der Mitte: flache Platte auf zwei Auflagern
  const ry = r() * 3, dx = Math.cos(ry), dz = -Math.sin(ry);
  for (const s of [-1, 1]) b.box(0.45, 0.3, 1.0, F.steinDunkel, { x: dx * s * 0.6, z: dz * s * 0.6, y: 0.15, ry });
  b.box(2.1, 0.32, 1.3, '#938e83', { y: 0.46, ry, jitter: 0.08 }).box(1.2, 0.04, 0.6, MOOS, { x: dx * 0.3, z: dz * 0.3, y: 0.63, ry: ry + 0.3, jitter: 0.12 });
  kollision.push(kasten(0, 0, 1.05, 0.65, 0.65, { winkel: ry }));
  const g = b.geometry();
  return asset({ name: 'steinkreis', geometrie: g, kollision, masse: masseAus(g) });
}
