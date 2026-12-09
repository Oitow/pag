// Kleinzeug (Erweiterung): kleine Dinge am Boden zum Aufheben – Äste, Steine, Knochen, Schädel, Scherben, Münzen, Pflaster.
// Überall: Zellen à 8 m (engine/world/kugelraster) im Umkreis, Inhalt aus Seed + Biom → stabile ids "f,i,j#n".
// Andere Module legen Gruppen dazu (Fundorte: Beigaben, alte Straßen): welt.dienste.kleinzeug.lege(gruppe, [{ id, art, d, dreh, gr }]) / weg(gruppe).
// Aufgehoben → id im Spielstand, kommt nie wieder. Gezeichnet wird nur, was im Sichtkreis liegt (je Art ein InstancedMesh).
import * as THREE from 'three';
import { createKugelRaster } from '../../../engine/world/kugelraster.js';
import { tangentenRahmen } from '../../../engine/world/fundorte.js';
import { kleinzeugForm } from '../../../engine/models/natur/kleinzeug.js';
import { standardMaterial } from '../../../engine/render/mesh-builder.js';
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { biom, BIOM } from './klima.js';

const ZELLE = 8, UMKREIS = 44, SICHT = 70, GREIF = 1.1, NEU_JE_BILD = 30, HOEHE_JE_BILD = 160, MERKEN = 6000;
// art → [Anzeigename, Gegenstand, Anzahl, max. sichtbar]
export const KLEINZEUG = {
  ast: ['Ast', 'stoecke', 1, 260], stein: ['Stein', 'steine', 1, 220], knochen: ['Knochen', 'knochen', 1, 120],
  schaedel: ['Schädel', 'knochen', 2, 24], scherbe: ['Tonscherbe', 'scherbe', 1, 120], muenze: ['Alte Münze', 'muenze', 1, 48],
  pflaster: ['Pflasterstein', 'steine', 2, 900],
};
// Streudichte je Zelle (64 m²): [art, erwartete Anzahl]
const WALD = [['ast', 0.9], ['stein', 0.2]], OFFEN = [['stein', 0.3], ['ast', 0.1], ['knochen', 0.025]];
const TROCKEN = [['stein', 0.45], ['knochen', 0.05], ['schaedel', 0.012]], KALT = [['stein', 0.4], ['knochen', 0.02]];
const STREU = {
  [BIOM.NADELWALD]: WALD, [BIOM.MISCHWALD]: WALD, [BIOM.LAUBWALD]: WALD, [BIOM.REGENWALD]: WALD,
  [BIOM.GRASLAND]: OFFEN, [BIOM.SAVANNE]: OFFEN, [BIOM.STEPPE]: TROCKEN, [BIOM.WUESTE]: TROCKEN, [BIOM.TUNDRA]: KALT, [BIOM.EIS]: KALT,
};

/** Inhalt einer Zelle (rein, für Tests): [{ id, art, u, v, dreh, gr }] */
export function zellInhalt(seed, key, biomId) {
  const r = rng(hashSeed(seed, 'kleinzeug', key)), aus = [];
  for (const [art, rate] of STREU[biomId] ?? OFFEN) {
    const k = Math.floor(rate + r());
    for (let n = 0; n < k; n++) aus.push({ id: `${key}#${aus.length}`, art, u: r(), v: r(), dreh: r() * 2 * Math.PI, gr: 0.8 + r() * 0.45 });
  }
  return aus;
}

