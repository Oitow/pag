/**
 * @modul    klinge-teile
 * @zweck    Abgetrennte Teile (Glieder, Hälften, Splitter) fliegen mit Impuls und Drehung, landen, kippen über die tiefste Ecke, rollen aus und bleiben liegen – leichter Starrkörper ohne Physik-Engine, Pool mit Höchstzahl (älteste verschwinden)
 * @api      createTeilePool({ szene, max, bodenHoehe, schwerkraft, reibung, sprung }) -> { wirf(obj, { geschwindigkeit, drehung, masse, besitzt }), update(dt), anzahl, ruhend, leere(), dispose() }
 * @beispiel
 *   import { createTeilePool } from '../../engine/render/klinge-teile.js';
 *   const pool = createTeilePool({ szene, max: 30, bodenHoehe: (x, z) => gelaende.hoehe(x, z) });
 *   pool.wirf(arm, { geschwindigkeit: { x: 2, y: 3, z: 0 }, drehung: { x: 0, y: 4, z: 9 } });
 *   // je Bild: pool.update(dt);
 * @tags     klinge, teile, abtrennen, physik, starrkoerper, pool, kampf, render
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 *
 * Kontakt: je Bild die tiefste Ecke der (wenigen) Eckpunkte gegen den Boden → Stoß mit Rückprall und Reibung am Kontaktpunkt.
 * Das kippt Teile realistisch auf ihre flache Seite. Trägheit als Kugel (0.4 m r²). Ruhe nach 0.4 s fast ohne Bewegung.
 * Eckpunkte werden je Teil höchstens ~120 gelesen (ausgedünnt), damit 30 Teile billig bleiben.
 */
import * as THREE from 'three';

const MAX_ECKEN = 120;

function sammleEcken(obj) {
  const ecken = [];
  obj.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  obj.traverse((o) => {
    const p = o.geometry?.attributes?.position;
    if (!o.isMesh || !p) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    const schritt = Math.max(1, Math.floor(p.count / MAX_ECKEN));
    for (let i = 0; i < p.count; i += schritt) ecken.push(v.fromBufferAttribute(p, i).applyMatrix4(m).clone());
  });
  return ecken;
}

