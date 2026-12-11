/**
 * @modul    pflanze-zonen
 * @zweck    Boden-/Unterwuchs-Pflanzen für Klimazonen: heidekraut, riesenblatt (Alocasia), termitenhuegel, bambushorst, bromelie, bluetenblaetter (Bodenfleck), schneehaufen
 * @api      TYPEN ; erzeuge(typ, seed, { detail = 1, groesse = 1 }) -> { geometrie, hoehe, radius, stammRadius }
 * @beispiel
 *   import { erzeuge } from '../../engine/models/natur/pflanze-zonen.js';
 *   const t = erzeuge('termitenhuegel', 4, { detail: 1 });   // 2–4 m hoch, stammRadius > 0 (Hindernis)
 * @tags     natur, pflanze, heide, dschungel, bambus, termiten, bromelie, bluetenblaetter, schnee, klimazone, lowpoly, wind
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import { rng, hashSeed, range, pick } from '../../core/rng.js';
import { createSammler, bogen3, seiteZu } from './pflanze-basis.js';
import { bogen, farbe, mische, hell } from './pflanze-formen.js';
import { bambushorst } from './pflanze-bambus.js';

export const TYPEN = ['heidekraut', 'riesenblatt', 'termitenhuegel', 'bambushorst', 'bromelie', 'bluetenblaetter', 'schneehaufen'];

const pal = (l) => l.map(farbe);
const HEIDE = pal(['#a063a8', '#9a5aa2', '#a86cae']), HEIDE_BLUETE = pal(['#c27ad0', '#b868c8', '#d088dc']);
const BLATT = { dunkel: farbe('#103f18'), hell: farbe('#2a7430'), ader: farbe('#b8d890') };
const TERMITE = pal(['#a8582e', '#b8683a', '#9c5030']);
const PETAL = pal(['#f2a8c0', '#f8cdd8', '#fff4f4', '#e88aab', '#fbe0ea']);
const BROM = { gruen: farbe('#62a030'), rot: farbe('#e8281c') };
const OBEN = [0, 1, 0];

/**
 * Drehkörper-Hügel um c: profil [[Radiusfaktor, Höhenfaktor]…] von unten nach oben (Radius 0 = Spitze).
 * farbeFn(ny) mit ny 0..1; rippen = Längsrippen (0..0,3); unruhe = Verformung.
 */
function huegel(s, r, c, R, H, profil, seg, farbeFn, unruhe = 0.12, rippen = 0) {
  const off = r() * Math.PI * 2, reihen = [];
  profil.forEach(([rf, hf], j) => {
    if (rf <= 0) { reihen.push([[c[0], c[1] + H * hf * (1 + (r() - 0.5) * unruhe), c[2]]]); return; }
    const zeile = [];
    for (let i = 0; i < seg; i++) {
      const th = off + ((i + (j % 2) * 0.5) / seg) * Math.PI * 2, k = 1 + (r() - 0.5) * 2 * unruhe * (j ? 1 : 0.4), rip = 1 + rippen * Math.cos(th * 4 + off);
      zeile.push([c[0] + Math.cos(th) * R * rf * k * rip, c[1] + H * hf * (hf ? 1 + (r() - 0.5) * unruhe * 0.6 : 1), c[2] + Math.sin(th) * R * rf * k * rip]);
    }
    reihen.push(zeile);
  });
  const innen = [c[0], c[1] - H * 0.5, c[2]];
  const tri = (a, b, e) => s.dreieckAussen(a, b, e, innen, farbeFn(Math.max(0, Math.min(1, ((a[1] + b[1] + e[1]) / 3 - c[1]) / H))), 0);
  for (let j = 0; j < reihen.length - 1; j++) {
    const A = reihen[j], B = reihen[j + 1];
    for (let i = 0; i < seg; i++) {
      const i2 = (i + 1) % seg;
      if (B.length === 1) tri(A[i], A[i2], B[0]);
      else if (j % 2 === 0) { tri(A[i], A[i2], B[i]); tri(A[i2], B[i2], B[i]); } else { tri(A[i], A[i2], B[i2]); tri(A[i], B[i2], B[i]); }
    }
  }
}

