// Schwebende Felsbrocken über den Schwebeland-Regionen (instanziert, zwei Dichtestufen um die Kamera).
// Erweiterung nach erweiterungen.js-Vertrag; liest welt.regionen (null → nichts tun, nur ?regionen=1).
// Nah (Zellen 400 m, bis 3,5 km): Brocken 20–80 m breit, 80–400 m über Boden, manche größere Inseln mit Grasmütze und Bäumchen.
// Fern (Zellen 3 km, bis 50 km): wenige große Brocken als Silhouette. Platzierung deterministisch (hash3 je Zelle, Seed).
// Instanzen relativ zu einem Mittelpunkt C (float32-sicher), der Mesh-Ursprung sitzt absolut in welt.anker. Gesamt 4 Draw-Calls.
// Testschalter (nur Bildprüfung): ?wunderblick=brocken setzt die Kamera einmal in ein Schwebeland.
import * as THREE from 'three';
import { hash3, hashSeed } from '../../../../engine/core/rng.js';
import { createNoise3D } from '../../../../engine/core/noise.js';
import { REGION_TYPEN } from '../regionen/regionen.js';

const SCHWEBE = REGION_TYPEN.indexOf('schwebeland');
export const STUFEN = [
  { zelle: 400, radius: 3500, dicht: 0.42, breit: [20, 80], hoch: [80, 400] },       // nah
  { zelle: 3000, radius: 50000, dicht: 0.5, breit: [90, 220], hoch: [150, 500], ab: 3200 },  // fern: wenige, große
];

/** Brocken einer Stufe um die Kamera cam (absolut, [x,y,z]): → [{ x,y,z, dir, breit, hoch, insel, yaw, ph }]. regionW(dir, aus) → Gewicht Schwebeland 0…1. */
export function planeBrocken(stufe, cam, R, seed, regionW, bodenHoehe) {
  const aus = [], S = stufe.zelle, n = Math.ceil(stufe.radius / S);
  const cx = Math.floor(cam[0] / S), cy = Math.floor(cam[1] / S), cz = Math.floor(cam[2] / S);
  for (let dx = -n; dx <= n; dx++) for (let dy = -n; dy <= n; dy++) for (let dz = -n; dz <= n; dz++) {
    const ix = cx + dx, iy = cy + dy, iz = cz + dz, s = seed + (stufe.zelle | 0);
    const px = (ix + hash3(ix, iy, iz, s + 1)) * S, py = (iy + hash3(ix, iy, iz, s + 2)) * S, pz = (iz + hash3(ix, iy, iz, s + 3)) * S;
    const l = Math.hypot(px, py, pz);
    if (Math.abs(l - R) > S * 1.2) continue;                                 // nur Zellen an der Planetenoberfläche
    const d = Math.hypot(px - cam[0], py - cam[1], pz - cam[2]);
    if (d > stufe.radius || d < (stufe.ab ?? 0)) continue;
    if (hash3(ix, iy, iz, s + 4) > stufe.dicht) continue;
    const dir = [px / l, py / l, pz / l], w = regionW(dir);
    if (hash3(ix, iy, iz, s + 5) > w * 1.4 - 0.2) continue;                  // weiche Ränder: außen seltener
    const h = hash3(ix, iy, iz, s + 6), insel = stufe.ab ? false : hash3(ix, iy, iz, s + 7) < 0.22;
    const breit = stufe.breit[0] + (stufe.breit[1] - stufe.breit[0]) * h * h * (insel ? 1.3 : 1);
    const hoch = stufe.hoch[0] + (stufe.hoch[1] - stufe.hoch[0]) * hash3(ix, iy, iz, s + 8);
    const boden = bodenHoehe(dir), r = R + Math.max(0, boden) + hoch;
    aus.push({ x: dir[0] * r, y: dir[1] * r, z: dir[2] * r, dir, breit: insel ? Math.max(breit, 70) : breit, hoch, insel, yaw: hash3(ix, iy, iz, s + 9) * 6.283, ph: hash3(ix, iy, iz, s + 10) * 6.283, var: hash3(ix, iy, iz, s + 11) < 0.5 ? 0 : 1 });
  }
  return aus;
}

function felsGeo(noise, variante) {
  const g = new THREE.IcosahedronGeometry(1, 2).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3);
  const oben = new THREE.Color(0xb3a993), unten = new THREE.Color(0x857a6a), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.22 * noise(x * 2 + variante * 9, y * 2, z * 2) + 0.08 * noise(x * 6, y * 6 + variante, z * 6);
    const py = y > 0 ? y * 0.38 * k : -(Math.pow(-y, 1.4) * (1.8 + 0.5 * noise(x * 3, 5, z * 3 + variante))) * k;   // oben flach, unten zerklüftete Spitze
    const sp = y < 0 ? 1 + y * 0.45 : 1;                                                                         // nach unten schmaler
    p.setXYZ(i, x * k * sp, py, z * k * sp);
    tmp.copy(unten).lerp(oben, THREE.MathUtils.clamp((y + 0.6) * 1.1, 0, 1)); c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
