// Opt-in-Dorfprobe (?ort=dorf): 6 Bauplan-Gebäude um einen Dorfplatz, begehbar über eine Kollisionswelt je Gebäude (Tür, Treppen).
// Lage und Haken wie die Hofprobe: Gebäude hängen in einer Gruppe mit Kippung zur lokalen Senkrechten; Wege sind Streifen über dem Gelände.
import * as THREE from 'three';
import { standardMaterial } from '../../../engine/render/mesh-builder.js';
import { createBauGebaeude } from '../../../engine/models/bau/bau-gebaeude.js';
import { stelleRequisiten } from '../../../engine/models/bau/requisiten.js';
import { createKollisionsWelt } from '../../../engine/world/kollision.js';
import { GRAS_EBENE } from './gras-teppich.js';
import { PLATZ_R, RASTER, dorfStreckenpunkt, findeDorfplatz, legeDorf } from './dorfprobe-plan.js';

const SICHT = 260, NAH = 24;

export function createDorfprobe(scene, planet, anker, { seed = 7 } = {}) {
  const basis = findeDorfplatz(planet, anker, seed);
  if (!basis) return null;
  const R = planet.radius, gruppe = new THREE.Group(), richt = new THREE.Vector3();
  scene.add(gruppe);
  const dir = (x, z, out = new THREE.Vector3()) => basis.richtung(x, z, out);
  const gelaende = (x, z) => { dir(x, z, richt); return Math.max(0, planet.oberflaeche(richt.x, richt.y, richt.z, 1)); };
  // Mit der echten Oberfläche neu legen (die Suche nutzt die gröbere Probe); sonst Ergebnis der Suche.
  const dorf = legeDorf({ seed, hoehe: gelaende }) ?? basis.dorf;
  const global = (x, z, hoch = 0, out = new THREE.Vector3()) => dir(x, z, out).multiplyScalar(R + gelaende(x, z) + hoch);
  const referenz = global(0, 0);
  const mat = standardMaterial({ roughness: 0.94 });
  const bauten = [];

  for (const g of dorf.gebaeude) {
    const mitte = dir(g.x, g.z).multiplyScalar(R + g.y), auf = mitte.clone().normalize();
    const quer = basis.x.clone().multiplyScalar(g.dz).addScaledVector(basis.z, -g.dx).projectOnPlane(auf).normalize();
    const vor = quer.clone().cross(auf).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(quer, auf, vor));
    // Boden der Kollisionswelt: nur die begehbaren Oberseiten der Gebäude zählen, das Gelände regelt der Spieler selbst.
    const kollision = createKollisionsWelt({ welt: { bodenHoehe: () => -1e3 } });
    const geb = createBauGebaeude({ plan: g.bauplan, kollision, material: mat, x: 0, y: 0, z: 0, winkel: 0, sockel: g.sockel });
    const req = stelleRequisiten(geb, { kollision, material: mat });   // Möbel fest (ohne Benutzen)
    const ort = new THREE.Group(); ort.quaternion.copy(q); ort.add(geb.gruppe); gruppe.add(ort);
    bauten.push({ g, geb, req, kollision, ort, mitte, q, qi: q.clone().invert(), nah: Math.hypot(g.B, g.T) * RASTER / 2 + NAH });
  }

  // Dorfplatz (Scheibe aus Ringen) und Wege zu den Türen als Streifen, die dem Gelände folgen.
  const pos = [], farbe = [], c = new THREE.Color(), wegPunkte = [];
  const dreieck = (a, b, d, hell, farbname) => {
    c.set(farbname).multiplyScalar(hell);
    for (const v of [a, b, d]) { pos.push(v.x - referenz.x, v.y - referenz.y, v.z - referenz.z); farbe.push(c.r, c.g, c.b); }
  };
  const SEG = 28, RINGE = 4;
  for (let r = 0; r < RINGE; r++) for (let s = 0; s < SEG; s++) {
    const p = (ri, si) => { const a = si / SEG * Math.PI * 2, rr = ri / RINGE * (PLATZ_R + 0.6); return global(Math.sin(a) * rr, Math.cos(a) * rr, 0.1); };
    const a = p(r, s), b = p(r, s + 1), d = p(r + 1, s), e = p(r + 1, s + 1), hell = 0.9 + 0.12 * Math.sin(r * 2.1 + s * 1.7);
    dreieck(a, d, b, hell, '#8d8a7c'); dreieck(b, d, e, hell, '#8d8a7c');
  }
  for (const [n, w] of dorf.wege.entries()) {
    const [vx, vz] = w.von, laenge = Math.hypot(vx, vz), schritte = Math.max(2, Math.ceil(laenge / 1.2));
    const nx = -vz / laenge, nz = vx / laenge;
    const strecke = [];
    for (let i = 0; i <= schritte; i++) {
      const t = i / schritte, x = vx * (1 - t * 0.85), z = vz * (1 - t * 0.85), breite = 0.85;
      strecke.push([global(x + nx * breite, z + nz * breite, 0.15), global(x - nx * breite, z - nz * breite, 0.15)]);
      if (i % 2 === 0) wegPunkte.push(global(x, z));
    }
    for (let i = 0; i < schritte; i++) {
      const [a, b] = strecke[i], [d, e] = strecke[i + 1], hell = 0.92 + 0.12 * Math.sin(i * 1.9 + n);
      dreieck(a, d, b, hell, '#85795a'); dreieck(b, d, e, hell, '#85795a');
    }
  }
  const wg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3));
  wg.computeVertexNormals();
  const ecken = wg.attributes.position.count;   // Gras-Höhenpass: Dichte 0 unter dem Weg (wie Hofprobe)
  wg.setAttribute('gras', new THREE.BufferAttribute(new Float32Array(ecken * 2), 2));
  wg.setAttribute('nass', new THREE.BufferAttribute(new Float32Array(ecken), 1));
  const weg = new THREE.Mesh(wg, standardMaterial({ roughness: 1, side: THREE.DoubleSide }));
  weg.receiveShadow = true; weg.layers.enable(GRAS_EBENE); gruppe.add(weg);

  const lokal = new THREE.Vector3(), korr = new THREE.Vector3(), grund = new THREE.Vector3(), tmp = new THREE.Vector3();
  let sig = 0;
  function aktualisieren(cam) {
    weg.position.copy(referenz).sub(cam);
    for (const b of bauten) {
      b.ort.position.copy(b.mitte).sub(cam);
      const alt = b.ort.visible;
      b.ort.visible = b.ort.position.length() < SICHT;
      if (alt !== b.ort.visible) sig++;
    }
  }
  function frame(t, cam, vorn, setzeNeigung) {
    const [x, z, h, x2, z2, h2] = dorfStreckenpunkt(dorf.strecke, t);
    global(x, z, h, cam);
    global(x2, z2, h2, grund);
    const up = tmp.copy(cam).normalize(), delta = grund.sub(cam);
    setzeNeigung(Math.asin(THREE.MathUtils.clamp(delta.dot(up) / delta.length(), -1, 1)));
    vorn.copy(delta).projectOnPlane(up).normalize();
  }
  /** Gras und Streu aus Plätzen, Wegen und Häusern heraushalten. */
  function frei(x, y, z) {
    if ((x - referenz.x) ** 2 + (y - referenz.y) ** 2 + (z - referenz.z) ** 2 > 90 ** 2) return false;
    if (referenz.distanceToSquared(tmp.set(x, y, z)) < (PLATZ_R + 1.2) ** 2) return true;
    if (bauten.some(b => b.mitte.distanceToSquared(tmp) < (b.nah - NAH + 2.5) ** 2)) return true;
    return wegPunkte.some(p => p.distanceToSquared(tmp) < 1.9 ** 2);
  }
  function schiebe(cam, auge) {
    for (const b of bauten) {
      if (b.mitte.distanceToSquared(cam) > b.nah ** 2) continue;
      lokal.copy(cam).sub(b.mitte).applyQuaternion(b.qi);
      const s = b.kollision.hindernisse(lokal.x, lokal.z, 0.3, { y: lokal.y - auge, hoehe: auge + 0.1 });
      if (s) cam.add(korr.set(s.x, 0, s.z).applyQuaternion(b.q));
    }
  }
  /** Höhe über Planetenradius, auf der die Füße stehen (Treppe, Stufe, Dielen) – oder null (Gelände zählt). */
  function bodenUnter(cam, auge) {
    let boden = null;
    for (const b of bauten) {
      if (b.mitte.distanceToSquared(cam) > b.nah ** 2) continue;
      const p = lokal.copy(cam).sub(b.mitte).applyQuaternion(b.qi);
      const top = b.kollision.bodenHoehe(p.x, p.z, p.y - auge);
      if (top > -900) boden = Math.max(boden ?? -Infinity, korr.set(p.x, top, p.z).applyQuaternion(b.q).add(b.mitte).length() - R);
    }
    return boden;
  }
  return { frame, aktualisieren, frei, schiebe, bodenUnter, dorf, bauten,
    get signatur() { return sig; },
    get info() { return { gebaeude: bauten.length, sichtbar: bauten.filter(b => b.ort.visible).length, dreiecke: bauten.reduce((n, b) => n + b.geb.dreiecke, 0) }; },
    dispose() { scene.remove(gruppe); wg.dispose(); for (const b of bauten) { b.req.dispose(); b.geb.dispose(); } },
  };
}
