/**
 * @modul    requisiten-gefaesse
 * @zweck    Bauanleitungen für Gefäß-Requisiten im PS2-Look: Holzeimer, Metalleimer, Waschzuber, Rinne/Rutsche, Fass, Korb, Sack, Tonkrug, Trog, Brunnen
 * @api      GEFAESSE: { name: { titel, material, masse, varianten, bau(b, r, variante) -> { kollision, oeffnung?, anker?, inhalt? } } } ; volumenKegel(rOben, rUnten, h, seg, sx) -> Liter
 * @beispiel
 *   import { GEFAESSE } from '../../engine/models/requisiten/teile-gefaesse.js';   // meist über createRequisit('eimer')
 * @tags     requisiten, eimer, zuber, fass, rinne, rutsche, korb, sack, krug, trog, brunnen, gefaess, ps2
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 *
 * Ursprung Mitte unten, vorne +z, Meter. b = createRequisitenBauer, r = rng. b.teil(k) = Brocken k (3–6 je Teil).
 * oeffnung passt zu createGefaess({ radiusOben, radiusUnten, hoehe }) aus engine/physik (Bereich 1): radius = radiusOben, innenHoehe = hoehe.
 */
import { FELD as F } from './requisiten-textur.js';

const TAU = Math.PI * 2;
export const kasten = (x, y, z, bx, by, bz) => ({ form: 'kasten', x, y, z, bx, by, bz });
export const kapsel = (a, b, r) => ({ form: 'kapsel', a: { x: a[0], y: a[1], z: a[2] }, b: { x: b[0], y: b[1], z: b[2] }, r });
/** Innenvolumen eines n-eckigen Kegelstumpfs in Litern (sx = Streckung in x für ovale Gefäße). */
export function volumenKegel(rO, rU, h, seg, sx = 1) {
  const f = seg / TAU * Math.sin(TAU / seg) * sx;
  return f * Math.PI * h / 3 * (rO * rO + rO * rU + rU * rU) * 1000;
}
const ton = (r, liste) => liste[Math.floor(r() * liste.length)];
const HOLZ = ['#ffffff', '#f2e8dc', '#e4dccf', '#fff4e4'];

/** Daubengefäß: Wand in Sektoren (Brocken 0…n-1), Boden = Brocken n. Liefert r(y) der Außenwand und Innenmaße. */
function dauben(b, r, { seg, rU, rO, h, wand, boden, sektoren = 4, feld = F.dauben, uK = 4, farbe = ton(r, HOLZ), sx = 1, reifen = [], reifenFarbe }) {
  const t = { sx }, riU = rU - wand + (rO - rU) * boden / h, riO = rO - wand;
  const aussen = (y) => rU + (rO - rU) * y / h;
  for (let k = 0; k < sektoren; k++) {
    const bogen = [k * TAU / sektoren, (k + 1) * TAU / sektoren], n = seg / sektoren;
    b.teil(k).ring([[rU, 0], [rO, h], [riO, h], [riU, boden]], { seg: n, bogen, uStart: k * n, uK, feld, farbe, t, hellP: [0.8, 1.05, 1.25, 0.38] });
    for (const [y0, y1] of reifen) {
      const a0 = aussen(y0), a1 = aussen(y1);
      b.ring([[a0 + 0.001, y0], [a0 + 0.006, y0], [a1 + 0.006, y1], [a1 + 0.001, y1]],
        { seg: n, bogen, uStart: k * n, uK: 3, feld: F.eisen, farbe: reifenFarbe, t, hellP: [0.7, 0.8, 1.15, 1.2] });
    }
  }
  b.teil(sektoren).ring([[riU, boden], [0, boden]], { seg, planar: true, feld: F.brett, farbe, t, hell: 0.42 });
  b.ring([[0, 0.012], [rU, 0]], { seg, planar: true, feld: F.brett, farbe, t, hell: 0.5 });
  return { aussen, riO, riU, innen: h - boden, volumen: volumenKegel(riO, riU, h - boden, seg, sx) };
}

