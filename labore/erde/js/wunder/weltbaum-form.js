// Weltbaum-Form: baut die Dreiecke (Low-Poly, flach schattiert) für einen lebenden oder toten Riesenbaum – nur Zahlenfelder, kein Szenengraph.
// Lokales Koordinatensystem: y = hoch (Ortsnormale), Ursprung = Boden unter der Stammmitte (m). Reine Logik, deterministisch über rng.
import { rng as erzeugeRng } from '../../../../engine/core/rng.js';
import { createNoise3D } from '../../../../engine/core/noise.js';

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function puffer() {
  const p = { pos: [], col: [] };
  p.tri = (a, b, c, ca, cb = ca, cc = ca) => { p.pos.push(...a, ...b, ...c); p.col.push(...ca, ...cb, ...cc); };
  p.quad = (a, b, c, d, ca, cb = ca) => { p.tri(a, b, c, ca, ca, cb); p.tri(a, c, d, ca, cb, cb); };
  return p;
}

/** Rohr entlang einer Mittellinie: pts[[x,y,z]], radien[], seiten. Enden: oben offen/zu (zu = Spitze/Deckel), unten offen. */
function rohr(p, pts, radien, seiten, cUnten, cOben, { deckel = true, zack = 0, z } = {}) {
  const ringe = pts.map((c, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...t) || 1; t = t.map((v) => v / l);
    const ref = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]];
    const ul = Math.hypot(...u) || 1; u = u.map((v) => v / ul);
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const ring = [];
    for (let k = 0; k < seiten; k++) {
      const w = (k / seiten) * Math.PI * 2, r = radien[i] * (i === pts.length - 1 && zack ? 1 - zack * (k % 2) * z() : 1);
      const dy = i === pts.length - 1 && zack ? (k % 2) * zack * radien[i] * 1.5 * z() : 0;
      ring.push([c[0] + (u[0] * Math.cos(w) + v[0] * Math.sin(w)) * r, c[1] + (u[1] * Math.cos(w) + v[1] * Math.sin(w)) * r + dy, c[2] + (u[2] * Math.cos(w) + v[2] * Math.sin(w)) * r]);
    }
    return ring;
  });
  for (let i = 0; i < ringe.length - 1; i++) {
    const f1 = mix(cUnten, cOben, i / (ringe.length - 1)), f2 = mix(cUnten, cOben, (i + 1) / (ringe.length - 1));
    for (let k = 0; k < seiten; k++) {
      const k2 = (k + 1) % seiten;
      p.quad(ringe[i][k], ringe[i][k2], ringe[i + 1][k2], ringe[i + 1][k], f1, f2);
    }
  }
  if (deckel) {
    const e = ringe[ringe.length - 1], m = pts[pts.length - 1], mm = [m[0], m[1] + (zack ? radien[radien.length - 1] * 0.5 : 0), m[2]];
    for (let k = 0; k < seiten; k++) p.tri(e[k], e[(k + 1) % seiten], mm, cOben);
  }
}

/** Blattmasse: gewellte Kugel (Ikosaeder, Detail 1) mit flacherer Unterseite; Farbe von dunkel (unten) nach hell (oben). */
function blatt(p, mitte, r, noise, cDunkel, cHell, detail = 1) {
  const t = (1 + Math.sqrt(5)) / 2;
  let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => { const l = Math.hypot(...v); return v.map((x) => x / l); });
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let d = 0; d < detail; d++) {
    const cache = new Map(), nF = [];
    const mid = (a, b) => { const key = a < b ? a + '_' + b : b + '_' + a; if (!cache.has(key)) { const m = V[a].map((x, i) => x + V[b][i]), l = Math.hypot(...m); V.push(m.map((x) => x / l)); cache.set(key, V.length - 1); } return cache.get(key); };
    for (const [a, b, c] of F) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nF.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    F = nF;
  }
  const P = V.map((v) => {
    const n = 1 + 0.28 * noise(v[0] * 1.7 + mitte[0] * 0.01, v[1] * 1.7 + mitte[1] * 0.01, v[2] * 1.7 + mitte[2] * 0.01);
    const y = v[1] < 0 ? v[1] * 0.55 : v[1] * 0.85;
    return { p: [mitte[0] + v[0] * r * n, mitte[1] + y * r * n, mitte[2] + v[2] * r * n], c: mix(cDunkel, cHell, (v[1] + 1) / 2) };
  });
  for (const [a, b, c] of F) p.tri(P[a].p, P[b].p, P[c].p, P[a].c, P[b].c, P[c].c);
}

