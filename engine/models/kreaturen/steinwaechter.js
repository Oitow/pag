/**
 * @modul    steinwaechter
 * @zweck    11 m hoher Steinriese aus verwitterten Menhir-Blöcken (Moos, Gras auf dem Rücken, glimmende Runen, Runen-Brust) mit Gelenk-Gruppen und prozeduralen Posen
 * @api      createSteinwaechter({ seed, farbe }) -> { gruppe, gelenke, faust, brust, hoehe, dreiecke, drawCalls, pose, poseWerte, mische, setzeWerte, runeGlut, zerfall, dispose } ; POSEN ; REICH
 * @beispiel
 *   import { createSteinwaechter } from '../../engine/models/kreaturen/steinwaechter.js';
 *   const r = createSteinwaechter({ seed: 3 });
 *   szene.add(r.gruppe);               // Füße auf y = 0, Blick nach +Z, 11 m hoch
 *   r.pose('gehen', zeit * 2);         // 'schlaf' | 'stehen' | 'gehen'(Phase) | 'ausholen'(0…1) | 'schlag'(0…1) | 'knien'(0…1) | 'aufstehen'(0…1) | 'stampfen'(0…1) | 'werfen'(0…1)
 *   r.runeGlut(1.4);                   // Helligkeit der Brust-Rune (unbeleuchtet sichtbar)
 *   for (const b of r.zerfall()) { }   // Blöcke { x, y, z, r, gross } im Modellrahmen für die Physik
 * @tags     steinwaechter, riese, kreatur, gegner, boss, stein, menhir, rune, lowpoly, modell
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { createMeshBuilder, standardMaterial } from '../../render/mesh-builder.js';
import { rng } from '../../core/rng.js';

/** Länge der Beine (Hüfte über dem Boden im Stehen = 5 m) und Reichweite der Faust beim Schlag (m vor dem Fuß) */
export const BEIN = 5.0;
export const GROESSE = 0.87;   // Baumaß → Meter: gebaut mit 12,6 m Gesamthöhe inkl. Gras, sichtbar 11 m
export const REICH = 4.9;      // Faust-Aufprall beim Schlag: m vor der Hüfte (Wert nach Messung im Test)
const C = { stein: '#7b786f', dunkel: '#55534d', hell: '#9b978a', moos: '#506d30', moos2: '#6f8c3d', flechte: '#b4b784', gras: '#7da345', gras2: '#a0b852', glut: '#ffb347', glut2: '#ff7a1a' };