function bauEimer(b, r) {
  const h = 0.23, d = dauben(b, r, { seg: 12, rU: 0.122, rO: 0.142, h, wand: 0.014, boden: 0.04, reifen: [[0.03, 0.06], [0.17, 0.2]] });
  b.teil(5);
  for (const s of [1, -1]) b.kasten(0.016, 0.1, 0.045, { feld: F.dauben, t: { x: s * 0.137, y: h, rz: s * 0.08 } });
  b.bogen(0.15, 0.0055, 0, Math.PI, { seg: 8, feld: F.eisen, t: { y: h + 0.035 } });
  return { kollision: [kasten(0, h / 2, 0, 0.145, h / 2, 0.145)], anker: { griff: { x: 0, y: h + 0.185, z: 0 } },
    oeffnung: { mitte: { x: 0, y: h, z: 0 }, radius: d.riO, radiusUnten: d.riU, innenHoehe: d.innen, volumen: d.volumen } };
}

function bauMetalleimer(b, r) {
  const h = 0.26, rO = 0.14, d = dauben(b, r, { seg: 12, rU: 0.112, rO, h, wand: 0.004, boden: 0.012, sektoren: 2, feld: F.blech, uK: 12, farbe: '#ffffff' });
  for (let k = 0; k < 2; k++) b.teil(k).ring([[rO, h], [rO + 0.007, h + 0.004], [rO + 0.007, h + 0.012], [rO - 0.003, h + 0.012]],
    { seg: 6, bogen: [k * Math.PI, (k + 1) * Math.PI], feld: F.blech, hellP: [1, 1.1, 1.3, 1.2] });
  b.teil(3);
  for (const s of [1, -1]) b.kasten(0.006, 0.03, 0.03, { feld: F.blech, t: { x: s * 0.143, y: h - 0.01 } });
  b.bogen(0.145, 0.003, 0, Math.PI, { seg: 8, rs: 3, feld: F.eisen, t: { y: h } });
  b.teil(4).ring([[0.013, -0.055], [0.013, 0.055]], { seg: 6, feld: F.stiel, vB: [0.3, 1], t: { y: h + 0.145, rz: Math.PI / 2 } });
  return { kollision: [kasten(0, h / 2, 0, 0.15, h / 2, 0.15)], anker: { griff: { x: 0, y: h + 0.145, z: 0 } },
    oeffnung: { mitte: { x: 0, y: h, z: 0 }, radius: d.riO, radiusUnten: d.riU, innenHoehe: d.innen, volumen: d.volumen } };
}

function bauZuber(b, r) {
  const h = 0.45, d = dauben(b, r, { seg: 16, rU: 0.26, rO: 0.3, h, wand: 0.025, boden: 0.06, sx: 2, reifen: [[0.06, 0.1], [0.33, 0.37]] });
  for (const [k, s] of [[0, 1], [2, -1]]) {
    b.teil(k);
    for (const z of [-0.07, 0.07]) b.kasten(0.03, 0.16, 0.05, { feld: F.dauben, t: { x: s * 0.588, y: h + 0.03, z } });
    b.kasten(0.03, 0.04, 0.19, { feld: F.dauben, t: { x: s * 0.588, y: h + 0.11 } });
  }
  return { kollision: [kasten(0, h / 2, 0, 0.6, h / 2, 0.3)], anker: { griffe: [{ x: 0.59, y: h + 0.1, z: 0 }, { x: -0.59, y: h + 0.1, z: 0 }] },
    oeffnung: { mitte: { x: 0, y: h, z: 0 }, radius: d.riO, radiusUnten: d.riU, streckungX: 2, innenHoehe: d.innen, volumen: d.volumen } };
}

