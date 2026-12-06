// Höhlen (reine Logik, ohne THREE): wenige, große Höhlen aus dem Seed. Plan: docs/plaene/ERDE-FUNDAMENT.md §0 (Stollen).
// - Würfelseite in Zellen (Stufe 7, ≈ 1,2 km); je Zelle mit ~45 % Wahrscheinlichkeit eine Höhle.
// - Eingang: der steilste Hang der Zelle, hinter dem das Gelände noch deutlich ansteigt (sonst gibt es keinen Berg zum Hineingehen).
// - Gang: Kette aus Kapseln (wie gegrabene Stollen, nur größer: r 2–3,3 m, Kammern ×1,6), leicht abwärts, unter ≥ 2,5 m Fels,
//   manchmal ein Seitengang. Gleicher Seed + gleiche Zelle → gleiche Höhle (wird nicht gespeichert).
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { wuerfelZuKugel } from './planet-baum.js';
import { kugelZuWuerfel } from './boden-netz.js';

export const HOEHLE_STUFE = 7;
const ANTEIL = 0.45, FELS = 2.5;

/** Zelle der Richtung d → { f, i, j } */
export function zelleVon(dx, dy, dz) {
  const w = kugelZuWuerfel(dx, dy, dz, { f: 0, u: 0, v: 0 }), n = 1 << HOEHLE_STUFE;
  return { f: w.f, i: Math.min(n - 1, Math.floor((w.u + 1) / 2 * n)), j: Math.min(n - 1, Math.floor((w.v + 1) / 2 * n)) };
}
/** Zellen um Richtung d (ring = 1 → 3 × 3, nur auf derselben Würfelseite) */
export function zellenUm(dx, dy, dz, ring = 1) {
  const z = zelleVon(dx, dy, dz), n = 1 << HOEHLE_STUFE, raus = [];
  for (let j = z.j - ring; j <= z.j + ring; j++) for (let i = z.i - ring; i <= z.i + ring; i++) if (i >= 0 && j >= 0 && i < n && j < n) raus.push({ f: z.f, i, j });
  return raus;
}

const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; };
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** waagerechte Richtung h an der Stelle mit „oben“ up (h ⟂ up, Länge 1) */
const waagerecht = (h, up) => norm(add(h, up, -dot(h, up)));
/** h um up drehen (h ⟂ up) */
const drehe = (h, up, w) => norm(add(add(h.map((x) => x * Math.cos(w)), kreuz(up, h), Math.sin(w)), [0, 0, 0]));

/**
 * Höhle in Zelle (f, i, j) oder null. → { eingang: [x,y,z] (Boden am Eingang), blick: [x,y,z] (in die Höhle, waagerecht),
 *   kapseln: [{ a, b, r, boden }] }
 */
export function hoehleInZelle(planet, seed, f, i, j) {
  const R = planet.radius, zufall = rng(hashSeed(seed, f, i, j, 7177));
  if (zufall() > ANTEIL) return null;
  const n = 1 << HOEHLE_STUFE, s = 2 / n, u0 = -1 + i * s, v0 = -1 + j * s;
  let best = null;
  for (let t = 0; t < 60; t++) {
    const d = wuerfelZuKugel(f, u0 + zufall() * s, v0 + zufall() * s);
    const hang = pruefeHoehlenhang(planet, d);
    if (!hang) continue;
    const wert = hang.wert + zufall() * 0.2;
    if (!best || wert > best.wert) best = { ...hang, wert };
  }
  return best && baueHoehleImHang(planet, best, zufall);
}

function grundHoehe(planet, p) {
  const d = norm(p), q = planet.probe(...d, 1);
  return q.h - (q.eingriff ?? 0);
}

// Der gleiche Felstest für freie Welt und eine gezielte, begehbare Pilotroute.
export function pruefeHoehlenhang(planet, d) {
  const R = planet.radius, pr = planet.probe(...d, 1), h = pr.h - (pr.eingriff ?? 0);
  if (!Number.isFinite(h) || h < 6 || pr.wasser > h - 2) return null;
  const e1 = waagerecht(Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d), e2 = kreuz(d, e1), p0 = d.map(x => x * (R+h));
  const H = p => grundHoehe(planet,p);
  const g1=(H(add(p0,e1,3))-h)/3, g2=(H(add(p0,e2,3))-h)/3, steil=Math.hypot(g1,g2);
  if(steil<0.5 || steil>2.2)return null;
  const hoch=norm(add(e1.map(x=>x*g1),e2,g2));
  const nah=H(add(p0,hoch,8))-h, ueber=H(add(p0,hoch,30))-h;
  if(nah<3.5 || ueber<9)return null;
  return {wert:Math.min(steil,1.2)+nah/8+ueber/30,p0,d,h,hoch};
}

export function baueHoehleImHang(planet, best, zufall, { gerade = false } = {}) {
  const R = planet.radius, H = p => grundHoehe(planet,p);
  // 2) Gang in den Berg
  const r0 = 2.0 + zufall() * 1.3, boden = 0.62 * r0, kapseln = [];
  let up = best.d, hd = best.hoch;
  let A = add(add(best.p0, up, boden - 0.4), hd, -r0 * 0.5);   // Achse beginnt knapp draußen, Boden 0,4 m unter dem Eingang
  const gang = (anzahl, rFaktor, schritt0) => {
    for (let k = 0; k < anzahl; k++) {
      up = norm(A);
      const biegung = (zufall() - 0.5) * 0.8;
      hd = drehe(waagerecht(hd, up), up, gerade && k === 0 && schritt0 === 0 ? 0 : biegung);
      const lang = 5 + zufall() * 4, frueh = schritt0 + k < 1;
      const r = r0 * rFaktor * (frueh ? 1 : (zufall() < 0.12 ? 1.6 : 0.85 + zufall() * 0.3));   // ab und zu eine Kammer
      let B = add(add(A, hd, lang), up, -(frueh ? 0.08 : 0.03 + zufall() * 0.16) * lang);
      if (!frueh) {   // genug Fels über der Decke, sonst steiler hinab – fällt das Gelände zu schnell, endet der Gang
        const fehlt = r + FELS - (H(B) - (len(B) - R));
        if (fehlt > 0) B = add(B, norm(B), -fehlt);
        if ((len(A) - len(B)) / lang > 0.45) return;
      }
      kapseln.push({ a: A, b: B, r, boden });
      A = B;
    }
  };
  const anzahl = 7 + Math.floor(zufall() * 10);
  gang(anzahl, 1, 0);
  if (kapseln.length < 4) return null;
  if (kapseln.length >= 7 && zufall() < 0.5) {   // Seitengang ab der Mitte
    const m = kapseln[Math.floor(kapseln.length / 2)];
    A = m.b; up = norm(A);
    hd = drehe(waagerecht(add(m.b, m.a, -1), up), up, (zufall() < 0.5 ? -1 : 1) * (0.9 + zufall() * 0.4));
    gang(3 + Math.floor(zufall() * 4), 0.8, 2);
  }
  const blick = waagerecht(best.hoch, best.d);
  return { eingang: add(best.p0, best.d, 0), blick, kapseln };
}
