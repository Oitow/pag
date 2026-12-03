import * as THREE from 'three';
import { rng } from '../../engine/core/rng.js';

const hoehe = (x, z) => 0.8 * Math.sin(x * 0.07 + z * 0.04) + 1.4 * Math.cos(z * 0.037)
  + 0.56 * Math.cos(x * 0.13 - z * 0.041);
const pfad = (z) => 8 * Math.sin(-z * 0.033) + 0.085 * z;

export function createTal(scene) {
  const zufall = rng(7319);
  const geos = [], mats = [], instanzen = [];
  const geo = (g) => (geos.push(g), g);
  const mat = (m) => (mats.push(m), m);
  const matte = mat(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const neutral = mat(new THREE.MeshLambertMaterial({ flatShading: true }));
  const tal = new THREE.Group();
  scene.add(tal);

  const erde = geo(new THREE.PlaneGeometry(580, 680, 125, 145).rotateX(-Math.PI / 2).translate(0, 0, -205));
  const vs = erde.attributes.position;
  const braun = new THREE.Color(0x887565), gras = new THREE.Color(0x53674a), c = new THREE.Color();
  const farben = [];
  for (let i = 0; i < vs.count; i++) {
    const x = vs.getX(i), z = vs.getZ(i);
    vs.setY(i, hoehe(x, z));
    const anPfad = Math.max(0, 1 - Math.abs(x - pfad(z)) / (4.8 + zufall() * 1.7));
    c.copy(gras).lerp(braun, anPfad).multiplyScalar(0.7 + 0.47 * zufall());
    farben.push(c.r, c.g, c.b);
  }
  erde.setAttribute('color', new THREE.Float32BufferAttribute(farben, 3));
  erde.computeVertexNormals();
  tal.add(new THREE.Mesh(erde, matte));

  const stamm = geo(new THREE.CylinderGeometry(0.26, 0.62, 1, 7).translate(0, 0.5, 0));
  const krone = geo(new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0));
  const fels = geo(new THREE.IcosahedronGeometry(1, 0));
  const berg = geo(new THREE.ConeGeometry(1, 1, 7, 1).translate(0, 0.5, 0));
  const N = 350;
  const batch = (g, n) => {
    const m = new THREE.InstancedMesh(g, neutral, n);
    instanzen.push(m);
    tal.add(m);
    return m;
  };
  const staemme = batch(stamm, N), kronen = batch(krone, N * 3);
  const steine = batch(fels, 130), berge = batch(berg, 38);
  const d = new THREE.Object3D();
  function setze(m, i, x, y, z, sx, sy, sz, winkel, farb, faktor = 1, neigung = 0) {
    d.position.set(x, y, z);
    d.scale.set(sx, sy, sz);
    d.rotation.set(neigung, winkel, 0);
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
    m.setColorAt(i, c.setHex(farb).multiplyScalar(faktor));
  }

  for (let i = 0; i < N; i++) {
    const z = 2 - zufall() ** 1.8 * 320;
    const seite = i % 2 ? -1 : 1;
    const x = pfad(z) + seite * (9 + zufall() ** 1.7 * 195 + 14 * Math.exp(-((z + 35) ** 2) / 650));
    const h = 6.5 + zufall() ** 1.4 * 17;
    const y = hoehe(x, z) - 0.25, a = zufall() * Math.PI * 2;
    const farb = [0x385540, 0x4e6247, 0x34554e][i % 3];
    setze(staemme, i, x, y, z, h * 0.103, h * 0.89, h * 0.103, a, 0x70543e);
    for (let j = 0; j < 3; j++) {
      const r = h * (0.25 - j * 0.048);
      setze(kronen, i * 3 + j, x + Math.sin(a) * j * 0.23, y + h * (0.31 + j * 0.185),
        z + Math.cos(a) * j * 0.21, r, h * (0.49 - 0.047 * j), r * 0.9, a + j * 0.7, farb, 0.79 + zufall() * 0.33, Math.sin(a) * 0.06);
    }
  }

  for (let i = 0; i < 130; i++) {
    const z = 8 - zufall() ** 1.75 * 185;
    const x = pfad(z) + (i % 2 ? -1 : 1) * (4 + zufall() ** 2 * 60);
    const s = 0.2 + zufall() ** 3 * 3.2;
    setze(steine, i, x, hoehe(x, z), z, s * 1.2, s * 0.62, s * 0.85, zufall() * 6.3, 0x777e79, 0.7 + zufall() * 0.46, zufall() * 0.5);
  }
  for (let i = 0; i < 38; i++) {
    const reihe = Math.floor(i / 10), x = (i % 10 - 4.5) * (43 + 22 * reihe) + (zufall() - 0.5) * 30;
    const z = -177 - reihe * 126 - zufall() * 66;
    const h = 30 + zufall() * 43 + reihe * 29 + Math.abs(x) * 0.16;
    setze(berge, i, x, -11, z, 50 + zufall() * 70, h, 35 + zufall() * 45, zufall() * 6.3,
      [0x3e564a, 0x4d635b, 0x5c6e70, 0x67747b][reihe], 0.81 + zufall() * 0.3, (zufall() - 0.5) * 0.33);
  }
  return {
    dispose() {
      scene.remove(tal);
      instanzen.forEach((m) => m.dispose());
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
