/**
 * @modul    schemen
 * @zweck    Low-Poly-Schemen (Nachtwesen): ausgezehrt, gebeugt, überlange Arme, zerfetzte Schleier; drei Körper-Bilder (Gehen A/B, Ausholen) plus getrennte Leucht-Augen für ein unbeleuchtetes Material
 * @api      createSchemen({ seed, haut, schleier, augen, hoehe }) -> { frames:[geoGehenA, geoGehenB, geoAusholen], augen:geoAugen, hoehe, aufgerichtet, breite, dispose() }
 * @beispiel
 *   import { createSchemen } from '../../engine/models/kreaturen/schemen.js';
 *   const s = createSchemen({ seed: 7 });
 *   const koerper = s.frames.map((g) => new THREE.InstancedMesh(g, standardMaterial(), 6));
 *   const augen = new THREE.InstancedMesh(s.augen, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 6);
 *   // Blick nach +Z, Füße auf y = 0, gebeugt ≈ 1.6 m (aufgerichtet = Skala 1.31 → 2.1 m); der Kopf sitzt in allen Bildern gleich, Augen-Instanzen nutzen dieselbe Matrix
 * @tags     schemen, nachtwesen, kreatur, gegner, geist, nacht, lowpoly, instancing, leuchten, modell
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { createMeshBuilder } from '../../render/mesh-builder.js';

const BASIS_HOEHE = 1.48;   // gemessene Rohhöhe der Bilder; Skala k bringt sie auf hoehe
const _d = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);

/** Stab von a (Radius r1) nach c (Radius r2). */
function stab(b, a, c, r1, r2, seg, farbe) {
  _d.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  const len = _d.length();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(_y, _d.normalize()), 'XYZ');
  b.cyl(r2, r1, len, farbe, { x: (a[0] + c[0]) / 2, y: (a[1] + c[1]) / 2, z: (a[2] + c[2]) / 2, rx: e.x, ry: e.y, rz: e.z }, seg);
}

