import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../../engine/core/rng.js';

import { turmstein } from './turmstein.js';
import { stoffe } from './bildsprache.js';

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

  const karte = turmstein(seed);
  const gruppen = {
    stein: { farbe: 0xaaa597, teile: [] },
    fugen: { farbe: 0x535556, teile: [] },
    beschlag: { farbe: stoffe.messing, teile: [] },
    feuer: { farbe: 0xffc478, emissive: 0xffa844, teile: [] },
  };
  function forme(art, geometrie, x, y, z, winkel = 0, ton = 1) {
    if (art === 'stein' || art === 'fugen') {
      const uv = geometrie.attributes.uv, p = geometrie.parameters;
      if (geometrie.type === 'CylinderGeometry') {
        // Mantel in Metern, waagerechte Deckfläche ohne verzerrten Radialverlauf.
        const { position, normal } = geometrie.attributes;
        for (let i=0; i<uv.count; i++) {
          if (Math.abs(normal.getY(i))>.95) uv.setXY(i,position.getX(i)/4,position.getZ(i)/4);
          else uv.setXY(i,uv.getX(i)*Math.round(Math.PI*(p.radiusTop+p.radiusBottom)/4),uv.getY(i)*p.height/4);
        }
      } else if (geometrie.type === 'BoxGeometry') {
        const { normal } = geometrie.attributes;
        const u = zufall(), v = Math.round(zufall()*8)/8;
        for (let i=0; i<uv.count; i++) {
          const b = normal.getX(i) ? p.depth : p.width;
          const h = normal.getY(i) ? p.depth : p.height;
          uv.setXY(i,u+uv.getX(i)*b/4,v+uv.getY(i)*h/4);
        }
      }
    }
    geometrie.rotateY(winkel).translate(x, y, z);
    const farben = new Float32Array(geometrie.attributes.position.count * 3);
    const pos = geometrie.attributes.position;
    for (let i=0; i<pos.count; i++) {
      const h = pos.getY(i) - TURM_HOEHE;
      const schatten = h >= 0 && h < .05 ? 1-.44*THREE.MathUtils.smoothstep(Math.hypot(pos.getX(i),pos.getZ(i)),11,14) : 1;
      farben.fill(ton*schatten,i*3,i*3+3);
    }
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
    // Pfeiler mit Sockel, heller Abdeckung und eingelassener Messingraute.
    const teil = (art,b,h,t,r,y,ton) => quader(art,b,h,t,sin*r,TURM_HOEHE+y,cos*r,winkel,ton);
    teil('stein',1.18,2.1,1.26,14,1.05,.82+zufall()*.17);
    teil('fugen',1.44,.27,1.52,14,.135);
    teil('fugen',1.38,.13,1.46,14,2.08);
    teil('stein',1.54,.19,1.62,14,2.23,1.17);
    teil('beschlag',1.28,.052,1.36,14,1.99);
    teil('fugen',.54,1.16,.045,13.35,1.27);
    forme('beschlag',new THREE.TorusGeometry(.205,.032,4,4),sin*13.31,TURM_HOEHE+1.34,cos*13.31,winkel);
    teil('beschlag',.048,.48,.055,13.31,.91);
    teil('beschlag',.08,.08,.055,13.31,1.34);
    quader('stein', 4.45, 0.94, 0.72, sin * 13.98, TURM_HOEHE + 0.47, cos * 13.98, winkel);
    teil('beschlag',4.41,.055,.82,13.98,.89);
    quader('fugen', 4.45, 0.15, 0.87, sin * 13.98, TURM_HOEHE + 1, cos * 13.98, winkel);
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
    // Nur die Oberseite der bündig eingelassenen Platten ist sichtbar.
    const platte = new THREE.PlaneGeometry(1.87,1.87).rotateX(-Math.PI/2);
    const uv = platte.attributes.uv, u = zufall(), v = zufall();
    for(let i=0;i<uv.count;i++) uv.setXY(i,u+uv.getX(i)*.45,v+uv.getY(i)*.45);
    forme('stein',platte,x*1.9,TURM_HOEHE+.011,z*1.9,0,.8+zufall()*.24);
  }

  forme('beschlag', new THREE.RingGeometry(3.9, 4, 64).rotateX(-Math.PI / 2), 0, TURM_HOEHE + 0.012, 0);
  forme('fugen', new THREE.RingGeometry(9.55, 9.64, 64).rotateX(-Math.PI / 2), 0, TURM_HOEHE + 0.012, 0);
  for (let i = 0; i < 8; i++) {
    const w = i * Math.PI / 4;
    quader('beschlag', 0.09, 0.025, i % 2 ? 0.8 : 2.3, Math.sin(w) * 5.2, TURM_HOEHE + 0.02, Math.cos(w) * 5.2, w);
  }

  for (const [art,{ farbe, emissive = 0, teile }] of Object.entries(gruppen)) {
    const mesh = new THREE.Mesh(mergeGeometries(teile), new THREE.MeshStandardMaterial({
      map: art === 'stein' || art === 'fugen' ? karte : null,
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
    karte.dispose();
    for (const mesh of objekt.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  return { objekt, oben, blick: nord, aufDeck, spawn, dispose };
}
