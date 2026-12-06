// Statische Deko für die Musterhütte: zwei Pakete statt eines Meshes pro Gegenstand.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMeshBuilder, standardMaterial } from '../../engine/render/mesh-builder.js';
import { rng, hashSeed } from '../../engine/core/rng.js';
import { createFass, createKiste } from '../../engine/models/bau/vorrat.js';
import { createBank } from '../../engine/models/bau/markt.js';
import { createHeuhaufen, createHolzstapel } from '../../engine/models/bau/dorf-teile.js';

export function createHofDetails(seed, { grund = () => 0, pfad = true } = {}) {
  const r = rng(hashSeed('musterhof', seed)), nah = createMeshBuilder({ seed }), weg = createMeshBuilder({seed});
  const statisch = [], kurator = [];
  const stell = (factory, x, z, w = 0, s = 1, y = 0) => {
    const a = factory({ seed: Math.floor(r() * 0x7fffffff), variante: kurator.length % 2 });
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + grund(x, z), z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), w), new THREE.Vector3(s, s, s));
    statisch.push(a.geometrie.clone().applyMatrix4(m)); kurator.push(a.name);
    a.dispose();
  };
  // Lagergruppen statt gleichmäßig verteilter Requisiten. Der Weg zur Tür bleibt breit und frei.
  stell(createHolzstapel, 2.15, -0.65, Math.PI / 2, 0.90);
  stell(createBank, -2.05, 0.30, -Math.PI / 2, 0.78);
  stell(createHeuhaufen, 2.3, -1.85, 0.5, 0.53);
  stell(createKiste, -1.10, 1.95, 0.11, 0.64);
  stell(createKiste, -1.44, 2.33, -0.16, 0.46);
  stell(createKiste, -1.10, 1.95, -0.28, 0.39, 0.37);
  stell(createFass, 1.28, 2.03, -0.20, 0.76);
  stell(createFass, 1.79, 2.12, -0.22, 0.58);
  stell(createFass, 1.62, 2.61, 0.4, 0.45);
  // Breiter Steinsteg zur Türschwelle, weich unregelmäßiger Weg und Gras nur an den Rändern.
  const erde = ['#837b5c', '#9d8d68', '#8a8061', '#928468'];
  if (pfad) for (let j = 0; j < 6; j++) for (let k = -1; k <= 1; k++) {
    const z = 1.92 + j * 0.35 + (r() - 0.5) * 0.13, x = k * 0.35 + (r() - 0.5) * 0.15;
    const h = Math.max(0.04, 0.56 - 0.093 * j);
    weg.box(0.28 + r() * 0.095, h, 0.29 + r() * 0.09, erde[(j + k + 1) % erde.length],
      { x, y: grund(x, z) + h / 2 - 0.025, z, ry: (r() - 0.5) * 0.42 });
  }
  const blatt = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([
    -0.04,0,0, 0.04,0,0, 0.035,0.22,0.026, 0.04,0,0, -0.04,0,0, 0.035,0.22,0.026,
  ], 3));
  const gruen = ['#6b7550', '#7d7848', '#536941', '#6d824d'];
  for (let i = 0; i < 80; i++) {
    const x = (0.76 + 2.7 * r()) * (i % 2 ? -1 : 1), z = 0.30 + 4.12 * r();
    if (Math.abs(x) < 1.63 && z < 1.66) continue;
    const alpha = r() * Math.PI, f = gruen[i % 4], h = 0.46 + r() * 0.74;
    nah.add(blatt, f, { x, y: grund(x, z) - 0.025, z, ry: alpha, sy: h })
       .add(blatt, f, { x: x + 0.027, y: grund(x, z) - 0.025, z: z - 0.025, ry: alpha + 1.4, sy: h * 0.74, sx: 0.9 });
    if (i % 4 === 0) nah.ico(0.075 + r() * 0.035, '#8a8973', { x: x + 0.1, y: grund(x, z) + 0.018, z, sy: 0.52, ry: alpha });
  }
  blatt.dispose();
  if (!weg.leer) statisch.push(weg.geometry());
  const g = mergeGeometries(statisch), g2 = nah.geometry();
  for (const geo of statisch) geo.dispose();
  g.computeBoundingSphere();
  const material = standardMaterial();
  const props = new THREE.Mesh(g, material), klein = new THREE.Mesh(g2, material);
  props.castShadow = true; props.receiveShadow = klein.receiveShadow = true;
  return { props, klein, anzahl: kurator.length, dreiecke: (g.attributes.position.count + g2.attributes.position.count) / 3,
    dispose() { g.dispose(); g2.dispose(); } };
}
