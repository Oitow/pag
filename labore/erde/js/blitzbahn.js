// Blitzbahn (Wildgrund): sichtbarer, verzweigter Blitz von der Wolke zum Boden, nur während des Gewitter-Blitzes (zeit-wetter → wetter.blitz).
// Ein additives Band-Netz (≤ ~100 Dreiecke), kein Licht, kein Schatten; die Himmelsaufhellung kommt schon aus planet.js (W.blitz).
// Donner kommt mit Verzögerung nach Entfernung (343 m/s) über engine/audio/klang.js (eigener leiser Spieler, respektiert den Ton-Knopf).
// Reine Regeln: blitzPfad (Form), donnerVerzug, donnerStaerke – testbar ohne Bild. Testschalter: ?blitzjetzt=1 (Blitz nach 2 s, bleibt stehen).
import * as THREE from 'three';
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { createKlang } from '../../../engine/audio/klang.js';

export const MAX_SEGMENTE = 80;
/** Sekunden bis der Donner da ist (schnell: Entfernung / Schallgeschwindigkeit, höchstens 9 s). */
export const donnerVerzug = (dist) => Math.min(9, Math.max(0, dist) / 343);
/** Lautstärke 0…1,3: nah laut, fern leise. */
export const donnerStaerke = (dist) => 1.3 / (1 + Math.max(0, dist) / 500);

/**
 * Blitzform in Ortskoordinaten (x Ost, y oben, z Süd; Boden bei y = 0, Wolke bei y = hoehe).
 * → Liste [x0,y0,z0, x1,y1,z1, staerke] mit höchstens MAX_SEGMENTE Stücken; Hauptstrang endet genau bei (0,0,0).
 */
export function blitzPfad(zufall, hoehe = 900, aeste = 4) {
  const segs = [], n = 14, streu = hoehe * 0.035;
  let [x, y, z] = [(zufall() - 0.5) * hoehe * 0.15, hoehe, (zufall() - 0.5) * hoehe * 0.15];
  const haupt = [[x, y, z]];
  for (let i = 1; i <= n; i++) {
    const last = i === n, t = i / n;
    const nx = last ? 0 : x * (1 - t * 0.5) + (zufall() - 0.5) * 2 * streu, nz = last ? 0 : z * (1 - t * 0.5) + (zufall() - 0.5) * 2 * streu;
    const ny = last ? 0 : hoehe * (1 - t) + (zufall() - 0.5) * streu * 0.6;
    segs.push([x, y, z, nx, ny, nz, 1]); [x, y, z] = [nx, ny, nz]; haupt.push([x, y, z]);
  }
  for (let a = 0; a < aeste && segs.length < MAX_SEGMENTE - 7; a++) {
    let [ax, ay, az] = haupt[2 + Math.floor(zufall() * (n - 6))];
    const dx = (zufall() - 0.5) * 2, dz = (zufall() - 0.5) * 2, lang = 3 + Math.floor(zufall() * 3);
    for (let i = 0; i < lang; i++) {
      const sx = ax + (dx + (zufall() - 0.5)) * streu * 1.6, sy = ay - hoehe / n * (0.6 + zufall() * 0.5), sz = az + (dz + (zufall() - 0.5)) * streu * 1.6;
      if (sy <= 0 || segs.length >= MAX_SEGMENTE) break;
      segs.push([ax, ay, az, sx, sy, sz, 0.45 * (1 - i / lang)]); [ax, ay, az] = [sx, sy, sz];
    }
  }
  return segs;
}

