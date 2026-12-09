/**
 * @modul    riesenknochen
 * @zweck    Überreste eines urzeitlichen Riesen als Low-Poly-Asset: halb versunkener Schädel, Wirbelsäule, hohe Rippenbögen (einige gebrochen), unten erdig
 * @api      createRiesenknochen({ seed = 1, groesse = 1 }) -> asset { geometrie, kollision, dreiecke, masse, dispose }
 * @beispiel
 *   import { createRiesenknochen } from '../../engine/models/natur/riesenknochen.js';
 *   const k = createRiesenknochen({ seed: 5 });   // ca. 10 m lang, Rippen bis ~5 m hoch, Fuß bei y = 0
 * @tags     natur, knochen, skelett, riese, uralt, fundort, asset, lowpoly
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { createMeshBuilder, tMatrix } from '../../render/mesh-builder.js';
import { rng, hashSeed, range, int, chance } from '../../core/rng.js';
import { kreis, asset } from '../bau/bau-basis.js';

const ELFENBEIN = new THREE.Color('#d9d2bd'), GRAU = new THREE.Color('#a39e90'), ERDE = new THREE.Color('#5f4d37');
const DUNKEL = '#2a2622', ZAHN = '#e8e1c8', Y = new THREE.Vector3(0, 1, 0);

export function createRiesenknochen({ seed = 1, groesse = 1 } = {}) {
  const r = rng(hashSeed('riesenknochen', seed)), G = groesse;
  const b = createMeshBuilder({ seed: hashSeed('riesenknochen-b', seed), jitter: 0.05 });
  const kollision = [], mS = new THREE.Matrix4().makeScale(G, G, G);
  // Knochenfarbe: Elfenbein bis grau, unterhalb ~0.8 m zunehmend erdig
  const farbe = (y, mix) => ELFENBEIN.clone().lerp(GRAU, mix).lerp(ERDE, Math.min(0.85, Math.max(0, (0.85 - y) / 0.95)));
  const teil = (geo, col, t = {}, jitter) => { geo.applyMatrix4(mS.clone().multiply(tMatrix(t))); b.add(geo, col, { jitter }); geo.dispose(); };
  const stab = (a, c, ra, rc, col, seg = 4) => {       // offener Stab von Punkt a nach c (Radius ra → rc)
    const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length();
    const m = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2),
      new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), new THREE.Vector3(1, 1, 1));
    const g = new THREE.CylinderGeometry(rc, ra, len, seg, 1, true).applyMatrix4(m);
    g.applyMatrix4(mS); b.add(g, col); g.dispose();
  };
  const mix = () => r();

  // Wirbelsäule: Wirbel werden nach hinten (−x) kleiner
  const n = int(r, 8, 12), wirbel = [];
  let x = -1.8;
  const ph = r() * 6;
  for (let i = 0; i < n; i++) {
    const s = 0.6 - 0.38 * i / (n - 1), l = s * 0.9, y = 0.55 + 0.22 * Math.sin(i * 0.5 + ph), z = 0.5 * Math.sin(i * 0.33 + ph);
    x -= l / 2;
    const c = farbe(y, mix());
    teil(new THREE.CylinderGeometry(s * 0.8, s, l, 6), c, { x, y, z, rz: Math.PI / 2 });
    teil(new THREE.ConeGeometry(s * 0.35, s * 1.7, 4), farbe(y + s, 0.3), { x, y: y + s * 1.25, z });
    teil(new THREE.BoxGeometry(l * 0.5, s * 0.2, s * 2.5), c, { x, y: y + s * 0.3, z });
    wirbel.push({ x, y, z, s, l });
    if (i % 2 === 0) kollision.push({ ...kreis(x * G, z * G, Math.max(0.45, s * G), 1.2 * G), r: Math.max(0.45, s * G) });
    x -= l / 2 + 0.1;
  }

  // Rippenpaare: Bögen bis ~5 m, Spitzen kippen nach innen; manche gebrochen oder ganz weg
  const paare = Math.min(n - 1, int(r, 6, 10)), SEG = 6, TMAX = Math.PI * 0.62;
  for (let k = 0; k < paare; k++) {
    const w = wirbel[k + 1], f = 0.55 + 0.45 * Math.sin(Math.PI * (k + 0.8) / (paare + 0.8)) ** 0.7;
    const W = 2.7 * f, Hh = 3.2 * f, lean = range(r, -0.5, 0.5), rad = 0.2 * f + 0.06;
    for (const seite of [-1, 1]) {
      if (chance(r, 0.1)) continue;
      const segs = chance(r, 0.3) ? Math.max(2, Math.floor(SEG * range(r, 0.3, 0.8))) : SEG, m = range(r, 0, 1);
      let prev = null;
      for (let j = 0; j <= segs; j++) {
        const t = TMAX * j / SEG, p = [w.x + lean * t / TMAX, w.y + 0.1 + Hh * (1 - Math.cos(t)), w.z + seite * W * Math.sin(t)];
        if (prev) stab(prev.p, p, prev.rad, rad * (1 - 0.65 * j / SEG), farbe((p[1] + prev.p[1]) / 2, m));
        prev = { p, rad: rad * (1 - 0.65 * j / SEG) };
      }
    }
  }
  // zwei herabgefallene Rippenstücke am Boden
  for (let k = 0; k < 2; k++) {
    const a = r() * 6, px = range(r, -6, -1), pz = (r() < 0.5 ? -1 : 1) * range(r, 2.5, 3.8);
    stab([px, 0.2, pz], [px + Math.cos(a) * 1.3, 0.25, pz + Math.sin(a) * 1.3], 0.2, 0.13, farbe(0.15, 0.6));
  }

  // Schädel (Ursprung = Schädelmitte, Schnauze nach +x, Kiefer leicht offen, halb im Boden)
  const sk = (geo, col, t, jit) => teil(geo, col, t, jit);
  const kc = farbe(1.2, 0.2), kd = farbe(0.5, 0.35);
  sk(new THREE.SphereGeometry(1, 7, 5), kc, { y: 1.15, sx: 1.35, sy: 0.95 });
  sk(new THREE.SphereGeometry(1, 6, 4), kc, { x: 1.9, y: 0.95, sx: 1.3, sy: 0.5, sz: 0.6 });
  sk(new THREE.BoxGeometry(0.55, 0.2, 1.7), kc, { x: 0.8, y: 1.7, rz: -0.12 });
  for (const s of [-1, 1]) {
    sk(new THREE.SphereGeometry(0.3, 5, 3), DUNKEL, { x: 0.75, y: 1.3, z: s * 0.82, sz: 0.6, sy: 1.1 }, 0.02);
    sk(new THREE.SphereGeometry(0.12, 4, 3), DUNKEL, { x: 3.0, y: 1.05, z: s * 0.2, sx: 0.8 }, 0.02);
    sk(new THREE.BoxGeometry(2.4, 0.28, 0.3), kd, { x: 1.1, y: 0.2, z: s * 0.5, rz: -0.1 });
    sk(new THREE.ConeGeometry(0.14, 1.5, 5), farbe(1.6, 0.1), { x: -0.5, y: 2.3, z: s * 0.75, rz: s * -0.5, rx: s * 0.2 });
    for (let i = 0; i < 5; i++) {
      sk(new THREE.ConeGeometry(0.075, 0.3, 4), ZAHN, { x: 1.2 + i * 0.4, y: 0.62, z: s * 0.4, rz: Math.PI });
      sk(new THREE.ConeGeometry(0.07, 0.25, 4), ZAHN, { x: 1.3 + i * 0.4, y: 0.48, z: s * 0.45 }, 0.04);
    }
  }
  sk(new THREE.BoxGeometry(0.3, 0.28, 1.2), kd, { x: 2.3, y: 0.12, rz: -0.1 });
  for (let i = 0; i < 3; i++) sk(new THREE.ConeGeometry(0.17, 0.5, 4), kc, { x: -0.3 - i * 0.45, y: 2.1 - i * 0.12 });
  kollision.push({ ...kreis(1.0 * G, 0, 1.5 * G, 2.2 * G), r: 1.5 * G });

  // Mittelpunkt auf (0, 0) rücken (Geometrie und Kollision gemeinsam)
  const geometrie = b.geometry();
  geometrie.computeBoundingBox();
  const bb = geometrie.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  geometrie.translate(-cx, 0, -cz);
  for (const k of kollision) { k.x -= cx; k.z -= cz; }
  geometrie.computeBoundingBox();
  const e = geometrie.boundingBox;
  return asset({ name: 'riesenknochen', geometrie, kollision, masse: { breite: e.max.x - e.min.x, tiefe: e.max.z - e.min.z, hoehe: e.max.y } });
}
