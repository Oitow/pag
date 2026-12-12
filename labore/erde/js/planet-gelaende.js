// Gelände-Eingriffe der Erde: Gruben (Voxel/Höhenfeld), Stollen, Höhlen-Flecken, Werkzeug-Aktionen und der Kachel-Neubau nach jedem Eingriff.
// Aus planet.js ausgelagert (Verhalten unverändert); künftige Heimat des Gelände-Journals (docs/plaene/FUNDAMENT.md F2).
// k = Kontext von planet.js: feste Werte direkt, späte/veränderliche Bindungen (strom, grasTeppich, worker, wi, kachelVersion) als Zugriffsfunktionen.
import * as THREE from 'three';
import { createVoxelErde } from './voxel-erde.js';
import { createStollen } from './stollen.js?v=20261212-berg1';
import { createAktionen } from './aktionen.js?v=20261212-berg1';
import { verbindeStollen } from './gelaende-arten.js';

export function createPlanetGelaende(k) {
  const { planet, scene, voxelMat, stollenMat, VOXEL_MODUS, stand, P, SEED, R, natur, eingriffe, feld, inventar, wasserU, betroffen, speichern, markenMeshes, markenAktualisieren } = k;
  const voxelGruppe = new THREE.Group();
  scene.add(voxelGruppe);
  const sende = (job) => { if (!k.worker.length) return false; k.worker[k.wi++ % k.worker.length].postMessage(job); return true; };
  const voxel = createVoxelErde({
    THREE, planet, gruppe: voxelGruppe, material: voxelMat, zustand: VOXEL_MODUS ? stand?.voxel : null,
    sende,
  });
  // Stollen (Standard): waagerecht in eine Wand graben → Kapsel-Tunnel, Höhenfeld bleibt (stollen.js)
  const stollenGruppe = new THREE.Group();
  scene.add(stollenGruppe);
  const fleckWarte = [];
  const stollen = createStollen({
    THREE, planet, gruppe: stollenGruppe, material: stollenMat, auge: 1.7 /* = AUGE */, zustand: null,   // gegrabene Stollen kommen aus dem Gelände-Journal (unten)
    sende,
    // natürliche Höhlen (hoehlen.js): wenige, groß, Eingang am steilen Hang. ?hoehlen=aus schaltet sie ab, ?hoehle=1 springt hin.
    hoehlen: !VOXEL_MODUS && P.get('hoehlen') !== 'aus', seed: SEED,
    beiHoehle: (h) => { fleckWarte.push(...h.kapseln); },
  });
  if (!VOXEL_MODUS) verbindeStollen(k.journal, stollen);   // Stollen-Art anmelden: wartende Stollen aus dem Spielstand nachholen
  // Flecken über Höhlen erst, wenn man näher als ~250 m kommt, und höchstens einer je Bild (jeder kostet einige ms)
  function hoehleFleckenNah() {
    for (let i = 0; i < fleckWarte.length; i++) {
      const q = fleckWarte[i];
      if (Math.hypot(q.a[0] - k.cam.x, q.a[1] - k.cam.y, q.a[2] - k.cam.z) > 250) continue;
      fleckWarte.splice(i, 1);
      hoehleFleck(q);
      return;
    }
  }
  // Natur über Mundlöchern (Höhlen, Stollen) stünde in der Luft: Stücke, deren Fuß im Hohlraum steht, weg (wie beim Graben)
  function hoehleNaturRaeumen() {
    let weg = 0;
    for (const m of stollen.muenderNah(k.cam, 60)) for (const o of natur.alleIm(m.p, m.r)) if (stollen.abstand(o.x, o.y, o.z) < 0.15) { eingriffe.entferne(o.id); weg++; }
    if (weg) { natur.neu(); speichern(); }
  }
  // Stollen-Shader gleich beim Start übersetzen (unsichtbares Dreieck): sonst stockt das Bild, wenn der erste Stollen/die erste
  // Höhle ins Bild kommt (Programm-Link auf dem Handy: einige 100 ms)
  {
    const g = new THREE.BufferGeometry(), z = (n) => new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(z(9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(z(9), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(9), 3, true)); g.setAttribute('land', new THREE.BufferAttribute(new Uint8Array(9), 3, true));
    g.setAttribute('nass', new THREE.BufferAttribute(new Uint8Array(3), 1, true)); g.setAttribute('ueber', new THREE.BufferAttribute(z(3), 1));
    const m = new THREE.Mesh(g, stollenMat);
    m.frustumCulled = false;
    stollenGruppe.add(m);
    setTimeout(() => { stollenGruppe.remove(m); g.dispose(); }, 4000);
  }
  // Über einer Höhle Flecken anlegen (nicht gespeichert – die Höhle kommt jedes Mal gleich aus dem Seed): feine Kacheln, kurze Schürzen
  function hoehleFleck(q) {
    const m = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2, (q.a[2] + q.b[2]) / 2], l = Math.hypot(...m);
    const op = { typ: 'mark', d: m.map((v) => v / l), r: Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]) / 2 + q.r + 2 };
    const betr = feld.stempel(op);
    if (betr.length) feldGeaendert({ op, betroffen: betr });
  }
  const loch = VOXEL_MODUS ? voxel : stollen;   // schneidet das Höhenfeld aus, kennt Wände/Decken/Boden an Grabstellen
  Object.assign(wasserU, loch.uniforms);
  let grobT = 0;
  const grobOffen = [];
  // Über dem Stollen Flecken anlegen: Gelände dort fein, Kachel-Schürzen kurz (sonst hängen sie als Wand in den Stollen)
  function stollenFlecken(mund, d, db) {
    for (const [q, r] of [[db, 3], ...(mund ? [[d, 6]] : [])]) {
      const x = feld.setze({ typ: 'mark', d: q, r });
      if (x.betroffen.length) feldGeaendert(x);
    }
    speichern();
  }
  function feldGeaendert({ op, betroffen: betr }) {
    for (const w of k.worker) w.postMessage({ art: 'feld', op });
    // je Schlag nur die feinen Kacheln (≤ ~40 m) sofort neu; grobe (bis ~1,2 km) gesammelt 2 s nach dem letzten Schlag
    k.strom.erneuere((q) => q.L >= 11 && feld.kachelTrifft(q, betr));
    grobOffen.push(...betr); clearTimeout(grobT);
    grobT = setTimeout(() => { const b = grobOffen.splice(0); k.strom.erneuere((q) => q.L >= 7 && q.L < 11 && feld.kachelTrifft(q, b)); k.kachelVersion = ''; }, 2000);   // '' → nächstes Bild wählt neu und baut sie
  }
  // Gemeinsamer Weg für grobe Eingriffe (Eingriffsliste): an Worker, betroffene Kacheln neu, optional Gras neu, speichern
  function eingriffAnwenden(e, filter, mitGras) {
    for (const x of [].concat(e)) for (const w of k.worker) w.postMessage({ art: 'eingriff', e: x });
    k.strom.erneuere(filter);
    if (mitGras) k.grasTeppich.neu();
    speichern();
  }
  /** Gelände an Richtung d (Einheitsvektor) im Radius r um dh Meter verformen (Taldemo): nur grobe Kacheln (L ≥ 7), Gras neu */
  function verforme(d, r, dh) { return verformeViele([[d, r, dh]])[0]; }
  /** Mehrere grobe Eingriffe auf einmal (Großzauber): ein Kachel-Neubau, einmal Gras, einmal sichern. liste = [[d, r, dh], …] */
  function verformeViele(liste) {
    const es = liste.map(([d, r, dh]) => eingriffe.setze(d, r, dh));
    eingriffAnwenden(es, (kachel) => kachel.L >= 7 && es.some((e) => betroffen(kachel, e)), true);
    return es;
  }
  /** Ebene Fläche (Fundament am Hang): im Radius 0,6·r genau auf Höhe ziel (m über R) abtragen UND aufschütten, Böschung ≈ 60° */
  function ebne(d, r, ziel) {
    if (VOXEL_MODUS) return false;
    for (const typ of ['weg', 'fest']) { const x = feld.setze({ typ, d, r, ziel }); if (x.betroffen.length) feldGeaendert(x); }
    speichern();
    return true;
  }
  const aktionen = createAktionen({
    planet, eingriffe, natur, inventar, seed: SEED, voxel: VOXEL_MODUS ? voxel : null, feld: VOXEL_MODUS ? null : feld,
    beiVoxel: () => speichern(),
    beiFeld: (x) => {
      feldGeaendert(x);
      const d = x.op.d, h = R + feld.hoehe(d[0], d[1], d[2]);
      stollen.aufFeld([d[0] * h, d[1] * h, d[2] * h]);   // Grube an einem Stollen: Mundloch/Wände dort neu
      speichern();
    },
    stollen: VOXEL_MODUS ? null : stollen,
    beiStollen: ({ mund, d, db }) => stollenFlecken(mund, d, db),
    beiEingriff: (e) => eingriffAnwenden(e, (kachel) => betroffen(kachel, e), false),
    beiEntfernen: () => {
      natur.neu();
      for (const mesh of markenMeshes) markenAktualisieren(mesh);
      speichern();
    },
  });
  return { voxel, stollen, loch, aktionen, feldGeaendert, hoehleFleckenNah, hoehleNaturRaeumen, stollenFlecken, verforme, verformeViele, ebne, fleckWarte };
}
