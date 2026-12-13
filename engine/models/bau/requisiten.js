/**
 * @modul    requisiten
 * @zweck    Einrichtung für begehbare Gebäude (Truhe, Bett, Tisch, Kamin, Theke, Fass, Kiste, Laterne, Bank, Waffenständer) + Türblatt mit Angel, je ≤ 400 Dreiecke
 * @api      REQUISIT_ARTEN ; createRequisit({ art, seed, stil, variante }) -> asset { …, anker.interaktion, anker.licht, deckel?, bruchstuecke } ; createTuerBlatt({ seed, stil, variante }) -> asset ; stelleRequisiten(geb, { kollision?, material? }) -> { anzahl, dispose() }
 * @beispiel
 *   import { createRequisit } from '../../engine/models/bau/requisiten.js';
 *   const truhe = createRequisit({ art: 'truhe', seed: 3, stil: 'holz' });   // Ursprung = Mitte am Boden, Vorderseite +z
 *   truhe.anker.interaktion;   // { aktion: 'oeffnen', text: 'Truhe öffnen', x, y, z, radius }
 * @tags     bau, requisiten, moebel, truhe, kamin, tuer, interaktion, asset, lowpoly
 * @version  1.1.0
 * @status   entwurf
 * @three    ja
 *
 * Aktionen in anker.interaktion: oeffnen (Truhe, Deckel = asset.deckel { geometrie, pivot }), licht (Kamin, Laterne; asset.leucht + anker.licht),
 * zerschlagen (Fass, Kiste; bruchstuecke), schlafen (Bett), text (Theke, Waffenständer). Tisch und Bank: interaktion = null.
 * Türblatt: Angel im Ursprung, Blatt reicht nach +x (1.06 m), 2.1 m hoch; passt zu createTueren({ angel: 'links', breite: 1.1 }).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMeshBuilder } from '../../render/mesh-builder.js';
import { hashSeed, rng } from '../../core/rng.js';
import { FARBEN as F, kasten, kreis, asset } from './bau-basis.js';

const HOLZ = { holz: [F.holz, '#80583a', '#96704d'], fachwerk: [F.holzDunkel, '#664630', '#573a25'], stein: ['#6b5a49', '#5c4d3e', '#7a6753'] };
const STOFF = [F.stoffRot, F.stoffBlau, F.stoffGruen, F.stoffGelb];
const STILE = Object.keys(HOLZ);
const geo = (b) => mergeGeometries(b.filter(x => !x.leer).map(x => x.geometry()));

/** Kontext je Requisit: n Bauer (= Bruchstücke), Farben nach Stil/Variante. */
function start(art, { seed, stil, variante }, n = 1) {
  if (!STILE.includes(stil)) throw new RangeError('Unbekannter Baustil: ' + stil);
  if (!Number.isInteger(variante)) throw new RangeError('Variante muss ganzzahlig sein');
  const v = ((variante % 3) + 3) % 3, h = hashSeed(art, seed, v, stil), r = rng(h);
  const b = Array.from({ length: n }, (_, i) => createMeshBuilder({ seed: hashSeed(h, i), jitter: 0.055 }));
  const holz = HOLZ[stil][v], dunkel = HOLZ[stil][(v + 1) % 3];
  return { b, r, v, holz, dunkel, stoff: STOFF[Math.floor(r() * 4)], stoff2: STOFF[(v + 1 + Math.floor(r() * 3)) % 4], b0: b[0] };
}
function fertig(art, k, { kollision = [], anker = {}, leucht = null, deckel = null, bruch = false } = {}) {
  const geometrie = geo(k.b), bruchstuecke = bruch ? k.b.filter(x => !x.leer).map(x => x.geometry()) : [];
  const st = asset({ name: art, variante: k.v, geometrie, leucht, kollision, anker, masse: {} });
  geometrie.computeBoundingBox();
  const bb = geometrie.boundingBox.clone();
  if (leucht) { leucht.computeBoundingBox(); bb.union(leucht.boundingBox); }   // masse = Korpus + Leuchtteile (ohne beweglichen Deckel)
  const m = bb.getSize(new THREE.Vector3());
  st.masse = { breite: m.x, tiefe: m.z, hoehe: bb.max.y };
  st.dreiecke += deckel ? deckel.geometrie.attributes.position.count / 3 : 0;
  const dispose = st.dispose;
  return { ...st, deckel, bruchstuecke, dispose() { dispose(); deckel?.geometrie.dispose(); for (const g of bruchstuecke) g.dispose(); } };
}
const ia = (aktion, text, x, y, z, radius = 1) => ({ aktion, text, x, y, z, radius });

