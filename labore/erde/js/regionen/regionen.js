// Fantasy-Regionen: der Planet ist in große, sechseckartige Zellen (~40 km) geteilt; jede Zelle hat eine Prägung (Typ).
// Zellen: Fibonacci-Kugel + Zufallsversatz + Lloyd-Schritte (Stichproben) → gleichmäßige Sechsecke. Grenzen per Domain-Warp verwirbelt,
// Gewichte weich (Übergang ~8 km bei R = 100 km). Abfrage über ein Nachschlagegitter (nur wenige Kandidaten). Reine Logik, ohne THREE.
import { rng as erzeugeRng } from '../../../../engine/core/rng.js';

export const REGION_TYPEN = ['gewoehnlich', 'riesenberge', 'kraterland', 'urwald', 'wasserwelt', 'schwebeland', 'weltbaum'];

const GOLD = Math.PI * (3 - Math.sqrt(5));
const UEBERGANG = 0.16;        // Breite der Weichzone (Sehnenabstand, ≈ Bogen); Grenzmitte ≈ ±0.08 rad ≈ ±8 km
const REIHEN = 90, SPALTEN = 180, MARGE = 0.12;

function fibonacci(n, i) {
  const yy = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - yy * yy)), t = GOLD * i;
  return [r * Math.cos(t), yy, r * Math.sin(t)];
}
function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; }
function naechste(mitten, p) {
  let best = -2, id = 0;
  for (let i = 0; i < mitten.length; i++) { const m = mitten[i], d = m[0] * p[0] + m[1] * p[1] + m[2] * p[2]; if (d > best) { best = d; id = i; } }
  return id;
}
function bogen(a, b) { return Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))); }