function bauRinne(b, r, v) {
  const L = 3, ro = 0.17, ri = 0.13, a = v === 1 ? 0.25 : 0, Y = v === 1 ? 0.76 : 0.52;
  const P = (x, y, z) => [x, Y + y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  const t = { rx: Math.PI / 2 + a, y: Y };
  for (let k = 0; k < 3; k++) {
    const z0 = -L / 2 + k, z1 = z0 + 1;
    b.teil(k).ring([[ri, z0], [ro, z0], [ro, z1], [ri, z1]], { seg: 8, bogen: [0, Math.PI], uK: 8, feld: F.rinde, t, hellP: [1, 1, 1, 1] });
    b.ring([[ri, z1], [ri, z0]], { seg: 8, bogen: [0, Math.PI], uK: 8, feld: F.stiel, vB: [0.25, 1], t, hell: 0.85 });
    for (const s of [1, -1]) b.viereck(P(s * ri, 0, z0), P(s * ro, 0, z0), P(s * ro, 0, z1), P(s * ri, 0, z1), { feld: F.brett, hell: 1.15, uv: [[0, 0], [0.1, 0], [0.1, 1], [0, 1]] });
  }
  for (const [k, z] of [[3, -1.1], [4, 1.1]]) {
    const oben = P(0, -ro, z)[1] - 0.01, zz = P(0, -ro, z)[2];
    b.teil(k);
    b.balken([-0.3, 0, zz], [0.14, oben + 0.06, zz], 0.06, 0.06, { feld: F.rinde });
    b.balken([0.3, 0, zz], [-0.14, oben + 0.06, zz], 0.06, 0.06, { feld: F.rinde });
    b.balken([-0.22, oben - 0.02, zz + 0.04], [0.22, oben - 0.02, zz + 0.04], 0.05, 0.04, { feld: F.brett });
  }
  const oben = P(0, -0.1, -L / 2), unten = P(0, -0.1, L / 2), pkt = (p) => ({ x: p[0], y: p[1], z: p[2] });
  return { kollision: [kapsel(P(0, -0.07, -L / 2), P(0, -0.07, L / 2), ro)], anker: { oben: pkt(oben), unten: pkt(unten) },
    oeffnung: { art: 'rinne', radius: ri, laenge: L, neigung: a, oben: pkt(oben), unten: pkt(unten), volumen: Math.PI * ri * ri / 2 * L * 1000 } };
}

function bauFass(b, r, v) {
  const H = 0.9, A = [[0.25, 0], [0.285, 0.18], [0.3, 0.45], [0.285, 0.72], [0.25, H]], w = 0.018, farbe = ton(r, HOLZ);
  const rAn = (y) => { for (let i = 0; i + 1 < A.length; i++) if (y <= A[i + 1][1]) return A[i][0] + (A[i + 1][0] - A[i][0]) * (y - A[i][1]) / (A[i + 1][1] - A[i][1]); return A[4][0]; };
  const innen = [[0.25, H], ...(v === 1 ? A.slice().reverse().map(([x, y]) => [x - w, Math.max(y, 0.06)]) : [[0.25 - w, H], [0.25 - w, H - 0.03]])];
  for (let k = 0; k < 4; k++) {
    const o = { seg: 3, bogen: [k * TAU / 4, (k + 1) * TAU / 4], uStart: k * 3, uK: 4, feld: F.dauben, farbe };
    b.teil(k).ring(A, { ...o, weich: true, hellP: [0.75, 0.95, 1.05, 1.05, 1.1] });
    b.ring(innen, { ...o, hellP: innen.map((_, i) => i <= 1 ? 1.25 : Math.max(0.3, 0.85 - i * 0.12)) });
    for (const y0 of [0.05, 0.25, 0.6, 0.8]) {
      const a0 = rAn(y0), a1 = rAn(y0 + 0.05);
      b.ring([[a0 + 0.001, y0], [a0 + 0.006, y0], [a1 + 0.006, y0 + 0.05], [a1 + 0.001, y0 + 0.05]], { ...o, uK: 3, feld: F.eisen, hellP: [0.7, 0.8, 1.15, 1.2] });
    }
  }
  const deckel = v === 1 ? 0.06 : H - 0.03;
  b.teil(4).ring([[0.25 - w, deckel], [0, deckel]], { seg: 12, planar: true, feld: F.brett, farbe, hell: v === 1 ? 0.35 : 1 });
  b.ring([[0, 0.01], [0.25, 0]], { seg: 12, planar: true, feld: F.brett, farbe, hell: 0.5 });
  if (v !== 1) b.ring([[0.03, deckel + 0.012], [0, deckel + 0.014]], { seg: 6, feld: F.hirnholz, t: { x: 0.12 } }).ring([[0.03, deckel], [0.03, deckel + 0.012]], { seg: 6, feld: F.hirnholz, t: { x: 0.12 } });
  const rI = 0.3 - w;
  return { kollision: [kasten(0, H / 2, 0, 0.3, H / 2, 0.3)], inhalt: v === 1 ? null : { art: 'wasser', liter: 150 },
    oeffnung: v === 1 ? { mitte: { x: 0, y: H, z: 0 }, radius: 0.25 - w, radiusUnten: 0.25 - w, innenHoehe: H - 0.06, volumen: volumenKegel(rI, 0.25 - w, H - 0.06, 12) } : undefined };
}

function bauKorb(b, r) {
  const h = 0.3, d = dauben(b, r, { seg: 12, rU: 0.15, rO: 0.2, h, wand: 0.01, boden: 0.02, sektoren: 2, feld: F.geflecht, uK: 6, farbe: '#ffffff' });
  b.teil(3);
  b.bogen(0.2, 0.016, 0, TAU, { seg: 12, feld: F.seil, farbe: '#e8dcc0', t: { y: h, rx: Math.PI / 2 } });
  b.bogen(0.19, 0.012, 0, Math.PI, { seg: 8, feld: F.seil, farbe: '#e8dcc0', t: { y: h } });
  return { kollision: [kasten(0, h / 2, 0, 0.2, h / 2, 0.2)], anker: { griff: { x: 0, y: h + 0.19, z: 0 } },
    oeffnung: { mitte: { x: 0, y: h, z: 0 }, radius: d.riO, radiusUnten: d.riU, innenHoehe: d.innen, volumen: d.volumen, dicht: false } };
}

function bauSack(b, r) {
  const unten = [[0, 0], [0.17, 0.01], [0.23, 0.1], [0.245, 0.3], [0.2, 0.48]], oben = [[0.2, 0.48], [0.11, 0.6], [0.07, 0.64], [0.09, 0.7], [0.11, 0.76], [0, 0.72]];
  const o = { feld: F.stoff, weich: true, beule: 0.07, t: { sz: 0.78, rz: (r() - 0.5) * 0.12 } };
  b.teil(0).ring(unten, { ...o, seg: 5, bogen: [0, Math.PI], hellP: [0.5, 0.75, 0.95, 1.05, 1.05] });
  b.teil(1).ring(unten, { ...o, seg: 5, bogen: [Math.PI, TAU], uStart: 5, hellP: [0.5, 0.75, 0.95, 1.05, 1.05] });
  b.teil(2).ring(oben, { ...o, seg: 10, vB: [0.6, 1], hellP: [1.05, 0.95, 0.75, 1, 1.1, 0.8] });
  b.ring([[0.075, 0.625], [0.082, 0.63], [0.082, 0.66], [0.075, 0.665]], { seg: 8, feld: F.seil, t: o.t, hellP: [0.8, 1, 1.1, 1] });
  return { kollision: [kasten(0, 0.36, 0, 0.24, 0.36, 0.19)], inhalt: { art: 'korn', liter: 40 }, anker: { griff: { x: 0, y: 0.7, z: 0 } } };
}

function bauKrug(b, r) {
  const A = [[0, 0.005], [0.075, 0], [0.085, 0.012], [0.125, 0.1], [0.13, 0.16], [0.115, 0.24], [0.07, 0.3], [0.058, 0.33], [0.066, 0.365], [0.072, 0.37]];
  const I = [[0.072, 0.37], [0.056, 0.37], [0.05, 0.33], [0.05, 0.3], [0, 0.285]], farbe = ton(r, ['#ffffff', '#f4e2d4', '#e8d8c8']);
  for (let k = 0; k < 3; k++) b.teil(k).ring(A.slice(0, 7), { seg: 4, bogen: [k * TAU / 3, (k + 1) * TAU / 3], uStart: k * 4, uK: 12, feld: F.ton, farbe, weich: true, vB: [0, 0.8], hellP: [0.5, 0.6, 0.75, 0.95, 1.05, 1.05, 1.05] });
  b.teil(3).ring(A.slice(6), { seg: 12, uK: 12, feld: F.ton, farbe, weich: true, vB: [0.8, 1], hellP: [1.05, 1, 1.1, 1.25] });
  b.ring(I, { seg: 12, uK: 12, feld: F.ton, farbe, vB: [0.9, 1], hellP: [1.25, 0.8, 0.45, 0.3, 0.15] });
  b.bogen(0.07, 0.012, -Math.PI / 2, Math.PI / 2, { seg: 6, feld: F.ton, farbe, t: { x: 0.105, y: 0.225 } });
  let vol = 0;
  for (let i = 3; i < 7; i++) vol += volumenKegel(A[i + 1][0] - 0.01, A[i][0] - 0.01, A[i + 1][1] - A[i][1], 12);
  vol += volumenKegel(A[3][0] - 0.01, A[2][0] - 0.01, A[3][1] - A[2][1], 12);
  return { kollision: [kasten(0, 0.185, 0, 0.13, 0.185, 0.13)], anker: { griff: { x: 0.175, y: 0.225, z: 0 } },
    oeffnung: { mitte: { x: 0, y: 0.37, z: 0 }, radius: 0.056, radiusUnten: 0.11, innenHoehe: 0.35, volumen: vol, bauchig: true } };
}

function bauTrog(b, r, v) {
  const stein = v === 1, f = stein ? F.stein : F.kiste, d = stein ? 0.09 : 0.04, L = 1.4, Y = stein ? 0 : 0.06, farbe = stein ? '#ffffff' : ton(r, HOLZ);
  const w = 0.27, o = { feld: f, farbe, m: stein ? 0.8 : 0.6 };
  b.teil(0).kasten(L - 0.08, d, 0.36, { ...o, t: { y: Y + d / 2 }, hellOben: 0.45 });
  if (!stein) for (const x of [-0.5, 0.5]) b.kasten(0.12, 0.06, 0.6, { feld: F.brett, t: { x, y: 0.03 } });
  for (const [k, s] of [[1, 1], [2, -1]]) b.teil(k).kasten(L, 0.42, d, { ...o, hellUnten: 0.55, t: { z: s * (0.18 + d / 2 + 0.04), y: Y + 0.2, rx: s * (stein ? 0.08 : 0.27) } });
  for (const [k, s] of [[3, 1], [4, -1]]) b.teil(k).kasten(d, 0.4, stein ? 0.6 : 0.5, { ...o, hellUnten: 0.55, t: { x: s * (L / 2 - d / 2 - 0.02), y: Y + 0.2 } });
  const tiefe = 0.36, oben = Y + 0.42;
  return { kollision: [kasten(0, oben / 2, 0, L / 2, oben / 2, 0.3)], material: stein ? 'stein' : undefined, masse: stein ? 320 : undefined,
    oeffnung: { mitte: { x: 0, y: oben, z: 0 }, laenge: L - 0.1, breite: 0.45, radius: 0.22, innenHoehe: tiefe, volumen: (L - 0.1) * tiefe * (0.45 + 0.32) / 2 * 1000 } };
}

function bauBrunnen(b, r) {
  const A = [[0.8, 0], [0.8, 0.72], [0.85, 0.74], [0.85, 0.82], [0.6, 0.82], [0.6, 0.18]];
  for (let k = 0; k < 4; k++) b.teil(k).ring(A, { seg: 3, bogen: [k * TAU / 4, (k + 1) * TAU / 4], uStart: k * 3, uK: 3, feld: F.stein, vB: [0, 1], hellP: [0.8, 1, 1.05, 1.2, 1.1, 0.12] });
  b.teil(4).ring([[0.6, 0.2], [0, 0.2]], { seg: 12, planar: true, feld: F.blech, farbe: '#3d6a80', hell: 0.55 });
  b.teil(5);
  for (const s of [1, -1]) b.balken([s * 0.72, 0.8, 0], [s * 0.72, 2.05, 0], 0.12, 0.12, { feld: F.rinde });
  b.ring([[0, -0.72], [0.07, -0.72], [0.07, 0.72], [0, 0.72]], { seg: 6, uK: 6, feld: F.brett, t: { y: 1.72, rz: -Math.PI / 2 } });
  b.ring([[0.078, -0.14], [0.078, 0.14]], { seg: 6, uK: 6, feld: F.seil, t: { y: 1.72, rz: -Math.PI / 2 } });
  b.balken([0.8, 1.72, 0], [0.8, 1.52, 0], 0.035, 0.035, { feld: F.eisen }).balken([0.8, 1.52, 0], [0.92, 1.52, 0], 0.03, 0.03, { feld: F.stiel });
  for (const s of [1, -1]) b.kasten(1.9, 0.035, 0.75, { feld: F.brett, m: 1, hellOben: 1.15, t: { y: 2.18, z: s * 0.3, rx: s * 0.62 } });
  b.balken([0, 1.66, 0], [0, 1.08, 0], 0.012, 0.012, { feld: F.seil });
  b.ring([[0, 0.94], [0.08, 0.94], [0.095, 1.08], [0.082, 1.08], [0.07, 0.96]], { seg: 8, uK: 4, feld: F.dauben, t: { x: 0, y: 0 }, hellP: [0.6, 0.8, 1.05, 1.2, 0.35] });
  return { kollision: [kasten(0, 0.41, 0, 0.85, 0.41, 0.85), kasten(0.72, 1.4, 0, 0.06, 0.65, 0.06), kasten(-0.72, 1.4, 0, 0.06, 0.65, 0.06)],
    anker: { kurbel: { x: 0.92, y: 1.52, z: 0 }, eimer: { x: 0, y: 1.0, z: 0 } },
    oeffnung: { mitte: { x: 0, y: 0.82, z: 0 }, radius: 0.6, radiusUnten: 0.6, innenHoehe: 0.62, wasserHoehe: 0.2, volumen: Infinity, quelle: true } };
}

export const GEFAESSE = {
  eimer: { titel: 'Holzeimer', material: 'holz', masse: 2.5, varianten: 1, bau: bauEimer },
  metalleimer: { titel: 'Metalleimer', material: 'metall', masse: 1.3, varianten: 1, bau: bauMetalleimer },
  zuber: { titel: 'Waschzuber', material: 'holz', masse: 24, varianten: 1, bau: bauZuber },
  rinne: { titel: 'Rinne / Rutsche', material: 'holz', masse: 45, varianten: 2, bau: bauRinne },
  fass: { titel: 'Fass', material: 'holz', masse: 38, varianten: 2, bau: bauFass },
  korb: { titel: 'Korb', material: 'stroh', masse: 1.2, varianten: 1, bau: bauKorb },
  sack: { titel: 'Kornsack', material: 'stoff', masse: 30, varianten: 1, bau: bauSack },
  krug: { titel: 'Tonkrug', material: 'ton', masse: 2.8, varianten: 1, bau: bauKrug },
  trog: { titel: 'Trog', material: 'holz', masse: 40, varianten: 2, bau: bauTrog },
  brunnen: { titel: 'Brunnen', material: 'stein', masse: 2500, varianten: 1, bau: bauBrunnen },
};
