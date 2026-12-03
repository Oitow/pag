import * as THREE from 'three';
import { hashSeed, rng } from '../../../engine/core/rng.js';
import { createNoise2D } from '../../../engine/core/noise.js';
import { baueAstbaum } from '../../../engine/models/natur/astbaum.js';
import { createBaumImpostor } from '../../../engine/render/baum-impostor.js';
import { createNaturMaterial } from '../../../engine/render/natur-material.js';
import { bildPxProMeter, sichtgroessenStufe } from '../../../engine/render/sichtgroessen-lod.js';
import { planeLodBudget } from '../../../engine/render/lod-budget.js';

const SEED = 1207;
const ARTEN = ['eiche', 'birke', 'kiefer'];
const grobRauschen = createNoise2D(SEED);
const feinRauschen = createNoise2D(SEED + 1);
const wegX = (z) => 7 * Math.sin(z * 0.021) + 2.4 * Math.sin(z * 0.063);
export const bodenHoehe = (x, z) => grobRauschen(x * 0.008, z * 0.008) * 11 + feinRauschen(x * 0.025, z * 0.025) * 2;

function baueBoden(bestand) {
  const geo = new THREE.PlaneGeometry(2, 2, 160, 170).rotateX(-Math.PI / 2);
  const position = geo.attributes.position;
  const farben = new Float32Array(position.count * 3);
  const gruen = new THREE.Color(0x6f7844), moos = new THREE.Color(0x485533), weg = new THREE.Color(0x8c7657);
  const farbe = new THREE.Color();
  const schattenZellen = new Map(), raster = 24;
  for (const baum of bestand) {
    const h = baum.variante.fein.hoehe * baum.skala;
    const x = baum.kugel.center.x + h * 0.39;
    const z = baum.kugel.center.z - h * 0.19;
    const key = Math.floor(x / raster) + ':' + Math.floor(z / raster);
    if (!schattenZellen.has(key)) schattenZellen.set(key, []);
    schattenZellen.get(key).push({ x, z, radius: Math.min(raster, baum.breite * 0.65) });
  }
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i), v = position.getZ(i);
    const x = u * (260 + 270 * Math.abs(u) ** 3);
    const z = v * (285 + 300 * Math.abs(v) ** 3) - 175;
    position.setXYZ(i, x, bodenHoehe(x, z), z);
    const kante = Math.abs(x - wegX(z)) + 1.25 * feinRauschen(x * 0.16, z * 0.16);
    farbe.copy(gruen).lerp(moos, 0.5 + 0.5 * grobRauschen(x * 0.04, z * 0.04));
    farbe.lerp(weg, 1 - THREE.MathUtils.smoothstep(kante, 1.3, 5.2));
    // Feste, weiche Kronenschatten sind in die Bodenfarben gebacken. Beide Verfahren zeigen denselben Boden.
    let schatten = 0;
    const sx = Math.floor(x / raster), sz = Math.floor(z / raster);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const zelle = schattenZellen.get((sx + dx) + ':' + (sz + dz));
      if (!zelle) continue;
      for (const s of zelle) {
        const abstand = Math.hypot(s.x - x, s.z - z);
        schatten = Math.max(schatten, 1 - THREE.MathUtils.smoothstep(abstand, s.radius * 0.3, s.radius));
      }
    }
    farbe.multiplyScalar((1 - schatten * 0.35) * (0.94 + 0.12 * feinRauschen(x * 0.23, z * 0.23)));
    farbe.toArray(farben, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

function baueBestand(varianten) {
  const wuerfel = rng(SEED);
  const transform = new THREE.Object3D();
  const bestand = [];

  // Eine Lichtung und ein Wanderweg unterbrechen den Bestand. Die Grasflächen bleiben in beiden Verfahren gleich.
  for (let zelleZ = -37; zelleZ <= 5; zelleZ++) {
    for (let zelleX = -19; zelleX <= 19; zelleX++) {
      const x = (zelleX + wuerfel()) * 12;
      const z = (zelleZ + wuerfel()) * 12;
      const deckung = 0.54 + 0.39 * grobRauschen(x * 0.013, z * 0.013);
      const wegAbstand = Math.abs(x - wegX(z));
      if (wuerfel() > deckung || wegAbstand < 6.5 || Math.hypot((x - 18) * 0.7, z + 72) < 27) continue;

      const variante = varianten[Math.floor(wuerfel() * varianten.length)];
      const skala = 0.58 + 0.82 * wuerfel();
      transform.position.set(x, bodenHoehe(x, z) - 0.10, z);
      transform.rotation.y = wuerfel() * Math.PI * 2;
      transform.scale.setScalar(skala);
      transform.updateMatrix();
      const breite = variante.fein.kroneRadius * skala * 2;
      const kugel = new THREE.Sphere(new THREE.Vector3(x, transform.position.y + variante.fein.hoehe * skala / 2, z), 1);
      const baum = {
        id: bestand.length, variante, skala, breite, kugel,
        matrix: transform.matrix.clone(),
        streuung: 0.92 + 0.16 * wuerfel(),
        ton: new THREE.Color().setScalar(0.80 + 0.25 * wuerfel()),
        bildStufe: -1, wunsch: 0, prioritaet: 0, kosten: variante.kosten,
      };
      variante.anzahl++;
      bestand.push(baum);
    }
  }
  return bestand;
}

const dreieckeVon = (geo) => (geo.index?.count ?? geo.attributes.position.count) / 3;

export function createWaldLabor({ renderer, szene }) {
  const baumMat = createNaturMaterial({ oberflaeche: true, staerke: 0.65 });
  baumMat.side = THREE.DoubleSide;
  baumMat.flatShading = false;

  const varianten = ARTEN.flatMap((art) => [0, 1].map((nr) => {
    const seed = hashSeed(art, nr);
    const fein = baueAstbaum(art, seed, { dichte: 1.12 });
    const mittel = baueAstbaum(art, seed, { detail: 0, dichte: 1.12 });
    return { art: art + nr, fein, mittel, anzahl: 0, kosten: [dreieckeVon(fein.geometrie), dreieckeVon(mittel.geometrie), 2] };
  }));
  const atlas = createBaumImpostor({
    renderer, baeume: varianten.map(({ art, fein }) => ({ art, geometrie: fein.geometrie })),
    richtungen: 6, px: 112, spalten: 2, saum: 0.65, mipAlpha: 0.17, schrittweise: true,
  });
  const bestand = baueBestand(varianten);
  const boden = baueBoden(bestand);
  szene.add(boden);
  const sichtfeld = new THREE.Frustum();
  const projektion = new THREE.Matrix4();
  const kameraPunkt = new THREE.Vector3();
  const sichtbar = [];
  let bereit = false;

  function laden() {
    if (bereit) return true;
    if (!atlas.weiter(6)) return false;
    for (const v of varianten) {
      const quad = atlas.geometrie(v.art);
      v.radius = quad.boundingSphere.radius;
      v.netze = [v.fein.geometrie, v.mittel.geometrie, quad].map((geo, stufe) => {
        const mesh = new THREE.InstancedMesh(geo, stufe === 2 ? atlas.material : baumMat, v.anzahl);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.count = 0;
        mesh.frustumCulled = false; // Einzelne Bäume wurden bereits geprüft, die Varianten sind weltweit verteilt.
        szene.add(mesh);
        return mesh;
      });
    }
    for (const b of bestand) b.kugel.radius = b.variante.radius * b.skala * 1.08;
    bereit = true;
    return true;
  }

  function verteilen({ kamera, hoehePx, bildgroesse, budget }) {
    kamera.updateMatrixWorld();
    projektion.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse);
    sichtfeld.setFromProjectionMatrix(projektion);
    const faktor = bildPxProMeter(hoehePx, kamera.fov);
    sichtbar.length = 0;
    for (const b of bestand) {
      if (!sichtfeld.intersectsSphere(b.kugel)) continue;
      if (bildgroesse) {
        const tiefe = -kameraPunkt.copy(b.kugel.center).applyMatrix4(kamera.matrixWorldInverse).z;
        b.prioritaet = b.breite * faktor / Math.max(1, tiefe);
        b.bildStufe = sichtgroessenStufe(b.prioritaet * b.streuung, [157, 56], b.bildStufe);
        b.wunsch = b.bildStufe;
      } else {
        const abstand = kamera.position.distanceTo(b.kugel.center);
        b.wunsch = abstand < 52 ? 0 : abstand < 135 ? 1 : 2;
      }
      sichtbar.push(b);
    }

    for (const v of varianten) for (const mesh of v.netze) mesh.count = 0;
    const stufen = [0, 0, 0];
    let dreiecke = 0;
    function zeichne(objekt, stufe) {
      const mesh = objekt.variante.netze[stufe];
      mesh.setMatrixAt(mesh.count, objekt.matrix);
      mesh.setColorAt(mesh.count++, objekt.ton);
      stufen[stufe]++;
      dreiecke += objekt.kosten[stufe];
    }
    if (bildgroesse) {
      for (const { objekt, stufe } of planeLodBudget(sichtbar, budget).eintraege) zeichne(objekt, stufe);
    } else {
      for (const baum of sichtbar) zeichne(baum, baum.wunsch);
    }

    for (const v of varianten) for (const mesh of v.netze) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.clearUpdateRanges();
      mesh.instanceColor.addUpdateRange(0, mesh.count * 3);
      mesh.instanceColor.needsUpdate = true;
    }
    return { dreiecke, stufen };
  }

  return {
    laden, verteilen,
    update: (zeit) => baumMat.update(zeit),
    dispose() {
      szene.remove(boden);
      boden.geometry.dispose();
      boden.material.dispose();
      for (const v of varianten) {
        for (const mesh of v.netze ?? []) {
          szene.remove(mesh);
          mesh.dispose();
        }
        v.fein.geometrie.dispose();
        v.mittel.geometrie.dispose();
      }
      atlas.dispose();
      baumMat.dispose();
    },
  };
}