/** → { anzahl, zellen[{ id, mitte, typ, nachbarn }], am(x, y, z, aus?) → { id, typ, w, kern }, weltbaeume[{ id, mitte, lebt }], dispose } */
export function createRegionen({ seed = 1, anzahl = 72 } = {}) {
  const z = erzeugeRng(seed * 31 + 7);
  const mitten = [];
  for (let i = 0; i < anzahl; i++) {                                   // Fibonacci + Versatz (~halber Zellabstand)
    const m = fibonacci(anzahl, i), s = 1.6 / Math.sqrt(anzahl);
    mitten.push(norm([m[0] + (z() - 0.5) * s, m[1] + (z() - 0.5) * s, m[2] + (z() - 0.5) * s]));
  }
  const NS = Math.max(3000, anzahl * 80), stich = [];
  for (let i = 0; i < NS; i++) stich.push(fibonacci(NS, i));
  for (let it = 0; it < 3; it++) {                                     // Lloyd: Mitte = Schwerpunkt der Stichproben
    const sum = mitten.map(() => [0, 0, 0]);
    for (const p of stich) { const s = sum[naechste(mitten, p)]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }
    for (let i = 0; i < anzahl; i++) if (sum[i][0] || sum[i][1] || sum[i][2]) mitten[i] = norm(sum[i]);
  }
  // Nachbarn: Stichproben nahe einer Grenze (Abstand zum Zweitnächsten fast gleich)
  const nachbarSet = mitten.map(() => new Set());
  for (const p of stich) {
    let d1 = -2, i1 = 0, d2 = -2, i2 = 0;
    for (let i = 0; i < anzahl; i++) { const m = mitten[i], d = m[0] * p[0] + m[1] * p[1] + m[2] * p[2]; if (d > d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; } else if (d > d2) { d2 = d; i2 = i; } }
    if (d1 - d2 < 0.012) { nachbarSet[i1].add(i2); nachbarSet[i2].add(i1); }
  }
  const zellen = mitten.map((m, id) => ({ id, mitte: m, typ: 'gewoehnlich', nachbarn: [...nachbarSet[id]].sort((a, b) => a - b) }));

  // Typen: 3 Weltbäume weit auseinander (bestes von vielen Zufallstripeln), einer lebt
  let bestTri = [0, Math.floor(anzahl / 3), Math.floor((2 * anzahl) / 3)], bestMin = -1;
  for (let k = 0; k < 400; k++) {
    const t = [Math.floor(z() * anzahl), Math.floor(z() * anzahl), Math.floor(z() * anzahl)];
    if (new Set(t).size < 3) continue;
    const mn = Math.min(bogen(mitten[t[0]], mitten[t[1]]), bogen(mitten[t[0]], mitten[t[2]]), bogen(mitten[t[1]], mitten[t[2]]));
    if (mn > bestMin) { bestMin = mn; bestTri = t; }
  }
  const lebend = Math.floor(z() * 3);
  for (const i of bestTri) zellen[i].typ = 'weltbaum';
  const weltbaeume = bestTri.map((i, k) => ({ id: i, mitte: mitten[i].slice(), lebt: k === lebend }));
  const frei = zellen.filter((c) => c.typ !== 'weltbaum').map((c) => c.id);
  for (let i = frei.length - 1; i > 0; i--) { const j = Math.floor(z() * (i + 1)); [frei[i], frei[j]] = [frei[j], frei[i]]; }
  const nGew = Math.min(frei.length, Math.round(anzahl * 0.35));
  for (let k = 0; k < nGew; k++) zellen[frei[k]].typ = 'gewoehnlich';
  const zaehler = { riesenberge: 0, kraterland: 0, urwald: 0, wasserwelt: 0, schwebeland: 0 };
  for (const id of frei.slice(nGew)) {
    const c = zellen[id], nTypen = c.nachbarn.map((n) => zellen[n].typ);
    let bestT = null, bestS = Infinity;
    for (const t of Object.keys(zaehler)) {
      if (t === 'wasserwelt' && nTypen.includes('weltbaum')) continue;
      const s = nTypen.filter((x) => x === t).length * 100 + zaehler[t] * 3 + z();
      if (s < bestS) { bestS = s; bestT = t; }
    }
    c.typ = bestT; zaehler[bestT]++;
  }
  const typIdx = zellen.map((c) => REGION_TYPEN.indexOf(c.typ));

  // Nachschlagegitter (Breite × Länge): je Feld die Zellen, die nahe genug sind, um dort Gewicht zu haben
  const gitter = new Array(REIHEN * SPALTEN);
  for (let r = 0; r < REIHEN; r++) {
    const lat = ((r + 0.5) / REIHEN - 0.5) * Math.PI, cy = Math.sin(lat), cr = Math.cos(lat);
    for (let s = 0; s < SPALTEN; s++) {
      const lon = ((s + 0.5) / SPALTEN) * 2 * Math.PI - Math.PI, px = cr * Math.cos(lon), pz = cr * Math.sin(lon);
      const d = mitten.map((m) => Math.sqrt(Math.max(0, 2 - 2 * (m[0] * px + m[1] * cy + m[2] * pz))));
      const mn = Math.min(...d), liste = [];
      for (let i = 0; i < anzahl; i++) if (d[i] < mn + UEBERGANG + 2 * MARGE) liste.push(i);
      gitter[r * SPALTEN + s] = Int32Array.from(liste);
    }
  }
  // Domain-Warp: wenige Sinuswellen (Richtungen/Phasen je Seed), Gradient < 1 → keine Faltungen
  const wellen = [];
  for (const [f, a] of [[10, 0.04], [24, 0.015]]) for (let c = 0; c < 3; c++) {
    const d = norm([z() - 0.5, z() - 0.5, z() - 0.5]);
    wellen.push({ x: d[0] * f, y: d[1] * f, z: d[2] * f, ph: z() * 6.2832, a, c });
  }
  const M = mitten, tmp = new Float32Array(anzahl);

  function am(x, y, z2, aus) {
    if (!aus) aus = { id: 0, typ: 'gewoehnlich', w: new Float32Array(REGION_TYPEN.length), kern: 1 };
    let wx = 0, wy = 0, wz = 0;
    for (let k = 0; k < 6; k++) {
      const q = wellen[k], v = Math.sin(q.x * x + q.y * y + q.z * z2 + q.ph) * q.a;
      if (q.c === 0) wx += v; else if (q.c === 1) wy += v; else wz += v;
    }
    let px = x + wx, py = y + wy, pz = z2 + wz;
    const l = 1 / (Math.hypot(px, py, pz) || 1); px *= l; py *= l; pz *= l;
    const r = Math.max(0, Math.min(REIHEN - 1, Math.floor((Math.asin(Math.max(-1, Math.min(1, py))) / Math.PI + 0.5) * REIHEN)));
    const s = Math.max(0, Math.min(SPALTEN - 1, Math.floor((Math.atan2(pz, px) / (2 * Math.PI) + 0.5) * SPALTEN)));
    const kand = gitter[r * SPALTEN + s], n = kand.length;
    let d1 = 9, d2 = 9, i1 = 0;
    for (let k = 0; k < n; k++) {
      const m = M[kand[k]], d = Math.sqrt(Math.max(0, 2 - 2 * (m[0] * px + m[1] * py + m[2] * pz)));
      tmp[k] = d;
      if (d < d1) { d2 = d1; d1 = d; i1 = kand[k]; } else if (d < d2) d2 = d;
    }
    const w = aus.w; w.fill(0);
    let sum = 0;
    for (let k = 0; k < n; k++) {
      const t = (tmp[k] - d1) / UEBERGANG;
      if (t < 1) { const g = (1 - t) * (1 - t); w[typIdx[kand[k]]] += g; sum += g; }
    }
    const inv = 1 / sum;
    for (let k = 0; k < w.length; k++) w[k] *= inv;
    aus.id = i1; aus.typ = zellen[i1].typ;
    const gap = (d2 - d1) / 0.4;
    aus.kern = n < 2 ? 1 : gap >= 1 ? 1 : gap * gap * (3 - 2 * gap);
    return aus;
  }
  return { anzahl, zellen, am, weltbaeume, dispose() { gitter.length = 0; } };
}