function heidekraut(s, r, o) {
  const g = o.groesse, n = [4, 6, 9][o.detail], seg = [5, 7, 9][o.detail], base = pick(r, HEIDE), polster = [];
  const profil = o.detail === 0 ? [[1, 0], [0.85, 0.55], [0.4, 0.95], [0, 1]] : [[1, 0], [0.96, 0.3], [0.8, 0.65], [0.45, 0.92], [0, 1]];
  for (let i = 0; i < n; i++) {
    const w = r() * Math.PI * 2, d = i ? range(r, 0.2, 0.5) * g : 0, R = range(r, 0.26, 0.4) * g, H = range(r, 0.26, 0.42) * g * (i ? 0.85 : 1);
    const c = [Math.cos(w) * d, -0.02, Math.sin(w) * d];
    polster.push({ c, R, H });
    huegel(s, r, c, R, H, profil, seg, (ny) => mische([0.3, 0.27, 0.14], hell(base, 1.1), Math.pow(ny, 0.6)), 0.14);
  }
  const bl = pick(r, HEIDE_BLUETE);
  for (let i = 0, m = [20, 50, 90][o.detail]; i < m; i++) {   // lila Blütenspitzen auf der Oberfläche
    const { c, R, H } = polster[i % n], th = r() * Math.PI * 2, dd = Math.sqrt(r()) * R * 0.9;
    const x = c[0] + Math.cos(th) * dd, z = c[2] + Math.sin(th) * dd, y = c[1] + H * Math.sqrt(Math.max(0, 1 - (dd / R) ** 2)) * 0.92;
    const q = seiteZu(th), b = 0.022 * g, h = range(r, 0.07, 0.13) * g;
    s.dreieckZwei([x - q[0] * b, y, z - q[2] * b], [x + q[0] * b, y, z + q[2] * b], [x + range(r, -0.015, 0.015), y + h, z + range(r, -0.015, 0.015)], hell(bl, range(r, 0.85, 1.2)), [0.1, 0.1, 0.6]);
  }
}

function riesenblatt(s, r, o) {
  const n = [7, 9, 12][o.detail], k = [4, 5, 6][o.detail], H0 = range(r, 1.5, 2.1) * o.groesse, start = r() * Math.PI * 2;
  const herz = (t) => (t >= 1 ? 0 : t < 0.3 ? 0.5 + 0.5 * Math.sin((t / 0.3) * Math.PI / 2) : Math.pow(Math.cos(((t - 0.3) / 0.7) * Math.PI / 2), 0.8));
  for (let i = 0; i < n; i++) {
    const w = start + (i / n) * Math.PI * 2 + range(r, -0.35, 0.35), H = H0 * (i === 0 ? 1 : range(r, 0.55, 0.95)), sc = H / 1.5;
    const d = range(r, 0.12, 0.35) * H, top = [Math.cos(w) * d, H, Math.sin(w) * d];
    s.rohr([[0, -0.03, 0], [top[0] * 0.25, H * 0.5, top[2] * 0.25], top], [0.03 * sc, 0.022 * sc, 0.015 * sc], [0.3, 0.52, 0.22], (t) => t * 0.3, { seiten: 3 });
    const L = range(r, 0.85, 1.15) * (0.6 + 0.4 * sc), W = L * range(r, 0.5, 0.6);
    const mitte = bogen3(bogen(L, range(r, 0.25, 0.5), range(r, 0.7, 1.1), k), w, top), q = seiteZu(w), breite = mitte.map((_, j) => W * herz(j / k));
    const hellheit = range(r, 0.9, 1.15);
    s.band(mitte, q, breite, (j, t) => hell(mische(BLATT.hell, BLATT.dunkel, 0.25 + 0.6 * t), hellheit), (t) => 0.35 + 0.65 * t, { zwei: true });
    const up = [0, 0.008, 0];
    const rippe = mitte.map((p) => [p[0] + up[0], p[1] + up[1], p[2]]);
    s.band(rippe, q, mitte.map((_, j) => (j === k ? 0 : 0.012 * sc)), () => BLATT.ader, (t) => 0.35 + 0.65 * t, { zwei: false, oben: OBEN });
    if (o.detail > 0) for (let j = 1; j <= (o.detail === 1 ? 2 : 4); j++) for (const sg of [-1, 1]) {   // Seitenadern
      const p = mitte[Math.min(k, Math.round(j * k / ((o.detail === 1 ? 2 : 4) + 0.7)))], t = j / 5, br = W * 0.75 * herz(t + 0.2);
      const a = [p[0], p[1] + 0.009, p[2]], b = [p[0] + q[0] * sg * br + Math.cos(w) * 0.12 * L, p[1] + 0.009 - 0.05, p[2] + q[2] * sg * br + Math.sin(w) * 0.12 * L];
      s.dreieckZwei(a, b, [a[0] + Math.cos(w) * 0.02, a[1], a[2] + Math.sin(w) * 0.02], hell(BLATT.ader, 0.95), 0.6);
    }
  }
}

