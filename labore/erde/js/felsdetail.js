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

// Unregelmäßige Steinplatten. Die Nachbarzellen am Rand teilen sich
// dieselben Keime wie auf der Gegenseite. Nur beim Texturaufbau berechnen.
function platten(zufall) {
  const xZellen = 5, yZellen = 8;
  const keime = Array.from({length: xZellen*yZellen}, () =>
    [0.14 + 0.72*zufall(), 0.14 + 0.72*zufall(), zufall() - 0.5]);
  return (u,v) => {
    const x = xZellen*u, y = yZellen*v + u;
    let a = Infinity, b = Infinity, ton = 0;
    for (let j = Math.floor(y)-1; j <= Math.floor(y)+1; j++) {
      for (let i = Math.floor(x)-1; i <= Math.floor(x)+1; i++) {
        const k = keime[((j+yZellen)%yZellen)*xZellen + (i+xZellen)%xZellen];
        const d = (x-i-k[0])**2 + (y-j-k[1])**2;
        if (d < a) { b=a; a=d; ton=k[2]; }
        else if (d < b) b=d;
      }
    }
    const rand = Math.max(0, 1 - (b-a)*6);
    return 0.518 + ton*0.272 - 0.142*rand*rand + 0.045*(0.25-a);
  };
}

export function createFelsdetail() {
  const n = 64, tau = Math.PI * 2;
  const data = new Uint8Array(n * n * 2);
  const zufall = rng(hashSeed(277, 'felsdetail'));
  const platte = platten(zufall);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + 0.5) * tau / n, v = (y + 0.5) * tau / n;
    const wert = platte(u/tau + 0.017*Math.sin(2*v+u), v/tau + 0.012*Math.cos(3*u-v))
      + 0.055*(zufall()-0.5);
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
