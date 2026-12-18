// Schwung der Klinge in Ich-Sicht: Wischrichtung = Schlagrichtung, Tempo = Wucht. Die Klinge dreht um die Hand in der Ebene,
// die Zielpunkt und Wischrichtung aufspannen. Phasen: ruhe → schwung → (abprall | steckt → ziehen) → zurueck → ruhe.
import * as THREE from 'three';

const WINKEL = 2.3;              // Bogen eines Schlags (rad)
const LAENGE = 1.05;             // Hand → Spitze (m)
const KLINGE_AB = 0.16;          // Hand → Klingenbeginn (Parierstange)
const lerp = (a, b, t) => a + (b - a) * t;

export function createSchwung(kamera) {
  const f = new THREE.Vector3(), re = new THREE.Vector3(), ob = new THREE.Vector3();
  const hand0 = new THREE.Vector3(), hand = new THREE.Vector3();
  const dMitte = new THREE.Vector3(), achse = new THREE.Vector3(), s3 = new THREE.Vector3(), d = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const ruheD = new THREE.Vector3(), ruheSchneide = new THREE.Vector3();
  const vonD = new THREE.Vector3(), vonH = new THREE.Vector3(), vonS = new THREE.Vector3();
  const aus = { griff: new THREE.Vector3(), spitze: new THREE.Vector3(), schneide: new THREE.Vector3(), hand: new THREE.Vector3(), richtung: new THREE.Vector3() };
  let phase = 'ruhe', phi = 0, omega = 0, tau = 0, dauer = 0.4, faktor = 1, flach = false, zeit = 0;
  let wurfOmega = 0;

  function basis() {
    kamera.updateMatrixWorld();
    kamera.getWorldDirection(f);
    re.setFromMatrixColumn(kamera.matrixWorld, 0).normalize();
    ob.setFromMatrixColumn(kamera.matrixWorld, 1).normalize();
    // Hand unten rechts im Bild – im Hochformat näher zur Mitte, damit Hand und Klinge sichtbar bleiben
    const halbBreite = Math.tan(THREE.MathUtils.degToRad(kamera.fov) / 2) * kamera.aspect * 0.42;
    hand0.copy(kamera.position).addScaledVector(re, Math.min(0.2, halbBreite * 0.75)).addScaledVector(ob, -0.3).addScaledVector(f, 0.42);
    ruheD.copy(f).multiplyScalar(0.8).addScaledVector(ob, 0.4).addScaledVector(re, 0.45).normalize();   // Ruhe: Klinge nach rechts oben weg
    ruheSchneide.copy(re).multiplyScalar(-0.4).addScaledVector(f, 0.3).addScaledVector(ob, 0.8).normalize();
  }

  function setzeAus(dir, h, schneide) {
    aus.hand.copy(h); aus.richtung.copy(dir);
    aus.griff.copy(h).addScaledVector(dir, KLINGE_AB);
    aus.spitze.copy(h).addScaledVector(dir, LAENGE);
    aus.schneide.copy(schneide).addScaledVector(dir, -schneide.dot(dir)).normalize();
  }

  /** Lage im Schlag aus dem Winkel phi (−WINKEL/2 … +WINKEL/2). */
  function lage(p) {
    q.setFromAxisAngle(achse, p);
    d.copy(dMitte).applyQuaternion(q);
    const u = p / (WINKEL / 2);                                     // −1 … 1 über den Bogen
    hand.copy(hand0).addScaledVector(s3, 0.16 * u).addScaledVector(dMitte, 0.28 * Math.cos(u * Math.PI / 2));   // Arm streckt sich zur Mitte
    const schneide = flach ? achse : s3.clone().copy(achse).cross(d);
    setzeAus(d, hand, schneide);
  }

  /**
   * Neuer Schlag. richtung2 = Wischrichtung auf dem Bildschirm {x, y} (y nach unten), ziel = Weltpunkt, durch den der Schlag geht,
   * kraft 0…1 (Tempo der Geste). → false, wenn gerade kein Schlag möglich ist.
   */
  function starte(richtung2, ziel, kraft, { flach: istFlach = false } = {}) {
    if (phase !== 'ruhe' && phase !== 'zurueck') return false;
    basis();
    s3.copy(re).multiplyScalar(richtung2.x).addScaledVector(ob, -richtung2.y).normalize();
    dMitte.copy(ziel).sub(hand0).normalize();
    achse.copy(dMitte).cross(s3);
    if (achse.lengthSq() < 1e-6) achse.copy(re);
    achse.normalize();
    s3.copy(achse).cross(dMitte).normalize();                     // exakt senkrecht zur Klinge in der Mitte
    flach = istFlach;
    dauer = lerp(0.75, 0.28, Math.max(0, Math.min(1, kraft)));
    phase = 'schwung'; tau = 0; faktor = 1; phi = -WINKEL / 2;
    lage(phi);
    return true;
  }

  /** Ergebnis der Klinge verarbeiten: Abprall kehrt den Schwung um, Schnitt bremst, Stecken hält fest. */
  function reagiere(e, dt = 0) {
    if (phase !== 'schwung') return;
    if (e.art === 'abprall') {
      phi -= omega * dt * Math.max(0, 1 - e.zeit + 0.1);           // zurück an die Kontaktstelle (nicht im Stein stecken)
      lage(phi);
      wurfOmega = -Math.max(2, omega) * (0.4 + e.rueckstoss);
      phase = 'abprall'; zeit = 0;
    } else if (e.art === 'stecken') {
      phase = 'steckt';
      vonH.copy(aus.hand); vonD.copy(aus.richtung); vonS.copy(aus.schneide);
      setzeAus(vonD, vonH.copy(e.pose.griff).addScaledVector(vonD, -KLINGE_AB), vonS);
    } else {
      faktor *= 1 - e.bremse;
      if (faktor < 0.15) { phase = 'zurueck'; zeit = 0; merkeVon(); }
    }
  }

  function merkeVon() { vonD.copy(aus.richtung); vonH.copy(aus.hand); vonS.copy(aus.schneide); }

  /** Zurück aus dem Holz. */
  function ziehen() { if (phase !== 'steckt') return false; phase = 'zurueck'; zeit = -0.08; merkeVon(); return true; }

  /** Ein Bild weiter. Liefert true, solange die Klinge Treffer prüfen soll (nur im Schlag). */
  function update(dt) {
    basis();
    if (phase === 'schwung') {
      tau += (dt / dauer) * Math.max(0.25, faktor);
      omega = (WINKEL * Math.PI / (2 * dauer)) * Math.sin(Math.PI * Math.min(1, tau)) * faktor + 1.5;
      phi = Math.min(WINKEL / 2, phi + omega * dt);
      lage(phi);
      if (tau >= 1 || phi >= WINKEL / 2) { phase = 'zurueck'; zeit = 0; merkeVon(); }
      return true;
    }
    if (phase === 'abprall') {                                    // Rückstoß: Schwung läuft zurück und klingt ab
      zeit += dt;
      phi += wurfOmega * dt; wurfOmega *= Math.exp(-7 * dt);
      lage(phi);
      if (zeit > 0.32) { phase = 'zurueck'; zeit = 0; merkeVon(); }
      return false;
    }
    if (phase === 'steckt') return false;
    if (phase === 'zurueck') {
      zeit += dt;
      const t = Math.max(0, Math.min(1, zeit / 0.3)), w = t * t * (3 - 2 * t);
      d.copy(vonD).lerp(ruheD, w).normalize();
      hand.copy(vonH).lerp(hand0, w);
      setzeAus(d, hand, s3.copy(vonS).lerp(ruheSchneide, w));
      if (t >= 1) phase = 'ruhe';
      return false;
    }
    setzeAus(ruheD, hand0, ruheSchneide);
    return false;
  }

  return { starte, reagiere, ziehen, update, aus, get phase() { return phase; }, get omega() { return omega; }, LAENGE };
}