export function createBlitzbahn(welt) {
  const { anker, cam, oben, zw } = welt;
  const url = new URLSearchParams(globalThis.location?.search || '');
  const test = url.get('blitzjetzt') === '1';
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_SEGMENTE * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX_SEGMENTE * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const idx = new Uint16Array(MAX_SEGMENTE * 6);
  for (let i = 0; i < MAX_SEGMENTE; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide, fog: false, toneMapped: false });
  const netz = new THREE.Mesh(geo, mat);
  netz.frustumCulled = false; netz.renderOrder = 999; netz.visible = false; netz.castShadow = netz.receiveShadow = false; anker.add(netz);

  const r = rng(hashSeed(welt.seed ?? 1, 'blitzbahn'));
  const ost = new THREE.Vector3(), sued = new THREE.Vector3(), G = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(),
    s = new THREE.Vector3(), v = new THREE.Vector3(), dir = new THREE.Vector3();
  let vorher = 0, alter = 99, hell = 0, spieler = null, zeit = 0, testFertig = false;

  function donner(dist) {
    const stumm = (() => { try { return localStorage.getItem('wildgrund-ton') === 'aus'; } catch { return false; } })();
    if (stumm || url.get('ton') === 'aus' || !(globalThis.AudioContext || globalThis.webkitAudioContext)) return;
    spieler ??= createKlang({ seed: 11, lautstaerke: 0.5 });
    const st = donnerStaerke(dist), verzug = donnerVerzug(dist);
    if (dist < 400) spieler.spiele('bersten', { staerke: st * 0.8, verzug });
    spieler.spiele('grollen', { staerke: st, tonhoehe: 0.8 + 0.4 * r(), verzug: verzug + 0.1 });
  }

  function ausloesen() {
    ost.crossVectors(new THREE.Vector3(0, 1, 0), oben); if (ost.lengthSq() < 1e-8) ost.set(1, 0, 0); ost.normalize();
    sued.crossVectors(ost, oben).normalize();
    const blick = welt.blick;   // waagerechte Blickrichtung; Blitz meist im Blickfeld, Testschalter: genau davor
    const w = test ? (r() - 0.5) * 0.3 : (r() - 0.5) * 2.2, dist = test ? 900 : 250 + r() * 1400;
    dir.copy(blick).applyAxisAngle(oben, w).normalize();
    s.copy(cam).normalize().addScaledVector(dir, dist / welt.R).normalize(); welt.bodenPunkt(s, G);   // Fußpunkt absolut
    netz.position.copy(G);
    const segs = blitzPfad(r, test ? 600 : 600 + r() * 500, 3 + Math.floor(r() * 3));
    baue(segs, G.distanceTo(cam));
    alter = 0; donner(G.distanceTo(cam));
  }
  // Bänder zur Kamera gedreht (einmal beim Auslösen; der Blitz dauert nur ~0,3 s)
  function baue(segs, dist) {
    const P = geo.attributes.position, C = geo.attributes.color;
    const breite = Math.max(0.5, dist * 0.006);
    for (let i = 0; i < MAX_SEGMENTE; i++) {
      const sg = segs[i];
      if (!sg) { for (let k = 0; k < 4; k++) P.setXYZ(i * 4 + k, 0, 0, 0); continue; }
      a.set(0, 0, 0).addScaledVector(ost, sg[0]).addScaledVector(oben, sg[1]).addScaledVector(sued, sg[2]);
      b.set(0, 0, 0).addScaledVector(ost, sg[3]).addScaledVector(oben, sg[4]).addScaledVector(sued, sg[5]);
      v.copy(a).add(G).sub(cam); s.crossVectors(v, s.copy(b).sub(a)).normalize().multiplyScalar(breite * (0.4 + 0.6 * sg[6]));
      P.setXYZ(i * 4, a.x - s.x, a.y - s.y, a.z - s.z); P.setXYZ(i * 4 + 1, a.x + s.x, a.y + s.y, a.z + s.z);
      P.setXYZ(i * 4 + 2, b.x - s.x, b.y - s.y, b.z - s.z); P.setXYZ(i * 4 + 3, b.x + s.x, b.y + s.y, b.z + s.z);
      const h = 0.35 + 0.65 * sg[6];
      for (let k = 0; k < 4; k++) C.setXYZ(i * 4 + k, 1.4 * h, 1.6 * h, 2 * h);
    }
    P.needsUpdate = C.needsUpdate = true;
  }

  function update(dt) {
    zeit += dt;
    const bl = zw.wetter?.blitz ?? 0;
    if (bl > vorher + 0.5 && bl > 0.9) ausloesen();   // neuer Blitz (Wert springt auf 1)
    vorher = bl;
    if (test && !testFertig && zeit > 2) { testFertig = true; ausloesen(); }
    alter += dt;
    // Wert: kurzes Flackern; im Testschalter bleibt der Blitz stehen
    hell = test && testFertig ? 1 : alter < 0.35 ? Math.max(0, 1 - alter / 0.35) * (0.7 + 0.3 * Math.sin(alter * 90)) : 0;
    netz.visible = hell > 0.02;
    mat.opacity = Math.min(1, hell * 1.5);
  }

  return { name: 'blitzbahn', update, dispose() { anker.remove(netz); geo.dispose(); mat.dispose(); } };
}
