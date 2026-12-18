/**
 * @modul    ps2-texturen
 * @zweck    Handgemalt wirkende Kachel-Texturen im PS2-Stil (64/128 px, seed-deterministisch, nahtlos): Holz mit Maserung und Brettfugen, Stein mit Fugen und hellen Kanten, Leder mit Naht, Stoff mit Webmuster, Metall mit Kratzern und Nieten, Rinde, Gras, Sand, Erde, Haut – „Detail ohne Dreiecke“
 * @api      erzeugeTextur(art, { groesse = 64, seed = 1, farbe }) -> THREE.CanvasTexture (NearestFilter, Mipmaps, Repeat, sRGB, geteilt je Schlüssel) ; malePixel(art, groesse, seed, farbe?) -> Uint8ClampedArray (RGBA, reine Logik) ; PS2_TEXTUR_ARTEN
 * @beispiel
 *   import { erzeugeTextur } from '../../engine/render/ps2-texturen.js';
 *   const holz = erzeugeTextur('holz', { groesse: 64, seed: 7 });
 *   holz.repeat.set(2, 2);                              // geteilt: repeat nur an einer eigenen .clone() ändern
 *   const mat = new THREE.MeshLambertMaterial({ map: holz });
 *   const blau = erzeugeTextur('stoff', { farbe: 0x3a5a8a });   // eigene Grundfarbe, Muster bleibt
 * @tags     ps2, textur, prozedural, canvas, handgemalt, holz, stein, leder, stoff, metall, rinde, gras, sand, erde, haut, retro
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { rng, hashSeed, hash2 } from '../core/rng.js';

/** Grundfarbe und Zweitfarbe (Fugen, Maserung, Schmutz) je Art – sRGB. */
const ARTEN = {
  holz: [0x8f5e34, 0x5a3418], stein: [0x8e8b84, 0x4f4c48], leder: [0x7c4b2b, 0x45281a], stoff: [0x9c907a, 0x6a604e],
  metall: [0x8c9097, 0x5c4a3c], rinde: [0x62503d, 0x2c2219], gras: [0x5a8a32, 0x2c4c1c], sand: [0xcdb47e, 0x9c8156],
  erde: [0x6d5034, 0x3b2a1b], haut: [0xd29c7c, 0xb06c5a],
};
export const PS2_TEXTUR_ARTEN = Object.freeze(Object.keys(ARTEN));

const glatt = (t) => t * t * (3 - 2 * t);
const wrap = (i, n) => ((i % n) + n) % n;

/** Kachelbares Wertrauschen: x,y in Gitterzellen, Periode px × py Zellen → 0…1. */
function rauschen(x, y, px, py, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), sx = glatt(x - x0), sy = glatt(y - y0);
  const h = (i, j) => hash2(wrap(i, px), wrap(j, py), seed);
  const a = h(x0, y0) + (h(x0 + 1, y0) - h(x0, y0)) * sx;
  const b = h(x0, y0 + 1) + (h(x0 + 1, y0 + 1) - h(x0, y0 + 1)) * sx;
  return a + (b - a) * sy;
}
/** Kachelbares fbm über u,v ∈ [0,1): bx/by = Zellen der ersten Oktave (ganzzahlig). */
function fbm(u, v, bx, by, okt, seed) {
  let s = 0, a = 1, n = 0;
  for (let o = 0; o < okt; o++) {
    const f = 2 ** o;
    s += rauschen(u * bx * f, v * by * f, bx * f, by * f, seed + o * 101) * a;
    n += a; a *= 0.5;
  }
  return s / n;
}

