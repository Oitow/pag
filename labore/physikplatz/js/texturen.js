// Kleine prozedurale Texturen (64 px, Nearest) für den PS2-Look: grobe Form, feines Muster.
// Bereich 3 baut engine/render/ps2-texturen.js – beim Zusammenführen hierauf umstellen.
import * as THREE from 'three';
import { rng } from '../../../engine/core/rng.js';

function leinwand(groesse, malen) {
  const c = document.createElement('canvas');
  c.width = c.height = groesse;
  const g = c.getContext('2d');
  malen(g, groesse);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function rauschen(g, n, r, basis, streu) {
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = (r() - 0.5) * streu;
    g.fillStyle = `rgb(${basis[0] + v | 0},${basis[1] + v | 0},${basis[2] + v | 0})`;
    g.fillRect(x, y, 1, 1);
  }
}

/** Holz: senkrechte Bretter mit Fugen und Maserung. */
export function holzTextur(seed = 1, farbe = [138, 98, 62]) {
  return leinwand(64, (g, n) => {
    const r = rng(seed);
    rauschen(g, n, r, farbe, 18);
    for (let b = 0; b < 4; b++) {
      const x0 = b * 16, ton = (r() - 0.5) * 30;
      g.fillStyle = `rgba(${ton > 0 ? 255 : 0},${ton > 0 ? 220 : 0},${ton > 0 ? 170 : 0},${Math.abs(ton) / 160})`;
      g.fillRect(x0, 0, 16, n);
      for (let m = 0; m < 5; m++) {
        g.fillStyle = 'rgba(60,35,18,0.35)';
        const x = x0 + 2 + r() * 12;
        for (let y = 0; y < n; y++) g.fillRect(Math.round(x + Math.sin(y * 0.2 + m) * 1.2), y, 1, 1);
      }
      g.fillStyle = 'rgba(40,24,12,0.8)';
      g.fillRect(x0, 0, 1, n);
    }
  });
}

/** Erde/Sand als Graustufen-Detail, wird mit der Vertexfarbe multipliziert. */
export function kornTextur(seed = 2) {
  return leinwand(64, (g, n) => {
    const r = rng(seed);
    rauschen(g, n, r, [222, 222, 222], 46);
    for (let i = 0; i < 70; i++) {
      const v = 150 + r() * 60 | 0;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * n | 0, r() * n | 0, 1 + (r() < 0.3), 1);
    }
  });
}

/** Wasser: helle Glanzstriche auf Blau, für Wanne und Pfützen. */
export function wasserTextur(seed = 3) {
  return leinwand(64, (g, n) => {
    const r = rng(seed);
    rauschen(g, n, r, [200, 225, 240], 20);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 26; i++) g.fillRect(r() * n | 0, r() * n | 0, 2 + r() * 5 | 0, 1);
  });
}
