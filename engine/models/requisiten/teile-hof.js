/**
 * @modul    requisiten-hof
 * @zweck    Bauanleitungen für Hof- und Werkzeug-Requisiten im PS2-Look: Kiste, Laterne, Zaunfeld, Bank, Tisch, Hocker, Schaufel, Spitzhacke, Axt, Leiter, Holzstapel, Heuballen, Wegweiser
 * @api      HOF: { name: { titel, material, masse, varianten, bau(b, r, variante) -> { kollision, anker?, material?, masse? } } }
 * @beispiel
 *   import { HOF } from '../../engine/models/requisiten/teile-hof.js';   // meist über createRequisit('kiste')
 * @tags     requisiten, kiste, laterne, zaun, bank, tisch, hocker, schaufel, spitzhacke, axt, leiter, holzstapel, heuballen, wegweiser, ps2
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 *
 * Ursprung Mitte unten, vorne +z, Meter. Werkzeuge stehen aufrecht (Stiel = y), b.teil(k) = Brocken k.
 */
import { FELD as F } from './requisiten-textur.js';
import { kasten, kapsel } from './teile-gefaesse.js';

const TAU = Math.PI * 2;
const ton = (r, liste) => liste[Math.floor(r() * liste.length)];
const HOLZ = ['#ffffff', '#efe4d6', '#e2d8ca', '#fff2e0'];
const zit = (r, a) => (r() - 0.5) * 2 * a;

function bauKiste(b, r, v) {
  const L = 0.6, H = 0.45, D = 0.45, d = 0.025, o = { feld: F.kiste, farbe: ton(r, HOLZ) };
  if (v === 1) {   // offene Lattenkiste
    for (const [k, s] of [[0, 1], [1, -1]]) { b.teil(k); for (let i = 0; i < 3; i++) b.kasten(L, 0.1, 0.02, { ...o, hellUnten: 0.7, t: { z: s * (D / 2 - 0.01), y: 0.07 + i * 0.13 } }); }
    for (const [k, s] of [[2, 1], [3, -1]]) {
      b.teil(k); for (let i = 0; i < 3; i++) b.kasten(0.02, 0.1, D - 0.04, { ...o, t: { x: s * (L / 2 - 0.01), y: 0.07 + i * 0.13 } });
      for (const z of [-1, 1]) b.kasten(0.04, 0.36, 0.04, { ...o, feld: F.brett, t: { x: s * (L / 2 - 0.03), y: 0.18, z: z * (D / 2 - 0.03) } });
    }
    b.teil(4).kasten(L - 0.04, 0.02, D - 0.04, { ...o, hellOben: 0.45, t: { y: 0.03 } });
    return { kollision: [kasten(0, 0.18, 0, L / 2, 0.18, D / 2)], oeffnung: { mitte: { x: 0, y: 0.36, z: 0 }, laenge: L, breite: D, innenHoehe: 0.33, radius: 0.2, volumen: 80, dicht: false } };
  }
  b.teil(0).kasten(L, H, d, { ...o, t: { y: H / 2, z: D / 2 - d / 2 } });
  for (const x of [-1, 1]) b.kasten(0.05, H, 0.03, { ...o, feld: F.brett, t: { x: x * (L / 2 - 0.02), y: H / 2, z: D / 2 + 0.008 } });
  b.teil(1).kasten(L, H, d, { ...o, t: { y: H / 2, z: -D / 2 + d / 2 } });
  for (const x of [-1, 1]) b.kasten(0.05, H, 0.03, { ...o, feld: F.brett, t: { x: x * (L / 2 - 0.02), y: H / 2, z: -D / 2 - 0.008 } });
  for (const [k, s] of [[2, 1], [3, -1]]) b.teil(k).kasten(d, H, D - 2 * d, { ...o, t: { x: s * (L / 2 - d / 2), y: H / 2 } });
  b.teil(4).kasten(L + 0.02, d, D + 0.02, { ...o, t: { y: H + d / 2 } });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.kasten(0.07, 0.035, 0.07, { feld: F.eisen, t: { x: x * (L / 2 - 0.025), y: H + 0.01, z: z * (D / 2 - 0.025) } });
  b.teil(5).kasten(L - 0.04, 0.02, D - 0.04, { ...o, hell: 0.6, t: { y: 0.01 } });
  return { kollision: [kasten(0, (H + d) / 2, 0, L / 2 + 0.01, (H + d) / 2, D / 2 + 0.01)], anker: { deckel: { x: 0, y: H + d, z: 0 } } };
}

