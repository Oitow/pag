/**
 * @modul    strahl
 * @zweck    Wasser-/Sandstrahl aus Partikeln mit Volumen (fester Pool): fliegt ballistisch, trifft Gefäßöffnungen, gleitet Flächen/Rinnen hinab, landet am Boden
 * @api      createStrahl({max,seed,spritzer}) -> {ausstoss(pos,vel,liter,art),schritt(dt,welt),partikel,aktive,unterwegsLiter(art),leeren(),dispose()}
 * @beispiel
 *   import { createStrahl } from '../../engine/physik/strahl.js';
 *   const strahl = createStrahl({ max: 600, seed: 7 });
 *   strahl.ausstoss({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1.2 }, 0.04, 'wasser');
 *   strahl.schritt(1 / 60, { bodenHoehe: () => 0, flaechen: [], gefaesse: [], landen: p => {} });
 * @tags     physik, wasser, sand, partikel, strahl, rutsche, giessen
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * welt = { bodenHoehe(x,z), flaechen:[{normale,punkt,reibung,grenzen(x,y,z),rinne?:{a,b,kraft}}],
 *          gefaesse:[{x,y,z,r,nimm(liter,art)->angenommen}], landen({x,y,z,vx,vy,vz,liter,art}) }.
 * Ist der Pool voll, wandert das Volumen in das jüngste Partikel – es geht nie Wasser verloren.
 * Was ein Gefäß nicht annimmt, fliegt weiter. Spritzer (art 'spritzer') tragen kein Volumen und sind nur Optik.
 * Partikel 0..aktive-1 sind lebendig (dicht gepackt, gut zum Zeichnen). zustand: 0 = fliegt, ≥1 = gleitet auf Fläche zustand−1.
 */
import { clamp, numOr } from '../core/math.js';
import { rng } from '../core/rng.js';

const G = 9.81;
export const STRAHL_ARTEN = ['wasser', 'sand', 'spritzer'];

