/**
 * @modul    impostor-umriss
 * @zweck    Eng anliegender, konservativer Umriss (konvexes Polygon mit wenigen Ecken) um die Punkte einer Impostor-Aufnahme –
 *           statt eines Rechtecks: weniger leere Pixel, die gerastert, gelesen und verworfen werden (Überzeichnen im Fernwald).
 *           Idee nach omid3098/tangram-impostors (MIT, © 2026 Omid Saadat); hier einfach und konservativ nachgebaut.
 * @api      umrissPolygon(punkte, { ecken = 8, rand = 0, grenze = Infinity }) -> Float32Array(2·ecken) oder null
 *           punkte = [x0, y0, x1, y1, …], Ergebnis gegen den Uhrzeigersinn, konvex, umschließt alle Punkte samt Rand, liegt in ±grenze,
 *           hat die Hülle weniger Ecken, wird die letzte wiederholt, null, wenn die Reduktion scheitert (dann Rechteck nehmen).
 *           umrissMitGehrung(poly, maxM = 4) -> Float32Array [x, y, mx, my, …]: Ecke + d·m = Umriss um d nach außen versetzt.
 *           umrissFlaeche(poly) -> m² · kandidaten(punkte, spalten = 48) -> [x, y, …]: höchstens 4·spalten Punkte, deren Hülle alle umschließt.
 * @beispiel
 *   import { umrissPolygon, umrissFlaeche } from '../../engine/render/impostor-umriss.js';
 *   const poly = umrissPolygon([0, 0, 2, 0, 1, 3], { ecken: 8, rand: 0.05, grenze: 4 });   // Dreieck mit 5 cm Rand
 *   const anteil = umrissFlaeche(poly) / (8 * 8);
 * @tags     render, impostor, umriss, polygon, huelle, ueberzeichnen, lod, wald, performance, handy
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */

const kreuz = (ax, ay, bx, by) => ax * by - ay * bx;

/** Konvexe Hülle (monotone chain), gegen den Uhrzeigersinn, ohne kollineare Punkte. pts = [[x, y], …] */
function huelle(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts.slice();
  const lo = [], hi = [];
  for (const p of pts) {
    while (lo.length >= 2 && kreuz(lo.at(-1)[0] - lo.at(-2)[0], lo.at(-1)[1] - lo.at(-2)[1], p[0] - lo.at(-2)[0], p[1] - lo.at(-2)[1]) <= 0) lo.pop();
    lo.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (hi.length >= 2 && kreuz(hi.at(-1)[0] - hi.at(-2)[0], hi.at(-1)[1] - hi.at(-2)[1], p[0] - hi.at(-2)[0], p[1] - hi.at(-2)[1]) <= 0) hi.pop();
    hi.push(p);
  }
  lo.pop(); hi.pop();
  return lo.concat(hi);
}

/** Vorauswahl in O(n): je senkrechter Spalte die 4 Ecken des Kästchens um ihre Punkte. Die Hülle dieser Ecken umschließt
 *  jeden Punkt (er liegt in seinem Spaltenkästchen) und ist höchstens um eine Spaltenbreite größer als die echte Hülle. */
export function kandidaten(punkte, spalten = 48) {
  let x0 = Infinity, x1 = -Infinity;
  for (let i = 0; i < punkte.length; i += 2) { if (punkte[i] < x0) x0 = punkte[i]; if (punkte[i] > x1) x1 = punkte[i]; }
  if (!(x0 <= x1)) return [];
  const k = (spalten / Math.max(x1 - x0, 1e-9)), b = new Float64Array(spalten * 4).fill(NaN);   // je Spalte: xMin, xMax, yMin, yMax
  for (let i = 0; i < punkte.length; i += 2) {
    const x = punkte[i], y = punkte[i + 1], s = Math.min(spalten - 1, Math.floor((x - x0) * k)) * 4;
    if (!(b[s] <= x)) b[s] = x; if (!(b[s + 1] >= x)) b[s + 1] = x;
    if (!(b[s + 2] <= y)) b[s + 2] = y; if (!(b[s + 3] >= y)) b[s + 3] = y;
  }
  const aus = [];
  for (let s = 0; s < b.length; s += 4) if (b[s] === b[s]) aus.push(b[s], b[s + 2], b[s + 1], b[s + 2], b[s], b[s + 3], b[s + 1], b[s + 3]);
  return aus;
}

// Sutherland–Hodgman: konvexes Polygon auf das Quadrat ±g beschneiden (bleibt konvex, enthält alles im Quadrat)
function beschneide(poly, g) {
  const kanten = [[1, 0, g], [-1, 0, g], [0, 1, g], [0, -1, g]];   // a·x + b·y ≤ c
  for (const [a, b, c] of kanten) {
    const aus = [];
    for (let i = 0; i < poly.length; i++) {
      const P = poly[i], Q = poly[(i + 1) % poly.length];
      const dp = a * P[0] + b * P[1] - c, dq = a * Q[0] + b * Q[1] - c;
      if (dp <= 0) aus.push(P);
      if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) { const t = dp / (dp - dq); aus.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]); }
    }
    poly = aus;
    if (poly.length < 3) return poly;
  }
  return poly;
}

