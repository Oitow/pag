// Stollen (Tunnel) im Höhenfeld-Modus – reine Logik (Hauptthread + Worker, ohne THREE). Plan: docs/plaene/ERDE-FUNDAMENT.md §0.
// Ein Stollen ist eine Kette von Kapseln (Achse a→b, Radius r) mit flachem Boden; Hohlraum = Vereinigung aller Kapseln.
// Wahrheit überall gleich: fest(p) = unter dem Gelände (Höhenfeld inkl. Gruben) UND außerhalb aller Kapseln.
// - Bild: nur die Hohlraum-Wände als Netz (Surface Nets, 0,25 m) je 8-m-Würfel; was davon über dem Gelände liegt, wirft der
//   Shader weg (Attribut `ueber` = m über dem Gelände). Das Höhenfeld wirft der Shader genau dort weg, wo es im Hohlraum liegt
//   (Mundloch). Beides rechnet mit derselben Form → keine Säulen, keine Stufen, keine Nähte, kein Voxel-Gitter im Speicher.
// - Gespeichert wird nur die Kapsel-Liste (wenige Zahlen je Schlag).
import { bodenSaeule, stoffInSaeule, stoffName, wandFarbe, FUND_FARBE } from './voxel-erde.js';
import { fundAn } from './boden.js';
import { hashSeed } from '../../../engine/core/rng.js';

export const STOLLEN_R = 1.3;            // m: Querschnitt ~2,6 m breit
export const BODEN_UNTER_ACHSE = 1.05;   // m: flacher Boden unter der Achse → 2,35 m hoch, unten ~1,5 m breit
export const CHUNK = 8;                  // m: Würfel im Weltraster (kartesisch, Planetenmitte = 0)
export const ZELLE = 0.25;               // m: Netz-Auflösung
const RAND = 1.0;                        // m: Kapseln zählen in Würfeln bis so weit außerhalb (Abstand dort genau)

/** Kapsel mit flachem Boden. a, b = Achsenpunkte (m, Planetenmitte = 0), boden = m unter der Achse. */
export function kapsel(a, b, r = STOLLEN_R, boden = BODEN_UNTER_ACHSE) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
  // Bodenebene: enthält die Achse (um BODEN_UNTER_ACHSE nach unten verschoben), Normale = „oben“ senkrecht zur Achse
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, mz = (a[2] + b[2]) / 2, ml = Math.hypot(mx, my, mz);
  let n = [mx / ml, my / ml, mz / ml];
  if (L2 > 1e-6) {
    const t = (n[0] * ab[0] + n[1] * ab[1] + n[2] * ab[2]) / L2;
    const q = [n[0] - ab[0] * t, n[1] - ab[1] * t, n[2] - ab[2] * t], ql = Math.hypot(...q);
    if (ql > 0.2) n = [q[0] / ql, q[1] / ql, q[2] / ql];
  }
  const f = a[0] * n[0] + a[1] * n[1] + a[2] * n[2] - boden;
  return { a, b, r, ab, L2, n, f, boden };
}

/** Vorzeichen-Abstand (m) zur Kapsel: < 0 im Hohlraum. */
export function kapselAbstand(k, x, y, z) {
  const px = x - k.a[0], py = y - k.a[1], pz = z - k.a[2];
  let t = k.L2 > 0 ? (px * k.ab[0] + py * k.ab[1] + pz * k.ab[2]) / k.L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = px - k.ab[0] * t, qy = py - k.ab[1] * t, qz = pz - k.ab[2] * t;
  const dk = Math.sqrt(qx * qx + qy * qy + qz * qz) - k.r;
  const db = k.f - (x * k.n[0] + y * k.n[1] + z * k.n[2]);   // > 0 unter dem Boden
  return dk > db ? dk : db;
}

const cKey = (cx, cy, cz) => `${cx},${cy},${cz}`;
export const chunkVon = (x, y, z) => cKey(Math.floor(x / CHUNK), Math.floor(y / CHUNK), Math.floor(z / CHUNK));
export const chunkUrsprung = (key) => key.split(',').map((v) => +v * CHUNK);

