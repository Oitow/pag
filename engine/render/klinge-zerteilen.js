/**
 * @modul    klinge-zerteilen
 * @zweck    Geometrie an einer Ebene in zwei Hälften schneiden (Dreiecke clippen, Schnittfläche mit Deckel füllen – eigene Material-Gruppe) und Glieder am Gelenk lösen (Stumpf-Deckel) – für Strohpuppe, Holzscheit, Kürbis, Figuren
 * @api      zerteileGeometrie(geo, ebene, opts) -> { vorne, hinten, deckelIndex } ; zerteileMesh(mesh, ebeneWelt, { deckelMaterial }) -> [meshVorne, meshHinten] | null ; stumpfDeckel(radius, material, segmente?) -> THREE.Mesh ; loeseGlied(glied, { szene, deckelMaterial, radius, achse }) -> glied
 * @beispiel
 *   import { zerteileMesh, loeseGlied } from '../../engine/render/klinge-zerteilen.js';
 *   const teile = zerteileMesh(puppe, { punkt: e.ebene.punkt, normale: e.ebene.normale }, { deckelMaterial: strohDeckel });
 *   if (teile) { szene.remove(puppe); szene.add(...teile); pool.wirf(teile[0], { geschwindigkeit, drehung }); }
 *   loeseGlied(gegner.armL, { szene, deckelMaterial: wunde, radius: 0.055 });   // Arm hängt danach an der Szene, Stumpf hat Deckel
 * @tags     klinge, schnitt, zerteilen, slice, deckel, abtrennen, glied, kampf, render
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 *
 * Grenzen: Deckel = Fächer je geschlossener Schnittkante → für konvexe Querschnitte (Zylinder, Kugeln, Kisten, Kürbis) sauber,
 * stark konkave Querschnitte bekommen Überlappungen. Ergebnis-Geometrien sind nicht indiziert; Material-Gruppen der Vorlage bleiben, der Deckel bekommt den nächsten Index (deckelIndex).
 */
import * as THREE from 'three';

const EPS_KEY = 1e4;