/** → { pos: Float32Array, col: Float32Array, hoehe, bounds } je ein Holz- und Blattpuffer. bodenAn(e, n) = Höhe des Bodens relativ zur Stammmitte am Ort (e, n) in m. */
export function baueWeltbaum({ seed, lebt, bodenAn = () => 0 }) {
  const z = erzeugeRng(seed), noise = createNoise3D(seed ^ 0x51ed);
  const holz = puffer(), laub = puffer();
  const H = lebt ? 650 + z() * 250 : 460 + z() * 90;      // Stammhöhe bis zur Krone / Bruchstelle
  const R0 = lebt ? 50 + z() * 15 : 45 + z() * 15;        // Stammradius oben am Wurzelansatz (80–120 m Durchmesser)
  const rinde = lebt ? [[0.30, 0.22, 0.15], [0.42, 0.33, 0.24]] : [[0.36, 0.36, 0.35], [0.55, 0.55, 0.53]];
  const biegung = (y) => [noise(y * 0.004, 1.3, 0) * 40 * (y / H), noise(y * 0.004, 7.1, 3) * 40 * (y / H)];

  // Stamm: unten ausladend, oben schlanker, leicht gebogen; beginnt 30 m unter dem Boden
  const SEG = 12, pts = [], rad = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG, y = -30 + (H + 30) * t, b = biegung(Math.max(0, y));
    pts.push([b[0], y, b[1]]); rad.push(R0 * (1 + 1.1 * Math.exp(-t * 9)) * (1 - 0.35 * t) * (lebt ? 1 : 1 - 0.15 * t));
  }
  rohr(holz, pts, rad, 14, rinde[0], rinde[1], { deckel: true, zack: lebt ? 0 : 0.9, z });
  const oben = pts[pts.length - 1];

  // Wurzeln: greifen vom Stammfuß nach außen und tauchen am Boden ab
  const nW = 9;
  for (let k = 0; k < nW; k++) {
    const a = (k / nW) * Math.PI * 2 + z() * 0.5, L = R0 * (2.6 + z() * 2);
    const ex = Math.cos(a), ez = Math.sin(a), tip = bodenAn(ex * L, ez * L) - 25;
    const w = [], wr = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, d = R0 * 0.8 + (L - R0 * 0.8) * t;
      w.push([ex * d, R0 * 0.9 * (1 - t) ** 1.6 * (1 + 0.5 * (1 - t)) + tip * t ** 2 + 10, ez * d]);
      wr.push(R0 * 0.34 * (1 - t * 0.85) + 2);
    }
    rohr(holz, w, wr, 6, rinde[0], rinde[0], { deckel: false });
  }

  if (lebt) {
    // Äste: wenige, dicke, bogenförmig nach außen und oben; an jedem Ende eine große Blattmasse
    const nA = 6, grün = [[0.13, 0.30, 0.12], [0.36, 0.60, 0.20]], grünH = [[0.16, 0.36, 0.15], [0.46, 0.68, 0.26]];
    for (let k = 0; k < nA; k++) {
      const a = (k / nA) * Math.PI * 2 + z() * 0.6, L = 280 + z() * 120, y0 = H * (0.55 + z() * 0.2), rise = 200 + z() * 150;
      const b0 = biegung(y0), ap = [], ar = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6; ap.push([b0[0] + Math.cos(a) * L * t, y0 + rise * t * t + 30 * t, b0[1] + Math.sin(a) * L * t]); ar.push(R0 * 0.55 * (1 - t * 0.8)); }
      rohr(holz, ap, ar, 7, rinde[0], rinde[1], { deckel: true });
      const e = ap[6], m = ap[4];
      blatt(laub, [e[0], e[1] + 20, e[2]], 150 + z() * 50, noise, ...grün);
      blatt(laub, [m[0] * 0.95, m[1] + 50, m[2] * 0.95], 100 + z() * 40, noise, ...grünH, 1);
    }
    blatt(laub, [oben[0], oben[1] + 110, oben[2]], 260 + z() * 40, noise, ...grünH, 2);
    blatt(laub, [oben[0] + 40, oben[1] + 330, oben[2] - 30], 160, noise, ...grünH, 1);
    blatt(laub, [oben[0], oben[1] - 30, oben[2]], 140, noise, ...grün, 1);
  } else {
    // Tot: abgebrochene Aststümpfe, ein, zwei lange kahle Äste, geborstener Stamm
    for (let k = 0; k < 5; k++) {
      const a = z() * 6.28, y0 = H * (0.3 + z() * 0.55), L = 60 + z() * 150, b0 = biegung(y0), ap = [], ar = [];
      for (let i = 0; i <= 4; i++) { const t = i / 4; ap.push([b0[0] + Math.cos(a) * L * t, y0 + L * 0.6 * t * t, b0[1] + Math.sin(a) * L * t]); ar.push(R0 * 0.3 * (1 - t * 0.7)); }
      rohr(holz, ap, ar, 6, rinde[0], rinde[1], { deckel: true, zack: 0.8, z });
    }
    const sp = [], sr = [];   // zweite, höhere Zacke des gespaltenen Stamms
    for (let i = 0; i <= 5; i++) { const t = i / 5; sp.push([oben[0] + 30 * t, H * 0.8 + H * 0.35 * t, oben[2]]); sr.push(R0 * 0.5 * (1 - t * 0.8)); }
    rohr(holz, sp, sr, 8, rinde[0], rinde[1], { deckel: true, zack: 0.6, z });
  }
  const fertig = (p) => ({ pos: new Float32Array(p.pos), col: new Float32Array(p.col) });
  return { holz: fertig(holz), laub: fertig(laub), hoehe: lebt ? H + 500 : H * 1.15, breite: lebt ? 820 : 500 };
}
