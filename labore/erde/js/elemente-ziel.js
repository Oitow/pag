import { zielO, zielD } from './planet-ziel.js?v=20261210-zielen1';
import * as THREE from 'three';

// Gemeinsames Fadenkreuz für Zauber und freie Quellen.
export function bodenZiel(planet,MAX_ENTFERNUNG=220) {
  const R=planet.radius, strahl=new THREE.Vector3(), hilfe=new THREE.Vector3();
  const probe=d=>planet.probe(d.x,d.y,d.z,1);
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
  return zielpunkt();
}