function laterne(b, x, y, k0) {
  b.teil(k0).kasten(0.13, 0.16, 0.13, { feld: F.glut, m: 0.13, hellOben: 1, t: { x, y: y + 0.11 } });
  b.teil(k0 + 1).kasten(0.18, 0.03, 0.18, { feld: F.eisen, t: { x, y: y + 0.015 } });
  for (const a of [0, 1, 2, 3]) b.balken([x + Math.cos(a * TAU / 4 + 0.785) * 0.095, y + 0.03, Math.sin(a * TAU / 4 + 0.785) * 0.095],
    [x + Math.cos(a * TAU / 4 + 0.785) * 0.095, y + 0.2, Math.sin(a * TAU / 4 + 0.785) * 0.095], 0.014, 0.014, { feld: F.eisen });
  b.teil(k0 + 2).ring([[0.125, y + 0.2], [0.125, y + 0.215], [0.02, y + 0.29], [0, y + 0.3]], { seg: 4, feld: F.eisen, t: { x, ry: Math.PI / 4 }, hellP: [0.7, 0.9, 1.15, 1.2] });
  b.bogen(0.028, 0.005, 0, TAU, { seg: 8, rs: 3, feld: F.eisen, t: { x, y: y + 0.325 } });
  return { x, y: y + 0.11, z: 0 };
}
function bauLaterne(b, r, v) {
  if (v !== 1) { const licht = laterne(b, 0, 0, 0); return { kollision: [kasten(0, 0.17, 0, 0.1, 0.17, 0.1)], anker: { licht, griff: { x: 0, y: 0.33, z: 0 } } }; }
  b.teil(3).ring([[0.07, 0], [0.06, 2.3], [0, 2.36]], { seg: 6, uK: 6, feld: F.rinde });
  b.teil(4).balken([0, 2.15, 0], [0.62, 2.15, 0], 0.06, 0.06, { feld: F.brett }).balken([0.05, 1.8, 0], [0.4, 2.13, 0], 0.04, 0.04, { feld: F.brett });
  b.balken([0.55, 2.12, 0], [0.55, 1.98, 0], 0.012, 0.012, { feld: F.eisen });
  const licht = laterne(b, 0.55, 1.66, 0);
  return { kollision: [kapsel([0, 0, 0], [0, 2.3, 0], 0.08)], anker: { licht } };
}

function bauZaun(b, r, v) {
  for (const [k, s] of [[0, -1], [1, 1]]) b.teil(k).ring([[0.065, 0], [0.06, 1.05 + zit(r, 0.04)], [0, 1.14]], { seg: 6, uK: 6, feld: F.rinde, t: { x: s * 0.95, ry: r() * 3 } });
  if (v === 1) {   // Rundholz-Zaun
    for (const [k, y] of [[2, 0.95], [3, 0.55], [3, 0.2]]) b.teil(k).ring([[0.045, -0.98], [0.045, 0.98]], { seg: 5, uK: 5, feld: F.rinde, t: { y: y + zit(r, 0.03), z: 0.07, rz: Math.PI / 2 + zit(r, 0.03) } });
    return { kollision: [kasten(0, 0.55, 0, 1, 0.55, 0.08)] };
  }
  for (const y of [0.3, 0.82]) b.teil(2).balken([-1, y, -0.03], [1, y + zit(r, 0.02), -0.03], 0.09, 0.04, { feld: F.brett, dreh: Math.PI / 2 });
  for (let i = 0; i < 9; i++) {
    const x = -0.8 + i * 0.2, h = 0.98 + zit(r, 0.05), t = { x, z: 0.02, rz: zit(r, 0.03) };
    b.teil(i < 5 ? 3 : 4).kasten(0.12, h, 0.02, { feld: F.brett, m: 1.2, quer: true, hellUnten: 0.7, t: { ...t, y: h / 2 } });
    b.kasten(0.085, 0.085, 0.02, { feld: F.brett, quer: true, t: { ...t, y: h, rz: Math.PI / 4 + t.rz } });
  }
  return { kollision: [kasten(0, 0.55, 0, 1, 0.55, 0.08)] };
}

