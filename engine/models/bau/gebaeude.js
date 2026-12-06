/**
 * @modul    gebaeude
 * @zweck    Baut aus einem Bauplan (world/bauplan.js, nur als Daten) ein begehbares Gebäude: zusammengeführte Geometrie (Körper + Dach getrennt) und Kollisionskästen
 * @api      createGebaeude({ plan, kaputt, x, y, z, winkel }) -> { koerper, dach, kollision, teile, innen(x,y,z), dreiecke, masse, dispose() }
 * @beispiel
 *   import { erzeugeBauplan } from '../../engine/world/bauplan.js';
 *   import { createGebaeude } from '../../engine/models/bau/gebaeude.js';
 *   const g = createGebaeude({ plan: erzeugeBauplan({ seed: 7, art: 'haus' }), x: 10, z: 4 });
 *   szene.add(new THREE.Mesh(g.koerper, mat), dachMesh = new THREE.Mesh(g.dach, mat));   // Meshes an (x,y,z,winkel) setzen
 *   for (const k of g.kollision) kollisionsWelt.fuege(k);                               // schon in Weltkoordinaten
 *   dachMesh.visible = !g.innen(spieler.x, spieler.y, spieler.z);
 * @tags     bau, gebaeude, bauplan, kollision, begehbar, render
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createWand, createBoden, createDach, createTreppe, createStuetze, createFundament, RASTER } from './modul-teile.js';
import { createMeshBuilder } from '../../render/mesh-builder.js';
import { FARBEN as F } from './bau-basis.js';

const FABRIK = { wand: createWand, boden: createBoden, dach: createDach, treppe: createTreppe, stuetze: createStuetze, fundament: createFundament };

export function createGebaeude({ plan, kaputt = plan?.kaputt ?? [], x = 0, y = 0, z = 0, winkel = 0 } = {}) {
  if (!plan?.teile) throw new Error('createGebaeude: plan fehlt');
  const weg = new Set(kaputt), cache = new Map(), koerperTeile = [], dachTeile = [], kollision = [], teile = new Map();
  const cw = Math.cos(winkel), sw = Math.sin(winkel), m = new THREE.Matrix4();
  // Gebäude-lokal → Welt (gleiche Drehrichtung wie THREE rotation.y und kollision.js).
  const welt = (lx, lz) => ({ x: x + lx * cw + lz * sw, z: z - lx * sw + lz * cw });
  const hole = p => {
    const schluessel = [p.typ, plan.stil, p.variante, p.oeffnung ?? '', p.form ?? ''].join('|');
    if (!cache.has(schluessel)) cache.set(schluessel, FABRIK[p.typ]({ seed: plan.seed, stil: plan.stil, variante: p.variante,
      oeffnung: p.oeffnung ?? null, form: p.form }));
    return cache.get(schluessel);
  };
  for (const p of plan.teile) {
    if (weg.has(p.id) || !FABRIK[p.typ]) continue;          // Requisiten baut P5 (models/bau/requisiten.js)
    const a = hole(p), w = p.dreh * Math.PI / 2, c = Math.cos(w), s = Math.sin(w);
    m.makeRotationY(w).setPosition(p.x, p.y, p.z);
    const geo = a.geometrie.clone().applyMatrix4(m);
    (p.typ === 'dach' ? dachTeile : koerperTeile).push(geo);
    const eigene = [];
    for (const k of a.kollision) {
      const lx = p.x + k.x * c + k.z * s, lz = p.z - k.x * s + k.z * c, wp = welt(lx, lz);
      const box = { ...k, x: wp.x, z: wp.z, winkel: (k.winkel ?? 0) + w + winkel, y0: y + p.y + k.y0, daten: { teil: p.id, typ: p.typ } };
      kollision.push(box); eigene.push(box);
    }
    teile.set(p.id, { typ: p.typ, kollision: eigene });
  }
  // Eingangsstufe: der Sockel (0.5 m) ist höher als eine Stufe (0.45 m) – zwei Trittsteine vor der Tür.
  const e = plan.eingang, mb = createMeshBuilder({ seed: plan.seed, jitter: 0.03 });
  for (const [n, h] of [[1, 0.25], [0, 0.5]]) {
    const tz = e.z + 0.25 + n * 0.5;
    mb.box(1.6 - n * 0.2, h, 0.5, n ? F.steinDunkel : F.stein, { x: e.x, y: h / 2, z: tz });
    const wp = welt(e.x, tz);
    kollision.push({ form: 'kasten', x: wp.x, z: wp.z, bx: 0.8, bz: 0.25, winkel, y0: y - 0.3, hoehe: h + 0.3, begehbar: true, daten: { teil: -1, typ: 'stufe' } });
  }
  koerperTeile.push(mb.geometry());
  const zusammen = liste => {
    if (!liste.length) return new THREE.BufferGeometry();
    const g = mergeGeometries(liste); for (const t of liste) t.dispose();
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  };
  const koerper = zusammen(koerperTeile), dach = zusammen(dachTeile);
  for (const a of cache.values()) a.dispose();
  const hx = plan.breite * RASTER / 2, hz = plan.tiefe * RASTER / 2, oben = (plan.sockel ?? 0.5) + plan.geschosse * (plan.geschossHoehe ?? 3);
  const dreiecke = (koerper.attributes.position?.count ?? 0) / 3 + (dach.attributes.position?.count ?? 0) / 3;
  return {
    koerper, dach, kollision, teile, dreiecke,
    masse: { breite: hx * 2, tiefe: hz * 2, hoehe: oben + 1.6 },
    /** Liegt ein Weltpunkt im Innenraum (Grundfläche, unter dem Dach)? Für Dach-Ausblenden. */
    innen(px, py, pz) {
      const dx = px - x, dz = pz - z, lx = dx * cw - dz * sw, lz = dx * sw + dz * cw;
      return Math.abs(lx) < hx - 0.1 && Math.abs(lz) < hz - 0.1 && py > y - 0.5 && py < y + oben;
    },
    dispose() { koerper.dispose(); dach.dispose(); },
  };
}