// ---- Posen: Zahlenwerte je Gelenk (Radiant, hy in m). Links = −x, rechts = +x. olz/orz = Arm nach außen.
export const STEHEN = { hy: 5, rx: 0.05, ry: 0, rz: 0, kx: 0, ky: 0, olx: 0, olz: 0.12, ulx: -0.15, orx: 0, orz: 0.12, urx: -0.15, blx: 0, brx: 0 };
const mit = (o) => ({ ...STEHEN, ...o });
export const POSEN = {
  schlaf: mit({ hy: 1.35, rx: 1.2, kx: 0.55, olx: -1.7, ulx: -0.9, orx: -1.7, urx: -0.9, blx: -1.3, brx: -1.3, olz: 0.3, orz: 0.3 }),
  ausholen: mit({ rx: -0.3, kx: -0.25, olx: -0.5, ulx: -0.5, orx: -2.4, urx: -0.5, olz: 0.2, orz: 0.1 }),
  schlag: mit({ hy: 3.9, rx: 0.85, kx: 0.3, olx: -0.8, ulx: -0.3, orx: -1.28, urx: -0.1, blx: -0.68, brx: 0.68 }),
  knien: mit({ hy: 0.85, rx: 0.55, kx: 0.35, olx: -1.1, ulx: -0.6, orx: -1.1, urx: -0.6, blx: -1.4, brx: 1.4 }),
  grab: mit({ hy: 3.3, rx: 0.9, kx: 0.4, olx: -0.35, ulx: -0.1, orx: -0.35, urx: -0.1, blx: -0.85, brx: 0.85 }),
  hoch: mit({ hy: 4.6, rx: -0.3, kx: -0.2, olx: -2.4, ulx: -0.6, orx: -2.4, urx: -0.6, blx: -0.4, brx: 0.4 }),
  wurf: mit({ hy: 4.6, rx: 0.5, kx: 0.2, olx: -1.2, ulx: -0.2, orx: -1.2, urx: -0.2, blx: -0.4, brx: 0.4 }),
  stampf: mit({ hy: 4.6, rx: -0.15, olx: 0.3, orx: -0.3, blx: 0.1, brx: -0.9 }),
};
const glatt = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
/** Mischt zwei Posenwerte (k 0…1) → neue Werte */
export function mische(a, b, k) { const o = {}; for (const n in STEHEN) o[n] = a[n] + (b[n] - a[n]) * k; return o; }
/** Werte einer benannten Pose; t je nach Pose (siehe @beispiel) */
export function poseWerte(name, t = 0) {
  switch (name) {
    case 'stehen': return { ...STEHEN };
    case 'schlaf': return { ...POSEN.schlaf };
    case 'gehen': {
      const s = Math.sin(t), o = { ...STEHEN };
      o.blx = 0.45 * s; o.brx = -0.45 * s; o.hy = BEIN * Math.cos(0.45 * Math.abs(s)) + 0.02;
      o.olx = -0.3 * s; o.orx = 0.3 * s; o.ry = 0.12 * s; o.rz = 0.03 * Math.cos(t); o.rx = 0.1; o.ky = -0.1 * s;
      return o;
    }
    case 'ausholen': return mische(STEHEN, POSEN.ausholen, glatt(t));
    case 'schlag': return mische(POSEN.ausholen, POSEN.schlag, Math.min(1, Math.max(0, t)) ** 2);
    case 'knien': return mische(POSEN.schlag, POSEN.knien, glatt(t));
    case 'aufstehen': return mische(POSEN.knien, STEHEN, glatt(t));
    case 'stampfen': return t < 0.6 ? mische(STEHEN, POSEN.stampf, glatt(t / 0.6)) : mische(POSEN.stampf, STEHEN, glatt((t - 0.6) / 0.4));
    case 'werfen':
      if (t < 0.45) return mische(STEHEN, POSEN.grab, glatt(t / 0.45));
      if (t < 0.75) return mische(POSEN.grab, POSEN.hoch, glatt((t - 0.45) / 0.3));
      return mische(POSEN.hoch, POSEN.wurf, glatt((t - 0.75) / 0.25));
    default: return { ...STEHEN };
  }
}

// ---- Bau
/** Säule aus Blöcken von a nach c (y-Richtung, x/z fest) */
function saeule(b, f, x, z, y0, y1, rad, farbe, n) {
  for (let i = 0; i < n; i++) {
    const y = y0 + (y1 - y0) * (i + 0.5) / n, h = Math.abs(y1 - y0) / n;
    b.box(rad * (1.7 + f() * 0.5), h * 1.15, rad * (1.6 + f() * 0.5), f() < 0.3 ? C.dunkel : farbe, { x: x + (f() - 0.5) * 0.25, y, z: z + (f() - 0.5) * 0.25, ry: f() * 0.7, rz: (f() - 0.5) * 0.12 });
  }
}
function moos(b, f, x, y, z, r, k = 1) {
  b.ico(r, f() < 0.5 ? C.moos : C.moos2, { x, y, z, sy: 0.35 * k, sx: 1.2, sz: 1.1, ry: f() * 3 }, 1);
  if (f() < 0.5) b.ico(r * 0.4, C.flechte, { x: x + r * 0.5, y: y + 0.05, z: z + r * 0.2, sy: 0.4 }, 0);
}
function gras(b, f, x, y, z, n, bogen = 0.3) {
  for (let i = 0; i < n; i++) {
    const h = 0.7 + f() * 0.8;
    b.cone(0.07, h, f() < 0.5 ? C.gras : C.gras2, { x: x + (f() - 0.5) * 0.6, y: y + h / 2, z: z + (f() - 0.5) * 0.6, rx: (f() - 0.5) * bogen * 2, rz: (f() - 0.5) * bogen * 2 }, 3);
  }
}

