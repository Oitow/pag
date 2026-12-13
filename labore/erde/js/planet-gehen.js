// Gehphysik der Erde: Geh-Modus ein/aus, Laufen mit Wandprüfung, Springen, Schwerkraft, Schwimmen, Hindernisse, Boden halten, Landestoß.
// Aus planet.js ausgelagert (Verhalten und Reihenfolge unverändert). Der Spieler-Zustand (`spieler`) bleibt ein gemeinsames Objekt.
// k = Kontext von planet.js: feste Werte direkt, späte/veränderliche Bindungen (erw, turm, hofprobe, auto, neigung, landeAmp …) als Zugriffsfunktionen.
import * as THREE from 'three';

const SPRUNG = 5.2, G_ERDE = 9.81;

export function createGehen(k) {
  const { spieler, cam, oben, vorn, rechts, tmp, boden, fussHoehe, natur, loch, stollen, VOXEL_MODUS, R, AUGE } = k;
  const wandAlt = new THREE.Vector3(), schrittV = new THREE.Vector3();
  const bGehen = document.getElementById('bGehen');

  // Höhe, auf der man steht (Wasser zählt als Boden, im Stollen dessen flacher Boden)
  function gehOberflaeche(v) {
    if (VOXEL_MODUS) return boden(v);
    const sb = stollen.boden(v, AUGE);   // im/am Stollen: dessen flacher Boden
    if (sb !== null) return sb;
    tmp.copy(v).normalize();
    const probe = k.planet.probe(tmp.x, tmp.y, tmp.z, 0.5);
    return Math.max(0, probe.wasser, fussHoehe(tmp.x, tmp.y, tmp.z, probe));
  }

  function setzeGehen(an) {
    if (an) { k.taldemo?.pause(); k.hoflauf = null; }
    spieler.gehen = an; spieler.fallV = 0;
    document.body.classList.toggle('zuFuss', an);   // wildgrund-ui.css: zu Fuß = Leiste + ✋, im Flug = ▲▼ + Tempo
    bGehen.textContent = an ? '🕊' : '🚶';
    bGehen.setAttribute('aria-label', an ? 'Fliegen' : 'Gehen');
    bGehen.classList.toggle('on', an);
    if (an) { k.auto = null; k.neigung = THREE.MathUtils.clamp(k.neigung, -0.6, 0.6); }
  }
  function bauHoehe() {
    const bau = k.erwWelt.dienste.bau?.bodenUnter?.(cam) ?? null;
    const hof = k.hofprobe?.bodenUnter(cam, AUGE) ?? null;
    const dorf = k.dorfprobe?.bodenUnter(cam, AUGE) ?? null;
    const haus = dorf === null ? hof : Math.max(dorf, hof ?? -Infinity);
    return haus === null ? bau : Math.max(haus, bau ?? -Infinity);
  }
  bGehen.onclick = () => {
    setzeGehen(!spieler.gehen);
    if (spieler.gehen) {
      // Vor dem Absetzen die volle Position prüfen. Eine normierte Richtung
      // unterscheidet den Kammerboden nicht vom Gipfel darüber.
      const deck = k.turm?.aufDeck(cam, AUGE);
      const landung = deck ?? Math.max(loch.boden(cam, AUGE) ?? boden(cam), bauHoehe() ?? -Infinity);
      cam.setLength(R + landung + AUGE);
      spieler.amBoden = true;
    }
  };

  // Zu Fuß pro Bild: bewegen, springen, fallen, Hindernisse. o = { vor, seit, hoch, tempo, imWasser, tempoFaktor }. Liefert die Bergab-Klebedistanz (m).
  function zuFuss(dt, { vor, seit, hoch, tempo, imWasser, tempoFaktor }) {
    const { erw, erwWelt } = k;
    if (erw.bewegung(dt, { vor, seit, hoch, tempo: tempoFaktor })) return 0;   // ein Modul (z. B. Gleiter) bewegt den Spieler selbst; Boden-Grenze unten gilt weiter
    let kleben = 0;   // Bergab-Klebedistanz (m): >0 nur, wenn man zu Fuß am Boden lief und nicht springt
    // waagerecht laufen (Blick hoch/runter ändert die Richtung nicht), Sprung mit ▲/Leertaste
    const l = Math.hypot(vor, seit);
    const schritt = schrittV.set(0, 0, 0).addScaledVector(vorn, vor).addScaledVector(rechts, seit);   // eigener Vektor: boden() benutzt tmp
    if (l > 1) schritt.multiplyScalar(1 / l);
    // Steile Wände (Grubenrand, Klippe) kann man nicht hinauflaufen: Schritt verwerfen, wenn der Boden vorn zu steil steigt
    if (spieler.amBoden && !spieler.schwimmt && l > 0) {
      wandAlt.copy(cam);
      const hAlt = gehOberflaeche(cam), weit = tempo * dt;
      cam.addScaledVector(schritt, weit);
      if ((gehOberflaeche(cam) - hAlt) / Math.max(weit, 0.02) > 2.4) cam.copy(wandAlt);   // steiler als ~67°: Wand (springen geht, Rampe graben auch)
    } else cam.addScaledVector(schritt, tempo * dt);
    if (spieler.amBoden && !spieler.schwimmt && hoch <= 0) kleben = 0.6 + tempo * dt * Math.min(l, 1) * 1.5;
    if (imWasser?.drift) cam.addScaledVector(imWasser.drift, imWasser.furt.abdrift * dt);   // vor der Kollision: Stämme/Ufer schieben zurück
    if (hoch > 0 && (spieler.amBoden || spieler.schwimmt)) { spieler.fallV = spieler.schwimmt ? 2.5 : SPRUNG; spieler.amBoden = false; }
    spieler.fallV -= G_ERDE * dt;
    cam.addScaledVector(oben, spieler.fallV * dt);
    // Kollision mit Stämmen und Felsen (waagerecht hinausschieben)
    for (const h of [...natur.naheHindernisse(), ...(erwWelt.dienste.bau?.hindernisse?.(cam, 12) ?? []), ...(k.daemmerwald?.hindernisse ?? []), ...erwWelt.hindernisQuellen.flatMap((q) => q(cam, 12))]) {
      tmp.set(cam.x - h.x, cam.y - h.y, cam.z - h.z);
      const hoehe = tmp.dot(oben);
      if (hoehe > 12 || hoehe < -2) continue;
      tmp.addScaledVector(oben, -hoehe);
      const d = tmp.length(), r = h.r + 0.3;
      if (d < r && d > 1e-4) cam.addScaledVector(tmp, (r - d) / d);
    }
    k.hofprobe?.schiebe(cam, AUGE);
    k.dorfprobe?.schiebe(cam, AUGE);
    // Grabstellen: Tunnelwände schieben, Decke stoppt den Sprung
    if (loch.schiebe(cam, oben, AUGE).decke && spieler.fallV > 0) spieler.fallV = 0;
    return kleben;
  }

  // Nie unter den Boden (Augenhöhe 1,7 m), nie zu weit weg. Zu Fuß: im tiefen Wasser schwimmen (Kopf über Wasser).
  // Liefert { hoeheBoden, g2 } (Höhe über dem Boden, Höhe des Bodens über dem Meer) für den Rest von bild().
  function halteAmBoden(dt, { altPos, kleben, fallVAnfang, warAmBoden }) {
    oben.copy(cam).normalize();
    // Beim Schweben unter Tage dieselben Wände und Decken wie zu Fuß.
    // Sehr schnelle Schritte ganz durch die Wand zurücknehmen, bevor die
    // Höhenfeld-Abfrage den Spieler auf die Bergoberfläche versetzt.
    if (!spieler.gehen && !VOXEL_MODUS && stollen.abstand(altPos.x, altPos.y, altPos.z) < 0) {
      stollen.schiebe(cam, oben, AUGE);
      if (stollen.abstand(cam.x, cam.y, cam.z) > 0 && cam.length() - R < boden(cam)) cam.copy(altPos);
      oben.copy(cam).normalize();
    }
    const turmDeck = spieler.gehen ? k.turm?.aufDeck(cam, AUGE, altPos) ?? null : null;
    if (turmDeck !== null) oben.copy(cam).normalize();
    const pr = k.planet.probe(oben.x, oben.y, oben.z, 0.5);
    const fertigBau = spieler.gehen ? bauHoehe() : null;
    const bau = turmDeck ?? fertigBau;   // Fundament, Boden, Treppe
    const vb = loch.boden(cam, AUGE);   // im Stollen (bzw. ?voxel=1 in einer Grabstelle): dessen Boden, sonst null
    const hG = vb ?? (spieler.gehen && !VOXEL_MODUS ? fussHoehe(oben.x, oben.y, oben.z, pr) : pr.h);
    const unterTage = !VOXEL_MODUS && vb !== null && cam.length() - R < pr.h;
    const wasserH = unterTage ? -Infinity : pr.wasser;   // im Stollen unter dem Meeresspiegel: trocken
    const g2 = Math.max(vb === null ? 0 : -Infinity, hG, wasserH, fertigBau ?? -Infinity);
    spieler.schwimmt = spieler.gehen && bau === null && wasserH > hG + AUGE - 0.3 && cam.length() < R + wasserH + AUGE + 0.5;   // nicht hoch in der Luft über dem Meer
    const minR = R + (spieler.schwimmt ? wasserH + 0.3 : Math.max(hG, wasserH, bau ?? -Infinity) + AUGE), maxR = R + 3e7;
    const lc = cam.length();
    if (lc < minR) { cam.setLength(minR); if (spieler.fallV < 0) spieler.fallV = 0; spieler.amBoden = true; }
    else if (lc > maxR) cam.setLength(maxR);
    else if (spieler.gehen && kleben > 0 && !spieler.schwimmt && lc > minR + 0.05 && lc <= minR + kleben) { cam.setLength(minR); spieler.fallV = 0; spieler.amBoden = true; }   // bergab am Boden bleiben statt hüpfen
    else if (spieler.gehen && lc > minR + 0.05) spieler.amBoden = false;
    if (spieler.gehen && spieler.schwimmt && spieler.fallV < 0) spieler.fallV = Math.max(spieler.fallV, -1);
    const hoeheBoden = cam.length() - R - g2;
    // Landestoß: Aufprallgeschwindigkeit merken (nur wenn man vorher in der Luft war)
    if (spieler.gehen && spieler.amBoden && !warAmBoden && !spieler.schwimmt && fallVAnfang < -3.5) { k.landeAmp = Math.min(0.28, -fallVAnfang * 0.014); k.landeT = 0; }
    return { hoeheBoden, g2, unterTage };
  }

  return { setzeGehen, zuFuss, halteAmBoden };
}
