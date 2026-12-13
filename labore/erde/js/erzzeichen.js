// Kleine Ausbisse zeigen den regionalen Rohstoff an. Der Boden darunter
// bleibt das Grabziel. Nach dem ersten Abtrag verschwindet der Ausbiss.
import * as THREE from 'three';
import { createKugelRaster } from '../../../engine/world/kugelraster.js';
import { hashSeed, rng } from '../../../engine/core/rng.js';
import { baueFundmodell } from '../../../engine/models/natur/fundmodelle.js';
import { standardMaterial } from '../../../engine/render/mesh-builder.js';
import { gebiet } from './biomfunde.js';

const MAX = 10, SICHT = 36;
const Y = new THREE.Vector3(0, 1, 0);

// Wirtsgestein und Einschlüsse getrennt instanzieren. Nur die Adern und
// Kristallspitzen tragen regional verschiedene Farben. Beide Netze teilen
// sich dieselbe Transformation, damit zwischen den Facetten kein Spalt ist.
function schichten() {
  const lagen = [{ p: [], c: [] }, { p: [], c: [] }];
  function brocken(art, seed, x, y, z, sx, sy, sz, kipp) {
    const { positions: p, colors: c } = baueFundmodell(art, seed);
    for (let i = 0; i < p.length; i += 3) {
      const erz = art === 'erzbrocken' ? c[i] > 2*c[i+2] : c[i+2] > 0.6;
      const lage = lagen[+erz];
      lage.p.push(x + p[i]*sx + p[i+1]*kipp, y + p[i+1]*sy, z + p[i+2]*sz);
      if (erz) {
        const licht = c[i+1] * 2.2;
        lage.c.push(licht, licht, licht);
      } else lage.c.push(c[i]*0.55, c[i+1]*0.55, c[i+2]*0.55);
    }
  }
  brocken('erzbrocken', 42, -0.15, -0.25, 0, 1.65, 1.48, 1.13, 0.31);
  brocken('erzbrocken', 76, 0.46, -0.16, 0.15, 1.15, 0.91, 0.85, 0.34);
  brocken('quarzdruse', 7, 0.25, 0.06, -0.19, 0.96, 1.18, 0.95, 0.22);
  return lagen.map(({p,c}) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c,3));
    g.computeVertexNormals();
    const m = new THREE.InstancedMesh(g, standardMaterial(), MAX);
    m.count = 0; m.frustumCulled = false; m.receiveShadow = true;
    return m;
  });
}

export function createErzzeichen(welt) {
  const { anker, cam, R, seed } = welt;
  const raster = createKugelRaster({ radius: R, zelle: 23 });
  const gruppe = new THREE.Group();
  gruppe.name = 'Erzzeichen';
  const [stein, erz] = schichten();
  gruppe.add(stein, erz); anker.add(gruppe);
  const d = new THREE.Vector3(), obj = new THREE.Object3D(), farbe = new THREE.Color();
  let zeit = 0, neu = true;
  const ab = welt.journal?.onAenderung?.(({op}) => { if (op?.typ !== 'weg') neu = true; });
  function zeichne() {
    neu = false;
    gruppe.position.copy(cam);
    const kandidaten = [];
    for (const z of raster.zellen(cam.toArray(), SICHT)) {
      const r = rng(hashSeed(seed, 'erzzeichen', z.key));
      d.fromArray(raster.richtung(z.f,z.i,z.j,0.18 + r()*0.64,0.18 + r()*0.64));
      const dist = obj.position.copy(d).multiplyScalar(cam.length()).distanceTo(cam);
      if (dist < SICHT) kandidaten.push({ d: d.clone(), dist, r });
    }
    let n = 0;
    for (const k of kandidaten.sort((a,b) => a.dist - b.dist)) {
      if (n === MAX) break;
      const {x,y,z} = k.d;
      const p = welt.planet.probe(x,y,z,0.5);
      if (p.h <= Math.max(0,p.wasser) || p.lava > 0 || Math.abs(p.eingriff) > 0.08) continue;
      const region = gebiet(p);
      if (!region) continue;
      obj.position.copy(k.d).multiplyScalar(R + p.h);
      const nah = welt.nahwelt;
      if (nah) {
        const l = nah.zuLokal(...obj.position.toArray());
        obj.position.fromArray(nah.zuWelt(l.x, nah.bodenHoehe(l.x,l.z), l.z));
      }
      if (obj.position.distanceToSquared(cam) > SICHT*SICHT || welt.stollen?.abstand(...obj.position.toArray()) < 0.15) continue;
      obj.position.sub(cam);
      obj.quaternion.setFromUnitVectors(Y, k.d);
      obj.rotateY(k.r()*Math.PI*2);
      const g = (0.72 + k.r()*0.43) * Math.min(1, (SICHT-k.dist)/6);
      obj.scale.set(g, g*(0.8+k.r()*0.55), g*(0.75+k.r()*0.5));
      obj.updateMatrix();
      stein.setMatrixAt(n, obj.matrix);
      erz.setMatrixAt(n, obj.matrix);
      erz.setColorAt(n++, farbe.setHex(region.farbe));
    }
    stein.count = erz.count = n;
    stein.instanceMatrix.needsUpdate = erz.instanceMatrix.needsUpdate = true;
    if (erz.instanceColor) erz.instanceColor.needsUpdate = true;
  }
  return {
    name: 'erzzeichen',
    update(dt) {
      gruppe.visible = welt.spieler().gehen;
      if (!gruppe.visible) { neu = true; return; }
      zeit -= dt;
      if (zeit > 0) return;
      zeit = 0.25;
      if (neu || gruppe.position.distanceToSquared(cam) > 9) zeichne();
    },
    get info() { return { anzahl: stein.count }; },
    dispose() {
      ab?.(); anker.remove(gruppe);
      for (const m of [stein,erz]) { m.geometry.dispose(); m.dispose(); }
    },
  };
}