function bauHueft(f) {
  const b = createMeshBuilder({ seed: 11, jitter: 0.08 });
  b.box(3.0, 1.1, 2.0, C.dunkel, { y: 0.35, ry: 0.05 });
  b.box(2.4, 0.8, 2.3, C.stein, { y: -0.3 });
  for (const s of [-1, 1]) b.ico(1.0, C.stein, { x: s * 0.95, y: -0.2, z: 0.1, sy: 0.9 }, 1);
  moos(b, f, 0.3, 0.95, -0.5, 0.8);
  return b;
}
function bauBein(f, s) {
  const b = createMeshBuilder({ seed: 20 + s, jitter: 0.08 });
  b.ico(1.0, C.stein, { y: -0.7, sy: 1.5, sx: 1.05 }, 1);
  saeule(b, f, 0, 0, -1.4, -3.0, 0.75, C.stein, 3);
  b.ico(0.85, C.dunkel, { y: -2.9, z: 0.35, sy: 0.9 }, 1);
  saeule(b, f, 0, 0, -3.2, -4.4, 0.65, C.hell, 2);
  b.box(1.5, 0.8, 2.5, C.dunkel, { y: -4.6, z: 0.45, ry: s * 0.12 });
  b.box(1.1, 0.5, 0.9, C.stein, { y: -4.75, z: 1.45 });
  moos(b, f, s * 0.2, -4.12, 0.2, 0.6); moos(b, f, 0, -0.1, -0.5, 0.7);
  return b;
}
function bauRumpf(f) {
  const b = createMeshBuilder({ seed: 31, jitter: 0.08 });
  b.box(3.2, 1.7, 2.1, C.stein, { y: 0.95, ry: 0.04 });
  b.box(4.0, 2.4, 2.5, C.stein, { y: 2.6, rz: 0.02 });
  b.box(3.0, 0.9, 2.1, C.dunkel, { y: 4.0, z: -0.15 });       // Nacken
  b.ico(1.5, C.dunkel, { y: 2.8, z: -1.5, sx: 1.4, sy: 1.1, sz: 0.8 }, 1);   // Rückenbuckel
  for (const s of [-1, 1]) {
    b.ico(1.25, C.hell, { x: s * 2.35, y: 3.5, sy: 0.85, sx: 1.05 }, 1);       // Schulter
    b.box(1.0, 0.7, 1.2, C.dunkel, { x: s * 1.9, y: 4.1, z: -0.2, rz: s * 0.4 });
    moos(b, f, s * 2.3, 4.25, -0.1, 1.2); moos(b, f, s * 1.8, 4.6, -0.3, 0.7);
  }
  // Moos und Flechten am Rücken, Gras und Büsche (er lag lange)
  moos(b, f, 0.2, 3.7, -1.5, 1.3); moos(b, f, -0.9, 2.2, -1.9, 0.8); moos(b, f, 1.1, 1.3, -1.2, 0.7);
  for (let i = 0; i < 4; i++) gras(b, f, (f() - 0.5) * 3, 3.55 + f() * 0.4, -1.2 - f() * 0.7, 5, 0.35);
  gras(b, f, -1.4, 4.35, -0.2, 6); gras(b, f, 2.0, 4.6, -0.2, 5);
  for (const [x, y, z] of [[-0.8, 4.0, -1.4], [0.9, 2.2, -2.0]]) { b.ico(0.5, C.moos, { x, y, z, sy: 0.8 }, 1); b.ico(0.35, C.moos2, { x: x + 0.4, y: y + 0.1, z }, 0); }
  for (let i = 0; i < 6; i++) b.box(0.5 + f() * 0.5, 0.35, 0.5, C.flechte, { x: (f() - 0.5) * 3.5, y: 1.2 + f() * 2.4, z: 1.2, jitter: 0.1 });   // Flechten vorn
  return b;
}
function bauKopf(f) {
  const b = createMeshBuilder({ seed: 41, jitter: 0.08 });
  b.box(1.7, 1.6, 1.8, C.stein, { y: 0.85, z: 0.3, ry: 0.06 });
  b.box(1.9, 0.5, 1.2, C.dunkel, { y: 1.45, z: 0.8 });                     // Brauenwulst
  b.box(1.3, 0.6, 1.2, C.dunkel, { y: 0.15, z: 0.6 });                     // Kiefer
  b.box(0.35, 0.8, 0.45, C.hell, { y: 0.8, z: 1.25 });                     // Nase
  for (const s of [-1, 1]) b.box(0.45, 0.22, 0.3, '#262422', { x: s * 0.5, y: 1.05, z: 1.15 });   // Augenhöhlen
  b.ico(0.8, C.hell, { y: 1.8, z: -0.1, sy: 0.55, sx: 1.2 }, 1);
  moos(b, f, 0.2, 2.05, -0.1, 0.9); gras(b, f, -0.3, 2.1, -0.2, 4, 0.4);
  return b;
}
function bauOberarm(f, s) {
  const b = createMeshBuilder({ seed: 50 + s, jitter: 0.08 });
  b.ico(1.0, C.stein, { y: -0.2, sy: 0.9 }, 1);
  saeule(b, f, 0, 0, -0.6, -2.8, 0.75, C.stein, 3);
  b.ico(0.8, C.dunkel, { y: -2.7, z: -0.15 }, 1);
  moos(b, f, 0, 0.55, -0.15, 0.8, 0.8);
  return b;
}
function bauUnterarm(f, s) {
  const b = createMeshBuilder({ seed: 60 + s, jitter: 0.08 });
  saeule(b, f, 0, 0, -0.3, -2.6, 0.7, C.hell, 3);
  b.box(1.7, 1.5, 1.8, C.stein, { y: -3.3, ry: 0.15 });                    // Faust
  for (let i = -1; i <= 1; i++) b.box(0.45, 0.4, 0.5, C.dunkel, { x: i * 0.5, y: -3.9, z: 0.8 });
  b.ico(0.55, C.hell, { y: -3.0, z: 0.7, x: s * 0.3 }, 0);
  moos(b, f, 0, -0.35, -0.2, 0.55, 0.8);
  return b;
}
function bauRinnen(f) {
  const b = createMeshBuilder({ seed: 70, jitter: 0.12 });
  const rille = (x, y, z, w, h, rz = 0, d = 0.08) => b.box(w, h, d, f() < 0.5 ? C.glut2 : C.glut, { x, y, z, rz });
  for (const s of [-1, 1]) {
    rille(s * 1.1, 1.5, 1.07, 0.12, 1.6, 0); rille(s * 1.5, 2.9, 1.28, 0.1, 1.2, s * 0.3);
    rille(s * 1.7, 0.9, 1.07, 0.1, 0.9, 0); rille(s * 2.1, 2.2, 0.0, 0.1, 1.5, 0, 1.4);
    rille(s * 2.3, 4.15, 0.55, 0.1, 0.1, 0, 0.9);
  }
  rille(0, 0.5, 1.07, 1.8, 0.1); rille(0, 3.75, 1.28, 2.0, 0.09); rille(0, 3.4, 1.28, 0.1, 0.5);
  return b;
}
function bauBrust() {
  const b = createMeshBuilder({ seed: 80, jitter: 0.04 });
  b.torus(0.62, 0.09, C.glut, { z: 0 }, 4, 16);
  b.box(0.12, 0.95, 0.1, C.glut, { z: 0.02 }); b.box(0.75, 0.12, 0.1, C.glut, { y: 0.08, z: 0.02 });
  b.box(0.42, 0.42, 0.1, '#fff0b8', { y: -0.22, rz: Math.PI / 4, z: 0.03 }); b.box(0.28, 0.28, 0.1, C.glut2, { y: 0.45, rz: Math.PI / 4, z: 0.03 });
  for (const s of [-1, 1]) b.box(0.1, 0.5, 0.1, C.glut2, { x: s * 0.4, y: -0.1, rz: s * 0.7, z: 0.02 });
  return b;
}

