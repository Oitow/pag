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
function rohr(p, pts, radien, seiten, cUnten, cOben, { deckel = true, zack = 0, z, dreh = 0, furchen = 0, tief = 0 } = {}) {
  const ringe = pts.map((c, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...t) || 1; t = t.map((v) => v / l);
    const ref = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]];
    const ul = Math.hypot(...u) || 1; u = u.map((v) => v / ul);
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const ring = [];
    for (let k = 0; k < seiten; k++) {
      const w = (k / seiten) * Math.PI * 2, wd = w + dreh * i / Math.max(1, pts.length - 1), r = radien[i] * (1 + (furchen ? tief * Math.cos(furchen * wd) : 0)) * (i === pts.length - 1 && zack ? 1 - zack * (k % 2) * z() : 1);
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

/** Blattmasse: gewellte Kugel (Ikosaeder) mit flacherer Unterseite; flach < 1 = Scheibe (Schirmstufe); Farbe von dunkel (unten) nach hell (oben). */
function blatt(p, mitte, r, noise, cDunkel, cHell, detail = 1, flach = 1) {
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
    const y = (v[1] < 0 ? v[1] * 0.55 : v[1] * 0.85) * flach;
    return { p: [mitte[0] + v[0] * r * n, mitte[1] + y * r * n, mitte[2] + v[2] * r * n], c: mix(cDunkel, cHell, (v[1] + 1) / 2) };
  });
  for (const [a, b, c] of F) p.tri(P[a].p, P[b].p, P[c].p, P[a].c, P[b].c, P[c].c);
}

/** Gewundener Ast mit Gabelungen (rekursiv): Start o, Richtung az/el (rad), Länge L, Anfangsradius r0. Gibt die Astspitzen zurück. */
function ast(p, o, az, el, L, r0, tiefe, farbe, z, { zack = 0, haengt = 0, seiten = 6 } = {}) {
  const n = 6, pts = [[...o]], rad = [], tips = [];
  let a = az, e = el;
  for (let i = 1; i <= n; i++) {
    a += (z() - 0.5) * 0.9; e += (z() - 0.5) * 0.7 - haengt;
    const s = L / n, q = pts[i - 1];
    pts.push([q[0] + s * Math.cos(e) * Math.cos(a), q[1] + s * Math.sin(e), q[2] + s * Math.cos(e) * Math.sin(a)]);
  }
  for (let i = 0; i <= n; i++) rad.push(r0 * (1 - i / n * 0.88) + 0.8);
  rohr(p, pts, rad, seiten, farbe[0], farbe[1], { deckel: true, zack, z });
  if (tiefe > 0) {
    for (const d of [-1, 1]) tips.push(...ast(p, pts[3], a + d * (0.5 + z() * 0.5), e + 0.15, L * 0.62, r0 * 0.5, tiefe - 1, farbe, z, { zack, haengt, seiten: 5 }));
    tips.push(...ast(p, pts[n], a + (z() - 0.5) * 0.6, e, L * 0.4, r0 * 0.3, 0, farbe, z, { zack, haengt, seiten: 4 }));
  } else tips.push(pts[n]);
  return tips;
}

/** Wurzel, die über das Gelände kriecht: folgt bodenAn (Höhe relativ zur Stammmitte), halb im Boden vergraben. */
function wurzel(p, a, L, R0, rS, bodenAn, farbe, z) {
  const pts = [], rad = [], ph = z() * 6, N = 9;
  for (let i = 0; i <= N; i++) {
    const t = i / N, d = R0 * 0.6 + (L - R0 * 0.6) * t, w = a + 0.28 * Math.sin(t * 5 + ph) * t;
    const x = Math.cos(w) * d, zz = Math.sin(w) * d, r = rS * (1 - t) ** 0.9 + 2.5;
    pts.push([x, bodenAn(x, zz) + r * 0.3 + R0 * 0.9 * (1 - t) ** 2.4 - (i === N ? 8 : 0), zz]); rad.push(r);
  }
  rohr(p, pts, rad, 6, farbe[0], farbe[1], { deckel: false });
}

