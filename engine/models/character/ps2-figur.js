/**
 * @modul    ps2-figur
 * @zweck    Spielfigur im PS2-Look: ein SkinnedMesh (≤ 3.000 Dreiecke inkl. Haare/Ausrüstung), eine handgemalte 256er-Atlas-Textur (Nearest + Mipmaps), Vertexfarben-Verdeckung, Alpha-Test für Haarkanten/Fransen; Knochen heißen wie character-rig → läuft auch mit createAnimator
 * @api      createPs2Figur({ seed, outfit, haut, haar, bart, farben, material, schatten }) -> { gruppe, root, mesh, skelett, knochen, rig, masse, sockel, spec, dreiecke, textur, material, setzePose(pose), animiere(name, t), befestigen(sockel, obj), loesen(sockelOderObj), dispose() } ; PS2_OUTFIT_NAMEN
 * @beispiel
 *   import { createPs2Figur } from '../../engine/models/character/ps2-figur.js';
 *   const figur = createPs2Figur({ seed: 7, outfit: 'jaeger' });
 *   szene.add(figur.gruppe);
 *   figur.animiere('gehen', zeit);                       // oder: createAnimator(figur) aus character-animator
 *   figur.befestigen('handR', createAusruestung('schwert', { masse: figur.masse }));
 * @tags     figur, charakter, ps2, lowpoly, skinning, textur, spieler, npc
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { KNOCHEN, SOCKEL } from './character-rig.js';
import { koerperMasse } from './character-look.js';
import { wendeAn } from './character-pose.js';
import { ps2Spec, PS2_OUTFITS } from './ps2-figur-outfits.js';
import { maleAtlas, ATLAS_GROESSE } from './ps2-figur-textur.js';
import { createGeoBau } from './ps2-figur-geo.js';
import { gelenkLagen, baueKoerper } from './ps2-figur-koerper.js';
import { baueKleidung } from './ps2-figur-kleidung.js';
import { ps2Pose } from './ps2-figur-anim.js';

export const PS2_OUTFIT_NAMEN = Object.freeze(Object.keys(PS2_OUTFITS));
const ELTERN = {
  becken: 'basis', torso: 'becken', hals: 'torso', kopf: 'hals', schulterL: 'torso', ellbogenL: 'schulterL', handL: 'ellbogenL',
  schulterR: 'torso', ellbogenR: 'schulterR', handR: 'ellbogenR', huefteL: 'becken', knieL: 'huefteL', fussL: 'knieL',
  huefteR: 'becken', knieR: 'huefteR', fussR: 'knieR',
};

/** Atlas als DataTexture: Nearest beim Vergrößern (harte Pixel), Mipmaps beim Verkleinern (kein Flimmern aus 4 m). */
function atlasTextur(spec) {
  const m = maleAtlas(spec);
  const tex = new THREE.DataTexture(m.daten, ATLAS_GROESSE, ATLAS_GROESSE, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPs2Figur(opts = {}) {
  const spec = ps2Spec(opts);
  const masse = koerperMasse({ koerper: { groesse: 1.8 / 1.75, breite: spec.breite } });
  const J = gelenkLagen(masse);

  // Geometrie (Bindepose = Ruhepose, Figur-Raum)
  const bau = createGeoBau(KNOCHEN);
  baueKoerper(bau, spec, J);
  baueKleidung(bau, spec, J);
  const d = bau.ergebnis();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(d.position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(d.normal, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(d.color, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(d.skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(d.skinWeight, 4));
  geo.setIndex(new THREE.BufferAttribute(d.index, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.45);   // reicht für alle Posen (Arm über Kopf, Hut)
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1), new THREE.Vector3(1, 2.4, 1));

  // Knochen: gleiche Namen/Hierarchie/Lage wie character-rig
  const knochen = {};
  for (const n of KNOCHEN) { const b = new THREE.Bone(); b.name = n; knochen[n] = b; }
  for (const n of KNOCHEN) {
    const p = ELTERN[n], w = J[n], e = p ? J[p] : [0, 0, 0];
    knochen[n].position.set(w[0] - e[0], w[1] - e[1], w[2] - e[2]);
    if (p) knochen[p].add(knochen[n]);
  }
  const textur = atlasTextur(spec);
  const material = opts.material || new THREE.MeshLambertMaterial({ map: textur, vertexColors: true, alphaTest: 0.5 });
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.name = 'ps2_figur';
  mesh.castShadow = opts.schatten !== false;
  mesh.receiveShadow = false;
  const gruppe = new THREE.Group();
  gruppe.name = 'ps2_figur_' + spec.outfit;
  gruppe.add(mesh);
  mesh.add(knochen.basis);
  gruppe.updateMatrixWorld(true);
  const skelett = new THREE.Skeleton(KNOCHEN.map((n) => knochen[n]));
  mesh.bind(skelett);

  // Sockel (Hände, Kopf, Rücken, Gürtel, Umhang) wie character-rig
  const sockel = {}, kr = masse.kopfRadius, tiefe = 0.13 * masse.breite * (masse.hoehe / 1.75);
  const sp = { handR: [0, -masse.hand * 0.55, 0], handL: [0, -masse.hand * 0.55, 0], kopf: [0, kr * 2, 0], ruecken: [0, masse.torsoLaenge * 0.55, -tiefe], guertel: [0, 0.06 * (masse.hoehe / 1.75), 0], umhang: [0, masse.torsoLaenge - 0.03, -tiefe * 0.85] };
  for (const [n, k] of Object.entries(SOCKEL)) { const g = new THREE.Group(); g.name = 'sockel_' + n; g.position.set(...sp[n]); knochen[k].add(g); sockel[n] = g; }
  const rig = { root: gruppe, knochen, sockel, masse };
  const befestigt = new Map();
  let pose = null;

  const figur = {
    gruppe, root: gruppe, mesh, skelett, knochen, rig, masse, sockel, spec, textur, material,
    dreiecke: d.dreiecke,
    /** Pose im Format character-pose anwenden (Rotationen je Knochen + basisPos). */
    setzePose(p) { wendeAn(rig, p); return figur; },
    /** Eingebaute Animation: idle | gehen | laufen | tragen | giessen | schlagen | zaubern. */
    animiere(name, t) { pose = ps2Pose(name, t, masse, pose); wendeAn(rig, pose); return pose; },
    befestigen(name, obj) {
      const s = sockel[name];
      if (!s) throw new Error(`Unbekannter Sockel: ${name}`);
      s.add(obj); befestigt.set(obj, name); return obj;
    },
    loesen(wer) {
      const weg = typeof wer === 'string' ? [...befestigt].filter(([, s]) => s === wer).map(([o]) => o) : befestigt.has(wer) ? [wer] : [];
      for (const o of weg) { o.removeFromParent(); befestigt.delete(o); }
      return weg;
    },
    dispose() {
      gruppe.removeFromParent();
      geo.dispose(); textur.dispose(); if (!opts.material) material.dispose(); skelett.dispose?.();
    },
  };
  return figur;
}