/** Arbeitsfläche: L = Helligkeit (×), M = Anteil Zweitfarbe (0…1). Alles kachelt (Koordinaten werden umgebrochen). */
function flaeche(g) {
  const L = new Float32Array(g * g).fill(1), M = new Float32Array(g * g);
  const i = (x, y) => wrap(Math.round(y), g) * g + wrap(Math.round(x), g);
  return {
    L, M, g,
    hell(x, y, f) { L[i(x, y)] *= f; },
    mix(x, y, m) { M[i(x, y)] = m; },
    /** Strich von (x,y) Länge len in Richtung w (rad); f = Helligkeit, m = Zweitfarbe (oder null), schatten = dunkle Begleitlinie. */
    strich(x, y, len, w, f, m, schatten = 0) {
      const dx = Math.cos(w), dy = Math.sin(w);
      for (let t = 0; t < len; t += 0.7) {
        const px = x + dx * t, py = y + dy * t;
        L[i(px, py)] = f; if (m != null) M[i(px, py)] = m;
        if (schatten) L[i(px - dy, py + dx)] *= schatten;
      }
    },
    /** Kleiner Buckel (Niete, Kiesel, Erdklumpen): oben links hell, unten rechts dunkel. */
    buckel(cx, cy, r, m = null) {
      for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
        const d = Math.hypot(x, y);
        if (d > r + 0.3) continue;
        const k = i(cx + x, cy + y);
        L[k] = d > r - 0.7 && x + y > 0 ? 0.6 : 1 + (-(x + y) / (2 * r + 1)) * 0.45;
        if (m != null) M[k] = m;
      }
    },
  };
}