export function createTeilePool({ szene, max = 30, bodenHoehe = () => 0, schwerkraft = 9.81, reibung = 0.6, sprung = 0.25 } = {}) {
  const teile = [];
  const w = new THREE.Vector3(), r = new THREE.Vector3(), vk = new THREE.Vector3(), j = new THREE.Vector3(), t = new THREE.Vector3();
  const tiefste = new THREE.Vector3(), dq = new THREE.Quaternion(), achse = new THREE.Vector3();

  function entferne(teil) {
    teil.obj.parent?.remove(teil.obj);
    if (teil.besitzt) teil.obj.traverse((o) => { if (o.geometry && !o.userData.stumpfDeckel) o.geometry.dispose(); });
  }

  /** obj (schon in Welt-Lage, Eltern = Szene oder wird es) wegwerfen. geschwindigkeit m/s, drehung rad/s (Welt-Achsen). */
  function wirf(obj, { geschwindigkeit = { x: 0, y: 0, z: 0 }, drehung = { x: 0, y: 0, z: 0 }, masse = 1, besitzt = true } = {}) {
    if (obj.parent !== szene) szene.attach(obj);
    const ecken = sammleEcken(obj);
    let rad = 0.05;
    for (const e of ecken) rad = Math.max(rad, e.length());
    teile.push({ obj, ecken, rad, masse, besitzt, v: new THREE.Vector3().copy(geschwindigkeit), w: new THREE.Vector3().copy(drehung), ruhe: 0, schlaeft: false,
      altP: obj.position.clone(), altQ: obj.quaternion.clone() });
    while (teile.length > max) entferne(teile.shift());
  }

  function schritt(teil, dt) {
    const { obj, v } = teil;
    const om = teil.w;
    v.y -= schwerkraft * dt;
    obj.position.addScaledVector(v, dt);
    const wl = om.length();
    if (wl > 1e-6) { dq.setFromAxisAngle(achse.copy(om).multiplyScalar(1 / wl), wl * dt); obj.quaternion.premultiply(dq); }
    // tiefste Ecke suchen (Welt-Lage relativ zum Schwerpunkt = Objekt-Ursprung)
    let tiefY = Infinity;
    for (const e of teil.ecken) {
      r.copy(e).multiply(obj.scale).applyQuaternion(obj.quaternion);
      const y = obj.position.y + r.y - bodenHoehe(obj.position.x + r.x, obj.position.z + r.z);
      if (y < tiefY) { tiefY = y; tiefste.copy(r); }
    }
    if (tiefY >= 0) return false;
    // Kontaktpunkt = Mittel aller Ecken, die fast so tief liegen (flach aufliegende Seite → kein Kippeln zwischen Ecken)
    let anz = 0;
    r.set(0, 0, 0);
    for (const e of teil.ecken) {
      vk.copy(e).multiply(obj.scale).applyQuaternion(obj.quaternion);
      const y = obj.position.y + vk.y - bodenHoehe(obj.position.x + vk.x, obj.position.z + vk.z);
      if (y < tiefY + 0.01) { r.add(vk); anz++; }
    }
    if (anz > 1) r.multiplyScalar(1 / anz); else r.copy(tiefste);
    obj.position.y -= tiefY;                                      // aus dem Boden schieben
    const I = 0.4 * teil.masse * teil.rad * teil.rad;
    vk.copy(om).cross(r).add(v);                                  // Geschwindigkeit am Kontaktpunkt
    if (vk.y < 0) {
      const rn = w.set(0, 1, 0).cross(r);                         // r × n
      const e = vk.y < -0.8 ? sprung : 0;                       // langsame Kontakte: kein Hüpfen (ruhiges Liegen)
      const jn = -(1 + e) * vk.y / (1 / teil.masse + rn.lengthSq() / I);
      j.set(0, jn, 0);
      v.addScaledVector(j, 1 / teil.masse);
      om.addScaledVector(w.copy(r).cross(j), 1 / I);
      // Reibung am Kontaktpunkt (quer)
      vk.copy(om).cross(r).add(v);
      t.set(vk.x, 0, vk.z);
      const vt = t.length();
      if (vt > 1e-5) {
        t.multiplyScalar(1 / vt);
        const rt = w.copy(r).cross(t);
        const jt = Math.min(reibung * jn, vt / (1 / teil.masse + rt.lengthSq() / I));
        j.copy(t).multiplyScalar(-jt);
        v.addScaledVector(j, 1 / teil.masse);
        om.addScaledVector(w.copy(r).cross(j), 1 / I);
      }
    }
    return true;
  }

  function update(dt) {
    if (!(dt > 0)) return;
    const h = Math.min(dt, 1 / 30);
    const n = h > 1 / 59 ? 2 : 1;                                 // zwei Unterschritte bei großem dt: weniger Durchdringen
    for (const teil of teile) {
      if (teil.schlaeft) continue;
      let beruehrt = false;
      for (let i = 0; i < n; i++) beruehrt = schritt(teil, h / n) || beruehrt;
      if (beruehrt) { teil.v.multiplyScalar(Math.exp(-2 * h)); teil.w.multiplyScalar(Math.exp(-5 * h)); }  // Flächenreibung am Boden
      const weg = teil.obj.position.distanceTo(teil.altP) / h, dreh = teil.obj.quaternion.angleTo(teil.altQ) / h;
      teil.altP.copy(teil.obj.position); teil.altQ.copy(teil.obj.quaternion);
      const still = beruehrt && weg < 0.12 && dreh < 0.6;          // gemessene Bewegung (Geschwindigkeit enthält das Kontakt-Zittern)
      teil.ruhe = still ? teil.ruhe + h : 0;
      if (teil.ruhe > 0.4) { teil.schlaeft = true; teil.v.set(0, 0, 0); teil.w.set(0, 0, 0); }
    }
  }

  return {
    wirf,
    update,
    get anzahl() { return teile.length; },
    get ruhend() { return teile.filter((x) => x.schlaeft).length; },
    leere() { for (const x of teile) entferne(x); teile.length = 0; },
    dispose() { for (const x of teile) entferne(x); teile.length = 0; },
  };
}