function bauBank(b, r) {
  const o = { feld: F.kiste, farbe: ton(r, HOLZ) };
  for (const [k, s] of [[0, -1], [1, 1]]) b.teil(k).kasten(0.75, 0.06, 0.32, { ...o, t: { x: s * 0.375, y: 0.45, ry: zit(r, 0.01) } });
  for (const [k, s] of [[2, -1], [3, 1]]) {
    b.teil(k);
    for (const z of [-0.1, 0.1]) b.kasten(0.06, 0.42, 0.09, { ...o, feld: F.brett, hellUnten: 0.75, t: { x: s * 0.55, y: 0.21, z } });
    b.kasten(0.07, 0.06, 0.3, { ...o, feld: F.brett, t: { x: s * 0.55, y: 0.39 } });
  }
  b.teil(2).balken([-0.55, 0.16, 0], [0.55, 0.16, 0], 0.05, 0.05, { feld: F.brett });
  return { kollision: [kasten(0, 0.24, 0, 0.75, 0.24, 0.16)], anker: { sitz: { x: 0, y: 0.48, z: 0 } } };
}

function bauTisch(b, r) {
  const o = { feld: F.kiste, farbe: ton(r, HOLZ) };
  for (let i = 0; i < 3; i++) b.teil(i).kasten(1.4, 0.05, 0.255, { ...o, m: 1.4, t: { y: 0.75, z: (i - 1) * 0.262, rx: zit(r, 0.01) } });
  for (const [k, s] of [[3, -1], [4, 1]]) {
    b.teil(k);
    for (const z of [-1, 1]) b.balken([s * 0.6, 0, z * 0.34], [s * 0.55, 0.73, z * 0.3], 0.07, 0.07, { feld: F.brett, hellUnten: 0.7 });
    b.kasten(0.06, 0.05, 0.75, { ...o, feld: F.brett, t: { x: s * 0.55, y: 0.7 } });
  }
  b.teil(5).balken([-0.58, 0.16, 0], [0.58, 0.16, 0], 0.06, 0.05, { feld: F.brett });
  for (const z of [-1, 1]) b.balken([-0.58, 0.16, z * 0.32], [0.58, 0.16, z * 0.32], 0.04, 0.04, { feld: F.brett });
  return { kollision: [kasten(0, 0.39, 0, 0.7, 0.39, 0.4)], anker: { platte: { x: 0, y: 0.775, z: 0 } } };
}

function bauHocker(b, r) {
  const farbe = ton(r, HOLZ);
  b.teil(0).ring([[0, 0.43], [0.17, 0.43], [0.17, 0.47]], { seg: 10, feld: F.brett, farbe, hellP: [0.5, 0.6, 1.1] });
  b.ring([[0.17, 0.47], [0, 0.475]], { seg: 10, planar: true, feld: F.hirnholz, farbe, hell: 1.1 });
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + 0.4;
    b.teil(i + 1).balken([Math.cos(a) * 0.21, 0, Math.sin(a) * 0.21], [Math.cos(a) * 0.1, 0.44, Math.sin(a) * 0.1], 0.04, 0.04, { feld: F.stiel, hellUnten: 0.7 });
  }
  return { kollision: [kasten(0, 0.24, 0, 0.2, 0.24, 0.2)], anker: { sitz: { x: 0, y: 0.475, z: 0 } } };
}

function bauSchaufel(b) {
  b.teil(0).kasten(0.24, 0.3, 0.006, { feld: F.blech, m: 0.3, t: { y: 0.17, rx: 0.12 } });
  b.ring([[0.03, 0.3], [0.021, 0.44]], { seg: 6, feld: F.eisen });
  b.teil(1).ring([[0.018, 0.42], [0.018, 0.78]], { seg: 6, feld: F.stiel, vB: [0.25, 0.6] });
  b.teil(2).ring([[0.018, 0.78], [0.017, 1.1]], { seg: 6, feld: F.stiel, vB: [0.6, 1] });
  b.bogen(0.065, 0.011, 0, Math.PI, { seg: 6, feld: F.stiel, t: { y: 1.1 } }).balken([-0.07, 1.1, 0], [0.07, 1.1, 0], 0.024, 0.024, { feld: F.stiel, vB: [0, 0.2] });
  return { kollision: [kapsel([0, 0.05, 0], [0, 1.15, 0], 0.12)], anker: { griff: { x: 0, y: 1.14, z: 0 } } };
}

function bauSpitzhacke(b) {
  b.teil(0).ring([[0.02, 0], [0.021, 0.45]], { seg: 6, feld: F.stiel, vB: [0, 0.55] });
  b.teil(1).ring([[0.021, 0.45], [0.023, 0.95]], { seg: 6, feld: F.stiel, vB: [0.55, 1] });
  b.teil(2).ring([[0.032, 0.84], [0.032, 0.94]], { seg: 6, feld: F.eisen });
  b.ring([[0.026, 0], [0.004, 0.3]], { seg: 4, feld: F.eisen, t: { y: 0.89, rz: -Math.PI / 2 + 0.18 }, hellP: [1, 1.3] });
  b.ring([[0.026, 0], [0.03, 0.24], [0, 0.245]], { seg: 4, feld: F.eisen, t: { y: 0.89, rz: Math.PI / 2 - 0.18, sz: 0.6 }, hellP: [1, 1.3, 1.3] });
  return { kollision: [kapsel([0, 0, 0], [0, 0.92, 0], 0.05), kapsel([-0.3, 0.86, 0], [0.3, 0.86, 0], 0.04)], anker: { griff: { x: 0, y: 0.1, z: 0 } } };
}