/** Fabrik. Blöcke und Schmuck sind deterministisch aus seed. */
export function createSteinwaechter({ seed = 1 } = {}) {
  const f = rng(seed);
  // leichtes Eigenglimmen der Steine: auch nachts als Silhouette lesbar
  const mat = standardMaterial({ emissive: 0x1c120a }), basis = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const geos = [], mesh = (b, m = mat) => { const g = b.geometry(); geos.push(g); const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = m === mat; return x; };
  let dreiecke = 0; const zaehle = (b) => { dreiecke += b.dreiecke; return b; };
  const gruppe = new THREE.Group(); gruppe.name = 'steinwaechter'; gruppe.scale.setScalar(GROESSE);
  const G = () => new THREE.Group();
  const hueft = G(), rumpf = G(), kopf = G(), oL = G(), oR = G(), uL = G(), uR = G(), bL = G(), bR = G();
  hueft.add(mesh(zaehle(bauHueft(f)))); gruppe.add(hueft);
  rumpf.position.set(0, 0.4, 0); hueft.add(rumpf); rumpf.add(mesh(zaehle(bauRumpf(f))));
  rumpf.add(mesh(zaehle(bauRinnen(f)), basis));
  const brustMesh = mesh(zaehle(bauBrust()), basis); brustMesh.position.set(0, 2.55, 1.27); brustMesh.castShadow = false; rumpf.add(brustMesh);
  kopf.position.set(0, 4.0, 0.2); rumpf.add(kopf); kopf.add(mesh(zaehle(bauKopf(f))));
  for (const [s, o, u, bn] of [[-1, oL, uL, bL], [1, oR, uR, bR]]) {
    o.position.set(s * 2.4, 3.4, 0); rumpf.add(o); o.add(mesh(zaehle(bauOberarm(f, s))));
    u.position.set(0, -2.8, 0); o.add(u); u.add(mesh(zaehle(bauUnterarm(f, s))));
    bn.position.set(s * 0.95, 0, 0); hueft.add(bn); bn.add(mesh(zaehle(bauBein(f, s))));
  }
  const faust = [uL, uR].map((u) => { const m = new THREE.Object3D(); m.position.set(0, -3.5, 0.2); u.add(m); return m; });
  const brust = new THREE.Object3D(); brust.position.set(0, 2.55, 1.4); rumpf.add(brust);
  let drawCalls = 0; gruppe.traverse((o) => { if (o.isMesh) drawCalls++; });
  const gelenke = { hueft, rumpf, kopf, armL: oL, armR: oR, unterL: uL, unterR: uR, beinL: bL, beinR: bR };
  const farbe0 = basis.color.clone();

  function setzeWerte(w) {
    // Füße nie unter den Boden
    hueft.position.y = Math.max(w.hy, BEIN * Math.cos(w.blx), BEIN * Math.cos(w.brx));
    rumpf.rotation.set(w.rx, w.ry, w.rz); kopf.rotation.set(w.kx, w.ky, 0);
    oL.rotation.set(w.olx, 0, -w.olz); oR.rotation.set(w.orx, 0, w.orz);
    uL.rotation.x = w.ulx; uR.rotation.x = w.urx; bL.rotation.x = w.blx; bR.rotation.x = w.brx;
  }
  const api = {
    gruppe, gelenke, faust, brust, hoehe: 11, dreiecke, drawCalls, poseWerte, mische, setzeWerte,
    pose(name, t = 0) { const w = poseWerte(name, t); setzeWerte(w); return w; },
    /** Helligkeit der Brust-Rune und Rinnen (1 = normal, > 1 flackert heller) */
    runeGlut(k) { basis.color.copy(farbe0).multiplyScalar(k); },
    /** Blöcke für die Physik im Modellrahmen: { x, y, z, r, gross } – deterministisch (r ≥ 0.8 bleibt als Fels liegen) */
    zerfall() {
      const z = rng(seed ^ 0x5742), aus = [];
      const teile = [[0, 9.9, 0.5, 0.9], [0, 7.5, 0, 1.6], [0, 6.4, 0, 1.4], [-2.4, 8.5, 0, 1.2], [2.4, 8.5, 0, 1.2], [-2.6, 6, 0.5, 1.0], [2.6, 6, 0.5, 1.0],
        [-2.8, 3.2, 1, 1.0], [2.8, 3.2, 1, 1.0], [-0.9, 3.5, 0, 1.3], [0.9, 3.5, 0, 1.3], [-0.9, 0.7, 0.5, 1.0], [0.9, 0.7, 0.5, 1.0], [0, 8.4, 1.1, 0.5],
        [-1.3, 5.2, 0.5, 0.45], [1.3, 5.2, 0.5, 0.45], [0, 2.2, 0.8, 0.5], [-2, 9, -0.5, 0.4], [2, 9, -0.5, 0.4], [0, 4.6, -1.2, 0.5]];
      for (const [x, y, zz, r] of teile) aus.push({ x: x + (z() - 0.5) * 0.4, y, z: zz + (z() - 0.5) * 0.4, r: +(r * (0.9 + z() * 0.2)).toFixed(2), gross: r >= 0.8 });
      return aus;
    },
    dispose() { for (const g of geos) g.dispose(); basis.dispose(); },
  };
  api.pose('stehen');
  return api;
}