/** Fläche (m²) eines Polygons [x0, y0, …] (Schuhband-Formel, wiederholte Ecken zählen nicht). */
export function umrissFlaeche(poly) {
  let f = 0;
  const n = poly.length >> 1;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; f += poly[2 * i] * poly[2 * j + 1] - poly[2 * j] * poly[2 * i + 1]; }
  return Math.abs(f) / 2;
}

export function umrissPolygon(punkte, { ecken = 8, rand = 0, grenze = Infinity } = {}) {
  ecken = Math.max(3, ecken | 0);
  const kand = punkte.length > 400 ? kandidaten(punkte) : punkte;
  // Rand: jeden Hüllpunkt durch ein Achteck ersetzen, das den Kreis mit Radius rand umschließt (Minkowski-Summe, konservativ)
  let h = huelle(Array.from({ length: kand.length >> 1 }, (_, i) => [kand[2 * i], kand[2 * i + 1]]));
  if (h.length === 0) return null;
  const r = Math.max(rand, 1e-6) / Math.cos(Math.PI / 8), ring = [];
  for (const [x, y] of h) for (let k = 0; k < 8; k++) ring.push([x + r * Math.cos((k + 0.5) * Math.PI / 4), y + r * Math.sin((k + 0.5) * Math.PI / 4)]);
  h = huelle(ring);
  if (Number.isFinite(grenze)) h = beschneide(h, grenze);
  if (h.length < 3) return null;
  const tol = Number.isFinite(grenze) ? grenze * (1 + 1e-6) : Infinity;
  // Gierig: Kante i (h[i] → h[i+1]) entfernen = Nachbarkanten bis zum Schnittpunkt P verlängern; Kosten = Dreieck h[i], P, h[i+1]
  while (h.length > ecken) {
    const n = h.length;
    let best = -1, bestF = Infinity, bestP = null;
    for (let i = 0; i < n; i++) {
      const A = h[(i - 1 + n) % n], B = h[i], C = h[(i + 1) % n], D = h[(i + 2) % n];
      const ux = B[0] - A[0], uy = B[1] - A[1], vx = D[0] - C[0], vy = D[1] - C[1];
      const nenner = kreuz(ux, uy, vx, vy);
      if (nenner <= 1e-12) continue;                                     // parallel oder auseinander: kein Schnitt außen
      const t = kreuz(C[0] - B[0], C[1] - B[1], vx, vy) / nenner;         // P = B + t·u
      if (!(t >= 0)) continue;
      const P = [B[0] + t * ux, B[1] + t * uy];
      if (Math.abs(P[0]) > tol || Math.abs(P[1]) > tol) continue;
      const f = Math.abs(kreuz(B[0] - P[0], B[1] - P[1], C[0] - P[0], C[1] - P[1])) / 2;
      if (f < bestF) { bestF = f; best = i; bestP = P; }
    }
    if (best < 0) return null;
    h[best] = bestP;
    h.splice((best + 1) % n, 1);
  }
  const aus = new Float32Array(2 * ecken);
  for (let i = 0; i < ecken; i++) { const p = h[Math.min(i, h.length - 1)]; aus[2 * i] = p[0]; aus[2 * i + 1] = p[1]; }
  return aus;
}

/** Gehrung je Ecke: [x, y, mx, my, …] mit Ecke + d·(mx, my) = Umriss um d nach außen versetzt (exakt für konvexe Polygone).
 *  Wiederholte Ecken bekommen die Gehrung ihrer Vorgängerin. |m| ≤ maxM (sehr spitze Ecken werden etwas zu knapp versetzt). */
export function umrissMitGehrung(poly, maxM = 4) {
  const n = poly.length >> 1, aus = new Float32Array(4 * n), eck = [];
  for (let i = 0; i < n; i++) {
    const x = poly[2 * i], y = poly[2 * i + 1], v = eck.at(-1);
    if (!v || Math.hypot(x - v[0], y - v[1]) > 1e-7) eck.push([x, y, i]);
  }
  if (eck.length > 1 && Math.hypot(eck[0][0] - eck.at(-1)[0], eck[0][1] - eck.at(-1)[1]) <= 1e-7) eck.pop();
  const m = eck.length, gehr = [];
  for (let k = 0; k < m; k++) {
    if (m < 3) { gehr.push([0, 0]); continue; }
    const A = eck[(k - 1 + m) % m], B = eck[k], C = eck[(k + 1) % m];
    const l1 = Math.hypot(B[0] - A[0], B[1] - A[1]), l2 = Math.hypot(C[0] - B[0], C[1] - B[1]);
    const n1 = [(B[1] - A[1]) / l1, -(B[0] - A[0]) / l1], n2 = [(C[1] - B[1]) / l2, -(C[0] - B[0]) / l2];   // außen (gegen den Uhrzeigersinn)
    const k1 = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    let mx = (n1[0] + n2[0]) / Math.max(k1, 1e-6), my = (n1[1] + n2[1]) / Math.max(k1, 1e-6);
    const l = Math.hypot(mx, my);
    if (l > maxM) { mx *= maxM / l; my *= maxM / l; }
    gehr.push([mx, my]);
  }
  for (let i = 0, k = -1; i < n; i++) {
    if (k + 1 < m && eck[k + 1][2] === i) k++;
    const g = gehr[Math.max(0, k)] ?? [0, 0];
    aus[4 * i] = poly[2 * i]; aus[4 * i + 1] = poly[2 * i + 1]; aus[4 * i + 2] = g[0]; aus[4 * i + 3] = g[1];
  }
  return aus;
}