function bauAxt(b) {
  b.teil(0).ring([[0.017, 0], [0.019, 0.38]], { seg: 6, feld: F.stiel, vB: [0, 0.55] });
  b.teil(1).ring([[0.019, 0.38], [0.017, 0.72]], { seg: 6, feld: F.stiel, vB: [0.55, 1] });
  b.teil(2).kasten(0.07, 0.065, 0.04, { feld: F.eisen, t: { x: 0.015, y: 0.66 } });
  b.kasten(0.09, 0.08, 0.022, { feld: F.eisen, t: { x: 0.09, y: 0.655 } });
  b.kasten(0.025, 0.15, 0.012, { feld: F.eisen, hell: 1.45, t: { x: 0.145, y: 0.65 } });
  return { kollision: [kapsel([0, 0, 0], [0, 0.72, 0], 0.04), kasten(0.08, 0.65, 0, 0.08, 0.08, 0.02)], anker: { griff: { x: 0, y: 0.1, z: 0 } } };
}

function bauLeiter(b, r, v) {
  const o = { feld: F.stiel, vB: [0.25, 1] };
  if (v === 1) {   // Anlegeleiter 2.6 m
    for (const [k, s] of [[0, -1], [1, 1]]) b.teil(k).balken([s * 0.22, 0, 0], [s * 0.18, 2.6, 0], 0.045, 0.065, { feld: F.brett });
    for (let i = 0; i < 9; i++) { const y = 0.25 + i * 0.28, w = 0.22 - 0.04 * y / 2.6; b.teil(i < 5 ? 2 : 3).ring([[0.016, -w], [0.016, w]], { seg: 5, ...o, t: { y, rz: Math.PI / 2 } }); }
    return { kollision: [kasten(0, 1.3, 0, 0.24, 1.3, 0.05)] };
  }
  for (const s of [-1, 1]) b.teil(0).balken([s * 0.25, 0, 0.34], [s * 0.19, 1.6, 0.02], 0.045, 0.06, { feld: F.brett });
  for (let i = 0; i < 5; i++) { const f = (i + 1) / 6, w = 0.25 - 0.06 * f; b.teil(1).ring([[0.016, -w], [0.016, w]], { seg: 5, ...o, t: { y: 1.6 * f, z: 0.34 - 0.32 * f, rz: Math.PI / 2 } }); }
  for (const s of [-1, 1]) b.teil(2).balken([s * 0.25, 0, -0.34], [s * 0.19, 1.6, -0.02], 0.04, 0.05, { feld: F.brett });
  b.balken([-0.24, 0.5, -0.24], [0.24, 0.5, -0.24], 0.03, 0.03, { feld: F.brett });
  b.teil(3).kasten(0.46, 0.04, 0.12, { feld: F.kiste, t: { y: 1.62 } });
  return { kollision: [kasten(0, 0.8, 0, 0.27, 0.8, 0.36)] };
}

function scheit(b, r, x, y, z, rad, len) {
  const t = { x: x + zit(r, 0.04), y, z, rz: -Math.PI / 2, rx: zit(r, 0.06) };
  b.ring([[rad, -len / 2], [rad, len / 2]], { seg: 6, uK: 6, feld: F.rinde, t });
  b.ring([[0, -len / 2], [rad, -len / 2]], { seg: 6, planar: true, feld: F.hirnholz, t });
  b.ring([[rad, len / 2], [0, len / 2]], { seg: 6, planar: true, feld: F.hirnholz, t });
}
function bauHolzstapel(b, r) {
  const reihen = [4, 3, 2];
  let y = 0;
  reihen.forEach((n, j) => {
    const rad = 0.09;
    y = j === 0 ? rad : y + rad * 1.72;
    for (let i = 0; i < n; i++) {
      b.teil(j === 0 ? (i < 2 ? 0 : 1) : j + 1);
      scheit(b, r, 0, y, (i - (n - 1) / 2) * rad * 2.05, rad * (0.88 + r() * 0.2), 1 + zit(r, 0.06));
    }
  });
  return { kollision: [kasten(0, 0.25, 0, 0.53, 0.25, 0.4)] };
}