/** Als Zahlenliste (Worker-Auftrag): [ax,ay,az,bx,by,bz,r,boden] */
export const kapselZahlen = (k) => [...k.a, ...k.b, k.r, k.boden];
const ausZahlen = (q) => kapsel([q[0], q[1], q[2]], [q[3], q[4], q[5]], q[6], q[7] ?? BODEN_UNTER_ACHSE);

/**
 * Kapsel-Sammlung mit Würfel-Index. zustand = { k: [[ax,ay,az,bx,by,bz,r], …] } (nur gegrabene Stollen).
 * natur(liste) fügt Kapseln hinzu, die nicht gespeichert werden (Höhlen – kommen aus dem Seed jedes Mal gleich wieder).
 */
export function createStollenForm({ zustand = null } = {}) {
  const kapseln = [], jeChunk = new Map();
  let version = 0;
  function einordnen(i) {
    const k = kapseln[i], e = k.r + RAND, keys = [];
    const lo = [0, 1, 2].map((j) => Math.floor((Math.min(k.a[j], k.b[j]) - e) / CHUNK));
    const hi = [0, 1, 2].map((j) => Math.floor((Math.max(k.a[j], k.b[j]) + e) / CHUNK));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const key = cKey(x, y, z);
      if (!jeChunk.has(key)) jeChunk.set(key, []);
      jeChunk.get(key).push(i);
      keys.push(key);
    }
    k.keys = keys; k.v = version;   // Würfel der Kapsel; ab Stand v zeigen ihre Würfel sie
    return keys;
  }
  /** Neue Kapsel → { kapsel, chunks: [Würfel, die neu gebaut werden müssen] } */
  function setze(a, b, r = STOLLEN_R) {
    const rund = (v) => v.map((x) => Math.round(x * 100) / 100);
    kapseln.push(kapsel(rund(a), rund(b), Math.round(r * 100) / 100));
    version++;
    return { kapsel: kapseln[kapseln.length - 1], chunks: einordnen(kapseln.length - 1) };
  }
  const imChunk = (key) => (jeChunk.get(key) ?? []).map((i) => kapseln[i]);
  /** Abstand zum Hohlraum (m, < 0 drin); Infinity = keine Kapsel in der Nähe (> RAND m). */
  function abstand(x, y, z) {
    const liste = jeChunk.get(chunkVon(x, y, z));
    if (!liste) return Infinity;
    let d = Infinity;
    for (const i of liste) { const s = kapselAbstand(kapseln[i], x, y, z); if (s < d) d = s; }
    return d;
  }
  /** Nächste Kapsel zu p und ihr Abstand (für Schieben aus Wänden). */
  function naechste(x, y, z) {
    const liste = jeChunk.get(chunkVon(x, y, z));
    let best = null, d = Infinity;
    if (liste) for (const i of liste) { const s = kapselAbstand(kapseln[i], x, y, z); if (s < d) { d = s; best = kapseln[i]; } }
    return { k: best, d };
  }
  function lade(z) {
    kapseln.length = 0; jeChunk.clear();
    for (const q of z?.k ?? []) { kapseln.push(ausZahlen(q)); einordnen(kapseln.length - 1); }
    version++;
  }
  /** Kapseln aus der Natur (Höhlen), nicht gespeichert. liste = [{ a, b, r, boden }] → Würfel, die neu gebaut werden müssen */
  function natur(liste) {
    const keys = new Set();
    version++;   // Alte Worker-Netze dürfen das neue Mundloch noch nicht öffnen.
    for (const q of liste) {
      const k = kapsel(q.a, q.b, q.r, q.boden);
      k.natur = true;
      kapseln.push(k);
      for (const key of einordnen(kapseln.length - 1)) keys.add(key);
    }
    return [...keys];
  }
  if (zustand) lade(zustand);
  return {
    setze, abstand, naechste, imChunk, lade, natur,
    chunks: () => [...jeChunk.keys()],
    zustand: () => ({ k: kapseln.filter((k) => !k.natur).map((k) => [...k.a, ...k.b, k.r]) }),
    get kapseln() { return kapseln; }, get anzahl() { return kapseln.length; }, get version() { return version; },
  };
}