/** Je Art die Muster malen (u,v = x/g, y/g). */
const MALER = {
  holz(F, r, s) {
    const g = F.g, bh = g / 4;
    const fugeX = [0, 1, 2, 3].map(() => Math.floor(r() * g)), ton = [0, 1, 2, 3].map(() => 0.88 + r() * 0.22);
    const ast = { b: Math.floor(r() * 4), x: r() * g, rad: g * 0.07 };
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const yy = wrap(y + bh / 2, g), b = Math.floor(yy / bh), ly = yy - b * bh, k = y * g + x, u = x / g;   // Fugen nicht auf der Kachelkante
      let ph = (ly / bh) * Math.PI * 2 * 2.5 + rauschen(u * 3, b, 3, 4, s + 1) * 7 + rauschen(u * 12, b, 12, 4, s + 2) * 1.5;
      const ax = Math.abs(((x - ast.x + g * 1.5) % g) - g / 2), ay = ly - bh * 0.5, d = Math.hypot(ax, ay * 1.6);
      if (b === ast.b && d < ast.rad * 2.2) ph += (1 - d / (ast.rad * 2.2)) * 9;
      const linie = Math.pow(0.5 + 0.5 * Math.sin(ph), 4);
      F.M[k] = Math.min(1, linie * 0.55 + (b === ast.b && d < ast.rad ? 0.8 : 0));
      F.L[k] = ton[b] * (0.9 + fbm(u, y / g, 2, 16, 3, s + 3) * 0.2);
      if (ly === 0) { F.L[k] *= 0.42; F.M[k] = 1; } else if (ly === 1) F.L[k] *= 1.22; else if (ly === bh - 1) F.L[k] *= 0.78;
      const fx = wrap(x - fugeX[b], g);
      if (fx === 0 && ly > 0) { F.L[k] *= 0.45; F.M[k] = 1; } else if (fx === 1 && ly > 0) F.L[k] *= 1.15;
    }
    for (let b = 0; b < 4; b++) for (const dy of [0.3, 0.7]) F.buckel(fugeX[b] + 2.5, b * bh + bh * dy - bh / 2, g >= 128 ? 1 : 0.6, 1);
  },
  stein(F, r, s) {
    const g = F.g, reihen = 4, bh = g / reihen;
    const versatz = Array.from({ length: reihen }, () => r()), proReihe = Array.from({ length: reihen }, () => (r() < 0.5 ? 2 : 3));
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const re = Math.floor(y / bh), n = proReihe[re], bw = g / n, sx = wrap(x + versatz[re] * g, g);
      const blk = Math.floor(sx / bw), lx = sx - blk * bw, ly = y - re * bh, k = y * g + x, u = x / g, v = y / g;
      const zitter = (rauschen(u * 16, v * 16, 16, 16, s + 5) - 0.5) * 2.6;
      const e = Math.min(lx, ly, bw - 1 - lx, bh - 1 - ly) + zitter;
      const ton = 0.82 + hash2(re, blk, s) * 0.3;
      if (e < 1) { F.M[k] = 1; F.L[k] = 0.55 + fbm(u, v, 8, 8, 2, s + 6) * 0.2; continue; }
      F.L[k] = ton * (0.82 + fbm(u, v, 4, 4, 4, s + 7) * 0.36);
      F.M[k] = Math.max(0, fbm(u, v, 3, 3, 3, s + 8) - 0.55) * 1.6;
      if (e < 2.6) F.L[k] *= (lx < bw / 2 && ly < bh / 2) || (ly < 2.5 + zitter) ? 1.22 : 0.78;   // helle Oberkante, dunkle Unterkante
      if (hash2(x, y, s + 9) < 0.05) F.L[k] *= 0.8;
    }
    for (let i = 0, n = Math.round(g / 24); i < n; i++) {   // Risse
      let x = r() * g, y = r() * g, w = r() * Math.PI * 2;
      for (let t = 0; t < g * 0.25; t++) { F.hell(x, y, 0.62); w += (r() - 0.5) * 0.9; x += Math.cos(w); y += Math.sin(w); }
    }
  },
  leder(F, r, s) {
    const g = F.g, naht = Math.round(g * 0.2);
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const k = y * g + x, u = x / g, v = y / g;
      F.M[k] = Math.pow(fbm(u, v, 3, 3, 4, s + 1), 1.6) * 0.9;
      F.L[k] = 0.9 + rauschen(u * 32, v * 32, 32, 32, s + 2) * 0.16;
      if (hash2(x, y, s + 3) < 0.07) F.L[k] *= 0.86;
    }
    for (let i = 0, n = Math.round(g / 12); i < n; i++) {   // Knicke
      let x = r() * g, y = r() * g, w = (r() - 0.5) * 1.2;
      for (let t = 0; t < g * 0.3; t++) { F.hell(x, y, 0.8); F.hell(x, y - 1, 1.12); w += (r() - 0.5) * 0.4; x += Math.cos(w); y += Math.sin(w); }
    }
    for (let x = 0; x < g; x++) {   // Naht: Rille + helle Stiche
      F.hell(x, naht - 2, 0.82); F.hell(x, naht + 2, 0.82); F.hell(x, naht + 3, 1.1);
      if (x % 4 < 2) { F.L[naht * g + x] = 1.75; F.M[naht * g + x] = 0; } else F.hell(x, naht, 0.7);
    }
  },
  stoff(F, r, s) {
    const g = F.g, saum = Math.round(g * 0.7);
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const k = y * g + x, u = x / g, v = y / g, c = ((x >> 1) + (y >> 1)) & 1;
      const faden = c ? 1.07 - (y & 1) * 0.08 : 0.93 + (x & 1) * 0.06;
      F.L[k] = faden * (0.9 + rauschen(u * 2, v * 24, 2, 24, s + 1) * 0.2);
      F.M[k] = Math.max(0, fbm(u, v, 2, 2, 3, s + 2) - 0.5) * 1.2;
    }
    for (let y = 0; y < g; y++) {   // senkrechter Saum mit Stichen
      F.hell(saum - 1, y, 0.72); F.hell(saum, y, 1.18); F.hell(saum + 3, y, 0.85);
      if (y % 3 === 0) { F.L[y * g + saum + 1] = 1.5; F.M[y * g + saum + 1] = 0; }
    }
  },
  metall(F, r, s) {
    const g = F.g;
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const k = y * g + x, u = x / g, v = y / g;
      F.L[k] = 0.88 + rauschen(u * 2, v * 48, 2, 48, s + 1) * 0.18 + fbm(u, v, 3, 3, 3, s + 2) * 0.1;
      F.M[k] = Math.max(0, fbm(u, v, 4, 4, 4, s + 3) - 0.58) * 2.4;
      const px = wrap(x + g / 2, g), py = wrap(y + g / 2, g);   // Plattenfuge mitten in der Kachel (Kachelkante bleibt nahtlos)
      if (px === 0 || py === 0) { F.L[k] = 0.5; F.M[k] = 0.6; } else if (px === 1 || py === 1) F.L[k] *= 1.3;
      else if (px === g - 1 || py === g - 1) F.L[k] *= 0.8;
    }
    for (let i = 0, n = Math.round(g / 9); i < n; i++) F.strich(r() * g, r() * g, 3 + r() * g * 0.15, r() * Math.PI, 1.22, 0, 0.85);
    const a = g >= 128 ? 7 : 4, rr = g >= 128 ? 2 : 1;
    for (const [x, y] of [[a, a], [g - a, a], [a, g - a], [g - a, g - a]]) F.buckel(x + g / 2, y + g / 2, rr, 0);
  },
  rinde(F, r, s) {
    const g = F.g;
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const k = y * g + x, u = x / g, v = y / g;
      const n = fbm(u, v, 6, 1, 3, s + 1) + (rauschen(u * 16, v * 2, 16, 2, s + 2) - 0.5) * 0.12;
      const d = Math.abs(n - 0.5);                         // Furchen = Nulllinien (senkrechtes Netz)
      if (d < 0.035) { F.M[k] = 1; F.L[k] = 0.5 + d * 4; continue; }
      F.L[k] = (0.82 + rauschen(u * 16, v * 16, 16, 16, s + 3) * 0.3) * (d < 0.07 && n > 0.5 ? 1.3 : 1);   // helle Plattenkante
      F.M[k] = Math.max(0, 0.12 - d) * 3;
      if (hash2(x, y >> 1, s + 4) < 0.012) F.L[k] *= 1.35;
    }
  },
  gras(F, r, s) {
    const g = F.g;
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const k = y * g + x;
      F.M[k] = 0.55 + fbm(x / g, y / g, 4, 4, 3, s + 1) * 0.45; F.L[k] = 0.78;
    }
    for (let i = 0, n = Math.round(g * g / 9); i < n; i++) {   // Halme: unten dunkel, Spitze hell
      const x = r() * g, y = r() * g, len = 3 + r() * (g >= 128 ? 7 : 4), w = -Math.PI / 2 + (r() - 0.5) * 0.7;
      for (let t = 0; t < len; t += 0.7) {
        const f = t / len, px = x + Math.cos(w) * t, py = y + Math.sin(w) * t;
        F.L[wrap(Math.round(py), g) * g + wrap(Math.round(px), g)] = 0.82 + f * 0.55;
        F.M[wrap(Math.round(py), g) * g + wrap(Math.round(px), g)] = (1 - f) * 0.35;
      }
    }
  },
  sand(F, r, s) {
    const g = F.g;
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const k = y * g + x, u = x / g, v = y / g;
      const welle = Math.sin(v * Math.PI * 2 * 5 + rauschen(u * 3, v * 2, 3, 2, s + 1) * 5);
      F.L[k] = 0.92 + fbm(u, v, 4, 4, 3, s + 2) * 0.12 + welle * 0.05;
      F.M[k] = Math.max(0, fbm(u, v, 3, 3, 3, s + 3) - 0.55) * 1.2;
      const h = hash2(x, y, s + 4);
      if (h < 0.08) F.L[k] *= 0.84; else if (h > 0.93) F.L[k] *= 1.12;
    }
    for (let i = 0, n = Math.round(g / 16); i < n; i++) F.buckel(r() * g, r() * g, 1, 0.8);
  },
  erde(F, r, s) {
    const g = F.g;
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const k = y * g + x, u = x / g, v = y / g;
      F.M[k] = Math.pow(fbm(u, v, 4, 4, 4, s + 1), 1.3);
      F.L[k] = 0.85 + rauschen(u * 24, v * 24, 24, 24, s + 2) * 0.25;
    }
    for (let i = 0, n = Math.round(g / 5); i < n; i++) F.buckel(r() * g, r() * g, r() < 0.3 ? 2 : 1, r() < 0.5 ? 0.2 : null);
    for (let i = 0, n = Math.round(g / 20); i < n; i++) F.strich(r() * g, r() * g, 3 + r() * 6, r() * Math.PI, 1.3, 0.1);   // Würzelchen
  },
  haut(F, r, s) {
    const g = F.g;
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const k = y * g + x, u = x / g, v = y / g;
      F.M[k] = fbm(u, v, 2, 2, 3, s + 1) * 0.35;
      F.L[k] = 0.96 + rauschen(u * 16, v * 16, 16, 16, s + 2) * 0.07;
      if (hash2(x, y, s + 3) < 0.04) F.L[k] *= 0.95;
    }
  },
};

