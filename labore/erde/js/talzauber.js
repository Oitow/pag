import { zielO, zielD } from './planet-ziel.js?v=20261210-zielen1';
import { createBannstein } from './bannstein.js';
import { rng } from '../../../engine/core/rng.js';
import { URGEWALTEN, WELTZAUBER, createWeltmagie } from './weltmagie.js';
import { createRiss } from '../../../engine/gameplay/grosszauber-riss.js';
import { createRissAnsicht } from '../../../engine/render/grosszauber-riss.js';
import * as THREE from 'three';
import { createHorde } from '../../../engine/gameplay/horde.js';
import { createRatte } from '../../../engine/models/kreaturen/ratte.js';
import { createHordeMesh } from '../../../engine/render/horde-mesh.js';
import { createGrosszauber } from '../../../engine/gameplay/grosszauber.js';
import { createSturm } from '../../../engine/gameplay/grosszauber-sturm.js';
import { createWand } from '../../../engine/gameplay/grosszauber-wand.js';
import { createWelle } from '../../../engine/gameplay/grosszauber-welle.js';
import { createGrosszauberMesh } from '../../../engine/render/grosszauber-mesh.js';
import { createSturmAnsicht } from '../../../engine/render/grosszauber-sturm.js';
import { createWandAnsicht } from '../../../engine/render/grosszauber-wand.js';
import { createWelleAnsicht } from '../../../engine/render/grosszauber-welle.js';
import { createZauberEffekte } from '../../../engine/render/zauber-effekte.js';

const MAX_HORDE = 192;
const MAX_ENTFERNUNG = 220;
const MAX_KRATER = 32;

