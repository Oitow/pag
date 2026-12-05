// Ein nahtloses 64×64-Atlasfeld: R = Nahdetail, G = Klüfte und Bruchkanten für mittlere Entfernung.
import * as THREE from 'three';
import { hashSeed, rng } from '../../../engine/core/rng.js';

// Analytisch periodisch in u und v; eine wechselnde Neigung unterbricht lange, gerade Linien.
export function felsKluft(u, v) {
  const phase = 3 * v + u + 0.53 * Math.sin(2 * u - v) + 0.23 * Math.sin(3 * u + 2 * v);
  const lage = 0.5 + 0.5 * Math.cos(phase);
  const fuge = lage ** 13;
  const kante = (0.5 + 0.5 * Math.cos(phase - 0.38)) ** 16;
  const quer = (0.5 + 0.5 * Math.cos(3 * u - 2 * v + 1.25 * Math.sin(v + u))) ** 17;
  const unterbrechung = 0.63 + 0.37 * Math.cos(u + 2 * v);
  return Math.max(0, Math.min(1, 0.55 + 0.22 * kante - 0.46 * fuge * unterbrechung
    - 0.26 * quer * (0.34 + 0.66 * lage) + 0.10 * Math.sin(2 * u + v)));
}

export function createFelsdetail() {
  const n = 64, tau = Math.PI * 2;
  const data = new Uint8Array(n * n * 2);
  const zufall = rng(hashSeed(277, 'felsdetail'));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + 0.5) * tau / n, v = (y + 0.5) * tau / n;
    const kante = Math.sin(3 * u + 4 * v + 1.4 * Math.cos(u - 2 * v));
    const spalt = (1 - Math.abs(Math.sin(5 * u - 2 * v + 1.1 * Math.sin(2 * v)))) ** 6;
    const korn = 0.07 * (zufall() * 2 - 1) + 0.09 * Math.sin(7 * u - 9 * v);
    const wert = 0.53 + 0.21 * kante + 0.12 * Math.cos(u + 3 * v) - 0.18 * spalt + korn;
    const i = (y * n + x) * 2;
    data[i] = Math.round(255 * Math.max(0, Math.min(1, wert)));
    data[i + 1] = Math.round(255 * felsKluft(u, v));
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGFormat);
  tex.name = 'Wildgrund Felsdetail';
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export const FELSDETAIL_GLSL = `
uniform sampler2D uFelsdetail;
vec2 felsTriplanar(vec3 p, vec3 dx, vec3 dy, vec3 n) {
  vec3 w = abs(n); w *= w; w *= w;
  w /= max(1e-4, w.x + w.y + w.z);
  // Explizite Ableitungen: korrekte Mips auch am Rand des Fels-/Distanzfilters.
  return w.x * textureGrad(uFelsdetail, p.yz, dx.yz, dy.yz).rg
       + w.y * textureGrad(uFelsdetail, p.xz + vec2(0.37, 0.13), dx.xz, dy.xz).rg
       + w.z * textureGrad(uFelsdetail, p.xy + vec2(0.21, 0.59), dx.xy, dy.xy).rg;
}
`;
