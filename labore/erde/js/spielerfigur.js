// Spielerfigur (3. Person): Engine-Figur (character-model + character-animator) an den Füßen des Spielers,
// aufrecht zur Ortsnormale, Blick in Laufrichtung. Sichtbar nur in der 3.-Person-Ansicht (welt.ansicht() === 3) und zu Fuß.
// Figur-Aussehen: ?figur=wanderer|ritter|baeuerin|… (engine character-look VORLAGEN). Körper standardmäßig glatt (SDF, ein Netz –
// ~35 Draw-Calls weniger als die Blöcke), ?koerper=bloecke für den alten Klötzchen-Körper.
import { stoffe, standschatten } from './bildsprache.js';
import * as THREE from 'three';
import { createCharacterModel } from '../../../engine/models/character/character-model.js';
import { createAnimator } from '../../../engine/models/character/character-animator.js';
import { VORLAGEN } from '../../../engine/models/character/character-look.js';

const AUGE = 1.7;

export function createSpielerfigur(welt) {
  const P = new URLSearchParams(globalThis.location?.search || '');
  const figurwahl = VORLAGEN[P.get('figur')] || VORLAGEN.wanderer;
  const look = figurwahl === VORLAGEN.wanderer ? {
    ...figurwahl,
    oberteil: { ...figurwahl.oberteil, farbe: stoffe.wolle, akzent: stoffe.saum },
    schal: { stil: 'schal', farbe: stoffe.tuch, akzent: stoffe.saum },
    kopfbedeckung: { ...figurwahl.kopfbedeckung, farbe: '#41473e' },
    umhang: { ...figurwahl.umhang, farbe: '#394647' }
  } : figurwahl;
  const kontakt = standschatten(welt);
  const modell = createCharacterModel({ look, seed: 7, schatten: true, mimik: true, koerper: P.get('koerper') === 'bloecke' ? 'bloecke' : 'organisch' });
  const anim = createAnimator(modell, { seed: 7, hang: false });
  // Werkzeug in der rechten Hand: Axt (Stiel + Kopf), nur wenn eine in der Tasche ist
  const axt = new THREE.Group();
  const holz = new THREE.MeshStandardMaterial({ color: stoffe.leder, roughness: 0.9 }), eisen = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.45, metalness: 0.6 });
  const stiel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.62, 6), holz);
  const kopf = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.16), eisen);
  stiel.position.y = -0.18; kopf.position.set(0, -0.44, 0.06);
  axt.add(stiel, kopf);
  axt.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  modell.befestigen('handR', axt);
  const huelle = new THREE.Group();          // trägt Lage + Drehung auf der Kugel; modell.root bleibt lokal (y = oben, +z = vorn)
  huelle.add(modell.root);
  welt.anker.add(huelle);
  welt.bewegt?.(huelle);   // Figur läuft: jedes Bild frisch in die Sonnenschattenkarte (schatten-cache.js)

  const fuss = new THREE.Vector3(), vorher = new THREE.Vector3(), quer = new THREE.Vector3(), m = new THREE.Matrix4();
  const handL = new THREE.Vector3(), handR = new THREE.Vector3();
  const richtung = new THREE.Vector3(0, 0, 1);
  let erstes = true, vornBis = 0, beugen = 0, heben = 0;
  // Dienst für Kampf und Fackel (Verträge: docs/plaene/NACHT-GEGNER.md §3). Wirkt auch in der Ich-Sicht (Figur dann unsichtbar).
  // hand = 'handL' | 'handR'. axtAus = true blendet das Beil der rechten Hand aus (z. B. wenn dort eine Waffe hängt).
  const figur = {
    befestigen: (hand, obj) => modell.befestigen(hand, obj),
    loesen: (obj) => modell.loesen(obj),
    spiele: (clip, o) => anim.spiele(clip, o),
    stoppe: (clip) => anim.stoppe(clip),
    treffer: (...a) => anim.treffer(...a),
    umfallen: (...a) => anim.umfallen(...a),
    aufstehen: (dauer) => anim.aufstehen(dauer),
    blickNachVorn(sek) { vornBis = Math.max(vornBis, sek); },   // so lange schaut die Figur wie die Kamera (Schlag, Block)
    axtAus: false,
    get sichtbar() { return huelle.visible; },
    get huelle() { return huelle; },
  };
  welt.dienste.figur = figur;
  const zustand = { tempo: 0, amBoden: true, vel: { y: 0 }, imWasser: false, eintauchen: 0, gleitet: false };

  function update(dt) {
    const sp = welt.spieler();
    const zeigen = sp.gehen && welt.ansicht?.() === 3;
    huelle.visible = zeigen;
    if (!zeigen) kontakt.update(null, false);
    const wagen = welt.dienste.zugwagen;
    axt.visible = !welt.dienste.eimer && !wagen?.zug && !figur.axtAus && (welt.inventar.zaehle?.('axt') > 0 || welt.inventar.zaehle?.('eisenaxt') > 0 || welt.inventar.zaehle?.('kupferaxt') > 0);
    vornBis = Math.max(0, vornBis - dt);
    if (!zeigen) { erstes = true; return; }
    // Füße: unter dem Auge entlang der Ortsnormale
    fuss.copy(welt.cam).addScaledVector(welt.oben, -AUGE);
    const fliegt = !!welt.dienste.gleiter?.fliegt?.();
    if (fliegt) fuss.addScaledVector(welt.oben, 0.4);
    kontakt.update(fuss, sp.amBoden && !sp.schwimmt && !fliegt);
    // Tempo aus der Bewegung (waagerecht), Blick in Laufrichtung – steht er, schaut er wie die Kamera
    if (!erstes && dt > 0) {
      quer.subVectors(fuss, vorher).projectOnPlane(welt.oben);
      const v = quer.length() / dt;
      zustand.tempo = Math.min(12, v);
      if (vornBis > 0) richtung.lerp(welt.vorn, Math.min(1, dt * 12)).projectOnPlane(welt.oben).normalize();
      else if (v > 0.4) richtung.copy(quer).normalize();
      else richtung.lerp(welt.vorn, Math.min(1, dt * 3)).projectOnPlane(welt.oben).normalize();
    } else richtung.copy(welt.vorn);
    if (wagen?.zug && wagen.richtung.lengthSq() > .1) richtung.copy(wagen.richtung).projectOnPlane(welt.oben).normalize();
    const griff = welt.dienste.eimer?.griffRichtung;
    if (griff) richtung.copy(griff);
    erstes = false;
    vorher.copy(fuss);
    zustand.amBoden = sp.amBoden || sp.schwimmt;
    zustand.vel.y = sp.fallV;
    zustand.imWasser = sp.schwimmt; zustand.eintauchen = sp.schwimmt ? 0.8 : 0;
    zustand.gleitet = fliegt;
    // Lage: Basis x = oben × vorn, y = oben, z = vorn
    quer.crossVectors(welt.oben, richtung).normalize();
    m.makeBasis(quer, welt.oben, richtung);
    huelle.quaternion.setFromRotationMatrix(m);
    huelle.position.copy(fuss);
    anim.update(dt, zustand);
    if (wagen?.zug) {
      const { knochen: k, sockel } = modell.rig;
      k.torso.rotation.x = .13;
      k.schulterL.rotation.set(.39, 0, .16);
      k.schulterR.rotation.set(.39, 0, -.16);
      k.ellbogenL.rotation.set(-.37, 0, 0);
      k.ellbogenR.rotation.set(-.37, 0, 0);
      sockel.handL.getWorldPosition(handL).sub(welt.anker.position);
      sockel.handR.getWorldPosition(handR).sub(welt.anker.position);
      wagen.handlage(handL, handR);
    }
    const eimer = welt.dienste.eimer;
    if (eimer) {
      const { knochen: k, sockel } = modell.rig;
      const folge = 1 - Math.exp(-13 * dt);
      beugen += (Number(eimer.tauchen) - beugen) * folge;
      heben += (Number(eimer.giessen) - heben) * folge;
      // Beim Vornüberbeugen muss die Schulter die Rumpfdrehung ausgleichen.
      k.basis.position.y -= .27 * beugen;
      k.torso.rotation.x += .68 * beugen;
      for (const bein of [k.huefteL, k.huefteR]) bein.rotation.x -= .87 * beugen;
      for (const knie of [k.knieL, k.knieR]) knie.rotation.x += 1.6 * beugen;
      k.schulterR.rotation.set(-.2 - 1.12 * heben - 1.03 * beugen,0,-.39 + .15 * beugen);
      k.ellbogenR.rotation.set(-.19,0,0);
      sockel.handR.getWorldPosition(handR).sub(welt.anker.position);
      eimer.handlage(handR);
    }
    modell.updateGesicht?.(dt);
  }

  return {
    name: 'spielerfigur',
    update,
    dispose() { kontakt.dispose(); if (welt.dienste.figur === figur) delete welt.dienste.figur; stiel.geometry.dispose(); kopf.geometry.dispose(); holz.dispose(); eisen.dispose(); welt.anker.remove(huelle); anim.dispose?.(); modell.dispose(); },
  };
}
