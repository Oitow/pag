/**
 * @modul    requisiten
 * @zweck    Requisiten im PS2-Look (Eimer, Zuber, Rinne, Fass, Kiste, Korb, Sack, Krug, Laterne, Zaun, Bank, Tisch, Werkzeug, Brunnen, Leiter …): wenig Dreiecke, Detail über gemeinsamen Atlas + Vertexfarben, geteilte Geometrie je Typ, Kollision, Gefäß-Öffnung und Zerbrechen in 3–6 vorgeschnittene Brocken
 * @api      REQUISITEN: [{ name, titel, material, varianten }] ; createRequisit(name, { seed, variante, inhalt, onInhalt }) -> { name, variante, gruppe, mesh, kollision, masse, material, oeffnung?, anker, inhalt, dreiecke, kaputt, brocken, zerbrechen(impuls, punkt?) -> brocken[], schritt(dt, bodenHoehe), dispose() } ; requisitGeometrie(name, { seed, variante }) -> BufferGeometry (geteilt, zum Instanzieren) ; bewegeBrocken(br, dt, boden)
 * @beispiel
 *   import { createRequisit } from '../../engine/models/requisiten/requisiten.js';
 *   const eimer = createRequisit('eimer', { seed: 3, inhalt: { art: 'wasser', liter: 6 }, onInhalt: (e) => pfuetze(e.punkt, e.liter) });
 *   szene.add(eimer.gruppe);
 *   eimer.zerbrechen({ x: 0, y: 2, z: -6 });   // Impuls in N·s (Welt) oder Zahl
 *   // je Bild: eimer.schritt(dt, 0);
 * @tags     requisiten, ps2, lowpoly, eimer, fass, kiste, zuber, rinne, zerbrechen, brocken, kollision, gefaess, instanzierbar
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 *
 * kollision (lokal): { form:'kasten', x,y,z, bx,by,bz (halbe Maße) } | { form:'kapsel', a, b, r }.
 * oeffnung (offene Gefäße): { mitte, radius, radiusUnten, innenHoehe, volumen (Liter), … } – passt zu engine/physik createGefaess.
 * Brocken fliegen mit dem Impuls, springen kurz und bleiben liegen (Boden = Ebene y = bodenHoehe im Elternraum).
 */
import * as THREE from 'three';
import { rng, hashSeed } from '../../core/rng.js';
import { createRequisitenBauer } from './requisiten-bauer.js';
import { requisitenMaterial } from './requisiten-textur.js';
import { GEFAESSE } from './teile-gefaesse.js';
import { HOF } from './teile-hof.js';

const TEILE = { ...GEFAESSE, ...HOF };
export const REQUISITEN = Object.entries(TEILE).map(([name, d]) => ({ name, titel: d.titel, material: d.material, varianten: d.varianten }));

const typen = new Map();
function holeTyp(name, seed, variante) {
  const key = `${name}|${variante}|${seed}`;
  let typ = typen.get(key);
  if (!typ) {
    const def = TEILE[name], b = createRequisitenBauer({ seed: hashSeed('requisit', name, seed, variante) });
    const info = def.bau(b, rng(hashSeed(name, seed, variante)), variante);
    typ = { key, info, geo: b.geometrie(), brocken: b.brocken(), nutzer: 0 };
    typ.geo.computeBoundingBox();
    typen.set(key, typ);
  }
  return typ;
}
const variantVon = (name, v) => Math.max(0, Math.min((TEILE[name].varianten ?? 1) - 1, v | 0));

/** Geteilte Geometrie eines Typs (z. B. für InstancedMesh mit requisitenMaterial()). Nicht disposen. */
export function requisitGeometrie(name, { seed = 1, variante = 0 } = {}) {
  if (!TEILE[name]) throw new Error(`Unbekanntes Requisit: ${name}`);
  const typ = holeTyp(name, seed, variantVon(name, variante));
  typ.nutzer++;   // angeheftet: Instanz-Nutzer geben nie frei
  return typ.geo;
}

const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _box = new THREE.Box3();
/** Ein Brocken-Schritt: Schwerkraft, Drehung, Aufprall mit Dämpfung, dann Ruhe (liegt genau auf). */
export function bewegeBrocken(br, dt, boden = 0) {
  if (br.ruht) return;
  const m = br.mesh;
  br.geschw.y -= 9.81 * dt;
  m.position.addScaledVector(br.geschw, dt);
  const w = br.drehung.length();
  if (w > 1e-4) { _q.setFromAxisAngle(_v.copy(br.drehung).divideScalar(w), w * dt); m.quaternion.premultiply(_q); }
  if (m.position.y - br.halb < boden) {
    m.position.y = boden + br.halb;
    if (br.geschw.y < -1.2) { br.geschw.y *= -0.3; br.geschw.x *= 0.55; br.geschw.z *= 0.55; br.drehung.multiplyScalar(0.5); return; }
    br.geschw.set(0, 0, 0); br.drehung.set(0, 0, 0); br.ruht = true;
    m.updateMatrixWorld(true);
    _box.setFromObject(m, true);
    m.position.y += boden - _box.min.y;
  }
}