function termitenhuegel(s, r, o) {
  const g = o.groesse, H = range(r, 2.4, 3.8) * g, R = H * range(r, 0.34, 0.42), seg = [6, 8, 11][o.detail], ton = pick(r, TERMITE), nSp = 1 + Math.floor(r() * 3);
  const profil = o.detail === 0 ? [[1, 0], [0.88, 0.3], [0.65, 0.65], [0.3, 0.9], [0, 1]] : [[1.15, 0], [1, 0.12], [0.9, 0.32], [0.74, 0.52], [0.58, 0.7], [0.4, 0.86], [0.2, 0.96], [0, 1]];
  const farbeFn = (ny) => mische(hell(ton, 0.65), hell(ton, 1.12), ny);
  huegel(s, r, [0, -0.05, 0], R, H, profil, seg, farbeFn, 0.16, 0.14);
  for (let i = 0; i < nSp; i++) {   // Nebenspitzen (Kathedralen-Form)
    const w = (i / nSp) * Math.PI * 2 + r() * 2, d = R * range(r, 0.6, 0.85), rr = R * range(r, 0.35, 0.5), hh = H * range(r, 0.55, 0.85);
    huegel(s, r, [Math.cos(w) * d, -0.05, Math.sin(w) * d], rr, hh, profil, Math.max(5, seg - 2), (ny) => farbeFn(ny * 0.9), 0.16, 0.14);
  }
  s.stamm = R * 0.9;
}

function bromelie(s, r, o) {
  const n = [8, 12, 18][o.detail], k = 3, start = r() * Math.PI * 2, L0 = range(r, 0.45, 0.58) * o.groesse;
  for (let i = 0; i < n; i++) {
    const f = i / n, ring = i % 3, w = start + f * Math.PI * 2 * 2.4 + range(r, -0.2, 0.2);   // 0 = innen, 2 = außen
    const winkel = [range(r, 1.0, 1.15), range(r, 0.8, 1.0), range(r, 0.5, 0.75)][ring], L = L0 * [0.7, 0.9, 1][ring] * range(r, 0.9, 1.1);
    const mitte = bogen3(bogen(L, winkel, range(r, 0.3, 0.7), k), w, [Math.cos(w) * 0.02, 0, Math.sin(w) * 0.02]), rot = ring === 0 ? 1 : ring === 1 ? 0.35 : 0;
    const breite = [0.05, 0.075, 0.05, 0].map((v) => v * L / 0.4);
    s.band(mitte, seiteZu(w), breite, (j, t) => hell(mische(mische(BROM.gruen, BROM.rot, rot), mische(BROM.gruen, BROM.rot, Math.min(1, rot * 1.4)), 1 - t), 0.85 + 0.3 * (ring / 2)), (t) => t * 0.5, { zwei: true });
  }
  bromelieMitte(s);
}

