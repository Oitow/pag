/**
 * @modul    baumwerk-texturen
 * @zweck    Prozedurale Baumwerk-Texturen ohne Downloads: kachelbare Rinde (Farbe + Normal) je Rindentyp und Blattgruppen-Atlas (2×2) je Blatttyp; Material-Cache je Art × Stil
 * @api      rindenTextur(art, stil, { klein, schrittweise }) -> { map, normal|null, weiter(ms) -> fertig, fertig } ; laubAtlas(art, stil, { palette: 'herbst' }) -> { tex, avg: THREE.Color } ; baumwerkLook(art, stil, { palette }) -> { bark, leaf, barkDepth, leafDepth, avg, textures } (gecacht) ; baumwerkLookAufraeumen(stilBehalten) ; datenTextur(data, w, h, srgb, wiederholen, nearest)
 * @beispiel
 *   import { baumwerkLook } from '../../engine/models/natur/baumwerk-texturen.js';
 *   const m = baumwerkLook('tanne', 'natural');   // m.avg = mittlere Laubfarbe (für Fern-Ersatz)
 * @tags     natur, baum, baumwerk, textur, rinde, laub, atlas, prozedural
 * @version  1.2.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { artVon } from './baumwerk-arten.js';
import { gitter as lat, kachelRauschen as pn2, kachelFbm as pfbm, zufallAus as rngFrom, baumHash as hash2, clamp, sstep } from './baumwerk-skelett.js';
import { LAUB_SECHSECK as HEX } from './baumwerk.js';
import { baumwerkMaterialien } from '../../render/baumwerk-material.js';

const leinwand = n => (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: n, height: n }) : new OffscreenCanvas(n, n));
export function datenTextur(data, w, h, srgb, rep = true, nearest = false) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const dataTex = datenTextur;
function heightToNormal(h, w, hh, k) {
  const n = new Uint8Array(w * hh * 4);
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, dx = h[y * w + (x + 1) % w] - h[y * w + (x - 1 + w) % w], dy = h[((y + 1) % hh) * w + x] - h[((y - 1 + hh) % hh) * w + x];
    const nx = -dx * k, ny = -dy * k, l = Math.hypot(nx, ny, 1);
    n[i * 4] = (nx / l * 0.5 + 0.5) * 255; n[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; n[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; n[i * 4 + 3] = 255;
  }
  return n;
}
/** Kachelbare Rinde: furchen (Eiche, Ahorn), faser (Mammutbaum), birke, platten (Kiefer, Fichte), glatt (Buche, Tanne).
 *  o.klein: halbe Auflösung (128×256) · o.schrittweise: sofort Platzhalterfarbe, Pixel erst mit weiter(ms) → kein Startruckler */
