// Planet-Kamera (Erde-Labor): Darstellung der Kamera je Bild – 3. Person (hinter der Figur, nie im Boden, auch in Gruben und Stollen),
// 1. Person (Kopfwippen, Landestoß) und das Blickfeld (Gleitflug/Sprint weitet leicht). Die Physik-Position `cam` bleibt unberührt.
// `ka` hält die geglätteten Werte (Wackeln, FOV, Landestoß – den setzt planet-gehen.js über planet.js).
import { sichtAnteil } from './bildsprache-sicht.js';
import * as THREE from 'three';
import { P } from './planet-schalter.js';
import { zielO, zielD } from './planet-ziel.js?v=20261210-zielen1';

/**
 * k: { camera, spieler, MENUE, erwWelt, cam, oben, blick, rechts, tmp, loch, stollen, VOXEL_MODUS, R, GEH_TEMPO, Getter: planet, auto }
 */
export function createPlanetKamera(k) {
  const { camera, spieler, MENUE, erwWelt, cam, oben, blick, rechts, tmp, loch, stollen, VOXEL_MODUS, R, GEH_TEMPO } = k;
  const kamOff = new THREE.Vector3(), kamAbs = new THREE.Vector3(), kamZiel = new THREE.Vector3();
  // Kamera-Lebendigkeit (nur Darstellung, die Physik-Position `cam` bleibt unberührt)
  const WACKELN = P.get('wackeln') !== 'aus';
  const FOV_BASIS = 65;
  const letzterBlickort = new THREE.Vector3(Infinity,0,0);
  let letzteListe, nah=[], abstand=1;
  const ka = { landeAmp: 0, landeT: 1, wackelPhase: 0, wackelAmp: 0, fovExtra: 0, kamGlatt: null };   // Landestoß: planet-gehen.js setzt ihn über k
  const daempf = (rate, dt) => 1 - Math.exp(-rate * dt);   // bildratenunabhängige Glättung
  /** Je Bild nach Bewegung und Physik. */
  function update(dt, tempoAnzeige) {
    camera.position.set(0, 0, 0);
    camera.up.copy(oben);
    if (spieler.gehen && MENUE.person !== 1) {
      // 3. Person: Kamera hinter und etwas über der Figur (über die rechte Schulter), nie im Boden
      const fliegt = !!erwWelt.dienste.gleiter?.fliegt?.();   // im Gleiter weiter weg, damit Schirm + Figur ins Bild passen
      const wagen = erwWelt.dienste.zugwagen?.nah;
      if (erwWelt.dienste.eimer) kamOff.copy(blick).multiplyScalar(-3.35).addScaledVector(oben,.8).addScaledVector(rechts,.28);
      else if (wagen) kamOff.copy(blick).multiplyScalar(camera.aspect < .85 ? -8.0 : -7.2).addScaledVector(oben, 1.65).addScaledVector(rechts, camera.aspect < .85 ? .74 : 1.75);
      else kamOff.copy(blick).multiplyScalar(fliegt ? -9 : -4.6).addScaledVector(oben, fliegt ? 2.2 : 1.0).addScaledVector(rechts, fliegt ? 0 : 0.6);
      // weich nachziehen (Wunschversatz → geglätteter Versatz); bei Sprüngen (Ortswechsel, Modus) sofort
      if (!ka.kamGlatt || ka.kamGlatt.distanceTo(kamOff) > 6) ka.kamGlatt = (ka.kamGlatt ?? new THREE.Vector3()).copy(kamOff);
      else ka.kamGlatt.lerp(kamOff, daempf(9, dt));
      kamOff.copy(ka.kamGlatt);
      // Boden-Abstand an Kamera und Mitte zwischen Kamera und Figur prüfen (Hang: Kamera nicht in den Berg)
      let unter = 0;
      for (const f of [1, 0.5]) {
        kamAbs.copy(cam).addScaledVector(kamOff, f);
        const kd = tmp.copy(kamAbs).normalize(), kp = k.planet.probe(kd.x, kd.y, kd.z, 0.5);
        unter = Math.max(unter, R + Math.max(kp.h, kp.wasser) + 0.4 - kamAbs.length());
      }
      // In Grabstellen (Grube, Tunnel): Strahl vom Kopf zur Wunschkamera, bei Fels davor stehen bleiben – nicht hochheben
      if (loch.fest(cam.x, cam.y, cam.z) !== null) {
        // im Stollen: Kamera bleibt im Hohlraum (sonst schaut sie von draußen über den Rand des Mundlochs)
        const imHohl = !VOXEL_MODUS && stollen.abstand(cam.x, cam.y, cam.z) < 0;
        let frei = 1;
        for (let f = 0.05; f <= 1.001; f += 0.05) {
          kamAbs.copy(cam).addScaledVector(kamOff, f);
          let hart = imHohl ? stollen.abstand(kamAbs.x, kamAbs.y, kamAbs.z) > -0.25 : loch.fest(kamAbs.x, kamAbs.y, kamAbs.z);
          if (hart === null) { const kd = tmp.copy(kamAbs).normalize(), kp = k.planet.probe(kd.x, kd.y, kd.z, 0.5); hart = kamAbs.length() < R + Math.max(kp.h, kp.wasser) + 0.2; }
          if (hart) { frei = f - 0.1; break; }
        }
        kamOff.multiplyScalar(Math.max(0.04, frei));
      } else if (unter > 0) kamOff.addScaledVector(oben, unter);
      // Nahe Objekte nur bei einem Schritt oder einem neuen Naturbestand einsammeln.
      const liste=erwWelt.natur?.naheHindernisse();
      if(liste && !fliegt) {
        if(letzteListe!==liste || letzterBlickort.distanceToSquared(cam)>1) {
          nah=erwWelt.natur.alleIm(cam,11);
          letzteListe=liste;
          letzterBlickort.copy(cam);
        }
        const frei=sichtAnteil(cam,oben,kamOff,nah);
        abstand=Math.min(frei,abstand+(frei-abstand)*daempf(7,dt));
        kamOff.multiplyScalar(abstand);
      } else abstand=1;
      camera.position.copy(kamOff);
      camera.lookAt(kamZiel.copy(blick).multiplyScalar(wagen ? 1 : erwWelt.dienste.eimer ? 2 : 12).addScaledVector(oben, fliegt ? 1.2 : -0.6));
      // Zielstrahl = Bildmitte: Richtung Kamera→Blickpunkt, Start am Strahlpunkt nächst dem Spieler (cam = Ursprung der Szene)
      zielD.copy(kamZiel).sub(camera.position).normalize();
      zielO.copy(camera.position).addScaledVector(zielD, Math.max(0, -camera.position.dot(zielD))).add(cam);
    } else {
      ka.kamGlatt = null;
      // 1. Person: Kopfwippen beim Gehen am Boden + Landestoß, nur als Darstellungsversatz
      const gleitet = !!erwWelt.dienste.gleiter?.fliegt?.();
      const laeuft = WACKELN && spieler.gehen && spieler.amBoden && !spieler.schwimmt && !gleitet && !k.auto;
      const v = Math.min(tempoAnzeige, GEH_TEMPO * 2.5);
      ka.wackelAmp += ((laeuft && v > 0.6 ? 1 : 0) - ka.wackelAmp) * daempf(8, dt);
      ka.wackelPhase += dt * v * 1.9;   // ≈ 2 Schritte/s bei Gehtempo
      ka.landeT = Math.min(1, ka.landeT + dt / 0.25);
      const dip = WACKELN ? -ka.landeAmp * Math.sin(Math.PI * ka.landeT) * (1 - ka.landeT) * 1.6 : 0;
      const bobY = Math.sin(ka.wackelPhase * 2) * 0.035 * ka.wackelAmp, bobX = Math.sin(ka.wackelPhase) * 0.02 * ka.wackelAmp;
      camera.position.set(0, 0, 0).addScaledVector(oben, bobY + dip).addScaledVector(rechts, bobX);
      camera.lookAt(tmp.copy(blick).add(camera.position));
      zielD.copy(blick); zielO.copy(cam);
    }
    // Blickfeld: schneller Gleitflug / Sprint weitet leicht, sonst normal
    const gl = !!erwWelt.dienste.gleiter?.fliegt?.();
    const fovZiel = !spieler.gehen ? 0 : gl ? 9 * THREE.MathUtils.smoothstep(tempoAnzeige, 14, 40) : 7 * THREE.MathUtils.smoothstep(tempoAnzeige, GEH_TEMPO * 1.25, GEH_TEMPO * 2);
    ka.fovExtra += (fovZiel - ka.fovExtra) * daempf(3, dt);
    if (Math.abs(camera.fov - (FOV_BASIS + ka.fovExtra)) > 0.01) { camera.fov = FOV_BASIS + ka.fovExtra; camera.updateProjectionMatrix(); }
  }
  return { ka, update };
}
