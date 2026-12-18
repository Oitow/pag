// Figuren-Ziele der Klingenprobe: Rüstungspuppe (Platte prallt ab, Lederstellen schneidbar) und ein einfacher Gegner aus
// Gliedern (Arm/Unterarm/Kopf abtrennbar). Glieder sind Gruppen mit Ursprung im Gelenk → loeseGlied + Stumpf-Deckel.
import * as THREE from 'three';
import { loeseGlied } from '../../../engine/render/klinge-zerteilen.js';
import { figurMaterial } from '../../../engine/render/figur-material.js';
import { kapsel, wurf } from './ziele.js';
import { mat } from './texturen.js';

/** Quader mit Vertex-Farbe (für figurMaterial), y von 0 nach unten (Glied hängt am Gelenk). */
function klotz(b, h, t, farbe, { oben = 0, verjuengt = 1 } = {}) {
  const geo = new THREE.CylinderGeometry((b / 2) * Math.SQRT2 * verjuengt, (b / 2) * Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4);
  geo.scale(1, 1, t / b).translate(0, oben - h / 2, 0);
  const c = new THREE.Color(farbe), n = geo.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {                                   // leichte Abschattung nach unten (PS2-Vorbeleuchtung)
    const f = 0.82 + 0.18 * ((geo.attributes.position.getY(i) - (oben - h)) / h);
    arr[i * 3] = c.r * f; arr[i * 3 + 1] = c.g * f; arr[i * 3 + 2] = c.b * f;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
const gruppe = (eltern, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); eltern.add(g); return g; };
const teil = (eltern, geo, material) => { const m = new THREE.Mesh(geo, material); eltern.add(m); return m; };

/** Gemeinsame Trefferlogik für Figuren: abgetrenntes Glied lösen, wegwerfen, Kapseln darunter abschalten. */
function trenneGlied(ziel, k, e, ctx, radius) {
  if (!k.glied || !k.glied.parent || k.glied.parent === ctx.szene) return false;
  loeseGlied(k.glied, { szene: ctx.szene, deckelMaterial: ctx.deckel(k.material), radius });
  for (const h of ziel.kapseln) {
    let o = h.raum, drin = false;
    while (o) { if (o === k.glied) { drin = true; break; } o = o.parent; }
    if (drin) h.aus = true;
  }
  ctx.pool.wirf(k.glied, wurf(e, ctx.r));
  return true;
}

/** Rüstungspuppe: Brustplatte, Helm, Schulterstücke aus Metall; Hals und Unterarme nur Leder → schneidbar. */
export function ruestungspuppe(ctx, x, z) {
  const root = new THREE.Group(); root.position.set(x, 0, z);
  const holz = mat('rinde', { wdh: [1, 3] }), metall = mat('metall', { wdh: [2, 2] }), leder = mat('leder', { wdh: [1, 2] });
  teil(gruppe(root, 0, 0.45, 0), new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6), holz);
  const rumpf = gruppe(root, 0, 1.05, 0);
  teil(rumpf, new THREE.CylinderGeometry(0.21, 0.17, 0.5, 8), metall);
  teil(gruppe(rumpf, 0, -0.3, 0), new THREE.CylinderGeometry(0.17, 0.12, 0.14, 8), leder);
  const kopf = gruppe(rumpf, 0, 0.27, 0);                          // Gelenk = Hals
  teil(gruppe(kopf, 0, 0.05, 0), new THREE.CylinderGeometry(0.05, 0.055, 0.1, 6), leder);
  teil(gruppe(kopf, 0, 0.19, 0), new THREE.CylinderGeometry(0.12, 0.13, 0.22, 8), metall);
  teil(gruppe(kopf, 0, 0.31, 0), new THREE.SphereGeometry(0.12, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), metall);
  const kapseln = [
    kapsel(rumpf, [0, -0.2, 0], [0, 0.18, 0], 0.2, 'rumpf', 'stroh', { ruestung: 'metall', abtrennbar: false }),
    kapsel(kopf, [0, 0.0, 0], [0, 0.09, 0], 0.055, 'hals', 'leder', { glied: kopf }),
    kapsel(kopf, [0, 0.19, 0], [0, 0.3, 0], 0.13, 'kopf', 'stroh', { ruestung: 'metall', abtrennbar: false }),
  ];
  for (const s of [-1, 1]) {
    const seite = s < 0 ? 'l' : 'r';
    const schulter = gruppe(rumpf, 0.27 * s, 0.2, 0);
    schulter.rotation.set(-0.35, 0, 0.2 * s);
    teil(schulter, new THREE.SphereGeometry(0.1, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), metall);
    teil(gruppe(schulter, 0, -0.15, 0), new THREE.CylinderGeometry(0.06, 0.055, 0.3, 6), metall);
    const ellbogen = gruppe(schulter, 0, -0.3, 0);
    ellbogen.rotation.set(-0.9, 0, 0);
    teil(gruppe(ellbogen, 0, -0.14, 0), new THREE.CylinderGeometry(0.048, 0.04, 0.28, 6), leder);
    kapseln.push(kapsel(schulter, [0, -0.02, 0], [0, -0.28, 0], 0.065, 'oberarm_' + seite, 'stroh', { ruestung: 'metall', abtrennbar: false }));
    kapseln.push(kapsel(ellbogen, [0, -0.02, 0], [0, -0.28, 0], 0.046, 'unterarm_' + seite, 'leder', { glied: ellbogen }));
  }
  const ziel = { id: 'ruestung', name: 'Rüstungspuppe', root, kapseln, blick: new THREE.Vector3(0, 1.1, 0),
    treffer(e) { if (e.art === 'abtrennung') trenneGlied(ziel, kapseln[e.kapsel], e, ctx, 0.05); } };
  return ziel;
}