const FABRIKEN = {
  truhe(o) {
    const k = start('truhe', o), b = k.b0, d = createMeshBuilder({ seed: hashSeed('truhe-deckel', o.seed), jitter: 0.055 });
    b.box(0.95, 0.42, 0.55, k.holz, { y: 0.21 });
    for (const x of [-0.36, 0.36]) b.box(0.07, 0.44, 0.58, F.eisen, { x, y: 0.21 });
    b.box(0.97, 0.05, 0.57, F.eisen, { y: 0.03 });
    b.box(0.1, 0.14, 0.04, F.gold, { y: 0.4, z: 0.29 });
    d.box(0.95, 0.1, 0.57, k.dunkel, { y: 0.07, z: 0.285 }).box(0.9, 0.08, 0.5, k.holz, { y: 0.15, z: 0.285 });
    for (const x of [-0.36, 0.36]) d.box(0.07, 0.19, 0.6, F.eisen, { x, y: 0.1, z: 0.285 });
    return fertig('truhe', k, { kollision: [kasten(0, 0, 0.5, 0.3, 0.55)], deckel: { geometrie: d.geometry(), pivot: { x: 0, y: 0.42, z: -0.27 } },
      anker: { interaktion: ia('oeffnen', 'Truhe öffnen', 0, 0.4, 0.3) } });
  },
  bett(o) {   // lang entlang x, Kopfteil bei -x
    const k = start('bett', o), b = k.b0;
    for (const [x, z] of [[-0.98, -0.48], [-0.98, 0.48], [0.98, -0.48], [0.98, 0.48]]) b.box(0.08, 0.3, 0.08, k.dunkel, { x, y: 0.15, z });
    b.box(2.0, 0.12, 1.0, k.holz, { y: 0.34 }).box(1.9, 0.16, 0.9, F.stroh, { y: 0.48 });
    b.box(1.5, 0.08, 0.92, k.stoff, { x: 0.18, y: 0.6 }).box(0.36, 0.12, 0.6, F.putz, { x: -0.7, y: 0.64 });
    b.box(0.08, 0.95, 1.08, k.dunkel, { x: -1.04, y: 0.48 }).box(0.08, 0.5, 1.08, k.dunkel, { x: 1.04, y: 0.25 + 0.1 });
    return fertig('bett', k, { kollision: [kasten(0, 0, 1.05, 0.55, 0.65)], anker: { interaktion: ia('schlafen', 'Schlafen', 0, 0.6, 0, 1.3) } });
  },
  tisch(o) {
    const k = start('tisch', o), b = k.b0;
    b.box(1.4, 0.07, 0.9, k.holz, { y: 0.76 });
    for (const x of [-0.6, 0.6]) for (const z of [-0.35, 0.35]) b.box(0.09, 0.73, 0.09, k.dunkel, { x, y: 0.365, z });
    b.box(1.2, 0.05, 0.06, k.dunkel, { y: 0.55, z: 0.35 }).box(1.2, 0.05, 0.06, k.dunkel, { y: 0.55, z: -0.35 });
    b.cyl(0.07, 0.06, 0.16, F.metall, { x: -0.3, y: 0.88, z: 0.1 }, 6).cyl(0.2, 0.2, 0.02, F.putz, { x: 0.25, y: 0.8, z: -0.1 }, 8);
    b.cyl(0.03, 0.04, 0.16, F.putz, { x: 0.45, y: 0.88, z: 0.15 }, 6);
    return fertig('tisch', k, { kollision: [kasten(0, 0, 0.7, 0.45, 0.8)], anker: { interaktion: null } });
  },
  bank(o) {
    const k = start('bank', o), b = k.b0;
    b.box(1.6, 0.06, 0.4, k.holz, { y: 0.46 });
    for (const x of [-0.65, 0.65]) b.box(0.07, 0.43, 0.38, k.dunkel, { x, y: 0.215 });
    b.box(1.4, 0.05, 0.05, k.dunkel, { y: 0.25 });
    return fertig('bank', k, { kollision: [kasten(0, 0, 0.8, 0.23, 0.5)], anker: { interaktion: null } });
  },
  kamin(o) {   // Rückseite bei -z (Wand), Feuerraum zeigt nach +z
    const k = start('kamin', o), b = k.b0, l = createMeshBuilder({ seed: hashSeed('kamin-flamme', o.seed), jitter: 0.04 });
    const stein = [F.stein, F.steinDunkel, F.steinHell];
    b.box(1.6, 0.12, 0.8, F.steinDunkel, { y: 0.06, z: 0 });
    for (const x of [-0.65, 0.65]) b.box(0.3, 1.25, 0.6, stein[Math.abs(x) > 0.7 ? 0 : 1], { x, y: 0.745, z: -0.1 });
    b.box(1.6, 0.3, 0.7, F.steinHell, { y: 1.5, z: -0.05 }).box(1.0, 1.15, 0.1, F.eisen, { y: 0.7, z: -0.34 });
    b.cyl(0.35, 0.74, 0.7, F.stein, { y: 1.95, z: -0.1, ry: Math.PI / 4 }, 4).box(0.5, 0.6, 0.45, F.steinDunkel, { y: 2.55, z: -0.15 });
    b.cyl(0.05, 0.06, 0.8, F.holzDunkel, { y: 0.17, z: 0.0, ry: 0.3, rz: Math.PI / 2 - 0.1 }, 5).cyl(0.05, 0.06, 0.7, k.holz, { y: 0.2, z: 0.05, ry: 2.2, rz: Math.PI / 2 - 0.1 }, 5);
    l.cyl(0.32, 0.32, 0.04, F.glut, { y: 0.16 }, 5).cone(0.22, 0.6, F.flamme, { y: 0.5 }, 4).cone(0.13, 0.4, F.glut, { x: 0.15, y: 0.4, z: 0.05, ry: 0.7 }, 4);
    return fertig('kamin', k, { kollision: [kasten(0, -0.05, 0.8, 0.35, 2.7)], leucht: l.geometry(),
      anker: { interaktion: ia('licht', 'Feuer an/aus', 0, 0.6, 0.3, 1.4), licht: [{ x: 0, y: 0.6, z: 0.3, farbe: F.flamme, staerke: 2.6 }] } });
  },
  theke(o) {
    const k = start('theke', o), b = k.b0;
    b.box(2.4, 1.0, 0.55, k.holz, { y: 0.5, z: -0.05 }).box(2.5, 0.08, 0.72, k.dunkel, { y: 1.04 });
    for (let i = 0; i < 4; i++) b.box(0.5, 0.8, 0.04, k.dunkel, { x: -0.9 + i * 0.6, y: 0.5, z: 0.235 });
    b.cyl(0.04, 0.04, 2.3, F.metall, { y: 0.15, z: 0.3, rz: Math.PI / 2 }, 6);
    for (const x of [-0.7, 0.2, 0.8]) b.cyl(0.07, 0.06, 0.16, x === 0.2 ? F.metall : F.holzHell, { x, y: 1.16, z: 0.05 }, 6);
    b.cyl(0.17, 0.17, 0.3, k.dunkel, { x: 1.0, y: 1.23, z: -0.15 }, 7).cyl(0.02, 0.02, 0.12, F.metall, { x: 1.0, y: 1.42, z: -0.15 }, 4);
    return fertig('theke', k, { kollision: [kasten(0, 0, 1.25, 0.36, 1.1)], anker: { interaktion: ia('text', 'Wirt ist nicht da', 0, 1.1, 0.2, 1.5) } });
  },
  fass(o) {   // b0 Dauben, b1 Reifen, b2 Deckel
    const k = start('fass', o, 3), [d, r, t] = k.b;
    d.cyl(0.36, 0.36, 0.5, k.holz, { y: 0.45 }, 8).cyl(0.36, 0.3, 0.2, k.dunkel, { y: 0.8 }, 8).cyl(0.3, 0.36, 0.2, k.dunkel, { y: 0.1 }, 8);
    for (const y of [0.18, 0.45, 0.72]) r.cyl(0.375, 0.375, 0.04, F.eisen, { y }, 8);
    t.cyl(0.3, 0.3, 0.03, F.holzHell, { y: 0.905 }, 8).cyl(0.04, 0.04, 0.05, F.metall, { y: 0.9, x: 0.12, z: 0.1 }, 5);
    return fertig('fass', k, { kollision: [kreis(0, 0, 0.38, 0.92)], bruch: true, anker: { interaktion: ia('zerschlagen', 'Fass zerschlagen', 0, 0.5, 0, 1.0) } });
  },
  kiste(o) {
    const k = start('kiste', o, 3), [d, p, t] = k.b;
    d.box(0.72, 0.62, 0.72, k.holz, { y: 0.31 });
    for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) p.box(0.08, 0.68, 0.08, k.dunkel, { x, y: 0.34, z });
    t.box(0.78, 0.05, 0.78, k.dunkel, { y: 0.65 }).box(0.7, 0.04, 0.12, k.holz, { y: 0.69, z: 0.2 }).box(0.7, 0.04, 0.12, k.holz, { y: 0.69, z: -0.2 });
    return fertig('kiste', k, { kollision: [kasten(0, 0, 0.4, 0.4, 0.7)], bruch: true, anker: { interaktion: ia('zerschlagen', 'Kiste aufbrechen', 0, 0.4, 0, 1.0) } });
  },
  laterne(o) {   // Ständerlaterne 1.7 m
    const k = start('laterne', o), b = k.b0, l = createMeshBuilder({ seed: 1, jitter: 0 });
    b.cyl(0.18, 0.2, 0.12, F.stein, { y: 0.06 }, 6).cyl(0.04, 0.05, 1.3, k.dunkel, { y: 0.75 }, 6).box(0.3, 0.04, 0.3, F.eisen, { y: 1.4 });
    b.cone(0.2, 0.16, F.eisen, { y: 1.78, ry: Math.PI / 4 }, 4);
    for (const [x, z] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) b.box(0.025, 0.28, 0.025, F.eisen, { x, y: 1.56, z });
    l.box(0.2, 0.24, 0.2, F.licht, { y: 1.56 });
    return fertig('laterne', k, { kollision: [kreis(0, 0, 0.18, 1.8)], leucht: l.geometry(),
      anker: { interaktion: ia('licht', 'Laterne an/aus', 0, 1.2, 0, 1.2), licht: [{ x: 0, y: 1.56, z: 0, farbe: F.licht, staerke: 1.5 }] } });
  },
  waffenstaender(o) {
    const k = start('waffenstaender', o), b = k.b0;
    for (const x of [-0.45, 0.45]) b.box(0.07, 1.0, 0.07, k.dunkel, { x, y: 0.5 });
    b.box(1.0, 0.06, 0.4, k.holz, { y: 0.05 }).box(1.0, 0.05, 0.05, k.dunkel, { y: 0.85, z: 0.0 }).box(1.0, 0.05, 0.05, k.dunkel, { y: 0.4 });
    for (const [x, rz] of [[-0.25, 0.04], [-0.05, -0.03], [0.15, 0.05]]) {
      b.cyl(0.015, 0.02, 1.7, F.holzHell, { x, y: 0.9, rz }, 5).cone(0.04, 0.2, F.metall, { x: x - rz * 0.8, y: 1.82, rz }, 4);
    }
    b.box(0.08, 0.7, 0.025, F.metall, { x: 0.3, y: 0.65, z: 0.05 }).box(0.22, 0.04, 0.05, F.eisen, { x: 0.3, y: 0.97, z: 0.05 });
    b.cyl(0.2, 0.2, 0.03, k.stoff, { x: 0.28, y: 0.55, z: 0.12, rx: Math.PI / 2 }, 8);
    return fertig('waffenstaender', k, { kollision: [kasten(0, 0, 0.5, 0.22, 1.9)], anker: { interaktion: ia('text', 'Speere und ein Rundschild', 0, 1.0, 0.2, 1.3) } });
  },
};

