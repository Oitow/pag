// Ziele der Klingenprobe: Strohpuppe, Holzpfahl (mit Ast), Steinblock. Jedes Ziel erfüllt die Ziel-Schnittstelle
// aus docs/plaene/SCHWARM-1812.md: { id, kapseln:[{ a, b, r, teil, material, … }], treffer(ergebnis) }.
// Kapseln stehen lokal in `raum` (la/lb) und werden je Bild in Welt-Koordinaten (a/b) umgerechnet.
import * as THREE from 'three';
import { zerteileMesh } from '../../../engine/render/klinge-zerteilen.js';
import { hash3 } from '../../../engine/core/rng.js';
import { mat } from './texturen.js';

const W = new THREE.Vector3(), W2 = new THREE.Vector3();
const WEG = { x: 0, y: -1000, z: 0 };

/** Kapsel in lokalen Koordinaten von `raum`. extra: ruestung, abtrennbar, obj (zum Zerteilen), glied (zum Lösen), anker, haengtAn. */
export function kapsel(raum, la, lb, r, teil, material, extra = {}) {
  return { raum, la: new THREE.Vector3(...la), lb: new THREE.Vector3(...lb), a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 0, z: 0 }, r, teil, material, aus: false, ...extra };
}

/** Welt-Lage aller Kapseln neu rechnen (abgeschaltete liegen weit unter der Erde – Indizes bleiben stabil). */
export function aktualisiereKapseln(kapseln) {
  for (const k of kapseln) {
    if (k.aus) { Object.assign(k.a, WEG); Object.assign(k.b, WEG); continue; }
    k.raum.updateWorldMatrix(true, false);
    W.copy(k.la).applyMatrix4(k.raum.matrixWorld); Object.assign(k.a, { x: W.x, y: W.y, z: W.z });
    W.copy(k.lb).applyMatrix4(k.raum.matrixWorld); Object.assign(k.b, { x: W.x, y: W.y, z: W.z });
  }
}

/** Wurf-Impuls für ein abgetrenntes Teil aus dem Treffer. */
export function wurf(e, r, faktor = 1) {
  const v = Math.min(3.2, 0.6 + e.geschwindigkeit * 0.2) * faktor;
  return {
    geschwindigkeit: { x: e.richtung.x * v, y: 1.6 + Math.max(-0.5, e.richtung.y) * v * 0.5 + r() * 0.6, z: e.richtung.z * v },
    drehung: { x: (r() - 0.5) * 10, y: (r() - 0.5) * 6, z: -e.richtung.x * 8 + (r() - 0.5) * 4 },
  };
}

/**
 * Kapsel-Mesh an der Schnittebene zerteilen: Die Hälfte mit dem Anker bleibt (Kapsel wird gekürzt), die andere fliegt.
 * Kapseln, die an diesem Teil hängen (haengtAn) und auf der fliegenden Seite liegen, fliegen als Ganzes mit.
 * → true, wenn zerteilt wurde.
 */
export function schneideAb(ziel, k, e, ctx) {
  const teile = zerteileMesh(k.obj, e.ebene, { deckelMaterial: ctx.deckel(k.material) });
  if (!teile) return false;
  const n = new THREE.Vector3().copy(e.ebene.normale), p = new THREE.Vector3().copy(e.ebene.punkt);
  const seite = (v) => W2.copy(v).sub(p).dot(n);
  k.raum.updateWorldMatrix(true, false);
  const anker = new THREE.Vector3().copy(k.anker || k.la).applyMatrix4(k.raum.matrixWorld);
  const bleibtVorne = seite(anker) >= 0;
  const [bleibt, fliegt] = bleibtVorne ? teile : [teile[1], teile[0]];
  const eltern = k.obj.parent;
  eltern.remove(k.obj);
  if (k.obj.userData.zerteilt) k.obj.geometry.dispose();
  eltern.attach(bleibt);
  k.obj = bleibt;
  ctx.szene.add(fliegt);
  ctx.pool.wirf(fliegt, wurf(e, ctx.r));
  // Kapsel auf die bleibende Seite kürzen
  const A = new THREE.Vector3().copy(k.la).applyMatrix4(k.raum.matrixWorld), B = new THREE.Vector3().copy(k.lb).applyMatrix4(k.raum.matrixWorld);
  const s = bleibtVorne ? 1 : -1, dA = seite(A) * s, dB = seite(B) * s;
  if (dA < 0 && dB < 0) k.aus = true;
  else if (dA < 0 || dB < 0) {
    const t = dA / (dA - dB), X = A.clone().lerp(B, t);
    const inv = new THREE.Matrix4().copy(k.raum.matrixWorld).invert();
    (dA < 0 ? k.la : k.lb).copy(X.applyMatrix4(inv));
  }
  // Angehängtes mitreißen
  for (const h of ziel.kapseln) {
    if (h === k || h.aus || h.haengtAn !== k.teil) continue;
    const mitte = new THREE.Vector3().copy(h.la).add(h.lb).multiplyScalar(0.5).applyMatrix4(h.raum.matrixWorld);
    if (seite(mitte) * s >= 0) continue;
    h.aus = true;
    ctx.pool.wirf(h.obj, wurf(e, ctx.r, 0.8));
  }
  return true;
}