/** Einfacher Gegner aus Gliedern in Deckung: Unterarme vorn, Lederwams am Rumpf; Arme, Unterarme und Kopf abtrennbar. */
export function gliedergegner(ctx, x, z) {
  const root = new THREE.Group(); root.position.set(x, 0, z);
  const m = figurMaterial({ rand: 0.35 });
  const HAUT = 0xb08a6a, WAMS = 0x5a4030, HOSE = 0x3e4248, HAAR = 0x2c2018, STIEFEL = 0x2a2420;
  const becken = gruppe(root, 0, 0.92, 0);
  for (const s of [-1, 1]) {
    const bein = gruppe(becken, 0.1 * s, 0, 0);
    teil(bein, klotz(0.13, 0.48, 0.14, HOSE), m);
    const knie = gruppe(bein, 0, -0.48, 0);
    teil(knie, klotz(0.11, 0.36, 0.12, HOSE), m);
    teil(gruppe(knie, 0, -0.36, 0.04), klotz(0.12, 0.08, 0.22, STIEFEL), m);
  }
  const rumpf = gruppe(becken, 0, 0.02, 0);
  teil(rumpf, klotz(0.36, 0.5, 0.2, WAMS, { oben: 0.5, verjuengt: 1.12 }), m);
  const kopf = gruppe(rumpf, 0, 0.5, 0);                            // Gelenk = Hals
  teil(kopf, klotz(0.09, 0.08, 0.09, HAUT, { oben: 0.08 }), m);
  teil(gruppe(kopf, 0, 0.08, 0), klotz(0.19, 0.23, 0.21, HAUT, { oben: 0.23, verjuengt: 0.9 }), m);
  teil(gruppe(kopf, 0, 0.32, -0.01), klotz(0.2, 0.07, 0.22, HAAR, { oben: 0.07, verjuengt: 0.8 }), m);
  teil(gruppe(kopf, 0, 0.23, 0.1), klotz(0.14, 0.03, 0.02, 0x1c1410, { oben: 0.03 }), m);   // Augenpartie
  const kapseln = [
    kapsel(rumpf, [0, 0.08, 0], [0, 0.33, 0], 0.17, 'rumpf', 'fleisch', { ruestung: 'leder', abtrennbar: false }),
    kapsel(kopf, [0, 0.0, 0], [0, 0.08, 0], 0.05, 'hals', 'fleisch', { glied: kopf }),
    kapsel(kopf, [0, 0.17, 0], [0, 0.23, 0], 0.1, 'kopf', 'fleisch', { glied: kopf }),
    kapsel(becken, [0.1, -0.05, 0], [0.1, -0.8, 0], 0.07, 'bein_r', 'fleisch', { ruestung: 'leder', abtrennbar: false }),
    kapsel(becken, [-0.1, -0.05, 0], [-0.1, -0.8, 0], 0.07, 'bein_l', 'fleisch', { ruestung: 'leder', abtrennbar: false }),
  ];
  const arme = [];
  for (const s of [-1, 1]) {
    const seite = s < 0 ? 'l' : 'r';
    const schulter = gruppe(rumpf, 0.23 * s, 0.45, 0);
    teil(schulter, klotz(0.1, 0.3, 0.1, WAMS), m);
    const ellbogen = gruppe(schulter, 0, -0.3, 0);
    teil(ellbogen, klotz(0.085, 0.26, 0.085, HAUT), m);
    teil(gruppe(ellbogen, 0, -0.26, 0), klotz(0.08, 0.09, 0.05, HAUT), m);
    kapseln.push(kapsel(schulter, [0, -0.03, 0], [0, -0.27, 0], 0.056, 'oberarm_' + seite, 'fleisch', { glied: schulter }));
    kapseln.push(kapsel(ellbogen, [0, -0.02, 0], [0, -0.3, 0], 0.048, 'unterarm_' + seite, 'fleisch', { glied: ellbogen }));
    arme.push({ s, schulter, ellbogen });
  }
  let t = 0, zucken = 0, faellt = -1;
  const ziel = { id: 'gegner', name: 'Gegner', root, kapseln, blick: new THREE.Vector3(0, 1.2, 0),
    treffer(e) {
      zucken = Math.min(1, zucken + 0.4 + e.wucht / 30);
      if (e.art !== 'abtrennung') return;
      const k = kapseln[e.kapsel];
      if (trenneGlied(ziel, k, e, ctx, k.teil === 'hals' || k.teil === 'kopf' ? 0.05 : 0.045) && k.glied === kopf) faellt = 0.35;
    },
    update(dt) {
      if (faellt === -2) return;
      t += dt; zucken = Math.max(0, zucken - dt * 2.5);
      rumpf.rotation.set(-0.25 * zucken, Math.sin(t * 1.3) * 0.08, Math.sin(t * 0.9) * 0.03);
      becken.position.y = 0.92 + Math.sin(t * 2.6) * 0.008;
      for (const a of arme) {                                       // Deckung: Unterarme vor der Brust
        a.schulter.rotation.set(-0.55 + Math.sin(t * 2 + a.s) * 0.05, 0, 0.12 * a.s);
        a.ellbogen.rotation.set(-1.25, 0, -0.35 * a.s);
      }
      if (faellt > 0 && (faellt -= dt) <= 0) {                     // ohne Kopf kippt der Körper um
        for (const k of kapseln) k.aus = true;
        faellt = -2;
        ctx.pool.wirf(root, { geschwindigkeit: { x: 0, y: 0.5, z: -1.2 }, drehung: { x: -2.2, y: 0.3, z: 0.4 }, masse: 4 });
      }
    } };
  return ziel;
}
