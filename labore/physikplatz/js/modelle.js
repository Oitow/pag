// Feste Modelle im PS2-Look: grobe Formen, Details über kleine Nearest-Texturen.
import * as THREE from 'three';
import { WANNE, KASTEN, RUTSCHE, EIMER_MASS } from './welt.js';
import { holzTextur } from './texturen.js';

const holz = (seed, farbe, wdh = [1, 1]) => {
  const t = holzTextur(seed, farbe);
  t.repeat.set(...wdh);
  return new THREE.MeshLambertMaterial({ map: t });
};

function brett(b, h, t, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), mat);
  m.position.set(x, y, z); m.rotation.y = ry;
  return m;
}

/** Holzzuber: Boden + vier Wände, innen WANNE.innenB × innenT. */
export function wanneModell() {
  const g = new THREE.Group(), mat = holz(11, [120, 82, 50], [3, 1]);
  const { innenB: b, innenT: t, wand: w, rand: h, boden } = WANNE;
  g.add(brett(b + 2 * w, boden, t + 2 * w, mat, 0, boden / 2, 0));
  g.add(brett(b + 2 * w, h, w, mat, 0, h / 2, t / 2 + w / 2), brett(b + 2 * w, h, w, mat, 0, h / 2, -t / 2 - w / 2));
  g.add(brett(w, h, t, mat, b / 2 + w / 2, h / 2, 0), brett(w, h, t, mat, -b / 2 - w / 2, h / 2, 0));
  const reif = new THREE.MeshLambertMaterial({ color: 0x3a3a3e });
  for (const y of [0.1, 0.36]) {
    g.add(brett(b + 2 * w + 0.01, 0.03, 0.006, reif, 0, y, t / 2 + w + 0.003), brett(b + 2 * w + 0.01, 0.03, 0.006, reif, 0, y, -t / 2 - w - 0.003));
  }
  g.position.set(WANNE.x, 0, WANNE.z);
  return g;
}

/** Sandkasten-Rahmen aus vier Bohlen. */
export function kastenModell() {
  const g = new THREE.Group(), mat = holz(12, [150, 112, 70], [4, 1]);
  const { x0, x1, z0, z1, brett: d, rand: h } = KASTEN, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  g.add(brett(x1 - x0 + 2 * d, h, d, mat, mx, h / 2, z0 - d / 2), brett(x1 - x0 + 2 * d, h, d, mat, mx, h / 2, z1 + d / 2));
  g.add(brett(d, h, z1 - z0, mat, x0 - d / 2, h / 2, mz), brett(d, h, z1 - z0, mat, x1 + d / 2, h / 2, mz));
  return g;
}

/** Holzrinne (Halbrohr) mit Stützen; die Rinnensohle liegt auf der Linie a→b. */
export function rutscheModell() {
  const g = new THREE.Group(), { a, b, laenge, radius: r, achse: u, normale: n } = RUTSCHE;
  const mat = holz(13, [160, 118, 72], [3, 4]);
  mat.side = THREE.DoubleSide;
  const geo = new THREE.CylinderGeometry(r, r, laenge, 8, 1, true, -Math.PI / 2, Math.PI);
  geo.rotateX(Math.PI / 2);       // Achse → lokal z, Schale nach unten
  const rinne = new THREE.Mesh(geo, mat);
  const ex = new THREE.Vector3().crossVectors(new THREE.Vector3(n.x, n.y, n.z), new THREE.Vector3(u.x, u.y, u.z));
  rinne.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, new THREE.Vector3(n.x, n.y, n.z), new THREE.Vector3(u.x, u.y, u.z)));
  rinne.position.set((a.x + b.x) / 2 + n.x * r, (a.y + b.y) / 2 + n.y * r, (a.z + b.z) / 2 + n.z * r);
  g.add(rinne);
  const pfosten = holz(14, [100, 70, 44], [1, 3]);
  for (const [p, h] of [[a, a.y], [b, b.y]]) for (const s of [-1, 1])
    g.add(brett(0.06, h, 0.06, pfosten, p.x + s * (r + 0.04), h / 2, p.z));
  // Leiter-Sprossen an der hohen Seite, damit man versteht, wo oben ist.
  for (let y = 0.3; y < a.y; y += 0.3) g.add(brett(r * 2 + 0.14, 0.035, 0.035, pfosten, a.x, y, a.z - 0.04));
  return g;
}

/** Holzeimer mit Reifen und Henkel; Ursprung = Bodenmitte. Wasser-/Sandflächen werden von der Ansicht gesetzt. */
export function eimerModell(seed, farbe) {
  const { radiusOben: ro, radiusUnten: ru, hoehe: h } = EIMER_MASS;
  const g = new THREE.Group();
  const mat = holz(seed, farbe, [3, 1]);
  mat.side = THREE.DoubleSide;
  const mantel = new THREE.Mesh(new THREE.CylinderGeometry(ro, ru, h, 12, 1, true), mat);
  mantel.position.y = h / 2;
  const boden = new THREE.Mesh(new THREE.CircleGeometry(ru, 12).rotateX(-Math.PI / 2), mat);
  boden.position.y = 0.012;
  const reif = new THREE.MeshLambertMaterial({ color: 0x2f3034 });
  for (const t of [0.18, 0.8]) {
    const r = ru + (ro - ru) * t + 0.003;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.018, 12, 1, true), reif);
    m.position.y = h * t; g.add(m);
  }
  const henkel = new THREE.Mesh(new THREE.TorusGeometry(ro + 0.01, 0.006, 4, 10, Math.PI), reif);
  henkel.position.y = h;   // Bogen in der xy-Ebene: Drehachse beim Kippen = Henkelachse (x)
  g.add(mantel, boden, henkel);
  return g;
}
