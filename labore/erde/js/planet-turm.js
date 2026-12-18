// Planet-Turm (Erde-Labor): der Aussichtsturm (Sprung zum Turm / Turmfuß) und das Landen auf einem Startplatz.
// `t` hält den Turmzustand (turm, turmBasis, turmHeimat); späte Bindungen (planet, heimat, neigung, AUGE) kommen über `k`.
import * as THREE from 'three';
import { findePlanetSpawn, landepunktVon } from './planet-spawn.js';
import { createAussichtsturm, TURM_HOEHE } from './aussichtsturm.js?v=waldsicht1';

/**
 * k: { R, SEED, orte, BIOM_ORTE, boden, anker, spieler, cam, oben, vorn, melde, sonneZu, setzeGehen,
 *      Getter: planet, heimat, AUGE; Getter+Setter: neigung }
 */
export function createPlanetTurm(k) {
  const { R, SEED, orte, BIOM_ORTE, boden, anker, spieler, cam, oben, vorn, melde } = k;
  const t = { turm: undefined, turmBasis: undefined, turmHeimat: false };
  function landeAufPlanet({ richtung, hoehe }) {
    oben.fromArray(richtung);
    k.heimat.copy(oben);
    cam.copy(oben).multiplyScalar(R + hoehe + k.AUGE);
    const lon = Math.atan2(oben.z, oben.x);
    vorn.set(-Math.sin(lon), 0, Math.cos(lon));
    k.neigung = -0.08;
    k.sonneZu(oben);
    k.setzeGehen(true);
  }

  function findeStartplatz() {
    const startAnker = [orte.wald, orte.kueste, ...BIOM_ORTE.map(id => orte[id])].map(landepunktVon);
    return findePlanetSpawn(k.planet, startAnker);
  }
  function turmPanorama(mitte, grund) {
    const d = new THREE.Vector3(), richtung = new THREE.Vector3();
    const vor = orte.berg.clone().projectOnPlane(mitte);
    if (vor.lengthSq() < 1e-8) vor.set(-mitte.z, 0, mitte.x);
    vor.normalize();
    const beste = vor.clone();
    let bestwert = -Infinity;
    // Richtungen mit freiem Blick ins Tal bevorzugen, mit Bergsilhouette in der Ferne.
    for (let i = 0; i < 16; i++) {
      richtung.copy(vor).applyAxisAngle(mitte, i * Math.PI / 8);
      let nah = -Infinity, fern = -Infinity;
      for (const distanz of [500, 1400, 3000, 6500]) {
        d.copy(mitte).addScaledVector(richtung, distanz / R).normalize();
        const horizont = (d.dot(mitte) * (R + boden(d)) - R - grund - TURM_HOEHE) / distanz;
        if (distanz <= 1400) nah = Math.max(nah, horizont);
        else fern = Math.max(fern, horizont);
      }
      const wert = -nah + 0.3 * Math.min(0.2, fern);
      if (wert > bestwert) { beste.copy(richtung); bestwert = wert; }
    }
    return beste;
  }
  function bereitTurm() {
    if (t.turm) return t.turm;
    t.turmBasis = findeStartplatz();
    if (!t.turmBasis) return null;
    const d = new THREE.Vector3().fromArray(t.turmBasis.richtung);
    const vor = turmPanorama(d, t.turmBasis.hoehe);
    t.turm = createAussichtsturm({ radius: R, richtung: t.turmBasis.richtung, grund: t.turmBasis.hoehe, blick: vor, seed: SEED });
    anker.add(t.turm.objekt);
    return t.turm;
  }
  function sprungZumTurm() {
    if (!bereitTurm()) return false;
    landeAufPlanet(t.turmBasis);
    t.turm.spawn(k.AUGE, cam);
    vorn.copy(t.turm.blick);
    k.neigung = -0.12;
    t.turmHeimat = true;
    spieler.amBoden = true;
    spieler.schwimmt = false;
    return true;
  }
  function sprungZumTurmfuss() {
    if (!bereitTurm()) return;
    const quer = new THREE.Vector3().crossVectors(t.turm.oben, t.turm.blick).normalize();
    const ankunft = [t.turm.blick, quer, t.turm.blick.clone().negate(), quer.clone().negate()].map(d =>
      landepunktVon(t.turm.oben.clone().addScaledVector(d, 56 / R)));
    const platz = findePlanetSpawn(k.planet, ankunft);
    if (!platz || t.turm.oben.distanceTo(new THREE.Vector3().fromArray(platz.richtung)) * R < 22) {
      melde('Kein ebener Platz am Turmfuß', false);
      return;
    }
    landeAufPlanet(platz);
    spieler.amBoden = true;
    spieler.schwimmt = false;
  }
  return { t, landeAufPlanet, sprungZumTurm, sprungZumTurmfuss };
}