export const REQUISIT_ARTEN = Object.freeze(Object.keys(FABRIKEN));

export function createRequisit({ art = 'truhe', seed = 1, stil = 'fachwerk', variante = 0 } = {}) {
  if (!FABRIKEN[art]) throw new RangeError('Unbekanntes Requisit: ' + art);
  return FABRIKEN[art]({ seed, stil, variante });
}

/** Türblatt 1.06 × 2.1 × 0.08 m: Angel im Ursprung, Blatt nach +x, Unterkante bei y = 0.05. */
export function createTuerBlatt({ seed = 1, stil = 'fachwerk', variante = 0 } = {}) {
  const k = start('tuerblatt', { seed, stil, variante }), b = k.b0;
  const planke = stil === 'stein' ? 0.35 : 0.265;
  for (let i = 0; i * planke < 1.05; i++) {
    const w = Math.min(planke, 1.06 - i * planke) - 0.006;
    b.box(w, 2.08 - (k.r() * 0.03), 0.07, i % 2 ? k.holz : k.dunkel, { x: 0.02 + i * planke + w / 2, y: 1.09 });
  }
  for (const y of [0.4, 1.7]) b.box(1.04, 0.12, 0.092, F.eisen, { x: 0.55, y });
  if (stil !== 'holz') b.box(0.9, 0.1, 0.092, F.eisen, { x: 0.55, y: 1.05 });
  b.box(0.04, 0.2, 0.1, F.eisen, { x: 1.0, y: 1.0 }).torus(0.05, 0.012, F.metall, { x: 0.95, y: 0.93, z: 0.06 }, 4, 8);
  for (const y of [0.4, 1.7]) b.cyl(0.03, 0.03, 0.14, F.eisen, { x: 0.01, y }, 5);
  return fertig('tuerblatt', k, { anker: { angel: 'links', breite: 1.1, hoehe: 2.2 } });
}

