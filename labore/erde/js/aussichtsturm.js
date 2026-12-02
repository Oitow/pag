import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../../engine/core/rng.js';

export const TURM_HOEHE = 280;
const DECK_RADIUS = 15;
const BEGEHBAR = 13.35;

export function createAussichtsturm({ radius, richtung, grund, blick, seed }) {
  const oben = new THREE.Vector3().fromArray(richtung).normalize();
  const nord = new THREE.Vector3().copy(blick).projectOnPlane(oben).normalize();
  const ost = new THREE.Vector3().crossVectors(oben, nord).normalize();
  const fuss = oben.clone().multiplyScalar(radius + grund);
  const deck = radius + grund + TURM_HOEHE;
  const ort = new THREE.Vector3();
  const zufall = mulberry32(seed);
  const objekt = new THREE.Group();
  objekt.name = 'Aussichtsturm';
  objekt.position.copy(fuss);
  objekt.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ost, oben, nord));

  const gruppen = {
    stein: { farbe: 0x8e8477, teile: [] },
    fugen: { farbe: 0x504843, teile: [] },
    beschlag: { farbe: 0x9a7045, teile: [] },
    feuer: { farbe: 0xffc478, emissive: 0xffa844, teile: [] },
  };
  function forme(art, geometrie, x, y, z, winkel = 0, ton = 1) {
    geometrie.rotateY(winkel).translate(x, y, z);
    const farben = new Float32Array(geometrie.attributes.position.count * 3);
    farben.fill(ton);
    geometrie.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    gruppen[art].teile.push(geometrie);
  }
  function rund(art, obenR, untenR, hoehe, y, ecken = 24) {
    forme(art, new THREE.CylinderGeometry(obenR, untenR, hoehe, ecken), 0, y, 0);
  }
  function quader(art, b, h, t, x, y, z, w = 0, ton = 1) {
    forme(art, new THREE.BoxGeometry(b, h, t), x, y, z, w, ton);
  }

  rund('stein', 14.5, 18, 30, -4, 8);
  rund('fugen', 15.5, 15.5, 3, 10, 8);
  rund('stein', 7.8, 13.3, 244, 132, 16);
  rund('stein', 14.1, 7.8, 21, 264.5, 24);
  rund('fugen', 15.3, 14, 3.5, 276, 32);
  rund('stein', DECK_RADIUS, DECK_RADIUS, 2.25, TURM_HOEHE - 1.125, 48);

  for (let i = 0; i < 16; i++) {
    const winkel = (i + 0.5) * Math.PI / 8;
    const sin = Math.sin(winkel), cos = Math.cos(winkel);
    for (let j = 0; j < 11; j++) {
      const y = 20 + j * 21;
      const r = 13.3 - (y - 10) * 5.5 / 244;
      quader('stein', 1.65, 20.8, 1.45, sin * r, y, cos * r, winkel, 0.72 + zufall() * 0.25);
      if (i % 2 === 0) quader('fugen', 0.42, 5.3, 0.18, sin * (r + 0.77), y + 3, cos * (r + 0.77), winkel);
    }
    quader('stein', 1.3, 2.25, 1.4, sin * 14, TURM_HOEHE + 1.125, cos * 14, winkel, 0.77 + zufall() * 0.22);
    quader('fugen', 4.1, 0.94, 0.72, sin * 13.98, TURM_HOEHE + 0.47, cos * 13.98, winkel);
    quader('beschlag', 4.15, 0.15, 0.87, sin * 13.98, TURM_HOEHE + 1, cos * 13.98, winkel);
    if (i % 4 === 2) {
      quader('beschlag', 0.62, 1.42, 0.62, sin * 14, TURM_HOEHE + 2.96, cos * 14, winkel);
      quader('feuer', 0.42, 0.62, 0.63, sin * 14, TURM_HOEHE + 2.95, cos * 14, winkel);
    }
  }
  for (const [y, r] of [[43, 13.2], [105, 11.9], [166, 10.6], [229, 9.15], [253, 8.6]]) {
    rund('fugen', r, r + 0.2, 1.7, y, 16);
    rund('beschlag', r + 0.06, r + 0.19, 0.25, y + 0.8, 16);
  }

  for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) {
    if (Math.hypot(x, z) > 6) continue;
    quader('stein', 1.86, 0.038, 1.86, x * 1.9, TURM_HOEHE - 0.008, z * 1.9, 0, 0.85 + zufall() * 0.15);
  }

  forme('beschlag', new THREE.RingGeometry(3.9, 4, 64).rotateX(-Math.PI / 2), 0, TURM_HOEHE + 0.012, 0);
  forme('fugen', new THREE.RingGeometry(9.55, 9.64, 64).rotateX(-Math.PI / 2), 0, TURM_HOEHE + 0.012, 0);
  for (let i = 0; i < 8; i++) {
    const w = i * Math.PI / 4;
    quader('beschlag', 0.09, 0.025, i % 2 ? 0.8 : 2.3, Math.sin(w) * 5.2, TURM_HOEHE + 0.02, Math.cos(w) * 5.2, w);
  }

  for (const { farbe, emissive = 0, teile } of Object.values(gruppen)) {
    const mesh = new THREE.Mesh(mergeGeometries(teile), new THREE.MeshStandardMaterial({
      color: farbe, emissive, emissiveIntensity: 0.85, roughness: 0.87, vertexColors: true,
    }));
    mesh.receiveShadow = true;
    objekt.add(mesh);
    teile.forEach(teil => teil.dispose());
  }

  function aufDeck(position, augenhoehe, vorher = position) {
    if (vorher.dot(oben) < deck + augenhoehe - 0.25) return null;
    ort.copy(position).addScaledVector(oben, -position.dot(oben));
    const abstand = ort.length();
    // Brüstung hält Gehende und springende Figuren auf der Plattform. Flug ist frei.
    if (abstand > BEGEHBAR) {
      if (abstand > DECK_RADIUS + 0.5) return null;
      position.addScaledVector(ort, BEGEHBAR / abstand - 1);
    }
    return deck / oben.dot(ort.copy(position).normalize()) - radius;
  }

  function spawn(augenhoehe, ziel) {
    return ziel.copy(fuss).addScaledVector(oben, TURM_HOEHE + augenhoehe).addScaledVector(nord, 10.5);
  }

  function dispose() {
    objekt.removeFromParent();
    for (const mesh of objekt.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  return { objekt, oben, blick: nord, aufDeck, spawn, dispose };
}