function bauHeuballen(b, r, v) {
  if (v === 1) {   // Rundballen
    for (let k = 0; k < 3; k++) {
      const z0 = -0.6 + k * 0.4, t = { y: 0.6, rx: Math.PI / 2 };
      b.teil(k).ring([[0.6, z0], [0.6, z0 + 0.4]], { seg: 12, uK: 4, feld: F.stroh, t, beule: 0.025 });
      if (k === 0) b.ring([[0, z0], [0.6, z0]], { seg: 12, planar: true, feld: F.hirnholz, farbe: '#ffe890', t });
      if (k === 2) b.ring([[0.6, z0 + 0.4], [0, z0 + 0.4]], { seg: 12, planar: true, feld: F.hirnholz, farbe: '#ffe890', t });
    }
    return { kollision: [kapsel([0, 0.6, -0.6], [0, 0.6, 0.6], 0.6)] };
  }
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * 0.3, h = 0.45 + zit(r, 0.02), d = 0.5 + zit(r, 0.02);
    b.teil(k).kasten(0.3, h, d, { feld: F.stroh, m: 0.5, hellUnten: 0.75, t: { x, y: h / 2, rx: zit(r, 0.015) } });
    if (k !== 1) b.kasten(0.025, h + 0.012, d + 0.012, { feld: F.seil, m: 0.2, t: { x: x * 0.6, y: h / 2 } });
    b.kasten(0.12, 0.012, 0.03, { feld: F.stroh, t: { x: x + zit(r, 0.1), y: h + 0.005, z: zit(r, 0.2), ry: r() * 3, rz: zit(r, 0.4) } });
  }
  return { kollision: [kasten(0, 0.23, 0, 0.45, 0.23, 0.26)] };
}

function bauWegweiser(b, r) {
  b.teil(0).ring([[0.065, 0], [0.06, 1.1]], { seg: 6, uK: 6, feld: F.rinde, vB: [0, 0.5] });
  b.teil(1).ring([[0.06, 1.1], [0.055, 2.0], [0, 2.07]], { seg: 6, uK: 6, feld: F.rinde, vB: [0.5, 1] });
  for (let i = 0; i < 3; i++) {
    const y = 1.85 - i * 0.22, ry = (r() - 0.5) * 1.2 + (i === 1 ? Math.PI : 0), c = Math.cos(ry), s = Math.sin(ry);
    const at = (x) => ({ x: x * c, z: -x * s });
    b.teil(2 + i).kasten(0.55, 0.13, 0.025, { feld: F.schrift, m: 0.55, t: { ...at(0.33), y, ry } });
    b.kasten(0.092, 0.092, 0.025, { feld: F.brett, t: { ...at(0.605), y, ry, rz: Math.PI / 4 } });
  }
  return { kollision: [kapsel([0, 0, 0], [0, 2.05, 0], 0.08)] };
}

export const HOF = {
  kiste: { titel: 'Kiste', material: 'holz', masse: 14, varianten: 2, bau: bauKiste },
  laterne: { titel: 'Laterne', material: 'metall', masse: 1.6, varianten: 2, bau: bauLaterne },
  zaun: { titel: 'Zaunfeld', material: 'holz', masse: 22, varianten: 2, bau: bauZaun },
  bank: { titel: 'Bank', material: 'holz', masse: 18, varianten: 1, bau: bauBank },
  tisch: { titel: 'Tisch', material: 'holz', masse: 32, varianten: 1, bau: bauTisch },
  hocker: { titel: 'Hocker', material: 'holz', masse: 3.5, varianten: 1, bau: bauHocker },
  schaufel: { titel: 'Schaufel', material: 'metall', masse: 2.1, varianten: 1, bau: bauSchaufel },
  spitzhacke: { titel: 'Spitzhacke', material: 'metall', masse: 3, varianten: 1, bau: bauSpitzhacke },
  axt: { titel: 'Axt', material: 'metall', masse: 1.8, varianten: 1, bau: bauAxt },
  leiter: { titel: 'Leiter', material: 'holz', masse: 9, varianten: 2, bau: bauLeiter },
  holzstapel: { titel: 'Holzstapel', material: 'holz', masse: 110, varianten: 1, bau: bauHolzstapel },
  heuballen: { titel: 'Heuballen', material: 'stroh', masse: 22, varianten: 2, bau: bauHeuballen },
  wegweiser: { titel: 'Wegweiser', material: 'holz', masse: 14, varianten: 1, bau: bauWegweiser },
};
