// Weltbäume: drei uralte Riesenbäume (einer lebt noch, zwei sind tot/versteinert) in den Weltbaum-Regionen.
// Erweiterung nach erweiterungen.js-Vertrag; liest welt.regionen.weltbaeume (nur mit ?regionen=1, sonst no-op).
// Lebend ~1,7–2,3 km hoch (Form ~650–900 m × MASSSTAB_LEBEND), Stamm ~300 m dick, breite Krone aus wenigen Blattmassen; tot: grau, kahl, abgebrochen.
// Geometrie einmal gebaut (Low-Poly, ein paar tausend Dreiecke), hängt absolut in welt.anker (Floating Origin über den Anker).
// Testschalter (nur Bildprüfung): ?wunderblick=baum|tot[&abstand=8000] setzt die Kamera einmal vor den lebenden bzw. einen toten Baum.
import * as THREE from 'three';
import { hashSeed } from '../../../../engine/core/rng.js';
import { baueWeltbaum } from './weltbaum-form.js';

/** Welche Weltbäume gebaut werden: Einträge mit Land unter dem Stamm (Meer → weglassen). bodenHoehe(dir[3]) → m über R. */
export const MASSSTAB_LEBEND = 2.6, MASSSTAB_TOT = 1.8;

export function planeWeltbaeume(regionen, bodenHoehe) {
  const aus = [];
  for (const b of regionen?.weltbaeume ?? []) {
    const h = bodenHoehe(b.mitte);
    if (!(h > 2)) continue;
    aus.push({ id: b.id, mitte: b.mitte, lebt: !!b.lebt, h });
  }
  return aus;
}

export function createWeltbaum(welt) {
  const leer = { name: 'weltbaum', update() {}, dispose() {} };
  if (!welt.regionen?.weltbaeume?.length) return leer;
  const { anker, R, cam, oben, vorn, zw } = welt;
  const P = new URLSearchParams(globalThis.location?.search || '');
  const dir = new THREE.Vector3(), ost = new THREE.Vector3(), nord = new THREE.Vector3(), q = new THREE.Quaternion();
  const bhoehe = (m) => welt.bodenHoehe(dir.set(m[0], m[1], m[2]).normalize());
  const baeume = [], mats = [], geos = [];

  const holzMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const laubMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x1f6a48, emissiveIntensity: 0 });
  mats.push(holzMat, laubMat);

  for (const b of planeWeltbaeume(welt.regionen, bhoehe)) {
    const d = new THREE.Vector3(...b.mitte).normalize();
    ost.crossVectors(new THREE.Vector3(0, 1, 0), d); if (ost.lengthSq() < 1e-8) ost.set(1, 0, 0); ost.normalize();
    nord.crossVectors(d, ost).normalize();
    const bodenAn = (e, n) => {   // Boden relativ zur Stammmitte (lokal: x = Ost, z = Süd, rechtshändig)
      const p = dir.copy(d).addScaledVector(ost, e / R).addScaledVector(nord, -n / R).normalize();
      return welt.bodenHoehe(p) - b.h;
    };
    // Maßstab: Goi will einen RIESIGEN Weltbaum – die Form wird gestreckt (lebend ~2 km hoch); Wurzeln folgen dem Boden im echten Maßstab
    const S = b.lebt ? MASSSTAB_LEBEND : MASSSTAB_TOT;
    const f = baueWeltbaum({ seed: hashSeed('weltbaum', welt.seed, b.id), lebt: b.lebt, bodenAn: (e, n) => bodenAn(e * S, n * S) / S });
    const gruppe = new THREE.Group();
    gruppe.scale.setScalar(S);
    gruppe.position.copy(d).multiplyScalar(R + b.h);
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); gruppe.quaternion.copy(q);
    // lokale x/z der Form → Ost/Nord: Drehung um die Ortsnormale passend ausrichten
    const lx = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    gruppe.rotateY(Math.atan2(new THREE.Vector3().crossVectors(lx, ost).dot(d), lx.dot(ost)));
    for (const [teil, mat] of [[f.holz, holzMat], [f.laub, laubMat]]) {
      if (!teil.pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(teil.pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(teil.col, 3));
      g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); gruppe.add(m); geos.push(g);
    }
    anker.add(gruppe);
    baeume.push({ ...b, gruppe, dir: d, hoehe: f.hoehe * S });
  }
  if (!baeume.length) { holzMat.dispose(); laubMat.dispose(); return leer; }

  // Bildprüfung: Kamera einmal vor den lebenden Baum stellen (Schritt 0 verschieben, Schritt 1 Blick drehen, wenn oben/blick nachgezogen sind)
  const blick = P.get('wunderblick'), tot = blick === 'tot';
  let schritt = blick === 'baum' || tot ? 0 : 2;
  const abstand = +(P.get('abstand') || 8000);
  const tmp = new THREE.Vector3(), t2 = new THREE.Vector3();

  return {
    name: 'weltbaum',
    update() {
      // Krone leuchtet nachts schwach (nur lebende Bäume haben Blätter)
      const hs = zw?.sonne ? zw.sonne.dot(oben) : 1;
      laubMat.emissiveIntensity = THREE.MathUtils.smoothstep(-hs, -0.02, 0.14) * 0.22;
      if (schritt === 0) {
        const b = baeume.find((x) => x.lebt === !tot) ?? baeume[0];
        tmp.crossVectors(new THREE.Vector3(0, 1, 0), b.dir).normalize();
        t2.copy(b.dir).addScaledVector(tmp, abstand / R).normalize();
        const h = welt.bodenHoehe(t2);
        cam.copy(t2).multiplyScalar(R + Math.max(h, 0) + +(P.get('ueber') || 1.8));
        schritt = 1;
      } else if (schritt === 1) {
        const b = baeume.find((x) => x.lebt === !tot) ?? baeume[0];
        t2.copy(b.dir).addScaledVector(oben, -b.dir.dot(oben)).normalize();     // Richtung zum Baum, waagerecht
        const w = Math.atan2(new THREE.Vector3().crossVectors(vorn, t2).dot(oben), vorn.dot(t2));
        welt.drehe(w); schritt = 2;
      }
    },
    dispose() {
      for (const b of baeume) anker.remove(b.gruppe);
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
