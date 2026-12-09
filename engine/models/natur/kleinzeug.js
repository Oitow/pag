/**
 * @modul    kleinzeug
 * @zweck    Winzige liegende Bodenfunde als Low-Poly-Formen für InstancedMesh: Ast, Knochen, Tierschädel, Tonscherbe, Pflasterstein, Münze
 * @api      kleinzeugForm(art, seed = 1) -> { geometrie, radius, farbe } ; KLEINZEUG_ARTEN
 * @beispiel
 *   import { kleinzeugForm } from '../../engine/models/natur/kleinzeug.js';
 *   const f = kleinzeugForm('scherbe', 3);   // ≤ 60 Dreiecke, Fuß bei y = 0, Vertexfarben; radius = Grundflächen-Halbmesser (m)
 *   const mesh = new THREE.InstancedMesh(f.geometrie, standardMaterial(), 200);
 * @tags     natur, kleinzeug, instanced, ast, knochen, schaedel, scherbe, pflaster, muenze, fundort, lowpoly
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { createMeshBuilder } from '../../render/mesh-builder.js';
import { rng, hashSeed, range } from '../../core/rng.js';

export const KLEINZEUG_ARTEN = Object.freeze(['ast', 'knochen', 'schaedel', 'scherbe', 'pflaster', 'muenze']);
const HALB = Math.PI / 2;

/** Form je Art; Länge/Größe variiert leicht per seed. Liegend, tiefster Punkt bei y = 0. */
export function kleinzeugForm(art, seed = 1) {
  if (!KLEINZEUG_ARTEN.includes(art)) throw new RangeError('Unbekanntes Kleinzeug: ' + art);
  const r = rng(hashSeed('kleinzeug', art, seed)), b = createMeshBuilder({ seed: hashSeed('kleinzeug-b', art, seed), jitter: 0.08 });
  let farbe;
  if (art === 'ast') {
    const L = range(r, 0.6, 1.2), a = range(r, 0.6, 1.0) * (r() < 0.5 ? 1 : -1), x0 = range(r, 0.05, 0.25) * L, bl = L * range(r, 0.25, 0.4);
    farbe = '#6b5238';
    b.cyl(0.028, 0.045, L, farbe, { y: 0.045, rz: HALB + range(r, -0.03, 0.03) }, 5);
    b.cyl(0.012, 0.026, bl, '#7a5f42', { x: x0 + Math.cos(a) * bl / 2, z: Math.sin(a) * bl / 2, y: 0.032, rz: HALB, ry: -a }, 5);
  } else if (art === 'knochen') {
    farbe = '#d8d0b8';
    b.cyl(0.02, 0.02, 0.22, farbe, { y: 0.025, rz: HALB }, 5);
    for (const s of [-1, 1]) b.cyl(0.045, 0.03, 0.06, '#cfc7ad', { x: s * 0.13, y: 0.035, rz: s * HALB, rx: 0 }, 4);
  } else if (art === 'schaedel') {
    farbe = '#cfc6ac';
    b.ico(0.07, farbe, { y: 0.065, sx: 1.2, sy: 0.95 }).cone(0.045, 0.12, farbe, { x: 0.12, y: 0.04, rz: -HALB }, 4);
    b.box(0.13, 0.025, 0.07, '#bdb49a', { x: 0.07, y: 0.014 }).box(0.03, 0.03, 0.15, '#2a2622', { x: 0.07, y: 0.085, jitter: 0.02 });
  } else if (art === 'scherbe') {
    farbe = '#b5623d';
    const t = range(r, 0.8, 1.2), arc = range(r, 0.9, 1.3);
    const aussen = new THREE.CylinderGeometry(0.11 * t, 0.11 * t, 0.08, 5, 1, true, -arc / 2, arc);
    const innen = new THREE.CylinderGeometry(0.1 * t, 0.1 * t, 0.075, 5, 1, true, -arc / 2, arc);
    // Achse waagrecht (z), Bogen zeigt nach unten: die Scherbe liegt auf ihrer gewölbten Außenseite
    b.add(aussen, farbe, { rx: HALB }).add(innen, '#9a4f31', { rx: HALB, innen: true });
    aussen.dispose(); innen.dispose();
  } else if (art === 'pflaster') {
    farbe = '#8c8a84';
    const k = range(r, -0.02, 0.02);
    b.box(0.5, 0.07, 0.5, farbe, { y: 0.035, ry: range(r, -0.1, 0.1) }).box(0.46, 0.05, 0.46, '#9a978f', { y: 0.095, ry: range(r, -0.1, 0.1), x: k, z: k });
  } else {
    farbe = '#5f8f78';
    b.cyl(0.015, 0.015, 0.004, farbe, { y: 0.002 + 0.006, rx: range(r, -0.15, 0.15), rz: range(r, -0.15, 0.15) }, 8);
  }
  const geometrie = b.geometry();
  const p = geometrie.attributes.position;
  let radius = 0, minY = Infinity;
  for (let i = 0; i < p.count; i++) { radius = Math.max(radius, Math.hypot(p.getX(i), p.getZ(i))); minY = Math.min(minY, p.getY(i)); }
  geometrie.translate(0, -minY, 0);     // Fuß genau auf y = 0
  geometrie.computeBoundingSphere();
  return { geometrie, radius, farbe };
}
