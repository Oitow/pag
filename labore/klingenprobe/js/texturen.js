// Kleine Pixel-Texturen (32–64 px, NearestFilter) für den PS2-Look der Klingenprobe.
// Hinweis Zusammenführen: Bereich 3 baut engine/render/ps2-texturen.js (erzeugeTextur) – dann hierauf umstellen.
import * as THREE from 'three';
import { rng } from '../../../engine/core/rng.js';

const cache = new Map();
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

function male(groesse, seed, fn) {
  const c = document.createElement('canvas');
  c.width = c.height = groesse;
  const g = c.getContext('2d');
  const bild = g.createImageData(groesse, groesse);
  const r = rng(seed);
  for (let y = 0; y < groesse; y++) for (let x = 0; x < groesse; x++) {
    const [cr, cg, cb] = fn(x, y, r);
    const i = (y * groesse + x) * 4;
    bild.data[i] = cr; bild.data[i + 1] = cg; bild.data[i + 2] = cb; bild.data[i + 3] = 255;
  }
  g.putImageData(bild, 0, 0);
  return c;
}
const ton = (c, f) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));

const MUSTER = {
  // Stroh: senkrechte Halme, zwei Bindeschnüre
  stroh: (x, y, r) => { const b = hex(0xd9b85c); const halm = 0.8 + 0.35 * Math.sin(x * 1.9 + Math.sin(y * 0.3) * 2) * (r() * 0.5 + 0.5); return (y % 64 > 54 && y % 64 < 60) ? ton(hex(0x7a5a2c), 0.9 + r() * 0.2) : ton(b, halm); },
  strohDeckel: (x, y, r) => ton(hex(0xc9a24e), 0.6 + r() * 0.6),
  rinde: (x, y, r) => { const b = hex(0x6e5236); const f = 0.75 + 0.3 * Math.sin(x * 0.9 + Math.sin(y * 0.15) * 3) + (r() - 0.5) * 0.15; return ton(b, f); },
  holzRinge: (x, y, r) => { const d = Math.hypot(x - 32, y - 32); return ton(hex(0xc89a62), 0.85 + 0.15 * Math.sin(d * 1.6) + (r() - 0.5) * 0.1); },
  stein: (x, y, r) => { const b = hex(0x8c8a84); const f = 0.8 + 0.25 * Math.sin(x * 0.4 + y * 0.7) * Math.cos(y * 0.33) + (r() - 0.5) * 0.25; return ton(b, (x * 7 + y * 3) % 23 === 0 ? 0.55 : f); },
  metall: (x, y, r) => { const b = hex(0xa8acb2); const f = 0.85 + 0.15 * Math.sin(y * 0.6) + (r() - 0.5) * 0.08; return ton(b, (x % 16 === 2 && y % 8 === 3) ? 0.5 : f); },
  leder: (x, y, r) => { const b = hex(0x7a5236); return ton(b, (x % 16 === 0 || y % 16 === 0) && r() < 0.6 ? 0.6 : 0.85 + (r() - 0.5) * 0.2); },
  erde: (x, y, r) => { const b = r() < 0.35 ? hex(0x6c7a3c) : hex(0x6a5a3e); return ton(b, 0.8 + r() * 0.35); },
  klinge: (x, y, r) => { const b = hex(0xc8ccd2); return ton(b, (x > 28 && x < 36 ? 0.78 : 0.95) + (r() - 0.5) * 0.08); },
  griff: (x, y, r) => ton(hex(0x4a3020), (y % 4 < 2 ? 0.8 : 1.05) + (r() - 0.5) * 0.1),
  wunde: (x, y, r) => ton(hex(0x6a2a24), 0.75 + r() * 0.4),
};

/** Textur einer Art (geteilt). wdh = Wiederholung [u, v]. */
export function textur(art, { groesse = 64, seed = 3, wdh = [1, 1] } = {}) {
  const k = `${art}:${groesse}:${seed}:${wdh}`;
  if (cache.has(k)) return cache.get(k);
  const t = new THREE.CanvasTexture(male(groesse, seed, MUSTER[art]));
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(wdh[0], wdh[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(k, t);
  return t;
}

/** Flach schattiertes Lambert-Material mit Pixel-Textur (geteilt je Art). */
export function mat(art, opts = {}) {
  const k = `m:${art}:${JSON.stringify(opts)}`;
  if (cache.has(k)) return cache.get(k);
  const { wdh, farbe = 0xffffff, ...rest } = opts;
  const m = new THREE.MeshLambertMaterial({ map: textur(art, { wdh }), color: farbe, flatShading: true, ...rest });
  cache.set(k, m);
  return m;
}
