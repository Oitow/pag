/**
 * @modul    requisiten-textur
 * @zweck    Gemeinsamer 256-px-Atlas (4×4 Felder à 64 px) für alle Requisiten: handgemalte PS2-Felder (Maserung, Dauben, Nägel, Eisenreifen, Blech, Seil, Leinen mit Flicken, Geflecht, Ton, Mauerwerk, Stroh, Rinde, Schrift, Glut, Stiel) – rein rechnerisch per Seed, Nearest + Mipmaps
 * @api      FELD ; atlasDaten(seed) -> { farbe: Uint8Array, leucht: Uint8Array, groesse } ; feldUV(feld, u, v) -> [u, v] ; requisitenMaterial({ doppelseitig }) -> MeshLambertMaterial (geteilt, nicht disposen)
 * @beispiel
 *   import { FELD, feldUV, requisitenMaterial } from '../../engine/models/requisiten/requisiten-textur.js';
 *   const [u, v] = feldUV(FELD.dauben, 0.5, 0.5);   // Mitte des Daubenfelds im Atlas
 * @tags     requisiten, textur, atlas, ps2, pixel, nearest, mipmap, material
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 *
 * Läuft auch in Node (DataTexture statt Canvas). Zeile 0 der Daten = v 0 (unten). Alle Felder außer hirnholz/schrift/glut sind kachelbar.
 * Später mit engine/render/ps2-texturen.js zusammenlegen (Schwarm 18.12., Bereich 3).
 */
import * as THREE from 'three';
import { hash2 } from '../../core/rng.js';

export const FELD = Object.freeze({ brett: 0, dauben: 1, kiste: 2, hirnholz: 3, eisen: 4, blech: 5, seil: 6, stoff: 7,
  geflecht: 8, ton: 9, stein: 10, stroh: 11, rinde: 12, schrift: 13, glut: 14, stiel: 15 });
const K = 64, N = 4, G = K * N, RAND = 1.5 / K;   // RAND: Abstand zum Feldrand gegen Überbluten