/**
 * Stellt alle Requisiten eines Gebäudes (bau-gebaeude: geb.anker typ 'requisit') fest auf: Mesh als Kind von geb.geschosse[g],
 * Kollision in `kollision` (Weltlage des Ankers), Leuchtteile mit eigenem Material. Ohne Interaktion – die macht das Spiel/Labor.
 * Liefert { anzahl, dispose() }.
 */
export function stelleRequisiten(geb, { kollision = null, material = null } = {}) {
  const plan = geb.plan, mat = material ?? new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
  const leuchtMat = new THREE.MeshBasicMaterial({ vertexColors: true }), assets = [], gruppen = [], koerper = [];
  for (const a of geb.anker.filter(x => x.typ === 'requisit')) {
    const r = createRequisit({ art: a.art, seed: plan.seed * 131 + a.teilId, stil: plan.stil, variante: a.teilId % 3 });
    const g = new THREE.Group(); g.position.set(a.lokal.x, a.lokal.y, a.lokal.z); g.rotation.y = a.lokal.winkel;
    const m = new THREE.Mesh(r.geometrie, mat); m.castShadow = m.receiveShadow = true; g.add(m);
    if (r.deckel) { const d = new THREE.Mesh(r.deckel.geometrie, mat); d.position.set(r.deckel.pivot.x, r.deckel.pivot.y, r.deckel.pivot.z); g.add(d); }
    if (r.leucht) g.add(new THREE.Mesh(r.leucht, leuchtMat));
    geb.geschosse[a.g].add(g); gruppen.push(g); assets.push(r);
    if (kollision) for (const k of r.kollision) {
      const c = Math.cos(a.welt.winkel), s = Math.sin(a.welt.winkel), kx = k.x ?? 0, kz = k.z ?? 0;
      koerper.push(kollision.fuege({ ...k, x: a.welt.x + kx * c + kz * s, z: a.welt.z - kx * s + kz * c, winkel: (k.winkel ?? 0) + a.welt.winkel,
        y0: a.welt.y + (k.y0 ?? 0), daten: { gebaeude: plan.art, scheibe: a.g, seite: 'innen', requisit: a.teilId } }));
    }
  }
  return {
    anzahl: gruppen.length,
    dispose() {
      for (const g of gruppen) g.removeFromParent();
      for (const r of assets) r.dispose();
      if (kollision) for (const id of koerper) kollision.entferne(id);
      leuchtMat.dispose(); if (!material) mat.dispose();
    },
  };
}