function setze(mesh, x, y, z, eltern) { mesh.position.set(x, y, z); eltern.add(mesh); return mesh; }

/** Strohpuppe: Pfahl, Strohleib, Querbalken-Arme, Kopf. Alles aus Stroh lässt sich zerteilen. */
export function strohpuppe(ctx, x, z) {
  const root = new THREE.Group(); root.position.set(x, 0, z);
  setze(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.0, 6), mat('rinde', { wdh: [1, 3] })), 0, 0.5, 0, root);
  const rumpf = setze(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.8, 10), mat('stroh', { wdh: [3, 2] })), 0, 0.95, 0, root);
  const arme = setze(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6).rotateZ(Math.PI / 2), mat('stroh', { wdh: [1, 2] })), 0, 1.2, 0, root);
  const kopf = setze(new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), mat('stroh', { wdh: [2, 1] })), 0, 1.5, 0, root);
  const kapseln = [
    kapsel(root, [0, 0.05, 0], [0, 0.5, 0], 0.05, 'pfahl', 'holz', { abtrennbar: false }),
    kapsel(root, [0, 0.62, 0], [0, 1.28, 0], 0.19, 'rumpf', 'stroh', { obj: rumpf, anker: new THREE.Vector3(0, 0.55, 0) }),
    kapsel(root, [-0.4, 1.2, 0], [0.4, 1.2, 0], 0.07, 'arme', 'stroh', { obj: arme, anker: new THREE.Vector3(0, 1.2, 0), haengtAn: 'rumpf' }),
    kapsel(root, [0, 1.46, 0], [0, 1.54, 0], 0.12, 'kopf', 'stroh', { obj: kopf, anker: new THREE.Vector3(0, 1.37, 0), haengtAn: 'rumpf' }),
  ];
  const ziel = { id: 'stroh', name: 'Strohpuppe', root, kapseln, blick: new THREE.Vector3(0, 1.1, 0),
    treffer(e) { if (e.art === 'abtrennung') schneideAb(ziel, kapseln[e.kapsel], e, ctx); } };
  return ziel;
}

/** Holzpfahl mit Ast: Klinge bleibt im Stamm stecken, der dünne Ast lässt sich mit einem kräftigen Hieb abschlagen. */
export function holzpfahl(ctx, x, z) {
  const root = new THREE.Group(); root.position.set(x, 0, z);
  setze(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.8, 8), [mat('rinde', { wdh: [2, 3] }), mat('holzRinge'), mat('holzRinge')]), 0, 0.9, 0, root);
  const astGeo = new THREE.CylinderGeometry(0.028, 0.04, 0.5, 5).translate(0, 0.25, 0).rotateZ(-1.15);
  const ast = setze(new THREE.Mesh(astGeo, [mat('rinde', { wdh: [1, 1] }), mat('holzRinge'), mat('holzRinge')]), 0.1, 1.25, 0.02, root);
  const kapseln = [
    kapsel(root, [0, 0.1, 0], [0, 1.72, 0], 0.135, 'stamm', 'holz', { abtrennbar: false }),
    kapsel(root, [0.14, 1.27, 0.02], [0.55, 1.44, 0.02], 0.035, 'ast', 'holz', { obj: ast, anker: new THREE.Vector3(0.1, 1.25, 0.02) }),
  ];
  const ziel = { id: 'holz', name: 'Holzpfahl', root, kapseln, blick: new THREE.Vector3(0, 1.15, 0),
    treffer(e) { if (e.art === 'abtrennung') schneideAb(ziel, kapseln[e.kapsel], e, ctx); } };
  return ziel;
}

/** Steinblock: grober Felsbrocken, Klinge prallt immer ab. */
export function steinblock(ctx, x, z) {
  const root = new THREE.Group(); root.position.set(x, 0, z);
  const geo = new THREE.DodecahedronGeometry(0.42, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const f = 0.88 + 0.24 * hash3(Math.round(vx * 50), Math.round(vy * 50), Math.round(vz * 50), 11);
    p.setXYZ(i, vx * f, vy * f * 1.35, vz * f * 0.95);
  }
  geo.computeVertexNormals();
  setze(new THREE.Mesh(geo, mat('stein', { wdh: [2, 2] })), 0, 0.52, 0, root);
  const kapseln = [kapsel(root, [0, 0.35, 0], [0, 0.75, 0], 0.38, 'block', 'stein', { abtrennbar: false })];
  return { id: 'stein', name: 'Steinblock', root, kapseln, blick: new THREE.Vector3(0, 0.75, 0), treffer() {} };
}
