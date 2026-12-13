/**
 * @modul    truemmer
 * @zweck    Einfache Starrkörper-Trümmer aus Geometrien (Schwerkraft, Boden, Drehung), frieren bei Ruhe/nach 30 s/über der Obergrenze ein
 * @api      createTruemmer({ szene, material, max = 40, bodenHoehe = (x,z)=>0 }) -> { fuege(geometrien, { von, kraft }) -> Mesh[], update(dt), anzahl, aktiv, dispose() }
 * @beispiel
 *   import { createTruemmer } from '../../engine/render/truemmer.js';
 *   const t = createTruemmer({ szene, material: standardMaterial(), max: 40 });
 *   t.fuege(geb.bruchstuecke(id), { von: einschlag, kraft: 6 });   // je Bild: t.update(dt)
 * @tags     truemmer, physik, starrkoerper, zerstoerung, bruchstuecke
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';

const G = 12, RUHE = 0.25, LEBEN = 30, SCHRITT = 1 / 60, MAX_DT = 0.05;

export function createTruemmer({ szene, material, max = 40, bodenHoehe = () => 0 } = {}) {
  const alle = [];                 // { mesh, v, w, r, alter, aktiv }
  const aktive = () => alle.filter(t => t.aktiv);

  /** Stück sofort auf den Boden setzen und stilllegen. */
  function friere(t) {
    if (!t.aktiv) return;
    t.aktiv = false;
    const p = t.mesh.position;
    p.y = bodenHoehe(p.x, p.z) + t.r;
  }

  return {
    fuege(geometrien, { von = null, kraft = 5 } = {}) {
      const neu = [];
      geometrien.forEach((geo, n) => {
        geo.computeBoundingBox();
        const mitte = geo.boundingBox.getCenter(new THREE.Vector3()), groesse = geo.boundingBox.getSize(new THREE.Vector3());
        geo.translate(-mitte.x, -mitte.y, -mitte.z);
        const mesh = new THREE.Mesh(geo, material); mesh.position.copy(mitte); mesh.castShadow = true;
        szene.add(mesh);
        const r = Math.max(0.05, Math.min(groesse.x, groesse.y, groesse.z) * 0.5);
        const weg = von ? new THREE.Vector3().subVectors(mitte, von) : new THREE.Vector3(0, 1, 0);
        const d = Math.max(0.5, weg.length()); weg.divideScalar(d);
        // deterministische Streuung aus Index und Lage, kein Zufall
        const s = Math.sin(n * 12.9898 + mitte.x * 3.1 + mitte.z * 7.7) * 0.5;
        const k = kraft / (1 + d * 0.3);
        const t = { mesh, r, alter: 0, aktiv: true,
          v: new THREE.Vector3(weg.x * k + s, Math.abs(weg.y) * k * 0.6 + 1, weg.z * k - s),
          w: new THREE.Vector3(s * 4, (n % 3 - 1) * 2, -s * 4) };
        alle.push(t); neu.push(mesh);
      });
      // Obergrenze: älteste aktive sofort einfrieren
      const a = aktive();
      for (let i = 0; i < a.length - max; i++) friere(a[i]);
      // harte Grenze für Speicher: älteste eingefrorene entfernen
      while (alle.length > max * 4) {
        const i = alle.findIndex(t => !t.aktiv); if (i < 0) break;
        const [t] = alle.splice(i, 1); t.mesh.removeFromParent(); t.mesh.geometry.dispose();
      }
      return neu;
    },
    update(dt) {
      dt = Math.min(dt, MAX_DT);
      for (const t of alle) {
        if (!t.aktiv) continue;
        t.alter += dt;
        const p = t.mesh.position, v = t.v;
        v.y -= G * dt;
        p.addScaledVector(v, dt);
        t.mesh.rotation.x += t.w.x * dt; t.mesh.rotation.y += t.w.y * dt; t.mesh.rotation.z += t.w.z * dt;
        const boden = bodenHoehe(p.x, p.z) + t.r;
        if (p.y < boden) {
          p.y = boden;
          if (v.y < 0) v.y = -v.y * 0.25;
          v.x *= 0.7; v.z *= 0.7; t.w.multiplyScalar(0.6);
          if (v.lengthSq() < RUHE * RUHE) friere(t);
        }
        if (t.alter > LEBEN) friere(t);
      }
    },
    get anzahl() { return alle.length; },
    get aktiv() { return aktive().length; },
    dispose() { for (const t of alle) { t.mesh.removeFromParent(); t.mesh.geometry.dispose(); } alle.length = 0; },
  };
}
