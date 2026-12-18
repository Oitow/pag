/**
 * @modul    ps2-figur-maler
 * @zweck    Winziger Pixel-Maler ohne Canvas (läuft auch in Node): Rechteck, Ellipse, Linie, Naht (gestrichelt), Rauschen, Schattierung, Transparenz – für handgemalte PS2-Texturen per Seed
 * @api      createMaler(breite, hoehe) -> { breite, hoehe, daten, setze(x,y,farbe,a), lies(x,y), rechteck(x,y,w,h,f,a), ellipse(cx,cy,rx,ry,f,a), linie(x0,y0,x1,y1,f,a,dicke), naht(x0,y0,x1,y1,f,an,aus,a), rauschen(x,y,w,h,staerke,seed), schattiere(x,y,w,h,fn), leeren(x,y,w,h,f) } ; hell(f, faktor) -> [r,g,b] ; mische(a,b,t) -> [r,g,b]
 * @beispiel
 *   import { createMaler, hell } from '../../engine/models/character/ps2-figur-maler.js';
 *   const m = createMaler(256, 256);
 *   m.rechteck(0, 0, 64, 64, [90, 110, 120]); m.rauschen(0, 0, 64, 64, 0.08, 7);
 *   m.naht(10, 0, 10, 63, hell([90, 110, 120], 1.3));   // y = 0 ist oben (UV v = 1 − y/hoehe)
 * @tags     textur, pixel, malen, ps2, prozedural, figur
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { hash2 } from '../../core/rng.js';

const k255 = (x) => (x < 0 ? 0 : x > 255 ? 255 : x | 0);
/** Farbe heller (>1) / dunkler (<1). */
export const hell = (f, faktor) => [k255(f[0] * faktor), k255(f[1] * faktor), k255(f[2] * faktor)];
/** Linear mischen. */
export const mische = (a, b, t) => [k255(a[0] + (b[0] - a[0]) * t), k255(a[1] + (b[1] - a[1]) * t), k255(a[2] + (b[2] - a[2]) * t)];

/**
 * RGBA-Puffer, y = 0 oben. Gespeichert wird zeilenweise von unten (wie DataTexture ohne flipY erwartet),
 * damit UV v = 1 − y/hoehe genau auf das gemalte Pixel trifft.
 */
export function createMaler(breite = 256, hoehe = 256) {
  const d = new Uint8Array(breite * hoehe * 4);
  const idx = (x, y) => ((hoehe - 1 - y) * breite + x) * 4;
  const m = { breite, hoehe, daten: d };
  m.setze = (x, y, f, a = 1) => {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= breite || y >= hoehe || a <= 0) return;
    const i = idx(x, y);
    if (a >= 1 || d[i + 3] === 0) { d[i] = f[0]; d[i + 1] = f[1]; d[i + 2] = f[2]; d[i + 3] = Math.max(d[i + 3], k255(a * 255)); return; }
    d[i] += (f[0] - d[i]) * a; d[i + 1] += (f[1] - d[i + 1]) * a; d[i + 2] += (f[2] - d[i + 2]) * a;
    d[i + 3] = Math.max(d[i + 3], k255(a * 255));
  };
  m.lies = (x, y) => { const i = idx(x | 0, y | 0); return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
  m.rechteck = (x, y, w, h, f, a = 1) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) m.setze(x + i, y + j, f, a);
  };
  m.ellipse = (cx, cy, rx, ry, f, a = 1) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) m.setze(x, y, f, a);
      }
  };
  m.linie = (x0, y0, x1, y1, f, a = 1, dicke = 1) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let s = 0; s <= n; s++) {
      const x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n;
      if (dicke <= 1) m.setze(x, y, f, a); else m.rechteck(Math.round(x - dicke / 2), Math.round(y - dicke / 2), dicke, dicke, f, a);
    }
  };
  /** Gestrichelte Naht: an Pixel Strich, aus Pixel Lücke. */
  m.naht = (x0, y0, x1, y1, f, an = 2, aus = 2, a = 1) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let s = 0; s <= n; s++) if (s % (an + aus) < an) m.setze(x0 + (x1 - x0) * s / n, y0 + (y1 - y0) * s / n, f, a);
  };
  /** Helligkeit je Pixel um ±staerke streuen (stabil per seed). */
  m.rauschen = (x, y, w, h, staerke, seed = 0) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = x + i, py = y + j;
      if (px < 0 || py < 0 || px >= breite || py >= hoehe) continue;
      const k = idx(px, py), f = 1 + (hash2(px, py, seed) * 2 - 1) * staerke;
      d[k] = k255(d[k] * f); d[k + 1] = k255(d[k + 1] * f); d[k + 2] = k255(d[k + 2] * f);
    }
  };
  /** fn(i, j) → Faktor (i, j relativ zum Rechteck) – Falten, Verläufe, Abnutzung. */
  m.schattiere = (x, y, w, h, fn) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = x + i, py = y + j;
      if (px < 0 || py < 0 || px >= breite || py >= hoehe) continue;
      const k = idx(px, py), f = fn(i, j);
      if (f === 1) continue;
      d[k] = k255(d[k] * f); d[k + 1] = k255(d[k + 1] * f); d[k + 2] = k255(d[k + 2] * f);
    }
  };
  /** Rechteck durchsichtig machen; RGB = f, damit Mipmaps keinen dunklen Rand bekommen. */
  m.leeren = (x, y, w, h, f = [0, 0, 0]) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = x + i, py = y + j;
      if (px < 0 || py < 0 || px >= breite || py >= hoehe) continue;
      const k = idx(px, py); d[k] = f[0]; d[k + 1] = f[1]; d[k + 2] = f[2]; d[k + 3] = 0;
    }
  };
  return m;
}