/** → { holz, laub: { pos, col }, hoehe, breite } (m, vor Maßstab). bodenAn(e, n) = Höhe des Bodens relativ zur Stammmitte am Ort (e, n). */
export function baueWeltbaum({ seed, lebt, bodenAn = () => 0 }) {
  const z = erzeugeRng(seed), noise = createNoise3D(seed ^ 0x51ed);
  const holz = puffer(), laub = puffer();
  const H = lebt ? 620 + z() * 130 : 470 + z() * 80;      // Stammhöhe bis zur Krone / Bruchstelle
  const R0 = lebt ? 64 + z() * 12 : 44 + z() * 12;        // Stammradius über dem Wurzelansatz
  const rinde = lebt ? [[0.27, 0.19, 0.13], [0.43, 0.34, 0.25]] : [[0.50, 0.49, 0.47], [0.80, 0.79, 0.75]];
  const biegung = (y) => [noise(y * 0.004, 1.3, 0) * 40 * (y / H), noise(y * 0.004, 7.1, 3) * 40 * (y / H)];

  // Stamm: unten weit ausladend, gedreht, mit tiefen Furchen; beginnt 30 m unter dem Boden
  const SEG = 14, pts = [], rad = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG, y = -30 + (H + 30) * t, b = biegung(Math.max(0, y));
    pts.push([b[0], y, b[1]]); rad.push(R0 * (1 + 1.3 * Math.exp(-t * 8)) * (1 - 0.28 * t) * (lebt ? 1 : 1 - 0.15 * t));
  }
  rohr(holz, pts, rad, 28, rinde[0], rinde[1], { deckel: true, zack: lebt ? 0 : 0.9, z, dreh: lebt ? 1.6 : -2.4, furchen: 7, tief: 0.09 });
  const oben = pts[pts.length - 1];

  // Wurzeln: dicke Stränge, die weit über den Boden kriechen
  const nW = lebt ? 9 : 7;
  for (let k = 0; k < nW; k++) wurzel(holz, (k / nW) * Math.PI * 2 + z() * 0.5, R0 * (lebt ? 5 + z() * 3 : 3.5 + z() * 2), R0, R0 * (lebt ? 0.55 : 0.4), bodenAn, rinde, z);

  let xmax = 0;
  if (lebt) {
    // Schirmkrone: weit ausladende Hauptäste, an den Enden flache Blattscheiben in Stufen
    const nA = 6, grün = [[0.10, 0.27, 0.11], [0.34, 0.58, 0.19]], grünH = [[0.14, 0.34, 0.14], [0.50, 0.72, 0.28]], ranke = [[0.10, 0.25, 0.10], [0.20, 0.40, 0.14]];
    for (let k = 0; k < nA; k++) {
      const a = (k / nA) * Math.PI * 2 + z() * 0.6, L = 430 + z() * 200, y0 = H * (0.74 + z() * 0.22), rise = 110 + z() * 90, b0 = biegung(y0), ap = [], ar = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; ap.push([b0[0] + Math.cos(a + 0.25 * Math.sin(t * 3)) * L * t, y0 + rise * (t - 0.35 * t * t) + 20 * Math.sin(t * 6 + k), b0[1] + Math.sin(a + 0.25 * Math.sin(t * 3)) * L * t]); ar.push(R0 * 0.5 * (1 - t * 0.85) + 4); }
      rohr(holz, ap, ar, 7, rinde[0], rinde[1], { deckel: true });
      const e = ap[8], m = ap[5];
      blatt(laub, [e[0], e[1] + 25, e[2]], 190 + z() * 50, noise, ...grün, 1, 0.38);
      blatt(laub, [m[0], m[1] + 45, m[2]], 150 + z() * 40, noise, ...grünH, 1, 0.42);
      const u = ap[3];   // obere Stufe über dem Ast: macht die Krone mehrstöckig
      blatt(laub, [u[0] * 0.9, u[1] + 150 + z() * 50, u[2] * 0.9], 120 + z() * 40, noise, ...grünH, 1, 0.4);
      // Ranken: dünne Bündel, die vom Rand der Scheibe herabhängen
      for (let v = 0; v < 2; v++) {
        const va = a + (v - 0.5) * 0.5, vx = e[0] - Math.cos(va) * (60 + v * 70), vz = e[2] - Math.sin(va) * (60 + v * 70), vl = 160 + z() * 160, vp = [], vr = [];
        for (let i = 0; i <= 3; i++) { const t = i / 3; vp.push([vx + Math.sin(t * 4 + k) * 8, e[1] - 10 - vl * t, vz + Math.cos(t * 3 + v) * 8]); vr.push(5 * (1 - t * 0.8) + 0.8); }
        rohr(laub, vp, vr, 4, ranke[1], ranke[0], { deckel: true });
      }
    }
    for (const [dy, r, f] of [[30, 340, 0.24], [120, 260, 0.26], [215, 160, 0.3]]) blatt(laub, [oben[0], oben[1] + dy, oben[2]], r + z() * 30, noise, ...grünH, 2, f);
    blatt(laub, [oben[0], oben[1] - 40, oben[2]], 230, noise, ...grün, 1, 0.3);
  } else {
    // Tot: abgebrochene Krone, kahle, verdrehte Klauenäste, gesplitterte Zacke
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 6.28 + z() * 0.8, y0 = H * (0.45 + z() * 0.5), b0 = biegung(y0), lang = k % 2 === 0;
      ast(holz, [b0[0], y0, b0[1]], a, lang ? 0.45 : 0.15, lang ? 260 + z() * 140 : 110 + z() * 60, R0 * (lang ? 0.33 : 0.25), lang ? 2 : 0, rinde, z, { zack: 0.7, haengt: lang ? 0.12 : 0 });
    }
    const sp = [], sr = [];   // zweite, höhere Zacke des gespaltenen Stamms
    for (let i = 0; i <= 5; i++) { const t = i / 5; sp.push([oben[0] + 35 * t * t, H * 0.78 + H * 0.38 * t, oben[2] + 12 * t]); sr.push(R0 * 0.55 * (1 - t * 0.8)); }
    rohr(holz, sp, sr, 8, rinde[0], rinde[1], { deckel: true, zack: 0.6, z });
  }
  const ext = (p) => { let m = 0, y = 0; for (let i = 0; i < p.pos.length; i += 3) { m = Math.max(m, Math.hypot(p.pos[i], p.pos[i + 2])); y = Math.max(y, p.pos[i + 1]); } return [m, y]; };
  const [mh, yh] = ext(holz), [ml, yl] = ext(laub); xmax = Math.max(mh, ml);
  const fertig = (p) => ({ pos: new Float32Array(p.pos), col: new Float32Array(p.col) });
  return { holz: fertig(holz), laub: fertig(laub), hoehe: Math.max(yh, yl), breite: xmax * 2 };
}