function bromelieMitte(s) {   // leuchtend rote Mitte: Trichter aus 8 Dreiecken, Farbe hell damit sie nicht im Schatten absäuft
  const rot = [1, 0.14, 0.1], ring = (a, y) => [Math.cos(a) * 0.1, y, Math.sin(a) * 0.1];
  for (let i = 0; i < 8; i++) s.dreieckZwei([0, 0.14, 0], ring((i / 8) * Math.PI * 2, 0.26), ring(((i + 1) / 8) * Math.PI * 2, 0.26), i % 2 ? rot : hell(rot, 0.85), 0.1, [1, 0.3, 0.2]);
}

function bluetenblaetter(s, r, o) {
  const R = range(r, 0.8, 1.05) * o.groesse, n = [26, 60, 100][o.detail], unter = [0, -1, 0];
  for (let i = 0; i < n; i++) {
    const w = r() * Math.PI * 2, d = Math.sqrt(r()) * R, c = [Math.cos(w) * d, 0.006 + r() * 0.012, Math.sin(w) * d];
    const a = r() * Math.PI * 2, l = range(r, 0.06, 0.1), b = l * 0.55, f = hell(pick(r, PETAL), range(r, 0.92, 1.05)), tilt = range(r, 0, 0.012);
    const v = [Math.cos(a) * l, 0, Math.sin(a) * l], q = [-Math.sin(a) * b, 0, Math.cos(a) * b];
    const p0 = [c[0] - v[0], c[1], c[2] - v[2]], p1 = [c[0] + q[0], c[1] + tilt, c[2] + q[2]], p2 = [c[0] + v[0], c[1] + tilt * 0.5, c[2] + v[2]], p3 = [c[0] - q[0], c[1] + tilt, c[2] - q[2]];
    s.dreieckAussen(p0, p1, p2, unter, f, 0);
    s.dreieckAussen(p0, p2, p3, unter, hell(f, 0.95), 0);
  }
}

function schneehaufen(s, r, o) {
  const H = range(r, 0.55, 1.4) * o.groesse, R = H * range(r, 0.7, 1.05), seg = [6, 9, 12][o.detail], blau = [0.8, 0.87, 0.98], weiss = [0.97, 0.98, 1];
  const profil = [[1.25, 0], [1.02, 0.1], [0.82, 0.34], [0.58, 0.64], [0.3, 0.88], [0.1, 0.98], [0, 1]];
  const fn = (v) => (ny) => hell(mische(mische(blau, weiss, ny), mische([0.9, 0.93, 1], weiss, 0.5), v), 1);
  huegel(s, r, [0, -0.02, 0], R, H, profil, seg, fn(0.3), 0.1);
  for (let i = 0, m = [0, 1, 2][o.detail]; i < m; i++) {
    const w = r() * Math.PI * 2, d = R * range(r, 0.5, 0.8);
    huegel(s, r, [Math.cos(w) * d, -0.02, Math.sin(w) * d], R * range(r, 0.3, 0.45), H * range(r, 0.4, 0.65), profil, 7, fn(0.7), 0.12);
  }
}

/** Zonen-Pflanze erzeugen (Vertrag: docs/plaene/NATUR-ASSETS.md). */
export function erzeuge(typ, seed = 1, opts = {}) {
  if (!TYPEN.includes(typ)) throw new Error(`pflanze-zonen: unbekannter Typ '${typ}'`);
  const o = { detail: 1, groesse: 1, ...opts };
  o.detail = Math.max(0, Math.min(2, o.detail | 0));
  const r = rng(hashSeed('zonen', typ, seed));
  const s = createSammler({ seed: hashSeed('zonen-farbe', typ, seed), jitter: 0.07 });
  ({ heidekraut, riesenblatt, termitenhuegel, bambushorst, bromelie, bluetenblaetter, schneehaufen })[typ](s, r, o);
  return s.ergebnis({ stammRadius: typ === 'termitenhuegel' ? s.stamm : typ === 'bambushorst' ? 0.5 : 0 });
}