function farbGeo(g, hex, dunkel) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(hex), b = new THREE.Color(dunkel);
  for (let i = 0; i < p.count; i++) { const t = THREE.MathUtils.clamp(p.getY(i) * 0.5 + 0.5, 0, 1), col = b.clone().lerp(a, t); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

export function createSchwebebrocken(welt) {
  const leer = { name: 'schwebebrocken', update() {}, dispose() {} };
  const reg = welt.regionen;
  if (!reg?.am || !reg.zellen?.some((z) => z.typ === 'schwebeland')) return leer;
  const { anker, R, cam, seed } = welt;
  const P = new URLSearchParams(globalThis.location?.search || '');
  const noise = createNoise3D(hashSeed('brocken', seed));
  const MAX = 420, MAXINSEL = 60, MAXBAUM = 240;
  const felsMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x1c1a16 });   // Unterseiten im Gegenlicht nicht schwarz
  const gruenMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const geos = [felsGeo(noise, 0), felsGeo(noise, 1)];
  const kappeG = farbGeo(new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), 0x6aa840, 0x3f7030); kappeG.scale(1, 0.26, 1); kappeG.computeVertexNormals();
  const baumG = farbGeo(new THREE.ConeGeometry(1, 3.2, 5, 1).toNonIndexed(), 0x3f8a3a, 0x1f4d24); baumG.translate(0, 1.6, 0);
  geos.push(kappeG, baumG);
  const meshes = [
    new THREE.InstancedMesh(geos[0], felsMat, MAX), new THREE.InstancedMesh(geos[1], felsMat, MAX),
    new THREE.InstancedMesh(kappeG, gruenMat, MAXINSEL), new THREE.InstancedMesh(baumG, gruenMat, MAXBAUM),
  ];
  for (const m of meshes) { m.count = 0; m.frustumCulled = false; anker.add(m); }
  const [fa, fb, ka, ba] = meshes;

  const aus = { id: 0, typ: '', w: new Float32Array(8), kern: 0 };
  const regionW = (d) => { reg.am(d[0], d[1], d[2], aus); return aus.w[SCHWEBE]; };
  let liste = [], nahL = [], fernL = [], mitteNah = null, mitteFern = null, zeit = 0, schritt = P.get('wunderblick') === 'brocken' ? 0 : 2;
  const C = new THREE.Vector3(), A = [0, 0, 0], M = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3(), up = new THREE.Vector3(), tp = new THREE.Vector3(), v3 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

  function neuBauen(nah, fern) {
    A[0] = cam.x; A[1] = cam.y; A[2] = cam.z;
    const hoehe = (d) => welt.bodenHoehe(up.set(d[0], d[1], d[2]));
    if (nah) { mitteNah = cam.clone(); nahL = planeBrocken(STUFEN[0], A, R, seed, regionW, hoehe); }
    if (fern) { mitteFern = cam.clone(); fernL = planeBrocken(STUFEN[1], A, R, seed, regionW, hoehe); }
    liste = nahL.concat(fernL);
    C.copy(cam); for (const m of meshes) m.position.copy(C);
  }

  function schreibe() {
    let na = 0, nb = 0, nk = 0, nbm = 0;
    for (const b of liste) {
      up.set(b.dir[0], b.dir[1], b.dir[2]);
      const t = zeit * 0.25 + b.ph, schweb = Math.sin(t) * 2.5;       // Auf und Ab, wenige Meter
      pos.set(b.x, b.y, b.z).addScaledVector(up, schweb).sub(C);
      q.setFromUnitVectors(Y, up); qy.setFromAxisAngle(Y, b.yaw); q.multiply(qy);
      const r = b.breit / 2;
      s.set(r, r, r); M.compose(pos, q, s);
      if (b.var === 0 && na < MAX) fa.setMatrixAt(na++, M); else if (b.var === 1 && nb < MAX) fb.setMatrixAt(nb++, M);
      if (b.insel && nk < MAXINSEL) {
        const top = r * 0.3;
        pos.addScaledVector(up, top * 0.8); s.set(r * 0.96, r, r * 0.96); M.compose(pos, q, s); ka.setMatrixAt(nk++, M);
        for (let i = 0; i < 3 && nbm < MAXBAUM; i++) {
          const a = b.yaw * 3 + i * 2.1, d = r * 0.45 * (0.4 + 0.3 * i), bh = 5 + 2.5 * i;
          tp.copy(pos).add(v3.set(Math.cos(a) * d, r * 0.26, Math.sin(a) * d).applyQuaternion(q));
          s.set(bh * 0.5, bh * 0.5, bh * 0.5); M.compose(tp, q, s); ba.setMatrixAt(nbm++, M);
        }
      }
    }
    fa.count = na; fb.count = nb; ka.count = nk; ba.count = nbm;
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  }

  return {
    name: 'schwebebrocken',
    update(dt) {
      zeit += dt;
      if (schritt === 0) {          // Bildprüfung: ins nächste Schwebeland-Zentrum stellen
        const z = reg.zellen.find((c) => c.typ === 'schwebeland');
        up.set(z.mitte[0], z.mitte[1], z.mitte[2]).normalize();
        cam.copy(up).multiplyScalar(R + Math.max(0, welt.bodenHoehe(up)) + +(P.get('ueber') || 1.8));
        schritt = 2; mitteNah = null;
      }
      const nahNeu = !mitteNah || mitteNah.distanceTo(cam) > 200, fernNeu = !mitteFern || mitteFern.distanceTo(cam) > 2500;
      if (nahNeu || fernNeu) neuBauen(nahNeu, fernNeu);
      if (liste.length || fa.count + fb.count) schreibe();
    },
    dispose() {
      for (const m of meshes) { anker.remove(m); m.dispose(); }
      for (const g of geos) g.dispose();
      felsMat.dispose(); gruenMat.dispose();
    },
  };
}