// ph 0/1 = Schritt (Arme und Beine gegengleich), ph 2 = Ausholen (beide Arme hoch nach vorn, Oberkörper vor)
function bauBild(ph, seed, f) {
  const b = createMeshBuilder({ seed, jitter: 0.05 });
  const g = ph === 1 ? -1 : 1, sw = ph === 2 ? 0 : g, ho = ph === 2;
  // Becken, Rumpf (eingefallen, Rippen als Wulst), Buckel
  b.sphere(0.13, f.haut, { y: 0.82, z: -0.02, sy: 0.8 }, 6, 4);
  b.sphere(0.17, f.dunkel, { y: 1.02, z: 0.05, sy: 1.5, sz: 0.85, rx: 0.35 }, 6, 4);
  b.sphere(0.2, f.haut, { y: 1.27, z: 0.0, sx: 1.2, sy: 0.7, sz: 0.9 }, 6, 4);
  b.sphere(0.12, f.dunkel, { y: 1.38, z: -0.1, sy: 0.8 }, 5, 3);
  // Hals + Kopf (länglich, kahl); der Kopf bleibt in allen Bildern gleich
  stab(b, [0, 1.3, 0.1], [0, 1.31, 0.3], 0.07, 0.06, 5, f.haut);
  b.sphere(0.115, f.haut, { y: 1.3, z: 0.36, sy: 1.25, sz: 1.1 }, 6, 5);
  b.sphere(0.06, f.dunkel, { y: 1.19, z: 0.4, sx: 1.2, sy: 0.7 }, 5, 3);     // Kinn/Kiefer
  for (const s of [-1, 1]) b.sphere(0.04, '#0a0d12', { x: s * 0.052, y: 1.31, z: 0.45, sy: 1.1 }, 4, 3, { jitter: 0 });   // Augenhöhlen
  // Beine: dünn, Knie nach vorn
  for (const s of [-1, 1]) {
    const p = s * sw * 0.16, x = s * 0.09;
    stab(b, [x, 0.84, 0], [x * 1.2, 0.46, 0.1 + p * 0.5], 0.05, 0.04, 4, f.haut);
    stab(b, [x * 1.2, 0.46, 0.1 + p * 0.5], [x * 1.3, 0.04, 0.02 + p], 0.04, 0.03, 4, f.haut);
    b.sphere(0.05, f.dunkel, { x: x * 1.3, y: 0.03, z: 0.07 + p, sy: 0.5, sz: 1.5 }, 4, 2);
  }
  // Arme: sehr lang und dünn, Hände fast am Boden; beim Ausholen nach vorn oben
  for (const s of [-1, 1]) {
    const sh = [s * 0.25, 1.27, 0.08], sa = s * sw * 0.1;
    const el = ho ? [s * 0.3, 1.1, 0.5] : [s * 0.3, 0.72, 0.2 + sa];
    const ha = ho ? [s * 0.22, 1.35, 0.95] : [s * 0.28, 0.14, 0.28 + sa * 2];
    stab(b, sh, el, 0.05, 0.035, 4, f.haut);
    stab(b, el, ha, 0.035, 0.025, 4, f.haut);
    for (let k = -1; k <= 1; k++) {   // drei Krallenfinger
      const fz = ho ? 0.2 : 0.06, fy = ho ? 0 : -0.16;
      stab(b, ha, [ha[0] + k * 0.035, ha[1] + fy, ha[2] + fz], 0.018, 0.004, 3, f.dunkel);
    }
  }
  // Schleier: zerfetzte Zipfel hängen von Schultern und Hüfte, wehen gegengleich
  const fetzen = [[-0.15, 1.2, -0.12, 0.05, 0.55], [0.13, 1.18, -0.14, 0.06, 0.62], [0, 1.1, -0.2, 0.07, 0.75], [-0.1, 0.9, -0.1, 0.05, 0.6], [0.1, 0.88, -0.08, 0.05, 0.52], [0, 0.85, 0.1, 0.06, 0.48]];
  fetzen.forEach(([x, y, z, r, l], i) => {
    const wehe = g * (i % 2 ? 1 : -1) * 0.22 + (ho ? -0.15 : 0);
    b.cone(r, l, i % 3 ? f.schleier : f.dunkel, { x, y: y - l / 2 * Math.cos(wehe), z: z + wehe * -0.15, rx: Math.PI + wehe, rz: (i - 2.5) * 0.06 }, 4);
  });
  const geo = b.geometry();
  return geo;
}

function bauAugen(f) {
  const b = createMeshBuilder({ seed: 1, jitter: 0 });
  for (const s of [-1, 1]) {
    b.sphere(0.045, f.augen, { x: s * 0.052, y: 1.31, z: 0.5, sx: 1.4, sy: 0.8 }, 5, 3, { jitter: 0 });
    b.sphere(0.024, '#ffffff', { x: s * 0.052, y: 1.31, z: 0.52, sx: 1.4, sy: 0.8 }, 4, 2, { jitter: 0 });
  }
  return b.geometry();
}

/** Fabrik: drei Körper-Bilder + Augen-Geometrie. hoehe = gebeugte Höhe in m (Standard 1.6). */
export function createSchemen({ seed = 1, haut = '#66707c', schleier = '#3a424c', augen = '#cfe8ff', hoehe = 1.6 } = {}) {
  const f = { haut, dunkel: '#454c56', schleier, augen };
  const k = hoehe / BASIS_HOEHE;
  const fertig = (geo) => { geo.scale(k, k, k); geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo; };
  const frames = [0, 1, 2].map((ph) => fertig(bauBild(ph, seed, f)));
  const geoAugen = fertig(bauAugen(f));
  return { frames, augen: geoAugen, hoehe, aufgerichtet: hoehe * 2.1 / 1.6, breite: 0.6 * k, dispose() { for (const g of frames) g.dispose(); geoAugen.dispose(); } };
}
