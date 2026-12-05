// Kleine feste Siedlung für einen reproduzierbaren Rendering-Test, noch kein Gebäude-Generator.
import * as THREE from 'three';

export const HOEFE = [
  [-7.3,  14.0,  Math.PI / 2 + 0.13, 'fachwerk', 'sattel', 1.17],
  [ 7.6,   9.0, -Math.PI / 2 - 0.28, 'holz',     'pult',   1.05],
  [-7.7,   0.2,  Math.PI / 2 - 0.17, 'stein',    'sattel', 1.32],
  [ 7.0,  -5.7, -Math.PI / 2 + 0.19, 'fachwerk', 'sattel', 1.24],
  [-7.0, -14.1,  Math.PI / 2 + 0.31, 'holz',     'zelt',   1.02],
  [ 7.3, -18.3, -Math.PI / 2 - 0.05, 'stein',    'pult',   1.08],
];
export const HOFSTRECKE = [
  [ 1.6, 24.0, 5.2,  -1.2, 10.0],
  [-0.8, 11.0, 4.0,  -5.2,  0.0],
  [ 0.6, -1.2, 5.0,   4.4, -11.0],
  [-0.6,-14.0, 7.0,   0.0,-25.5],
];
const NORD = new THREE.Vector3(0, 1, 0);

export function hofRahmen(auf, R, dreh = 0) {
  const x = new THREE.Vector3().crossVectors(NORD, auf);
  if (x.lengthSq() < 1e-10) x.set(1, 0, 0).projectOnPlane(auf);
  x.normalize().applyAxisAngle(auf, dreh);
  const z = x.clone().cross(auf).normalize();
  return { auf, x, z, richtung: (a, b, out = new THREE.Vector3()) =>
    out.copy(auf).multiplyScalar(R).addScaledVector(x, a).addScaledVector(z, b).normalize() };
}

export function findeHofplatz(planet, anker) {
  const R = planet.radius;
  let beste = null;
  const u = new THREE.Vector3();
  const pruefe = (r, x, z) => {
    r.richtung(x, z, u);
    const p = planet.probe(u.x, u.y, u.z, 1);
    return p.h > Math.max(0, p.wasser) + 1.1 && p.vulkan < 0.28 ? p.h : null;
  };
  for (const mitte of anker) {
    const gross = hofRahmen(mitte, R);
    for (const dist of [0, 85, 200, 400, 710, 1100, 1650, 2350, 3100]) {
      for (let i = 0, n = dist ? 12 : 1; i < n; i++) {
        const a = i * 2 * Math.PI / n, d = gross.richtung(Math.cos(a) * dist, Math.sin(a) * dist);
        for (const dreh of [0, 0.8, 1.57, 2.38]) {
          const r = hofRahmen(d, R, dreh);
          const mitte = pruefe(r, 0, 0); if (mitte === null) break;
          let lo = mitte, hi = mitte, worst = 0, gut = true;
          for (const [x,z] of HOEFE) {
            let min = Infinity, max = -Infinity;
            for (const [dx,dz] of [[0,0],[-3,-3],[3,3],[-3,3],[3,-3]]) {
              const h = pruefe(r, x+dx,z+dz);
              if (h === null) { gut = false; break; }
              min = Math.min(min,h); max = Math.max(max,h);
            }
            if (!gut || max - min > 2.05) { gut = false; break; }
            worst = Math.max(worst,max-min); lo = Math.min(lo,min); hi = Math.max(hi,max);
          }
          if (!gut || hi - lo > 6.2) continue;
          for (const z of [-24,-18,-12,-6,0,6,12,18,24,28]) {
            const h = pruefe(r, 0, z);
            if (h === null || h < lo - 2 || h > hi + 2) { gut = false; break; }
          }
          if (!gut) continue;
          const punkte = 2.2 * (hi-lo) + 4 * worst + dist / 170 - 1.8 * (mitte < 220);
          if (!beste || punkte < beste.punkte) beste = { ...r, punkte, mitte };
        }
      }
    }
    if (beste && beste.punkte < 8) break;
  }
  return beste;
}

export function hofStreckenpunkt(t) {
  const k = Math.max(0,Math.min(1,t)) * (HOFSTRECKE.length - 1);
  const i = Math.min(HOFSTRECKE.length - 2,Math.floor(k)), a = k-i;
  return HOFSTRECKE[i].map((x,j)=>x+(HOFSTRECKE[i+1][j]-x)*a);
}

export function hofDetailStufen(abstand, aktiv, vorher = 0) {
  if (!aktiv || abstand > (vorher > 0 ? 110 : 99)) return 0;
  if (abstand < (vorher === 2 ? 31 : 25)) return 2;
  return 1;
}