const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
function farbeZuHex(f) {
  if (f == null) return null;
  if (typeof f === 'number') return f;
  return new THREE.Color().setStyle(String(f), THREE.SRGBColorSpace).getHex(THREE.SRGBColorSpace);
}

/**
 * Reine Pixel-Logik: RGBA-Bytes (groesse² × 4) einer nahtlos kachelnden Textur. Gleiches (art, groesse, seed, farbe) → gleiche Bytes.
 * farbe (Hex-Zahl oder CSS-Text) ersetzt die Grundfarbe; die Zweitfarbe behält ihr Verhältnis zur Grundfarbe.
 */
export function malePixel(art, groesse = 64, seed = 1, farbe = null) {
  if (!ARTEN[art]) throw new Error(`ps2-texturen: unbekannte Art „${art}“ (${PS2_TEXTUR_ARTEN.join(', ')})`);
  const g = Math.max(8, Math.min(512, groesse | 0));
  const [grundHex, zweitHex] = ARTEN[art];
  const grund = rgb(farbeZuHex(farbe) ?? grundHex), zg = rgb(grundHex), zz = rgb(zweitHex);
  const zweit = grund.map((c, i) => c * (zz[i] / Math.max(1, zg[i])));
  const F = flaeche(g), s = hashSeed(art, seed) % 100000;
  MALER[art](F, rng(hashSeed(art, g, seed)), s);
  const out = new Uint8ClampedArray(g * g * 4);
  for (let k = 0; k < g * g; k++) {
    const m = Math.min(1, Math.max(0, F.M[k])), l = F.L[k];
    out[k * 4] = (grund[0] + (zweit[0] - grund[0]) * m) * l;
    out[k * 4 + 1] = (grund[1] + (zweit[1] - grund[1]) * m) * l;
    out[k * 4 + 2] = (grund[2] + (zweit[2] - grund[2]) * m) * l;
    out[k * 4 + 3] = 255;
  }
  return out;
}

const ablage = new Map();

/**
 * Fertige Textur (geteilt je art/groesse/seed/farbe – nicht disposen, solange andere sie nutzen; für eigenes repeat .clone()).
 * Im Browser CanvasTexture; ohne DOM (Node) DataTexture mit denselben Pixeln.
 */
export function erzeugeTextur(art, { groesse = 64, seed = 1, farbe = null } = {}) {
  const schluessel = `${art}|${groesse}|${seed}|${farbeZuHex(farbe) ?? '-'}`;
  const alt = ablage.get(schluessel);
  if (alt) return alt;
  const g = Math.max(8, Math.min(512, groesse | 0)), px = malePixel(art, g, seed, farbe);
  let tex;
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas')
    : typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(g, g) : null;
  const ctx = canvas?.getContext?.('2d');
  if (ctx) {
    canvas.width = g; canvas.height = g;
    ctx.putImageData(new ImageData(px, g, g), 0, 0);
    tex = new THREE.CanvasTexture(canvas);
  } else {
    tex = new THREE.DataTexture(px, g, g);
  }
  tex.name = `ps2-${art}-${g}-${seed}`;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  ablage.set(schluessel, tex);
  return tex;
}