export function createTalzauber({ anker, planet, cam, vorn, blick, seed, verforme, beiMeteor = () => {}, melde = () => {} }) {
  const R = planet.radius;
  const gruppe = new THREE.Group();
  anker.add(gruppe);
  const ursprung = new THREE.Vector3(), oben = new THREE.Vector3();
  const rechts = new THREE.Vector3(), vor = new THREE.Vector3();
  const hilfe = new THREE.Vector3(), strahl = new THREE.Vector3();
  const raster = new Map(), meteore = [];
  let gesetzt = false, krater = 0, hordenZiel = null;
  let rasterVersion = -1, explosionRest = 0;
  const probe = (d) => planet.probe(d.x, d.y, d.z, 1);
  function ort(x, z, aus) {
    return aus.copy(ursprung).addScaledVector(rechts, x).addScaledVector(vor, z).normalize();
  }
  function lokal(welt) {
    hilfe.copy(welt).sub(ursprung);
    return { x: hilfe.dot(rechts), y: hilfe.dot(oben), z: hilfe.dot(vor) };
  }
  function bodenWasser(x, z) {
    const i = Math.floor(x), j = Math.floor(z);
    const version = planet.eingriffe.version + planet.feld.version;
    if (version !== rasterVersion || raster.size >= 4096) { raster.clear(); rasterVersion = version; }
    const key = i + ',' + j;
    let flaeche = raster.get(key);
    if (!flaeche) {
      const d = ort(i + 0.5, j + 0.5, hilfe);
      const { h, wasser } = probe(d);
      const rad = d.dot(oben);
      flaeche = { boden: (R + h) * rad - ursprung.length(), wasser: (R + wasser) * rad - ursprung.length() };
      raster.set(key, flaeche);
    }
    return flaeche;
  }
  const basis = { bodenHoehe: (x, z) => bodenWasser(x, z).boden, wasserHoehe: (x, z) => bodenWasser(x, z).wasser };
  const gross = createGrosszauber({ arten: { riss: createRiss, sturm: createSturm, wand: createWand, welle: createWelle }, welt: basis, seed, max: 4 });
  const bilder = createGrosszauberMesh({ arten: { riss: createRissAnsicht, sturm: createSturmAnsicht, wand: createWandAnsicht, welle: createWelleAnsicht }, welt: basis });
  const horde = createHorde({ welt: gross.adapter(basis), seed, max: MAX_HORDE });
  const ratte = createRatte({ seed });
  const ratten = createHordeMesh({ modelle: { ratte: ratte.frames }, max: MAX_HORDE, schatten: false });
  const effekte = createZauberEffekte({ seed, maxPartikel: 440 });
  gruppe.add(ratten.gruppe, bilder.gruppe, effekte.gruppe);
  const zufall = rng(seed);
  const bannstein = createBannstein({ gruppe, welt: basis, horde, max: MAX_HORDE, zufall, melde });
  let magie, unwetter;
  function punktImKreis(p, radius) {
    const winkel = zufall() * Math.PI * 2, r = Math.sqrt(zufall()) * radius;
    const x = p.x + Math.cos(winkel) * r, z = p.z + Math.sin(winkel) * r;
    return { x, y: basis.bodenHoehe(x, z), z };
  }
  function wetterTakt() {
    const { ziel, art } = unwetter;
    const p = punktImKreis(ziel, 14);
    if (art === 'schauer') {
      meteore.push({ ziel: p, rest: 0.8 });
      effekte.sturz(p, { hoehe: 48, dauer: 0.8, groesse: 2.2 });
      return;
    }
    if (art === 'sintflut') {
      magie.boden('wasser', p, 5);
      effekte.funken({ ...p, y: p.y + 9 }, { farbe: 0x9ecfff, anzahl: 45, schwerkraft: 32, tempo: 4, dauer: 1, groesse: 0.4 });
      if (unwetter.takte % 3) return;
    }
    const w = horde.ziele.find(w => !w.tot && Math.hypot(p.x - w.x, p.z - w.z) < 10);
    const ende = w ?? p;
    effekte.blitz([{ x: p.x, y: p.y + 25, z: p.z }, ende], { farbe: 0xdff0ff });
    if (w) magie.treffer({ ziel: w, schaden: 18 }, 'blitz');
    magie.boden('blitz', ende, 3);
  }
  function rahmen(d, h) {
    oben.copy(d);
    rechts.crossVectors(oben, vorn).normalize();
    vor.crossVectors(rechts, oben).normalize();
    gruppe.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(rechts, oben, vor));
    ursprung.copy(d).multiplyScalar(R + h);
    gruppe.position.copy(ursprung);
    raster.clear();
    horde.leeren();
    hordenZiel = null;
    gross.leeren();
    unwetter = null;
    bannstein.beende();
    magie?.dispose();
    magie = createWeltmagie({ welt: basis, gruppe, horde, fx: effekte, melde });
    gesetzt = true;
  }
  function amStrahl(t) {
    strahl.copy(zielO).addScaledVector(zielD, t);
    const l = strahl.length();
    const p = probe(hilfe.copy(strahl).divideScalar(l));
    return l - R - Math.max(p.h, p.wasser, 0);
  }
  function zielpunkt() {
    // Radialer Geländetest entlang des Fadenkreuzes, unabhängig vom aktuellen Kachel-LOD.
    for (let t = 3; t <= MAX_ENTFERNUNG; t += 3) {
      if (amStrahl(t) > 0) continue;
      let a = Math.max(0, t - 3), b = t;
      for (let i = 0; i < 7; i++) {
        const m = (a + b) / 2;
        if (amStrahl(m) > 0) a = m;
        else b = m;
      }
      amStrahl(b);
      return strahl;
    }
    return null;
  }
  function einschlag(p, meteor) {
    const radius = meteor ? 12 : 7, tiefe = meteor ? 4.5 : 2;
    const d = ort(p.x, p.z, new THREE.Vector3());
    const { h, wasser } = probe(d);
    const graben = krater < MAX_KRATER && h >= Math.max(0, wasser);
    if (graben) {
      verforme(d.toArray(), radius, -tiefe);
      krater++;
    }
    const farbe = meteor ? 0xff7532 : 0xffba57;
    effekte.ring(p, { radius: radius * 2, farbe, dauer: 0.75 });
    effekte.funken(p, { farbe, anzahl: 90, tempo: 17, hoch: 8, groesse: 1, dauer: 1.6, schwerkraft: 11 });
    effekte.funken(p, { farbe: 0xc98e60, anzahl: 46, tempo: 6, hoch: 3, groesse: 2, dauer: 2.4, schwerkraft: 2 });
    for (const w of horde.wesen) {
      if (w.tot) continue;
      const x = w.x - p.x, z = w.z - p.z, d = Math.hypot(x, z);
      const kraft = 1 - d / (radius * 1.7);
      if (kraft > 0) horde.schade(w, kraft * 110, { umwerfen: true, stoss: { x: x / Math.max(1, d) * kraft * 18, y: 7 + kraft * 13, z: z / Math.max(1, d) * kraft * 18 } });
    }
    magie.boden('feuer', p, radius);
    return graben;
  }
  return {
    get lebend() { return horde.anzahl; },
    get belagerung() { return bannstein.status; },
    get krater() { return krater; },
    wirke(art) {
      if (art === 'explosion' && explosionRest > 0) return 'Explosion klingt ab.';
      const treffer = zielpunkt();
      if (!treffer) return 'Ins Gelände zielen – bis 220 m.';
      if (meteore.length && (art === 'meteor' || treffer.distanceTo(ursprung) > 300)) return 'Meteor ist unterwegs.';
      const d = treffer.clone().normalize();
      const p = probe(d);
      if ((art === 'horde' || art === 'bannstein') && p.h < Math.max(0, p.wasser)) return 'Horde auf trockenem Boden platzieren.';
      if (!gesetzt || treffer.distanceTo(ursprung) > 300) rahmen(d, Math.max(0, p.h, p.wasser));
      const ziel = lokal(treffer);
      if (art === 'bannstein') return bannstein.ziel ? 'Die Belagerung läuft.' : bannstein.starte(ziel);
      if (art === 'horde') {
        hordenZiel = { ...ziel, radius: 2 };
        let n = 0;
        for (let i = 0; i < 48 && horde.wesen.length < MAX_HORDE; i++) {
          const winkel = i * 2.39996323;
          const radius = 4 + 19 * Math.sqrt((i + 1) / 48);
          const x = ziel.x + Math.cos(winkel) * radius, z = ziel.z + Math.sin(winkel) * radius;
          if (basis.bodenHoehe(x, z) < basis.wasserHoehe(x, z)) continue;
          n += !!horde.spawne(i % 9 === 0 ? 'riesenratte' : 'ratte', x, z, { skala: i % 9 === 0 ? 3.2 : 2.0 });
        }
        return n ? n + ' Gegner sammeln sich am Ziel.' : 'Horde voll oder kein trockener Spawnplatz.';
      }
      if (art === 'meteor' || art === 'explosion') {
        if (art === 'meteor') {
          meteore.push({ ziel, rest: 1.15 });
          effekte.sturz(ziel, { hoehe: 62, dauer: 1.15, groesse: 3.8, farbe: 0xff6834 });
          return 'Meteor im Anflug.';
        }
        explosionRest = 0.2;
        return einschlag(ziel, false) ? 'Explosion am Ziel · Krater entstanden.' : 'Explosion am Ziel.';
      }
      const von = lokal(cam);
      von.y = basis.bodenHoehe(von.x, von.z);
      const yaw = Math.atan2(ziel.x - von.x, ziel.z - von.z);
      if (['schauer', 'sintflut', 'blitzsturm'].includes(art)) {
        if (unwetter) return 'Ein Flächenzauber ist noch aktiv.';
        unwetter = { art, ziel, rest: 0, takte: art === 'sintflut' ? 18 : 6 };
        return URGEWALTEN[art];
      }
      if (art === 'blink') {
        const delta = treffer.clone().sub(cam).clampLength(0, 40);
        cam.add(delta);
        const dir = cam.clone().normalize(), grund = probe(dir);
        cam.setLength(Math.max(cam.length(), R + Math.max(grund.h, grund.wasser, 0) + 2));
        effekte.ring(lokal(cam), { radius: 3, farbe: 0xc98bff });
        return 'Blinzeln';
      }
      if (art === 'beben') {
        for (let i = 0; i < 4; i++) {
          const a = yaw + i * Math.PI / 2;
          const ende = { x: ziel.x + 20 * Math.sin(a), z: ziel.z + 20 * Math.cos(a) };
          gross.wirke('riss', { von: ziel, punkt: ende, yaw: a, kraft: 1.1 });
        }
        if (krater < MAX_KRATER && p.h >= Math.max(0, p.wasser)) {
          verforme(d.toArray(), 14, -2.5);
          krater++;
        }
        return 'Erdbeben';
      }
      if (art === 'hurrikan') {
        gross.wirke('sturm', { von, punkt: ziel, yaw, kraft: 2.8 });
        return 'Hurrikan';
      }
      if (Object.hasOwn(WELTZAUBER, art)) return magie.wirke(art, ziel, yaw);
      const id = gross.wirke(art, { von, punkt: ziel, yaw, kraft: 1.45 });
      return id != null ? { riss: 'Erdriss', sturm: 'Tornado', wand: 'Erdwall', welle: 'Flutwelle' }[art] : 'Zu viele Zauber aktiv.';
    },
    update(dt, hoehePx) {
      if (!gesetzt) return;
      explosionRest = Math.max(0, explosionRest - dt);
      for (let i = meteore.length - 1; i >= 0; i--) {
        const m = meteore[i];
        m.rest -= dt;
        if (m.rest <= 0) {
          meteore.splice(i, 1);
          beiMeteor(einschlag(m.ziel, true));
        }
      }
      if (unwetter && (unwetter.rest -= dt) <= 0) {
        wetterTakt();
        unwetter.rest = 0.38;
        if (--unwetter.takte === 0) unwetter = null;
      }
      magie.update(dt);
      for (const e of gross.update(dt, horde.ziele)) {
        for (const t of e.treffer) magie.treffer(t, { welle: 'wasser', riss: 'feuer', wand: 'erde', sturm: 'wind' }[e.art]);
        if (e.typ === 'blitz') effekte.blitz(e.punkte, { farbe: 0xdff0ff });
        if (e.typ === 'funken') effekte.funken(e.pos, e.opts);
        if (e.typ === 'ring') effekte.ring(e.pos, e.opts);
      }
      const ereignisse = horde.update(dt, bannstein.ziel ?? hordenZiel);
      bannstein.update(dt, ereignisse);
      ratten.update(horde.wesen);
      bilder.update(dt, gross.aktive);
      effekte.update(dt, { hoehePx });
    },
  };
}