/** Requisit bauen. opts: { seed = 1, variante = 0, inhalt = { art, liter } (Standard je Typ), onInhalt({ requisit, art, liter, punkt }) }. */
export function createRequisit(name, { seed = 1, variante = 0, inhalt, onInhalt = null } = {}) {
  const def = TEILE[name];
  if (!def) throw new Error(`Unbekanntes Requisit: ${name}`);
  const v = variantVon(name, variante), typ = holeTyp(name, seed, v), info = typ.info;
  typ.nutzer++;
  const mesh = new THREE.Mesh(typ.geo, requisitenMaterial());
  mesh.name = name;
  const gruppe = new THREE.Group();
  gruppe.name = `requisit:${name}`;
  gruppe.add(mesh);
  let eltern = null, weg = false;
  const masse = info.masse ?? def.masse;

  const obj = {
    name, titel: def.titel, variante: v, seed, gruppe, mesh, masse,
    material: info.material ?? def.material,
    kollision: info.kollision, oeffnung: info.oeffnung, anker: info.anker ?? {},
    inhalt: inhalt ?? info.inhalt ?? { art: null, liter: 0 },
    dreiecke: typ.geo.attributes.position.count / 3,
    brockenZahl: typ.brocken.length,
    kaputt: false, brocken: [],

    /** Zerbricht in die vorgeschnittenen Brocken. impuls: Zahl (N·s, Richtung zufällig nach oben) oder {x,y,z} (N·s, Elternraum). */
    zerbrechen(impuls = 4, punkt = null) {
      if (obj.kaputt || weg) return obj.brocken;
      obj.kaputt = true;
      eltern = gruppe.parent ?? gruppe;
      gruppe.updateWorldMatrix(true, true);
      const r = rng(hashSeed('bruch', name, seed, v));
      const J = typeof impuls === 'number' ? new THREE.Vector3(r() - 0.5, 1, r() - 0.5).normalize().multiplyScalar(impuls)
        : new THREE.Vector3(impuls.x ?? 0, impuls.y ?? 0, impuls.z ?? 0);
      const inv = new THREE.Matrix4().copy(eltern.matrixWorld).invert();
      const zentrum = typ.geo.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(gruppe.matrixWorld).applyMatrix4(inv);
      if (punkt) zentrum.lerp(new THREE.Vector3(punkt.x, punkt.y, punkt.z), 0.5);
      const grund = J.clone().divideScalar(masse), streu = Math.min(3, 0.8 + J.length() / masse * 0.6);
      const mat = requisitenMaterial({ doppelseitig: true });
      for (const st of typ.brocken) {
        const m = new THREE.Mesh(st.geo, mat);
        new THREE.Matrix4().copy(inv).multiply(gruppe.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(st.mitte.x, st.mitte.y, st.mitte.z))
          .decompose(m.position, m.quaternion, m.scale);
        eltern.add(m);
        const raus = m.position.clone().sub(zentrum); raus.y = Math.max(raus.y, 0) + 0.3; raus.normalize();
        const bb = st.geo.boundingBox, halb = Math.min(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) / 2;
        obj.brocken.push({ mesh: m, masse: masse / typ.brocken.length, halb, ruht: false,
          geschw: grund.clone().multiplyScalar(0.7 + r() * 0.6).addScaledVector(raus, streu * (0.6 + r() * 0.8)),
          drehung: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(4 + r() * 8) });
      }
      mesh.visible = false;
      if (obj.inhalt?.liter > 0) {
        const ev = { requisit: obj, art: obj.inhalt.art, liter: obj.inhalt.liter, punkt: zentrum.clone() };
        obj.inhalt = { art: obj.inhalt.art, liter: 0 };
        onInhalt?.(ev);
      }
      return obj.brocken;
    },
    /** Brocken bewegen (nach zerbrechen). bodenHoehe = y des Bodens im Elternraum. */
    schritt(dt, bodenHoehe = 0) {
      const h = Math.min(dt, 1 / 30);
      for (const br of obj.brocken) bewegeBrocken(br, h, bodenHoehe);
    },
    dispose() {
      if (weg) return;
      weg = true;
      for (const br of obj.brocken) br.mesh.removeFromParent();
      obj.brocken.length = 0;
      gruppe.removeFromParent();
      if (--typ.nutzer <= 0) { typ.geo.dispose(); for (const st of typ.brocken) st.geo.dispose(); typen.delete(typ.key); }
    },
  };
  gruppe.userData.requisit = obj;
  return obj;
}