export function rindenTextur(art, style = 'natural', o = {}) {
  const rp = artVon(art).rinde, typ = rp.typ, ton = rp.ton || [1, 1, 1], f = o.klein ? 0.5 : 1;
  const lo = style === 'ps2', W = lo ? 64 : 256 * f, Hh = lo ? 128 : 512 * f, hgt = new Float32Array(W * Hh), col = new Uint8Array(W * Hh * 4);
  const seed = rp.seed, paint = style === 'painterly';
  // Kiefer: Voronoi-Platten (kachelbar)
  const NX = 7, NY = 16, cells = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) cells.push([(i + 0.15 + 0.7 * lat(i, j, 1, seed)) / NX, (j + 0.15 + 0.7 * lat(i, j, 2, seed)) / NY, lat(i, j, 3, seed)]);
  const zeile = (y) => { for (let x = 0; x < W; x++) {
    const u = x / W, v = y / Hh, i = y * W + x; let h, r, g, b;
    if (typ === 'furchen') {
      const warp = pfbm(u, v, 4, 3, 3, seed) * 1.7;
      let f = Math.pow(Math.abs(Math.sin(Math.PI * (u * rp.furchen + warp))), 0.55);
      const brk = pfbm(u, v, 6, 7, 3, seed + 5); f *= 0.55 + 0.45 * sstep(0.3, 0.55, brk);
      h = f * 0.85 + pfbm(u, v, 24, 24, 2, seed + 9) * 0.15;
      const lich = sstep(0.6, 0.7, pfbm(u, v, 5, 5, 3, seed + 40)) * h;
      r = 0.19 + 0.3 * h; g = 0.165 + 0.27 * h; b = 0.14 + 0.22 * h;
      r += (0.42 - r) * lich * 0.6; g += (0.47 - g) * lich * 0.6; b += (0.3 - b) * lich * 0.6;
      r *= ton[0]; g *= ton[1]; b *= ton[2];
      if (paint) { const q = Math.floor(h * 4) / 3; r = 0.22 + 0.33 * q; g = 0.15 + 0.27 * q; b = 0.2 + 0.2 * q; }
    } else if (typ === 'faser') {   // Mammutbaum: tiefe, lange senkrechte Faserrippen, zimt-/rostrot, schwammig-faserig
      const warp = pfbm(u, v, 3, 2, 3, seed) * 0.9, rip = Math.abs(Math.sin(Math.PI * (u * rp.furchen + warp)));
      let f = Math.pow(rip, 0.45) * (0.7 + 0.3 * pfbm(u, v, 24, 3, 2, seed + 3));
      f *= 0.6 + 0.4 * sstep(0.25, 0.6, pfbm(u, v, 4, 5, 3, seed + 5));   // Risse brechen die Rippen unregelmäßig
      h = f; const fas = pfbm(u, v, 60, 4, 2, seed + 8);
      r = (0.26 + 0.42 * h) * (0.9 + 0.2 * fas); g = (0.11 + 0.2 * h) * (0.9 + 0.2 * fas); b = (0.07 + 0.12 * h) * (0.9 + 0.2 * fas);
      r *= ton[0]; g *= ton[1]; b *= ton[2];
      if (paint) { const q = Math.floor(h * 4) / 3; r = 0.25 + 0.4 * q; g = 0.12 + 0.2 * q; b = 0.08 + 0.1 * q; }
    } else if (typ === 'birke') {
      // weiß mit feinen, kurzen Korkporen (quer), wenigen dunklen Narben und leicht grauen, abblätternden Bändern
      const base = 0.5 + 0.1 * pfbm(u, v, 12, 12, 2, seed);
      const pore = sstep(0.7, 0.76, pfbm(u, v, 8, 120, 2, seed + 1)), narbe = sstep(0.69, 0.74, pfbm(u, v, 5, 16, 3, seed + 3));
      const band = sstep(0.45, 0.75, pfbm(u, v, 2, 22, 2, seed + 11));
      h = base - 0.3 * pore - 0.25 * narbe;
      const nz = pfbm(u, v, 16, 32, 2, seed + 7);
      r = 0.86 + 0.07 * nz - 0.1 * band; g = 0.85 + 0.06 * nz - 0.1 * band; b = 0.8 + 0.06 * nz - 0.08 * band;
      const dk = Math.max(pore * 0.75, narbe * 0.9); r += (0.2 - r) * dk; g += (0.19 - g) * dk; b += (0.19 - b) * dk;
      if (paint) { r = r * 0.95 + 0.04; g = g * 0.95 + 0.02; b = b * 0.9 + 0.08; if (dk > 0.5) { r = 0.2; g = 0.22; b = 0.3; } }
    } else if (typ === 'glatt') {   // glatte Rinde mit Flecken, Flechten und (Tanne) quer liegenden Korkporen
      const nz = pfbm(u, v, 8, 8, 3, seed), fein = pfbm(u, v, 32, 48, 2, seed + 2), fleck = sstep(0.55, 0.7, pfbm(u, v, 3, 5, 3, seed + 6));
      const strich = rp.striche ? sstep(0.8, 0.86, pn2(u * 12, v * 120, 12, 120, seed + 9)) : 0;
      h = 0.5 + 0.3 * (nz - 0.5) + 0.12 * (fein - 0.5) - 0.3 * strich;
      const [fr, fg, fb] = rp.farbe, k = 0.82 + 0.36 * nz;
      r = fr * k; g = fg * k; b = fb * k;
      if (!rp.keinMoos) { r += (0.33 - r) * fleck * 0.45; g += (0.4 - g) * fleck * 0.45; b += (0.3 - b) * fleck * 0.45; }   // Moos-/Algenflecken
      if (rp.stricheHell) { r += (0.7 - r) * strich * 0.6; g += (0.55 - g) * strich * 0.6; b += (0.5 - b) * strich * 0.6; }   // Kirsche: helle Korkwarzen-Bänder
      else { r *= 1 - 0.5 * strich; g *= 1 - 0.5 * strich; b *= 1 - 0.45 * strich; }
      if (paint) { const q = Math.floor(h * 4) / 3; r = fr * (0.7 + 0.45 * q); g = fg * (0.7 + 0.45 * q); b = fb * (0.78 + 0.45 * q); }
    } else {
      let f1 = 9, f2 = 9, id = 0; const gi = Math.floor(u * NX), gj = Math.floor(v * NY);
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const ii = gi + ox, jj = gj + oy, c = cells[((jj + NY) % NY) * NX + ((ii + NX) % NX)];
        const dx = (c[0] + Math.floor(ii / NX) - u) * 1.0, dy = (c[1] + Math.floor(jj / NY) - v) * 1.15, d = Math.hypot(dx, dy) + 0.012 * pn2(u * 24, v * 24, 24, 24, seed + 4);
        if (d < f1) { f2 = f1; f1 = d; id = c[2]; } else if (d < f2) f2 = d;
      }
      h = sstep(0.0, 0.025, f2 - f1) * (0.55 + 0.45 * pfbm(u, v, 14, 20, 3, seed + 2));
      r = 0.19 + (0.3 + 0.1 * id) * h; g = 0.155 + (0.22 + 0.05 * id) * h; b = 0.135 + (0.17 + 0.03 * id) * h;   // heller: im Waldschatten sonst schwarz
      r *= ton[0]; g *= ton[1]; b *= ton[2];
      if (paint) { const q = Math.floor(h * 3.99) / 3; r = 0.2 + 0.45 * q; g = 0.12 + 0.25 * q; b = 0.12 + 0.12 * q; }
    }
    if (lo) { const P = 5; r = Math.round(r * P) / P; g = Math.round(g * P) / P; b = Math.round(b * P) / P; }
    hgt[i] = h; col[i * 4] = clamp(r, 0, 1) * 255; col[i * 4 + 1] = clamp(g, 0, 1) * 255; col[i * 4 + 2] = clamp(b, 0, 1) * 255; col[i * 4 + 3] = 255;
  } };
  const k = (paint ? 1.2 : 4) * f;   // halbe Auflösung → doppelte Steigung je Pixel → halbe Stärke
  if (!o.schrittweise) {
    for (let y = 0; y < Hh; y++) zeile(y);
    return { map: dataTex(col, W, Hh, true, true, false), normal: lo ? null : dataTex(heightToNormal(hgt, W, Hh, k), W, Hh, false), weiter: () => true, fertig: true };
  }
  const platz = { birke: [205, 200, 190], faser: [120, 60, 40], glatt: (rp.farbe || [0.5, 0.5, 0.5]).map((c) => c * 230) }[typ] || [62, 50, 42];
  for (let i = 0; i < W * Hh; i++) { col[i * 4] = platz[0]; col[i * 4 + 1] = platz[1]; col[i * 4 + 2] = platz[2]; col[i * 4 + 3] = 255; }
  const nd = new Uint8Array(W * Hh * 4); for (let i = 0; i < nd.length; i += 4) { nd[i] = nd[i + 1] = 128; nd[i + 2] = nd[i + 3] = 255; }
  const map = dataTex(col, W, Hh, true, true, false), normal = lo ? null : dataTex(nd, W, Hh, false);
  let y = 0;
  const t = { map, normal, fertig: false, weiter(ms = 4) {
    if (t.fertig) return true;
    const t0 = performance.now();
    while (y < Hh && performance.now() - t0 < ms) zeile(y++);
    if (y >= Hh) { t.fertig = true; map.needsUpdate = true; if (normal) { nd.set(heightToNormal(hgt, W, Hh, k)); normal.needsUpdate = true; } }
    return t.fertig;
  } };
  return t;
}
function leafShape(ctx, len, wid, type, r) {
  ctx.beginPath(); const up = [], dn = [];
  const lobes = 4 + Math.floor(r() * 2);
  for (let k = 0; k <= 32; k++) {
    const t = k / 32; let w;
    if (type === 'gelappt') w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.7) * (0.62 + 0.38 * Math.abs(Math.sin(t * Math.PI * lobes)));
    else w = wid * (t < 0.38 ? Math.sin(t / 0.38 * Math.PI / 2) : Math.cos((t - 0.38) / 0.62 * Math.PI / 2)) * (1 + 0.07 * (k % 2));
    up.push([t * len, -w]); dn.push([t * len, w]);
  }
  if (type === 'hand') {   // Ahorn: fünf Lappen, Einbuchtung am Stiel
    const R0 = len * 0.5;
    for (let k = 0; k <= 60; k++) { const a = Math.PI + k / 60 * 2 * Math.PI, l = R0 * (0.5 + 0.5 * Math.pow(Math.abs(Math.cos(a * 2.5)), 0.6)) * (k % 2 ? 1 : 0.94); const x = R0 + Math.cos(a) * l, y = Math.sin(a) * l; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); return;
  }
  ctx.moveTo(0, 0); for (const p of up) ctx.lineTo(p[0], p[1]); for (let k = dn.length - 1; k >= 0; k--) ctx.lineTo(dn[k][0], dn[k][1]); ctx.closePath();
}
// Blattgruppe als kleiner verzweigter Zweig (statt Fiederwedel): Seitenzweige fächern auf, Blätter überlappen,
// hintere dunkler, vordere heller, manche verkürzt (schräg gesehen) oder mit hellerer Unterseite. Bleibt im Sechseck.
const halbBreite = (y) => y < 0.38 ? 0.1 + 0.4 * y / 0.38 : 0.5 - 0.08 * (y - 0.38) / 0.59;
const imSechseck = (x, y, m) => y > 0.03 + m && y < 0.95 - m && Math.abs(x) < halbBreite(y) - m;
function zweigBueschel(ctx, T, bp, r, hsl, P) {
  const anordnung = bp.anordnung || { gelappt: 'spitze', hand: 'gegen' }[bp.typ] || 'wechsel', bogen = bp.bogen ?? 0.35;
  const zweige = [], blaetter = [];
  const zweig = (x, y, an, len, krumm, dicke) => {   // an: Winkel zur Senkrechten (Kartenraum, y nach oben)
    const pts = [[x, y]];
    for (let k = 1; k <= 8; k++) {
      const a = an + krumm * k / 8, nx = x + Math.sin(a) * len / 8, ny = y + Math.cos(a) * len / 8;
      if (!imSechseck(nx, ny, 0.04)) break;
      x = nx; y = ny; pts.push([x, y]);
    }
    if (pts.length > 2) zweige.push({ pts, dicke }); return pts;
  };
  const an0 = (r() - 0.5) * 0.25, haupt = zweig(0, 0.03, an0, 0.82, (r() - 0.5) * 0.5, 1);
  const nSeite = bp.zweige ?? 4;
  for (let k = 0; k < nSeite; k++) {
    const t = 0.16 + 0.56 * (k + 0.3 + 0.4 * r()) / nSeite, q = haupt[Math.min(haupt.length - 1, Math.round(t * (haupt.length - 1)))];
    const seite = (k % 2 ? 1 : -1) * (r() < 0.12 ? -1 : 1), an = an0 + seite * (0.55 + 0.45 * r());
    zweig(q[0], q[1], an, (0.3 + 0.2 * r()) * (1.15 - 0.5 * t), seite * bogen * (0.6 + 0.6 * r()), 0.6);
  }
  const L = (f = 1) => (bp.laenge[0] + bp.laenge[1] * r()) * f;
  const blatt = (x, y, an, len, stiel = 0) => blaetter.push({ x, y, an, len, stiel, z: r() });
  for (const z of zweige) {
    const n = z.pts.length - 1, ende = z.pts[n], vor = z.pts[n - 1], anEnde = Math.atan2(ende[0] - vor[0], ende[1] - vor[1]);
    const anAn = (i) => { const a = z.pts[Math.max(0, i - 1)], b = z.pts[Math.min(n, i + 1)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
    if (anordnung === 'spitze') {   // Eiche: Rosette an der Zweigspitze, einzelne Blätter davor
      const m = 4 + Math.floor(r() * 2);
      for (let k = 0; k < m; k++) blatt(ende[0], ende[1], anEnde + (k / (m - 1) - 0.5) * 2.4 + (r() - 0.5) * 0.3, L(0.95));
      for (let i = 2; i < n - 1; i += 2) blatt(z.pts[i][0], z.pts[i][1], anAn(i) + (i % 4 ? 1 : -1) * (0.8 + 0.4 * r()), L(0.8));
    } else if (anordnung === 'gegen') {   // Ahorn: gegenständige Paare an langen Stielen
      for (let i = 3; i < n; i += 3) for (const s2 of [-1, 1]) blatt(z.pts[i][0], z.pts[i][1], anAn(i) + s2 * (0.9 + 0.3 * r()), L(0.85), 0.35);
      blatt(ende[0], ende[1], anEnde + (r() - 0.5) * 0.3, L(1), 0.3);
    } else {   // Buche, Birke: wechselständig, zur Spitze kleiner
      const proZweig = bp.proZweig ?? 6;
      for (let k = 0; k < proZweig; k++) {
        const t = (k + 0.6) / proZweig, i = Math.min(n, Math.max(1, Math.round(t * n))), seite = k % 2 ? 1 : -1;
        blatt(z.pts[i][0], z.pts[i][1], anAn(i) + seite * (0.75 + 0.35 * r()) * (1 - bp.knick * 0.5), L(1 - 0.3 * t), 0.08);
      }
      blatt(ende[0], ende[1], anEnde + (r() - 0.5) * 0.2, L(0.75), 0.05);
    }
  }
  blaetter.sort((a, b) => a.z - b.z);
  const zeichneBlatt = (b) => {
    const [x, y] = P(b.x, b.y), dx = Math.sin(b.an), dy = Math.cos(b.an);
    let len = b.len * (0.85 + 0.15 * r());
    const st = len * b.stiel, kurz = 0.55 + 0.45 * r(), unten = r() < 0.16;
    // Blatt-Spitze im Sechseck halten (sonst harte Schnittkanten), notfalls kürzen
    for (let k = 0; k < 4 && !imSechseck(b.x + dx * (len + st), b.y + dy * (len + st), 0.01); k++) len *= 0.75;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(-dy, dx));
    if (st > 0) { ctx.strokeStyle = bp.stiel; ctx.lineWidth = Math.max(0.8, T * 0.005); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(st * T, 0); ctx.stroke(); ctx.translate(st * T, 0); }
    const lp = len * T; ctx.scale(1, kurz);
    leafShape(ctx, lp, lp * bp.breite, bp.typ, r);
    const dl = -9 + 16 * b.z + (unten ? 9 : 0), ds = unten ? -16 : -4 + 6 * b.z;
    const g = ctx.createLinearGradient(0, -lp * 0.3, 0, lp * 0.3); g.addColorStop(0, hsl(-4, ds, dl + 6)); g.addColorStop(1, hsl(4, ds, dl - 5));
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(20,35,10,.3)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(10,25,5,0.13)'; ctx.fillRect(0, 0, lp * 1.2, lp); ctx.restore();   // Blatthälfte im Schatten der Mittelrippe
    ctx.strokeStyle = hsl(-10, -10, unten ? 22 : 14); ctx.lineWidth = Math.max(0.6, T * 0.004); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(lp * (bp.typ === 'hand' ? 0.5 : 0.88), 0); ctx.stroke();
    ctx.restore();
  };
  const hinten = blaetter.filter((b) => b.z < 0.35);
  hinten.forEach(zeichneBlatt);
  ctx.strokeStyle = bp.stiel; ctx.lineCap = 'round';
  for (const z of zweige) {
    ctx.lineWidth = Math.max(0.8, T * (z.dicke > 0.8 ? 0.013 : 0.008)); ctx.beginPath();
    z.pts.forEach(([x, y], k) => { const [a, b] = P(x, y); k ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.stroke();
  }
  blaetter.filter((b) => b.z >= 0.35).forEach(zeichneBlatt);
}
// Baumfarn: ein Fiederwedel (Mittelrippe + paarige Fiedern, in der Mitte am längsten, zur Spitze kürzer)
function wedelKarte(ctx, T, bp, r, hsl, P) {
  const n = bp.fiedern || 15, bog = (r() - 0.5) * 0.2, rip = (t) => P(bog * Math.sin(t * Math.PI), 0.03 + t * 0.9);
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) for (let k = 1; k <= n; k++) {
    const t = k / (n + 1), [x, y] = rip(t), w = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.5 + 0.12;
    for (const sd of [-1, 1]) {
      if ((sd > 0) !== (pass === 1)) continue;   // erst die linke Seite (dunkler), dann die rechte
      const an = sd * (1.15 - 0.45 * t) + (r() - 0.5) * 0.2, len = T * 0.34 * w * (0.9 + 0.2 * r()) * bp.laenge[0] / 0.2;
      const ex = x + Math.sin(an) * len, ey = y - Math.cos(an) * len * 0.45 + len * 0.1;
      ctx.fillStyle = hsl(sd * 4, 0, (pass ? 4 : -5) + (r() - 0.5) * 6); ctx.strokeStyle = 'rgba(15,30,8,.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (ex - x) * 0.5, y + (ey - y) * 0.5 - len * 0.12, ex, ey);
      ctx.quadraticCurveTo(x + (ex - x) * 0.5, y + (ey - y) * 0.5 + len * 0.1, x, y + T * 0.012); ctx.fill(); ctx.stroke();
    }
  }
  ctx.strokeStyle = bp.stiel; ctx.lineWidth = Math.max(1.5, T * 0.016); ctx.beginPath();
  for (let k = 0; k <= 12; k++) { const [x, y] = rip(k / 12); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
}
// Kirschblüte: Trauben aus 5-blättrigen Blüten an kurzen Stielen, dazwischen wenige bronzene Blattspitzen
function blueteKarte(ctx, T, bp, r, hsl, P, style) {
  const zw = [], bl = [];
  const ast = (x, y, an, len, tief) => {
    const pts = [[x, y]]; for (let k = 1; k <= 6; k++) { an += (r() - 0.5) * 0.35; x += Math.sin(an) * len / 6; y += Math.cos(an) * len / 6; if (!imSechseck(x, y, 0.03)) break; pts.push([x, y]); }
    if (pts.length > 1) zw.push(pts);
    if (tief > 0) for (let k = 1; k < pts.length; k++) { const s = (k % 2 ? 1 : -1); ast(pts[k][0], pts[k][1], an + s * (0.7 + 0.5 * r()), len * (0.45 + 0.2 * r()), tief - 1); }
    else bl.push(pts[pts.length - 1]);
    return pts;
  };
  const m = 3 + Math.floor(r() * 2);
  for (let k = 0; k < m; k++) ast((r() - 0.5) * 0.12, 0.03, (k / (m - 1) - 0.5) * 1.0 + (r() - 0.5) * 0.2, 0.55 + 0.15 * r(), 1);
  ctx.strokeStyle = bp.stiel; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, T * 0.006);
  for (const pts of zw) { ctx.beginPath(); pts.forEach(([x, y], k) => { const [a, b] = P(x, y); k ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.stroke(); }
  const blume = (cx, cy, R, rot) => {
    for (let p = 0; p < 5; p++) {
      const a = rot + p * 1.2566; ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      const g = ctx.createLinearGradient(0, 0, R, 0); g.addColorStop(0, hsl(-8, 10, -12)); g.addColorStop(0.5, hsl(0, 0, 2)); g.addColorStop(1, hsl(4, -14, 9));
      ctx.fillStyle = g; ctx.strokeStyle = 'rgba(236,140,168,.4)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(R * 0.3, -R * 0.55, R * 0.95, -R * 0.5, R, -R * 0.08); ctx.lineTo(R * 0.88, 0.0); ctx.bezierCurveTo(R * 0.95, R * 0.5, R * 0.3, R * 0.55, 0, 0); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    ctx.fillStyle = '#f0d888'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.1, 0, 6.283); ctx.fill();
  };
  const blumen = [];
  for (const pts of zw) for (let k = 1; k < pts.length; k++) if (r() < 0.8) blumen.push({ p: pts[k], z: r() });
  for (const q of bl) for (let k = 0; k < 3; k++) blumen.push({ p: [q[0] + (r() - 0.5) * 0.08, q[1] + (r() - 0.5) * 0.08], z: r() });
  blumen.sort((a, b) => a.z - b.z);
  for (const b of blumen) { const [x, y] = P(b.p[0] + (r() - 0.5) * 0.04, b.p[1] + (r() - 0.5) * 0.04); blume(x, y, T * (bp.laenge[0] + bp.laenge[1] * r()) * 0.62, r() * 6.283); }
}
// Paletten: ersetzen nur die Laubfarbe (HSL je Stil) einzelner Arten; der Rest bleibt wie er ist
const PALETTEN = { herbst: {
  ahorn: { natural: [12, 78, 42], painterly: [16, 74, 42], ps2: [12, 80, 42] },    // rot-orange
  birke: { natural: [48, 86, 52], painterly: [50, 80, 52], ps2: [48, 88, 50] },    // goldgelb
  buche: { natural: [26, 66, 37], painterly: [28, 62, 38], ps2: [26, 68, 36] },    // kupfer
  eiche: { natural: [32, 52, 30], painterly: [34, 50, 31], ps2: [32, 56, 30] },    // ocker-braun
  kirsche: { natural: [18, 70, 40], painterly: [20, 66, 40], ps2: [18, 72, 40] } } };
const blattHsl = (sp, style, palette) => { const p = palette && PALETTEN[palette]?.[sp.key]; return (p && (p[style] || p.natural)) || sp.blatt.hsl[style] || sp.blatt.hsl.natural; };
function drawSpray(ctx, T, sp, style, r, palette) {
  const bp = sp.blatt, nadel = bp.typ === 'nadel';
  const P = (lx, ly) => [(lx + 0.5) * T, (1 - ly) * T];
  ctx.save(); ctx.beginPath(); HEX.forEach(([x, y], i) => { const [a, b] = P(x * 0.97, y * 0.97 + 0.01); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.closePath(); if (style !== 'ps2') ctx.clip();
  const [hh, ss, ll] = blattHsl(sp, style, palette);
  const hsl = (dh = 0, ds = 0, dl = 0) => `hsl(${hh + dh + (r() - 0.5) * 16},${clamp(ss + ds + (r() - 0.5) * 12, 0, 100)}%,${clamp(ll + dl + (r() - 0.5) * 9, 0, 100)}%)`;
  const bend = (r() - 0.5) * 0.25, stem = t => P(bend * Math.sin(t * Math.PI * 0.9), 0.02 + t * 0.86);
  if (nadel || style === 'painterly') {   // durchgehender Mittelstiel (Laub zeichnet eigene Zweige)
    ctx.strokeStyle = bp.stiel; ctx.lineWidth = Math.max(1, T * 0.012); ctx.beginPath();
    for (let k = 0; k <= 12; k++) { const [x, y] = stem(k / 12); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
  }
  if (style === 'painterly' && !nadel) {   // gemalte Laubballen statt Einzelblättern
    for (let k = 0; k < 13; k++) {
      const t = 0.25 + 0.7 * r(), [sx, sy] = stem(t), rr = T * (0.1 + 0.08 * r()), ox = (r() - 0.5) * T * 0.55 * (0.4 + t), oy = (r() - 0.5) * T * 0.25;
      const gr = ctx.createRadialGradient(sx + ox - rr * 0.3, sy + oy - rr * 0.4, rr * 0.1, sx + ox, sy + oy, rr);
      gr.addColorStop(0, hsl(-20, 8, 18)); gr.addColorStop(0.6, hsl(0, 0, 0)); gr.addColorStop(1, hsl(15, -5, -9));
      ctx.fillStyle = gr; ctx.beginPath();
      for (let a = 0; a <= 12; a++) { const an = a / 12 * 6.283, w = rr * (0.85 + 0.25 * Math.sin(an * 3 + k)); a ? ctx.lineTo(sx + ox + Math.cos(an) * w, sy + oy + Math.sin(an) * w) : ctx.moveTo(sx + ox + w, sy + oy); }
      ctx.fill();
    }
    ctx.lineWidth = T * 0.012; ctx.lineCap = 'round';
    for (let k = 0; k < 26; k++) { const [sx, sy] = stem(0.3 + 0.65 * r()), ox = (r() - 0.5) * T * 0.6, oy = (r() - 0.6) * T * 0.25; ctx.strokeStyle = hsl(-30, 10, 26); ctx.beginPath(); ctx.arc(sx + ox, sy + oy, T * 0.03, 3.6, 5.2); ctx.stroke(); }
  } else if (sp.key === 'tanne') {
    // Eine Karte trägt mehrere benadelte Seitentriebe. Lücken trennen ihre Silhouetten.
    ctx.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const t = 0.12 + k * 0.073, seite = k % 2 ? 1 : -1;
      const [x, y] = stem(t), dx = seite * T * (0.32 - 0.19 * t), dy = -T * (0.15 + 0.07 * r());
      ctx.strokeStyle = hsl(0, -8, 3); ctx.lineWidth = T * 0.014;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + dy); ctx.stroke();
      for (let j = 0; j < 19; j++) {
        const f = j / 19, a = x + dx * f, b = y + dy * f;
        const quer = (j % 2 ? 1 : -1) * (1 - 0.55 * f) * (0.20 + 0.12 * r());
        ctx.strokeStyle = hsl(0, 0, 4 + 8 * f + 4 * r()); ctx.lineWidth = T * 0.013;
        ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + dx * 0.18 - dy * quer, b + dy * 0.18 + dx * quer); ctx.stroke();
      }
    }
  } else if (nadel) {
    ctx.lineCap = 'round';
    const nN = bp.nadelN || 70;   // Schuppennadeln (Mammutbaum): mehr, kürzere Nadeln
    for (let k = 0; k < nN; k++) {
      const t = 0.08 + 0.9 * (k / nN), [sx, sy] = stem(t), side = k % 2 ? 1 : -1, an = -Math.PI / 2 + side * (0.5 + 0.5 * r()), len = T * (0.13 + 0.08 * r()) * (1 - 0.35 * t) * (bp.nadelLen || 1);
      ctx.strokeStyle = hsl(0, 0, (r() - 0.3) * 10 + 3); ctx.lineWidth = Math.max(1, T * (style === 'painterly' ? 0.02 : 0.011));   // etwas kräftiger: bleibt in den Mipmaps sichtbar
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(an) * len, sy + Math.sin(an) * len); ctx.stroke();
    }
  } else if (bp.typ === 'wedel') wedelKarte(ctx, T, bp, r, hsl, P);
  else if (bp.typ === 'bluete') blueteKarte(ctx, T, bp, r, hsl, P, style);
  else zweigBueschel(ctx, T, bp, r, hsl, P);
  ctx.restore();
}
/** Atlas mit 4 Blattgruppen (2×2), Alpha + vorgezogene Randfarbe; avg = mittlere Laubfarbe. */
export function laubAtlas(art, style = 'natural', o = {}) {
  const sp = artVon(art), T = 256;
  if (typeof document === 'undefined' && typeof OffscreenCanvas === 'undefined') {   // ohne Canvas (Node-Tests): einfarbiger Ersatz
    const [hh, ss, ll] = blattHsl(sp, style, o.palette), avg = new THREE.Color().setHSL(hh / 360, ss / 100, ll / 100, THREE.SRGBColorSpace);
    const c = avg.clone().convertLinearToSRGB(), d = new Uint8Array(4 * 4 * 4);
    for (let i = 0; i < d.length; i += 4) { d[i] = c.r * 255; d[i + 1] = c.g * 255; d[i + 2] = c.b * 255; d[i + 3] = 255; }
    return { tex: dataTex(d, 4, 4, true, false, false), avg };
  }
  const cv = leinwand(2 * T), ctx = cv.getContext('2d');
  const r = rngFrom(hash2(sp.blatt.atlas, { natural: 1, painterly: 2, ps2: 3 }[style] || 1));
  for (let k = 0; k < 4; k++) { ctx.save(); ctx.translate((k % 2) * T, (k >> 1) * T); drawSpray(ctx, T, sp, style, r, o.palette); ctx.restore(); }
  let W = 2 * T, src = cv;
  if (style === 'ps2') { const c2 = leinwand(128); const x2 = c2.getContext('2d'); x2.imageSmoothingEnabled = true; x2.drawImage(cv, 0, 0, 128, 128); src = c2; W = 128; }
  const img = src.getContext('2d').getImageData(0, 0, W, W).data, data = new Uint8Array(img.length);
  let ar = 0, ag = 0, ab = 0, an = 0;
  for (let i = 0; i < img.length; i += 4) if (img[i + 3] > 128) { ar += img[i]; ag += img[i + 1]; ab += img[i + 2]; an++; }
  ar /= an || 1; ag /= an || 1; ab /= an || 1;
  for (let i = 0; i < img.length; i += 4) {
    let a = img[i + 3];
    if (style === 'ps2') { a = a > 110 ? 255 : 0; }
    if (a < 8) { data[i] = ar; data[i + 1] = ag; data[i + 2] = ab; data[i + 3] = 0; continue; }   // Farbe in leere Pixel ziehen → keine dunklen Säume in Mipmaps
    const k = 255 / a; let rr = Math.min(255, img[i] * k), gg = Math.min(255, img[i + 1] * k), bb = Math.min(255, img[i + 2] * k);
    if (style === 'ps2') { rr = Math.round(rr / 36) * 36; gg = Math.round(gg / 36) * 36; bb = Math.round(bb / 36) * 36; }
    data[i] = rr; data[i + 1] = gg; data[i + 2] = bb; data[i + 3] = a;
  }
  const tex = dataTex(data, W, W, true, false, false);
  return { tex, avg: new THREE.Color().setRGB(ar / 255, ag / 255, ab / 255, THREE.SRGBColorSpace) };
}

/** Materialbibliothek: je Art × Stil genau ein Rinden- und ein Laubmaterial (geteilt von Exemplar + allen Waldbäumen). */
const cache = new Map();
export function baumwerkLook(art, style = 'natural', o = {}) {
  const key = artVon(art).key + '|' + style + (o.palette ? '|p:' + o.palette : ''); if (cache.has(key)) return cache.get(key);
  const bt = rindenTextur(art, style), la = laubAtlas(art, style, o);
  const m = { ...baumwerkMaterialien({ rinde: bt.map, rindeNormal: bt.normal, laub: la.tex }, style), avg: la.avg, textures: [bt.map, bt.normal, la.tex].filter(Boolean) };
  cache.set(key, m); return m;
}
/** Gibt alle gecachten Materialien frei, deren Stil nicht stilBehalten ist (ohne Argument: alle). */
export function baumwerkLookAufraeumen(keepStyle) {
  for (const [k, m] of cache) if (!keepStyle || k.split('|')[1] !== keepStyle) { [m.bark, m.leaf, m.barkDepth, m.leafDepth].forEach(x => x.dispose()); m.textures.forEach(t => t.dispose()); cache.delete(k); }
}