/** Schneidet `geo` (lokale Koordinaten) an der Ebene { punkt, normale }. vorne = Seite, in die die Normale zeigt. Leere Seite → null. */
export function zerteileGeometrie(geo, ebene, { deckel = true } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const namen = ['position', 'normal', 'uv', 'color'].filter((n) => g.attributes[n]);
  const attr = namen.map((n) => g.attributes[n]);
  const n = new THREE.Vector3().copy(ebene.normale).normalize();
  const p0 = new THREE.Vector3().copy(ebene.punkt);
  const pos = g.attributes.position;
  // Material-Gruppen der Vorlage erhalten (Dreieck → Material-Index); der Deckel bekommt den nächsten freien Index
  const gruppen = (geo.groups || []).map((gr) => ({ start: gr.start, ende: gr.start + gr.count, m: gr.materialIndex ?? 0 }));
  const deckelIndex = gruppen.length ? Math.max(...gruppen.map((gr) => gr.m)) + 1 : 1;
  const matVon = (ecke) => { for (const gr of gruppen) if (ecke >= gr.start && ecke < gr.ende) return gr.m; return 0; };
  const seiten = [new Map(), new Map()];                       // [vorne, hinten] → Material-Index → je Attribut ein Array
  const fach = (seite, m) => { let f = seiten[seite].get(m); if (!f) seiten[seite].set(m, f = namen.map(() => [])); return f; };
  const segmente = [];
  const v = new THREE.Vector3();

  const ecke = (i) => attr.map((a) => { const o = []; for (let k = 0; k < a.itemSize; k++) o.push(a.array[i * a.itemSize + k]); return o; });
  const misch = (a, b, t) => a.map((arr, j) => arr.map((x, k) => x + (b[j][k] - x) * t));
  const schreibe = (seite, poly, m) => {
    const f = fach(seite, m);
    for (let i = 1; i + 1 < poly.length; i++) for (const e of [poly[0], poly[i], poly[i + 1]]) e.forEach((arr, j) => f[j].push(...arr));
  };

  for (let t = 0; t < pos.count; t += 3) {
    const e = [ecke(t), ecke(t + 1), ecke(t + 2)];
    const d = e.map((x) => v.fromArray(x[0]).sub(p0).dot(n));
    const vorn = [], hint = [], schnitt = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, ai = d[i] >= 0, aj = d[j] >= 0;
      (ai ? vorn : hint).push(e[i]);
      if (ai !== aj) {
        const m = misch(e[i], e[j], d[i] / (d[i] - d[j]));
        vorn.push(m); hint.push(m); schnitt.push(m[0]);
      }
    }
    const m = matVon(t);
    if (vorn.length >= 3) schreibe(0, vorn, m);
    if (hint.length >= 3) schreibe(1, hint, m);
    if (schnitt.length === 2) segmente.push(schnitt);
  }

  const schleifen = deckel ? sammleSchleifen(segmente) : [];
  const baue = (seite, deckelNormale) => {
    const faecher = [...seiten[seite].entries()].sort((a, b) => a[0] - b[0]);
    if (!faecher.length) return null;
    const out = new THREE.BufferGeometry();
    const dk = namen.map(() => []);
    const u = new THREE.Vector3(), w = new THREE.Vector3();
    u.copy(Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).cross(n).normalize();
    w.copy(n).cross(u);
    for (const s of schleifen) {
      const c = s.reduce((a, p) => a.add(v.fromArray(p)), new THREE.Vector3()).multiplyScalar(1 / s.length);
      for (let i = 0; i < s.length; i++) {
        let a = s[i], b = s[(i + 1) % s.length];
        const ab = new THREE.Vector3().fromArray(a).sub(c).cross(new THREE.Vector3().fromArray(b).sub(c));
        if (ab.dot(deckelNormale) < 0) [a, b] = [b, a];
        for (const p of [c.toArray(), a, b]) {
          namen.forEach((nm, j) => {
            if (nm === 'position') dk[j].push(...p);
            else if (nm === 'normal') dk[j].push(deckelNormale.x, deckelNormale.y, deckelNormale.z);
            else if (nm === 'uv') { v.fromArray(p); dk[j].push(v.dot(u) * 2, v.dot(w) * 2); }
            else dk[j].push(...new Array(attr[j].itemSize).fill(1));
          });
        }
      }
    }
    const alle = namen.map(() => []);
    let start = 0;
    for (const [m, f] of [...faecher, [deckelIndex, dk]]) {
      const anz = f[0].length / 3;
      if (!anz) continue;
      f.forEach((arr, j) => { for (const x of arr) alle[j].push(x); });
      out.addGroup(start, anz, m); start += anz;
    }
    namen.forEach((nm, j) => out.setAttribute(nm, new THREE.Float32BufferAttribute(alle[j], attr[j].itemSize)));
    out.computeBoundingBox(); out.computeBoundingSphere();
    return out;
  };
  const ergebnis = { vorne: baue(0, n.clone().negate()), hinten: baue(1, n.clone()), deckelIndex };
  if (g !== geo) g.dispose();
  return ergebnis;
}

/** Schnittkanten (Punktpaare) zu geschlossenen Schleifen verketten. */
function sammleSchleifen(segmente) {
  const key = (p) => p.map((x) => Math.round(x * EPS_KEY)).join(',');
  const nachbarn = new Map();
  const punkt = new Map();
  for (const [a, b] of segmente) {
    const ka = key(a), kb = key(b);
    if (ka === kb) continue;
    punkt.set(ka, a); punkt.set(kb, b);
    if (!nachbarn.has(ka)) nachbarn.set(ka, []);
    if (!nachbarn.has(kb)) nachbarn.set(kb, []);
    nachbarn.get(ka).push(kb); nachbarn.get(kb).push(ka);
  }
  const besucht = new Set(), schleifen = [];
  for (const start of nachbarn.keys()) {
    if (besucht.has(start)) continue;
    const s = [];
    let jetzt = start, vorher = null;
    while (jetzt && !besucht.has(jetzt)) {
      besucht.add(jetzt); s.push(punkt.get(jetzt));
      const nb = nachbarn.get(jetzt).find((k) => k !== vorher && !besucht.has(k));
      vorher = jetzt; jetzt = nb;
    }
    if (s.length >= 3) schleifen.push(s);
  }
  return schleifen;
}