export function createStrahl(opts = {}) {
  const max = Math.max(8, Math.floor(numOr(opts.max, 600)));
  const zufall = rng(numOr(opts.seed, 1));
  const mitSpritzern = opts.spritzer !== false;
  const f = () => new Float32Array(max);
  const p = {
    x: f(), y: f(), z: f(), vx: f(), vy: f(), vz: f(), alter: f(),
    liter: new Float64Array(max), art: new Uint8Array(max), zustand: new Uint8Array(max),
  };
  let aktive = 0;

  function neu(x, y, z, vx, vy, vz, liter, art) {
    if (aktive >= max) return -1;
    const i = aktive++;
    p.x[i] = x; p.y[i] = y; p.z[i] = z; p.vx[i] = vx; p.vy[i] = vy; p.vz[i] = vz;
    p.liter[i] = liter; p.art[i] = art; p.zustand[i] = 0; p.alter[i] = 0;
    return i;
  }
  function weg(i) {
    const l = --aktive;
    if (i === l) return;
    for (const k in p) p[k][i] = p[k][l];
  }

  /** Stößt `liter` aus; je nach Menge 1–4 Partikel mit leichter Streuung. Rückgabe: Anzahl neuer Partikel. */
  function ausstoss(pos, vel, liter, art = 'wasser') {
    const l = numOr(liter, 0), a = Math.max(0, STRAHL_ARTEN.indexOf(art));
    if (l <= 0) return 0;
    const stueck = clamp(Math.ceil(l / 0.012), 1, 4);
    let neue = 0;
    for (let s = 0; s < stueck; s++) {
      const st = 0.06, v = 1 + (zufall() - 0.5) * 0.1;
      const t = s / stueck * 0.016;   // innerhalb eines Bildes verteilen → durchgehender Strahl
      const i = neu(pos.x + vel.x * t, pos.y + vel.y * t, pos.z + vel.z * t,
        vel.x * v + (zufall() - 0.5) * st, vel.y * v + (zufall() - 0.5) * st, vel.z * v + (zufall() - 0.5) * st, l / stueck, a);
      if (i < 0) {
        // Pool voll: Volumen dem jüngsten gleichartigen Partikel geben (Erhalt vor Optik).
        let j = aktive - 1;
        while (j >= 0 && p.art[j] !== a) j--;
        if (j >= 0) p.liter[j] += l / stueck * (stueck - s);
        else if (a !== 2) for (j = aktive - 1; j >= 0; j--) if (p.art[j] === 2) { p.art[j] = a; p.liter[j] = l / stueck * (stueck - s); break; }
        break;
      }
      neue++;
    }
    return neue;
  }

  function spritzen(x, y, z, tempo) {
    if (!mitSpritzern || tempo < 1.2 || aktive > max * 0.75) return;
    const anz = tempo > 3 ? 3 : 2;
    for (let s = 0; s < anz; s++) {
      const w = zufall() * Math.PI * 2, r = 0.4 + zufall() * 0.5;
      neu(x, y + 0.01, z, Math.cos(w) * r, 0.6 + zufall() * Math.min(1.4, tempo * 0.3), Math.sin(w) * r, 0, 2);
    }
  }

  function schritt(dt, welt = {}) {
    dt = clamp(numOr(dt, 0), 0, 0.05);
    const flaechen = welt.flaechen || [], gefaesse = welt.gefaesse || [], boden = welt.bodenHoehe || (() => 0);
    for (let i = aktive - 1; i >= 0; i--) {
      const art = p.art[i];
      p.alter[i] += dt;
      if (p.alter[i] > 12) { if (art !== 2) welt.landen?.(paket(i)); weg(i); continue; }
      const ox = p.x[i], oy = p.y[i], oz = p.z[i];
      if (p.zustand[i] > 0) { if (gleiten(i, flaechen[p.zustand[i] - 1], dt)) continue; }
      else {
        p.vy[i] -= G * dt;
        p.x[i] += p.vx[i] * dt; p.y[i] += p.vy[i] * dt; p.z[i] += p.vz[i] * dt;
        if (art !== 2 && treffeGefaess(i, oy, gefaesse)) continue;
        if (art !== 2) for (let k = 0; k < flaechen.length; k++) if (andocken(i, ox, oy, oz, flaechen[k], k)) break;
      }
      const b = boden(p.x[i], p.z[i]);
      if (p.y[i] <= b) {
        p.y[i] = b;
        if (art !== 2) {
          welt.landen?.(paket(i));
          spritzen(p.x[i], b, p.z[i], art === 0 ? Math.hypot(p.vx[i], p.vy[i], p.vz[i]) : 0);
        }
        weg(i);
      }
    }
  }

  const paket = i => ({ x: p.x[i], y: p.y[i], z: p.z[i], vx: p.vx[i], vy: p.vy[i], vz: p.vz[i], liter: p.liter[i], art: STRAHL_ARTEN[p.art[i]] });

  // Fällt das Partikel von oben durch die (waagerechte) Öffnung eines Gefäßes?
  function treffeGefaess(i, altY, gefaesse) {
    for (const g of gefaesse) {
      if (!(altY >= g.y && p.y[i] < g.y)) continue;
      const dx = p.x[i] - g.x, dz = p.z[i] - g.z;
      if (dx * dx + dz * dz > g.r * g.r) continue;
      const rein = numOr(g.nimm(p.liter[i], STRAHL_ARTEN[p.art[i]]), 0);
      p.liter[i] -= Math.min(rein, p.liter[i]);
      if (p.liter[i] <= 1e-9) { weg(i); return true; }
    }
    return false;
  }

  const abstandEbene = (x, y, z, fl) => (x - fl.punkt.x) * fl.normale.x + (y - fl.punkt.y) * fl.normale.y + (z - fl.punkt.z) * fl.normale.z;

  function andocken(i, ox, oy, oz, fl, k) {
    const vor = abstandEbene(ox, oy, oz, fl), nach = abstandEbene(p.x[i], p.y[i], p.z[i], fl);
    if (!(vor >= 0 && nach < 0)) return false;
    const n = fl.normale, x = p.x[i] - n.x * nach, y = p.y[i] - n.y * nach, z = p.z[i] - n.z * nach;
    if (fl.grenzen && !fl.grenzen(x, y, z)) return false;
    p.x[i] = x; p.y[i] = y; p.z[i] = z;
    const vn = p.vx[i] * n.x + p.vy[i] * n.y + p.vz[i] * n.z;   // Aufprall schluckt den Normalanteil
    p.vx[i] -= vn * n.x; p.vy[i] -= vn * n.y; p.vz[i] -= vn * n.z;
    p.vx[i] *= 0.7; p.vy[i] *= 0.7; p.vz[i] *= 0.7;
    p.zustand[i] = k + 1;
    return true;
  }

  // Gleiten: Hangabtrieb minus Gleitreibung, Rinne zieht zur Mitte. Verlässt es die Grenzen, fliegt es weiter.
  function gleiten(i, fl, dt) {
    if (!fl) { p.zustand[i] = 0; return false; }
    const n = fl.normale, cosA = Math.abs(n.y);
    let ax = -G * (0 - n.y * n.x), ay = -G * (1 - n.y * n.y), az = -G * (0 - n.y * n.z);
    const v = Math.hypot(p.vx[i], p.vy[i], p.vz[i]);
    if (v > 1e-4) {
      const r = numOr(fl.reibung, 0.1) * G * cosA / v;
      ax -= p.vx[i] * r; ay -= p.vy[i] * r; az -= p.vz[i] * r;
    }
    if (fl.rinne) {
      const { a, b } = fl.rinne, ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, l2 = ux * ux + uy * uy + uz * uz;
      const t = ((p.x[i] - a.x) * ux + (p.y[i] - a.y) * uy + (p.z[i] - a.z) * uz) / l2;
      const qx = p.x[i] - a.x - t * ux, qy = p.y[i] - a.y - t * uy, qz = p.z[i] - a.z - t * uz;
      const kraft = numOr(fl.rinne.kraft, 60), lv = (p.vx[i] * qx + p.vy[i] * qy + p.vz[i] * qz) / (Math.hypot(qx, qy, qz) || 1);
      const ql = Math.hypot(qx, qy, qz) || 1;
      ax -= qx * kraft + qx / ql * lv * 6; ay -= qy * kraft + qy / ql * lv * 6; az -= qz * kraft + qz / ql * lv * 6;
    }
    p.vx[i] += ax * dt; p.vy[i] += ay * dt; p.vz[i] += az * dt;
    const vn = p.vx[i] * n.x + p.vy[i] * n.y + p.vz[i] * n.z;
    p.vx[i] -= vn * n.x; p.vy[i] -= vn * n.y; p.vz[i] -= vn * n.z;
    p.x[i] += p.vx[i] * dt; p.y[i] += p.vy[i] * dt; p.z[i] += p.vz[i] * dt;
    const d = abstandEbene(p.x[i], p.y[i], p.z[i], fl);
    p.x[i] -= n.x * d; p.y[i] -= n.y * d; p.z[i] -= n.z * d;
    if (fl.grenzen && !fl.grenzen(p.x[i], p.y[i], p.z[i])) p.zustand[i] = 0;   // Ende der Rutsche: abheben
    return false;
  }

  /** Summe der Liter, die gerade fliegen oder gleiten (für Bilanzen). */
  function unterwegsLiter(art) {
    let s = 0;
    for (let i = 0; i < aktive; i++) if (!art || STRAHL_ARTEN[p.art[i]] === art) s += p.liter[i];
    return s;
  }

  return {
    ausstoss, schritt, partikel: p, unterwegsLiter,
    get aktive() { return aktive; }, get max() { return max; },
    leeren() { aktive = 0; }, dispose() { aktive = 0; },
  };
}