// Würfel mit diesen Kapseln → Abstandsfeld (Union), Surface Nets
function sdfListe(liste, x, y, z) {
  let d = Infinity;
  for (let i = 0; i < liste.length; i++) { const s = kapselAbstand(liste[i], x, y, z); if (s < d) d = s; }
  return d;
}

/**
 * Netz eines Würfels (Worker oder Hauptthread). job = { key, k: [[ax,ay,az,bx,by,bz,r,boden], …] } (Kapseln in diesem Würfel),
 * m = Mundloch-Kapseln in der Nähe (gleiches Format; je weiter weg, desto dunkler die Wand).
 * planet = createPlanetHoehe (mit Feld/Eingriffen). → { typ:'stollen', key, pos (rel. ursprung), nor, col, ueber, index, ursprung, ms }
 * Normalen zeigen in den Hohlraum (dort steht man), Dreiecke auch (Vorderseite innen).
 */
export function baueStollenChunk(job, planet) {
  const t0 = performance.now();
  const R = planet.radius, liste = job.k.map(ausZahlen);
  const muender = (job.m ?? []).map(ausZahlen);   // Licht kommt nur durchs Mundloch
  const O = chunkUrsprung(job.key), N = Math.round(CHUNK / ZELLE), P = N + 2;   // Punkte -1 … N
  const s = new Float32Array(P * P * P);
  const pi = (i, j, k) => ((k + 1) * P + (j + 1)) * P + (i + 1);
  // nur im Kasten um die Kapseln (+ 2 Zellen) rechnen, sonst „weit draußen“ (+1): spart den Großteil der Abstandsproben
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const q of liste) for (let a = 0; a < 3; a++) {
    lo[a] = Math.min(lo[a], Math.floor((Math.min(q.a[a], q.b[a]) - q.r - O[a]) / ZELLE) - 2);
    hi[a] = Math.max(hi[a], Math.ceil((Math.max(q.a[a], q.b[a]) + q.r - O[a]) / ZELLE) + 2);
  }
  s.fill(1);
  let neg = 0;
  for (let k = Math.max(-1, lo[2]); k <= Math.min(N, hi[2]); k++) for (let j = Math.max(-1, lo[1]); j <= Math.min(N, hi[1]); j++) for (let i = Math.max(-1, lo[0]); i <= Math.min(N, hi[0]); i++) {
    const v = sdfListe(liste, O[0] + i * ZELLE, O[1] + j * ZELLE, O[2] + k * ZELLE);
    s[pi(i, j, k)] = v; if (v < 0) neg++;
  }
  const leer = { typ: 'stollen', key: job.key, v: job.v, pos: new Float32Array(0), nor: new Float32Array(0), col: new Uint8Array(0), ueber: new Float32Array(0), index: new Uint32Array(0), ursprung: O, ms: 0 };
  if (!neg) { leer.ms = performance.now() - t0; return leer; }

  // 1) Ecke je Zelle mit Vorzeichenwechsel (Zellen -1 … N-1): Mittel der Kanten-Schnittpunkte
  const C = P - 1, ci = (i, j, k) => ((k + 1) * C + (j + 1)) * C + (i + 1);
  const vIdx = new Int32Array(C * C * C).fill(-1), pos = [];
  const KANTEN = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const ec = new Float32Array(8);
  for (let k = -1; k < N; k++) for (let j = -1; j < N; j++) for (let i = -1; i < N; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) { const v = s[pi(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]; ec[c] = v; if (v < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of KANTEN) {
      if (((m >> a) & 1) === ((m >> b) & 1)) continue;
      const t = ec[a] / (ec[a] - ec[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
      n++;
    }
    vIdx[ci(i, j, k)] = pos.length / 3;
    pos.push((i + sx / n) * ZELLE, (j + sy / n) * ZELLE, (k + sz / n) * ZELLE);
  }
  // 2) Vierecke über jede Gitterkante mit Wechsel (nur Kanten, deren Anfang in 0 … N-1 liegt → jede Kante gehört genau einem Würfel)
  const idx = [];
  const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; idx.push(a, b, c, a, c, d); };
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const s0 = s[pi(i, j, k)], innen = s0 < 0;
    if (innen !== (s[pi(i + 1, j, k)] < 0)) {   // Kante in x: Zellen in (y, z) um die Kante; Normale −x, wenn der Hohlraum bei i liegt
      const a = vIdx[ci(i, j - 1, k - 1)], b = vIdx[ci(i, j, k - 1)], c = vIdx[ci(i, j, k)], d = vIdx[ci(i, j - 1, k)];
      if (innen) quad(a, d, c, b); else quad(a, b, c, d);
    }
    if (innen !== (s[pi(i, j + 1, k)] < 0)) {   // Kante in y: Ebene (z, x)
      const a = vIdx[ci(i - 1, j, k - 1)], b = vIdx[ci(i - 1, j, k)], c = vIdx[ci(i, j, k)], d = vIdx[ci(i, j, k - 1)];
      if (innen) quad(a, d, c, b); else quad(a, b, c, d);
    }
    if (innen !== (s[pi(i, j, k + 1)] < 0)) {   // Kante in z: Ebene (x, y)
      const a = vIdx[ci(i - 1, j - 1, k)], b = vIdx[ci(i, j - 1, k)], c = vIdx[ci(i, j, k)], d = vIdx[ci(i - 1, j, k)];
      if (innen) quad(a, d, c, b); else quad(a, b, c, d);
    }
  }
  // 3) Je Ecke: Normale (in den Hohlraum), Höhe über dem Gelände, Farbe aus den Schichten
  const nv = pos.length / 3, nor = new Float32Array(nv * 3), ueber = new Float32Array(nv), col = new Uint8Array(nv * 3);
  const saeulen = new Map(), farbe = [0, 0, 0], f2 = [0, 0, 0], ff = [0, 0, 0], e = 0.04;
  const mx = O[0] + CHUNK / 2, my = O[1] + CHUNK / 2, mz = O[2] + CHUNK / 2, ml = Math.hypot(mx, my, mz);
  const up = [mx / ml, my / ml, mz / ml], t1 = Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let u1 = [up[1] * t1[2] - up[2] * t1[1], up[2] * t1[0] - up[0] * t1[2], up[0] * t1[1] - up[1] * t1[0]];
  const ul = Math.hypot(...u1); u1 = u1.map((x) => x / ul);
  const u2 = [up[1] * u1[2] - up[2] * u1[1], up[2] * u1[0] - up[0] * u1[2], up[0] * u1[1] - up[1] * u1[0]];
  for (let v = 0; v < nv; v++) {
    const x = O[0] + pos[v * 3], y = O[1] + pos[v * 3 + 1], z = O[2] + pos[v * 3 + 2];
    let gx = sdfListe(liste, x + e, y, z) - sdfListe(liste, x - e, y, z);
    let gy = sdfListe(liste, x, y + e, z) - sdfListe(liste, x, y - e, z);
    let gz = sdfListe(liste, x, y, z + e) - sdfListe(liste, x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx = -gx / gl; gy = -gy / gl; gz = -gz / gl;
    nor[v * 3] = gx; nor[v * 3 + 1] = gy; nor[v * 3 + 2] = gz;
    // Säule (1-m-Raster in der Tangentialebene des Würfels): Schichten + ungefähre Geländehöhe
    const l = Math.hypot(x, y, z), dx = x / l, dy = y / l, dz = z / l;
    const sk = `${Math.round(x * u1[0] + y * u1[1] + z * u1[2])},${Math.round(x * u2[0] + y * u2[1] + z * u2[2])}`;
    let sa = saeulen.get(sk);
    if (!sa) { sa = bodenSaeule(planet, dx, dy, dz, true); saeulen.set(sk, sa); }
    let h = sa.jetzt;
    if (Math.abs(l - R - h) < 2.5) h = planet.probe(dx, dy, dz, 0.5).h;   // nah am Gelände (Mundloch): genau
    ueber[v] = l - R - h;
    const tiefe = Math.max(0, sa.h - (l - R)), st0 = stoffInSaeule(sa, tiefe);
    wandFarbe(planet, x, y, z, gx, gy, gz, tiefe, st0, farbe, ff);
    // an Schichtgrenzen weich überblenden (sonst Sägezahn im 0,25-m-Netz)
    const sa1 = stoffInSaeule(sa, Math.max(0, tiefe - 0.3)), sa2 = stoffInSaeule(sa, tiefe + 0.3);
    if (sa1 !== st0 || sa2 !== st0) {
      for (const [t2, s2] of [[Math.max(0, tiefe - 0.3), sa1], [tiefe + 0.3, sa2]]) {
        wandFarbe(planet, x, y, z, gx, gy, gz, t2, s2, f2, ff);
        farbe[0] += f2[0]; farbe[1] += f2[1]; farbe[2] += f2[2];
      }
      farbe[0] /= 3; farbe[1] /= 3; farbe[2] /= 3;
    }
    // Erz/Kohle in der Wand: dort, wo Graben einen Fund gibt (gleiche 2-m-Zellen wie boden.grabung), Flecken in seiner Farbe
    const fund = fundAn(stoffName(st0), [x, y, z], tiefe, planet.seed);
    if (fund && FUND_FARBE[fund]) {
      const fleck = hashSeed(7, Math.round(x * 2.5), Math.round(y * 2.5), Math.round(z * 2.5)) / 4294967296 < 0.45 ? 0.75 : 0.18, fc = FUND_FARBE[fund];
      farbe[0] += (fc[0] - farbe[0]) * fleck; farbe[1] += (fc[1] - farbe[1]) * fleck; farbe[2] += (fc[2] - farbe[2]) * fleck;
    }
    // Licht kommt nur durchs Mundloch: je weiter (Luftlinie) davon weg, desto dunkler; ohne Mundloch in der Nähe dunkel
    let dm = 40;
    for (const k of muender) { const x0 = kapselAbstand(k, x, y, z) + k.r; if (x0 < dm) dm = x0; }
    const tm = Math.min(1, Math.max(0, (dm - 1.5) / 14));
    // unter dem Gelände (auch gleich hinter dem Mundloch) etwas dunkler, Ecken (Boden/Wand) dunkler: Umgebungsverdeckung aus der Form
    const tg = Math.min(1, Math.max(0, (-ueber[v] - 0.5) / 3.5));
    let ao = 0;
    for (const d of [0.3, 0.7, 1.4]) ao += Math.max(0, d + sdfListe(liste, x + gx * d, y + gy * d, z + gz * d)) / d;
    const dunkel = Math.max(0.22, (1 - 0.62 * tm * tm * (3 - 2 * tm)) * (1 - 0.3 * tg * tg * (3 - 2 * tg)) * (1 - 0.28 * Math.min(1, ao)));
    col[v * 3] = Math.min(255, farbe[0] * dunkel * 255); col[v * 3 + 1] = Math.min(255, farbe[1] * dunkel * 255); col[v * 3 + 2] = Math.min(255, farbe[2] * dunkel * 255);
  }
  // Dreiecke ganz über dem Gelände weglassen (spart Pixel; der Shader schneidet den Rest genau)
  const out = [];
  for (let q = 0; q < idx.length; q += 3) {
    const a = idx[q], b = idx[q + 1], c = idx[q + 2];
    if (ueber[a] > 0.3 && ueber[b] > 0.3 && ueber[c] > 0.3) continue;
    out.push(a, b, c);
  }
  return {
    typ: 'stollen', key: job.key, v: job.v, pos: new Float32Array(pos), nor, col, ueber,
    index: nv < 65536 ? new Uint16Array(out) : new Uint32Array(out), ursprung: O, ms: performance.now() - t0,
  };
}
export const stollenTransfer = (r) => [r.pos.buffer, r.nor.buffer, r.col.buffer, r.ueber.buffer, r.index.buffer];