/**
 * Mesh an einer Ebene in Welt-Koordinaten zerteilen. Liefert zwei neue Meshes (nicht in der Szene), Geometrie um den eigenen
 * Schwerpunkt zentriert und in Welt-Lage gesetzt – bereit zum Wegfliegen. Materialien: [Oberfläche des Originals, deckelMaterial].
 */
export function zerteileMesh(mesh, ebeneWelt, { deckelMaterial = null } = {}) {
  mesh.updateWorldMatrix(true, false);
  const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
  const punkt = new THREE.Vector3().copy(ebeneWelt.punkt).applyMatrix4(inv);
  const nm = new THREE.Matrix3().getNormalMatrix(inv);
  const normale = new THREE.Vector3().copy(ebeneWelt.normale).applyMatrix3(nm).normalize();
  const { vorne, hinten, deckelIndex } = zerteileGeometrie(mesh.geometry, { punkt, normale });
  if (!vorne || !hinten) { vorne?.dispose(); hinten?.dispose(); return null; }
  const alt = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const mats = alt.slice(0, deckelIndex);
  while (mats.length < deckelIndex) mats.push(alt[0]);
  mats.push(deckelMaterial || alt[0]);
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), skal = new THREE.Vector3();
  mesh.matrixWorld.decompose(pos, quat, skal);
  return [vorne, hinten].map((geo) => {
    const mitte = new THREE.Vector3();
    geo.boundingBox.getCenter(mitte);
    geo.translate(-mitte.x, -mitte.y, -mitte.z);
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mats);
    m.position.copy(mitte).multiply(skal).applyQuaternion(quat).add(pos);
    m.quaternion.copy(quat); m.scale.copy(skal);
    m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow;
    m.userData = { ...mesh.userData, zerteilt: true };
    return m;
  });
}

const deckelGeo = new Map();
/** Flacher Scheiben-Deckel (wenige Dreiecke), liegt in der XZ-Ebene und zeigt nach +Y. */
export function stumpfDeckel(radius, material, segmente = 7) {
  const k = `${radius.toFixed(3)}:${segmente}`;
  if (!deckelGeo.has(k)) deckelGeo.set(k, new THREE.CircleGeometry(radius, segmente).rotateX(-Math.PI / 2));
  const m = new THREE.Mesh(deckelGeo.get(k), material);
  m.userData.stumpfDeckel = true;
  return m;
}

/**
 * Glied am Gelenk lösen: `glied` (Gruppe mit Ursprung im Gelenk) wechselt mit gleicher Welt-Lage an `szene`; Gelenk-Ende des Glieds
 * und Stumpf am Elternteil bekommen je einen Deckel. achse = lokale Richtung vom Gelenk ins Glied (Standard: nach unten).
 */
export function loeseGlied(glied, { szene, deckelMaterial, radius = 0.05, achse = new THREE.Vector3(0, -1, 0) }) {
  const eltern = glied.parent;
  const a = achse.clone().normalize();
  const hoch = new THREE.Vector3(0, 1, 0);
  if (eltern) {                                                    // Stumpf: am Elternteil, zeigt ins (jetzt leere) Glied
    const stumpf = stumpfDeckel(radius, deckelMaterial);
    stumpf.position.copy(glied.position).addScaledVector(a.clone().applyQuaternion(glied.quaternion), 0.004);
    stumpf.quaternion.copy(glied.quaternion).multiply(new THREE.Quaternion().setFromUnitVectors(hoch, a));
    eltern.add(stumpf);
  }
  const ende = stumpfDeckel(radius, deckelMaterial);              // Gelenk-Ende des Glieds, zeigt vom Glied weg
  ende.quaternion.setFromUnitVectors(hoch, a.clone().negate());
  ende.position.copy(a).multiplyScalar(0.004);
  glied.add(ende);
  szene.attach(glied);
  return glied;
}
