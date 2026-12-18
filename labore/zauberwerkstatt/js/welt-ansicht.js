// Bild der Ersatz-Simulation: Geländegitter (Boden + Sand + Eis) mit Farben je Zustand, Wasserfläche, Flammen als additive Punkte.
// PS2-Stil: grobe Formen, Farbe pro Eckpunkt, kein teurer Shader.
import * as THREE from 'three';
import { hash2 } from '../../../engine/core/rng.js';

function flammenTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 20, 0, 16, 18, 15);
  g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.35, 'rgba(255,140,40,.8)'); g.addColorStop(1, 'rgba(255,60,0,0)');
  x.fillStyle = g; x.beginPath(); x.ellipse(16, 18, 10, 14, 0, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
}

export function createWeltAnsicht(sim, { maxFlammen = 360 } = {}) {
  const { nx, nz, zelle, x0, z0 } = sim, n = nx * nz;
  const gruppe = new THREE.Group();
  const index = [];
  for (let iz = 0; iz < nz - 1; iz++) for (let ix = 0; ix < nx - 1; ix++) {
    const a = iz * nx + ix, b = a + 1, c = a + nx, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  const gitter = () => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = x0 + ((i % nx) + 0.5) * zelle; p[i * 3 + 2] = z0 + (Math.floor(i / nx) + 0.5) * zelle; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setIndex(index);
    return g;
  };
  const gelGeo = gitter(), wasGeo = gitter();
  const gelaende = new THREE.Mesh(gelGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const wasser = new THREE.Mesh(wasGeo, new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.8, shininess: 60, specular: 0x8ab4d0, depthWrite: false }));
  wasser.renderOrder = -1;            // vor allen Effekten zeichnen, sonst legt sich das Wasser über Dampf und Ringe
  // Umland, damit der Rand der Simulation nicht in der Luft hängt
  const aussen = new THREE.Shape([new THREE.Vector2(-110, -110), new THREE.Vector2(110, -110), new THREE.Vector2(110, 110), new THREE.Vector2(-110, 110)]);
  const hb = nx * zelle / 2 - zelle * 0.6, hz = nz * zelle / 2 - zelle * 0.6;
  aussen.holes.push(new THREE.Path([new THREE.Vector2(-hb, -hz), new THREE.Vector2(-hb, hz), new THREE.Vector2(hb, hz), new THREE.Vector2(hb, -hz)]));
  const umland = new THREE.Mesh(new THREE.ShapeGeometry(aussen).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x55703a, side: THREE.DoubleSide }));
  umland.position.y = -0.02;
  gruppe.add(umland, gelaende, wasser);

  // Grundfarben je Zelle (leichtes Rauschen = Grasflecken)
  // Farben in sRGB angeben, als lineare Werte rechnen (Vertexfarben sind linear)
  const lin = (hex) => new THREE.Color(hex);
  const GRAS = lin(0x58783a), HEU = lin(0x8a8a44), SAND = lin(0xc8a874), EIS = lin(0xd8f0ff), EIS2 = lin(0xa8d4ee), WFLACH = lin(0x4a8aa8), WTIEF = lin(0x1c4a6a);
  const gras = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const h = hash2(i % nx, Math.floor(i / nx), 7);
    c.copy(GRAS).lerp(HEU, sim.K[i] * 0.6 + h * 0.15).multiplyScalar(0.9 + h * 0.2);
    gras[i * 3] = c.r; gras[i * 3 + 1] = c.g; gras[i * 3 + 2] = c.b;
  }
  const flammen = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: flammenTextur(), size: 1.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true }));
  const fp = new Float32Array(maxFlammen * 3), fc = new Float32Array(maxFlammen * 3);
  flammen.geometry.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  flammen.geometry.setAttribute('color', new THREE.BufferAttribute(fc, 3));
  flammen.frustumCulled = false; flammen.userData.psx = false;
  gruppe.add(flammen);

  let letzter = -1, normalTakt = 0;
  function update(dt, zeit) {
    const P = gelGeo.attributes.position.array, C = gelGeo.attributes.color.array, WP = wasGeo.attributes.position.array, WC = wasGeo.attributes.color.array;
    if (sim.stand !== letzter) {
      letzter = sim.stand;
      for (let i = 0; i < n; i++) {
        const f = sim.B[i] + sim.S[i] + sim.E[i], w = sim.W[i], j = i * 3;
        P[j + 1] = f;
        let r = gras[j], g = gras[j + 1], b = gras[j + 2];
        const s = Math.min(1, sim.S[i] / 0.08);                         // Sand
        r += (SAND.r - r) * s; g += (SAND.g - g) * s; b += (SAND.b - b) * s;
        const nass = sim.N[i] * 0.4; r *= 1 - nass; g *= 1 - nass * 0.8; b *= 1 - nass * 0.5;
        const v = sim.V[i] * 0.85; r *= 1 - v; g *= 1 - v; b *= 1 - v * 0.9;   // verkohlt
        if (sim.E[i] > 0.02) { c.copy(EIS2).lerp(EIS, hash2(i, 3, 1)); r = c.r; g = c.g; b = c.b; }
        C[j] = r; C[j + 1] = g; C[j + 2] = b;
        const sichtbar = w > 0.006;
        WP[j + 1] = sichtbar ? f + w : f - 0.08;
        const t = Math.min(1, w / 0.8);
        c.copy(WFLACH).lerp(WTIEF, t); WC[j] = c.r; WC[j + 1] = c.g; WC[j + 2] = c.b;
      }
      gelGeo.attributes.position.needsUpdate = gelGeo.attributes.color.needsUpdate = true;
      wasGeo.attributes.position.needsUpdate = wasGeo.attributes.color.needsUpdate = true;
      if ((normalTakt -= dt) <= 0) { normalTakt = 0.15; wasGeo.computeVertexNormals(); }   // Gelände: flache Flächen, keine Normalen nötig
    }
    // Flammen: brennende Zellen (jede zweite bei vielen), flackernd
    let k = 0;
    for (let i = 0; i < n && k < maxFlammen; i++) {
      if (sim.F[i] <= 0) continue;
      const h = hash2(i, 11, 2), fl = 0.6 + 0.4 * Math.sin(zeit * (9 + h * 6) + h * 40);
      fp[k * 3] = sim.mitteX(i) + (h - 0.5) * 0.3; fp[k * 3 + 1] = sim.B[i] + sim.S[i] + 0.3 + fl * 0.25; fp[k * 3 + 2] = sim.mitteZ(i);
      const st = Math.min(1, sim.F[i] / 1.5) * fl;
      fc[k * 3] = st; fc[k * 3 + 1] = st * 0.75; fc[k * 3 + 2] = st * 0.5;
      k++;
    }
    flammen.geometry.setDrawRange(0, k);
    flammen.geometry.attributes.position.needsUpdate = flammen.geometry.attributes.color.needsUpdate = true;
    return k;
  }
  update(0, 0);
  wasGeo.computeVertexNormals();
  return {
    gruppe, gelaende, wasser, update,
    dispose() { gruppe.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); gruppe.removeFromParent(); },
  };
}