/** Feld-lokale UV (0…1) → Atlas-UV. */
export function feldUV(feld, u, v) {
  const s = 1 - 2 * RAND;
  return [((feld % N) + RAND + u * s) / N, (Math.floor(feld / N) + RAND + v * s) / N];
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mal = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrap = (i, p) => ((i % p) + p) % p;
/** Kachelbares Wertrauschen (Periode 64 px in x und y), zx/zy = Zellgröße in px. */
function rausch(x, y, zx, zy, s) {
  const gx = x / zx, gy = y / zy, x0 = Math.floor(gx), y0 = Math.floor(gy), px = Math.round(K / zx), py = Math.round(K / zy);
  const fx = gx - x0, fy = gy - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const h = (i, j) => hash2(wrap(i, px), wrap(j, py), s);
  const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
/** Holzmaserung entlang x (Linien quer zu y). */
function maser(x, y, s, hell, dunkel) {
  const w = y * 0.55 + rausch(x, y, 32, 8, s) * 6 + rausch(x, y, 8, 4, s + 1) * 1.2;
  const linie = Math.pow(Math.abs(Math.sin(w)), 6);
  return mix(hell, dunkel, 0.25 + linie * 0.55 + (rausch(x, y, 16, 16, s + 2) - 0.5) * 0.3);
}
const H = { holz: hex('#a77d52'), holzD: hex('#5f4129'), eisen: hex('#45464b'), rost: hex('#7b4a2c'), blech: hex('#8f959a'),
  seil: hex('#b89c69'), stoff: hex('#a99169'), flick: hex('#7e5f40'), korb: hex('#bb9c61'), ton: hex('#a95c3b'), glasur: hex('#5a4a2b'),
  stein: hex('#8f8a7e'), moertel: hex('#55524a'), moos: hex('#5b6a3a'), stroh: hex('#cdb062'), rinde: hex('#6a5846'), farbe: hex('#e4dabb') };

// Je Feld: (x, y, seed) → [r, g, b] 0…255 (y = 0 unten)
const MALER = [
  /* brett */ (x, y, s) => {
    const b = y % 32, c = maser(x, y, s, H.holz, H.holzD);
    return b === 0 ? mal(c, 0.45) : b === 1 ? mal(c, 0.75) : b === 31 ? mal(c, 1.18) : c;
  },
  /* dauben */ (x, y, s) => {
    const d = x % 16, c = mal(maser(y, x, s + 5, H.holz, H.holzD), 0.92 + hash2(x >> 4, 0, s) * 0.16);
    return d === 0 ? mal(c, 0.42) : d === 1 ? mal(c, 1.2) : d === 15 ? mal(c, 0.78) : c;
  },
  /* kiste */ (x, y, s) => {
    const b = y % 21, c = mal(maser(x, y, s + 9, H.holz, H.holzD), 0.94 + hash2(0, Math.floor(y / 21), s) * 0.12);
    const nx = Math.min(Math.abs(x - 5), Math.abs(x - 58)), ny = Math.abs(b - 10);
    if (nx <= 1 && ny <= 1) return nx === 0 && ny === 0 ? hex('#9a9a96') : hex('#2b2a28');
    return b === 0 || y === 63 ? mal(c, 0.45) : b === 1 ? mal(c, 1.15) : b === 20 ? mal(c, 0.8) : c;
  },
  /* hirnholz */ (x, y, s) => {
    const dx = x - 31.5, dy = y - 31.5, d = Math.hypot(dx, dy) + rausch(x, y, 8, 8, s) * 3;
    if (d > 29) return mal(H.rinde, 0.8 + rausch(x, y, 4, 4, s) * 0.3);
    const ring = Math.pow(Math.abs(Math.sin(d * 0.75)), 4), w = Math.atan2(dy, dx);
    const riss = Math.abs(w - 0.7 - rausch(x, y, 16, 16, s + 3) * 0.3) < 0.05 && d > 6 ? 0.55 : 1;
    return mal(mix(hex('#c39a68'), hex('#8a643f'), ring * 0.6 + d / 70), riss);
  },
  /* eisen */ (x, y, s) => {
    const n = rausch(x, y, 8, 8, s), c = mix(H.eisen, H.rost, ss(0.62, 0.85, rausch(x, y, 16, 16, s + 1)) * 0.8);
    const nd = Math.hypot((x % 16) - 8, y - 32);
    if (nd < 3.2) return mal(hex('#6b6d72'), nd < 1.5 ? 1.5 : x % 16 < 8 ? 1.2 : 0.8);
    return mal(c, (y > 60 ? 1.35 : y < 4 ? 0.6 : 1) * (0.85 + n * 0.3));
  },
  /* blech */ (x, y, s) => {
    const fleck = rausch(x, y, 6, 6, s), c = mal(H.blech, 0.82 + fleck * 0.3);
    if (x < 3) return mal(c, x === 1 ? 1.3 : 0.7);
    const beule = ss(0.75, 0.95, rausch(x, y, 16, 16, s + 2));
    return mix(mal(c, 1 - beule * 0.25), H.rost, ss(0.55, 0.9, rausch(x, y, 8, 32, s + 3)) * (y < 14 ? 0.7 : 0.15));
  },
  /* seil */ (x, y, s) => {
    const t = wrap(x + y, 8) / 8, faser = rausch(x, y, 2, 2, s) * 0.2;
    return mal(H.seil, 0.55 + Math.sin(t * Math.PI) * 0.6 + faser);
  },
  /* stoff */ (x, y, s) => {
    const web = ((x ^ y) & 1) ? 1.06 : 0.92, n = 0.85 + rausch(x, y, 4, 4, s) * 0.3;
    const im = x >= 36 && x <= 56 && y >= 8 && y <= 28, rand = im && (x === 36 || x === 56 || y === 8 || y === 28);
    if (rand) return (x + y) % 3 === 0 ? hex('#3a2c1e') : mal(H.flick, 0.8);
    return mal(im ? H.flick : H.stoff, web * n * (y > 58 ? 0.8 : 1));
  },
  /* geflecht */ (x, y, s) => {
    const cx = x >> 3, cy = y >> 3, lx = x & 7, ly = y & 7, quer = (cx + cy) & 1;
    const q = quer ? ly : lx, k = 0.6 + Math.sin((q + 0.5) / 8 * Math.PI) * 0.55;
    return mal(H.korb, k * (0.9 + hash2(cx, cy, s) * 0.2));
  },
  /* ton */ (x, y, s) => {
    const dreh = 0.92 + Math.sin(y * 1.1 + rausch(x, y, 32, 8, s) * 2) * 0.06, c = mal(H.ton, dreh * (0.9 + rausch(x, y, 8, 8, s + 1) * 0.2));
    const tropf = 46 - rausch(x, 0, 4, 64, s + 2) * 18;
    return y > tropf ? mix(c, H.glasur, 0.75 + (y > 58 ? 0.15 : 0)) : c;
  },
  /* stein */ (x, y, s) => {
    const reihe = y >> 4, ox = (reihe & 1) * 16, bx = (x + ox) & 31, by = y & 15, id = ((x + ox) >> 5) & 1;
    if (bx < 2 || by < 2) return mal(H.moertel, 0.9 + rausch(x, y, 4, 4, s) * 0.2);
    const c = mal(H.stein, (0.85 + hash2(id + reihe * 3, reihe, s) * 0.25) * (by === 15 ? 1.15 : by === 2 ? 0.8 : 1) * (0.85 + rausch(x, y, 4, 4, s + 1) * 0.3));
    return mix(c, H.moos, ss(0.5, 0.8, rausch(x, y, 8, 8, s + 2)) * (y < 20 ? 0.8 : 0.2));
  },
  /* stroh */ (x, y, s) => {
    const halm = hash2(wrap(x + Math.round(rausch(x, y, 16, 16, s) * 4), K), 0, s);
    return mal(H.stroh, (0.7 + halm * 0.45) * (0.9 + rausch(x, y, 2, 16, s + 1) * 0.2) * (halm < 0.12 ? 0.6 : 1));
  },
  /* rinde */ (x, y, s) => {
    const f = rausch(x, y, 5, 16, s) * 0.7 + rausch(x, y, 2, 6, s + 1) * 0.3;
    return mix(mal(H.rinde, 0.45), mal(H.rinde, 1.15), ss(0.35, 0.65, f));
  },
  /* schrift */ (x, y, s) => {
    const c = MALER[0](x, y, s + 4);
    const pfeil = x >= 44 && x <= 60 && Math.abs(y - 32) <= Math.max(0, x < 52 ? 3 : (60 - x)) && hash2(x, y, s) > 0.15;
    const gx = (x - 6) >> 2, gy = (y - 26) >> 2, glyph = x >= 6 && x < 42 && y >= 26 && y < 38 && (x - 6) % 12 < 8 &&
      hash2(gx, gy, s + 7) > 0.45 && hash2(x, y, s + 8) > 0.12;
    return pfeil || glyph ? mal(H.farbe, 0.9 + hash2(x, y, s) * 0.1) : c;
  },
  /* glut */ (x, y, s) => {
    if ((x & 31) < 2 || (y & 31) < 2) return hex('#2a241c');
    const d = Math.hypot((x & 31) - 16, (y & 31) - 14) / 18;
    return mix(hex('#ffe9a8'), hex('#c8782a'), Math.min(1, d + rausch(x, y, 8, 8, s) * 0.2));
  },
  /* stiel */ (x, y, s) => {
    if (y < 14) { const t = wrap(x - y * 2, 10); return mal(hex('#55361f'), t < 2 ? 0.55 : 0.9 + (t / 10) * 0.25); }
    return mal(maser(y, x, s + 11, hex('#a47b4c'), hex('#7a5532')), 1.05);
  },
];

const cache = new Map();
/** Rohdaten des Atlas (RGBA, 256²) – deterministisch je Seed, gecacht. */
export function atlasDaten(seed = 1) {
  if (cache.has(seed)) return cache.get(seed);
  const farbe = new Uint8Array(G * G * 4), leucht = new Uint8Array(G * G * 4);
  for (let f = 0; f < N * N; f++) {
    const ox = (f % N) * K, oy = Math.floor(f / N) * K, s = seed * 131 + f * 17;
    for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) {
      const c = MALER[f](x, y, s), i = ((oy + y) * G + ox + x) * 4;
      for (let k = 0; k < 3; k++) farbe[i + k] = Math.max(0, Math.min(255, Math.round(c[k] / 8) * 8));   // 5 Bit je Kanal wie damals
      farbe[i + 3] = 255; leucht[i + 3] = 255;
      if (f === FELD.glut) for (let k = 0; k < 3; k++) leucht[i + k] = farbe[i + k];
    }
  }
  const d = { farbe, leucht, groesse: G };
  cache.set(seed, d);
  return d;
}

function textur(daten) {
  const t = new THREE.DataTexture(daten, G, G, THREE.RGBAFormat);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
  t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
const materialien = {};
/** Geteiltes Requisiten-Material (Atlas + Vertexfarben, Glut-Feld leuchtet). Nicht einzeln disposen. */
export function requisitenMaterial({ doppelseitig = false } = {}) {
  const k = doppelseitig ? 'd' : 'e';
  if (!materialien[k]) {
    const d = atlasDaten(1);
    materialien.map ??= textur(d.farbe); materialien.leucht ??= textur(d.leucht);
    materialien[k] = new THREE.MeshLambertMaterial({ map: materialien.map, vertexColors: true, emissive: 0xffffff,
      emissiveMap: materialien.leucht, emissiveIntensity: 0.9, side: doppelseitig ? THREE.DoubleSide : THREE.FrontSide });
  }
  return materialien[k];
}