// Feldstein (kleinzeug.js hat keinen): abgeflachter Zwölfflächner, grau
function steinForm() {
  const g = new THREE.DodecahedronGeometry(0.12, 0).toNonIndexed();
  g.scale(1, 0.55, 0.8); g.translate(0, 0.04, 0);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const t = 0.5 + 0.08 * Math.sin(i * 1.7); c.set([t, t * 0.97, t * 0.92], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  return { geometrie: g };
}
function mitFarbe(form) {
  const g = form.geometrie;
  if (!g.attributes.color) {
    const f = new THREE.Color(form.farbe ?? 0x8a8070), n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set([f.r, f.g, f.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  return g;
}

export function createKleinzeug(welt) {
  const { THREE: T = THREE, anker, cam, inventar, R } = welt;
  const raster = createKugelRaster({ radius: R, zelle: ZELLE });
  const genommen = new Set();
  const zellen = new Map();      // key → Liste (aktive Streu-Zellen)
  const gruppen = new Map();     // gruppe → Liste (von anderen Modulen)
  const gezeigt = [];            // Einträge mit Lage, im Sichtkreis
  let ursprung = null, schmutzig = true, hoeheAlt = false, letzteSuche = null, msMit = 0;
  const wurzel = new T.Group(); wurzel.name = 'kleinzeug'; anker.add(wurzel);
  const meshes = {};
  for (const [art, [, , , max]] of Object.entries(KLEINZEUG)) {
    let geo; try { geo = art === 'stein' ? steinForm().geometrie : mitFarbe(kleinzeugForm(art, 1)); } catch (e) { console.warn('Kleinzeug-Form fehlt:', art, e); continue; }
    const m = new T.InstancedMesh(geo, standardMaterial(), max);
    m.count = 0; m.frustumCulled = false; m.receiveShadow = true;
    wurzel.add(m); meshes[art] = m;
  }
  welt.journal?.onAenderung?.(() => { hoeheAlt = true; });   // gegraben/aufgeschüttet → Lagen neu auf den Boden

  const v1 = new T.Vector3(), mat = new T.Matrix4(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), S = new T.Vector3();
  const nah = () => welt.nahwelt;
  // Lage auf dem Boden (über die Nahwelt: derselbe Boden, auf dem man läuft); im Wasser → null
  function lege(e) {
    const d = e.d, h = welt.planet.oberflaeche(d[0], d[1], d[2], 0.5);
    v1.set(d[0], d[1], d[2]).multiplyScalar(R + h);
    const l = nah().zuLokal(v1.x, v1.y, v1.z), y = nah().bodenHoehe(l.x, l.z), w = nah().wasserHoehe(l.x, l.z);
    if (w !== null && w > y + 0.05) return null;
    const p = nah().zuWelt(l.x, y, l.z);
    return new T.Vector3(p[0], p[1], p[2]);
  }
  function matrix(e) {
    const [e1, e2] = tangentenRahmen(e.d), c = Math.cos(e.dreh), s = Math.sin(e.dreh);
    Y.set(e.d[0], e.d[1], e.d[2]);
    X.set(c * e1[0] + s * e2[0], c * e1[1] + s * e2[1], c * e1[2] + s * e2[2]);
    Z.crossVectors(X, Y);
    const g = e.gr ?? 1;
    mat.makeBasis(X.multiplyScalar(g), Y.multiplyScalar(g), Z.multiplyScalar(g));
    S.copy(e.pos).sub(ursprung); mat.setPosition(S);
    return mat;
  }

  function sucheZellen() {
    const d = [cam.x, cam.y, cam.z], wo = raster.zellen(d, UMKREIS), da = new Set();
    let neu = 0;
    for (const z of wo) {
      da.add(z.key);
      if (zellen.has(z.key)) continue;
      if (neu++ >= NEU_JE_BILD) { letzteSuche = null; continue; }   // Rest im nächsten Bild
      const m = raster.richtung(z.f, z.i, z.j), p = welt.planet.probe(m[0], m[1], m[2], 0.5);
      const liste = p.wasser > p.h + 0.02 ? [] : zellInhalt(welt.seed, z.key, biom(p.temp, p.feuchte));
      for (const e of liste) e.d = raster.richtung(z.f, z.i, z.j, e.u, e.v);
      zellen.set(z.key, liste); schmutzig = true;
    }
    for (const k of zellen.keys()) if (!da.has(k)) { zellen.delete(k); schmutzig = true; }
  }

  function zeichne() {
    if (!ursprung || ursprung.distanceToSquared(cam) > 1500 ** 2) { ursprung = cam.clone(); wurzel.position.copy(ursprung); }
    gezeigt.length = 0;
    for (const m of Object.values(meshes)) m.count = 0;
    let hoehen = 0, offen = false;
    const sicht2 = SICHT * SICHT;
    for (const l of [...zellen.values(), ...gruppen.values()]) for (const e of l) {
      if (genommen.has(e.id)) continue;
      if (e.pos === undefined || (hoeheAlt && e.pos)) {
        v1.set(e.d[0], e.d[1], e.d[2]).multiplyScalar(cam.length());
        if (v1.distanceToSquared(cam) > sicht2) continue;
        if (hoehen++ >= HOEHE_JE_BILD) { offen = true; continue; }
        e.pos = lege(e);
      }
      if (!e.pos || e.pos.distanceToSquared(cam) > sicht2) continue;
      const m = meshes[e.art];
      if (!m || m.count >= m.instanceMatrix.count) continue;
      m.setMatrixAt(m.count++, matrix(e));
      gezeigt.push(e);
    }
    if (!offen) hoeheAlt = false;
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
    schmutzig = offen;
  }

  let takt = 0;
  function update(dt) {
    const t0 = performance.now();
    takt += dt;
    if (!letzteSuche || letzteSuche.distanceToSquared(cam) > 9) { letzteSuche = cam.clone(); sucheZellen(); }
    if (schmutzig || hoeheAlt || takt > 0.5) { takt = 0; zeichne(); }
    msMit += (performance.now() - t0 - msMit) * 0.05;
  }

  function aktion(was, ziel) {
    if (was !== 'nehmen' || !ziel?.p) return null;
    let best = null, bd = GREIF;
    for (const e of gezeigt) { const d = e.pos.distanceTo(ziel.p); if (d < bd) { bd = d; best = e; } }
    if (!best) return null;
    const [name, ding, anzahl] = KLEINZEUG[best.art];
    if (inventar.gib(ding, anzahl) > 0) return { ok: false, text: 'Kein Platz im Rucksack.' };
    genommen.add(best.id);
    if (genommen.size > MERKEN) genommen.delete(genommen.values().next().value);
    schmutzig = true; welt.speichern?.();
    return { ok: true, text: `${name} aufgehoben` };
  }

  welt.dienste.kleinzeug = {
    /** liste: [{ id (stabil), art (KLEINZEUG), d [x,y,z] Einheitsrichtung, dreh (Bogenmaß im Tangentenrahmen), gr }] */
    lege(gruppe, liste) { gruppen.set(gruppe, liste); schmutzig = true; },
    weg(gruppe) { if (gruppen.delete(gruppe)) schmutzig = true; },
    genommen: (id) => genommen.has(id),
    get info() { return api.info; },
  };
  const api = {
    name: 'kleinzeug',
    update, aktion,
    get info() {
      let alle = 0; for (const l of [...zellen.values(), ...gruppen.values()]) alle += l.length;
      return { zellen: zellen.size, gruppen: gruppen.size, alle, gezeigt: gezeigt.length, genommen: genommen.size, ms: msMit,
        arten: Object.fromEntries(Object.entries(meshes).map(([a, m]) => [a, m.count])), naechste: gezeigt.slice().sort((a, b) => a.pos.distanceToSquared(cam) - b.pos.distanceToSquared(cam)).slice(0, 5).map((e) => ({ id: e.id, art: e.art, p: e.pos.toArray() })) };
    },
    zustand: () => ({ v: 1, weg: [...genommen] }),
    lade(z) { for (const id of z?.weg ?? []) genommen.add(id); schmutzig = true; },
    dispose() { anker.remove(wurzel); for (const m of Object.values(meshes)) { m.geometry.dispose(); m.dispose(); } delete welt.dienste.kleinzeug; },
  };
  return api;
}
