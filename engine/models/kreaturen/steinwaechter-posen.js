/**
 * @modul    steinwaechter-posen
 * @zweck    Posen des Steinwächters als reine Zahlen (ohne THREE): Werte je Gelenk, Mischen, Faust-Lage per Vorwärtskinematik und Faust über dem Boden halten
 * @api      poseWerte(name, t) -> werte ; mische(a, b, k) -> werte ; hueftHoehe(w) -> m ; faustLage(w, seite) -> { x, y, z, unten } ; faustUeberBoden(w, boden, rand) -> werte ; STEHEN ; POSEN ; BEIN ; GROESSE ; REICH
 * @beispiel
 *   import { poseWerte, faustUeberBoden, faustLage } from '../../engine/models/kreaturen/steinwaechter-posen.js';
 *   const w = poseWerte('knien', 1);
 *   const f = faustLage(w, 1);                                   // rechte Faust: Mitte und Unterkante im Modellrahmen (Meter)
 *   const fest = faustUeberBoden(w, { l: 0.4, r: 0 });           // Boden unter den Fäusten (m über dem Boden an den Füßen)
 * @tags     steinwaechter, riese, pose, kinematik, boden, faust, rein
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
// Gelenkkette wie im Modell (engine/models/kreaturen/steinwaechter.js), Maße im Baumaß; × GROESSE = Meter, Füße auf y = 0, Blick +Z.
// Eulerwinkel wie THREE (Reihenfolge XYZ: v' = Rx · Ry · Rz · v). Links = −x.

/** Länge der Beine (Hüfte über dem Boden im Stehen = 5 m) und Reichweite der Faust beim Schlag (m vor dem Fuß) */
export const BEIN = 5.0;
export const GROESSE = 0.87;   // Baumaß → Meter: gebaut mit 12,6 m Gesamthöhe inkl. Gras, sichtbar 11 m
export const REICH = 4.9;      // Faust-Aufprall beim Schlag: m vor der Hüfte (Wert nach Messung im Test)

// ---- Posen: Zahlenwerte je Gelenk (Radiant, hy in m). Links = −x, rechts = +x. olz/orz = Arm nach außen.
export const STEHEN = { hy: 5, rx: 0.05, ry: 0, rz: 0, kx: 0, ky: 0, olx: 0, olz: 0.12, ulx: -0.15, orx: 0, orz: 0.12, urx: -0.15, blx: 0, brx: 0 };
const mit = (o) => ({ ...STEHEN, ...o });
export const POSEN = {
  schlaf: mit({ hy: 1.35, rx: 1.2, kx: 0.55, olx: -1.7, ulx: -0.9, orx: -1.7, urx: -0.9, blx: -1.3, brx: -1.3, olz: 0.3, orz: 0.3 }),
  ausholen: mit({ rx: -0.3, kx: -0.25, olx: -0.5, ulx: -0.5, orx: -2.4, urx: -0.5, olz: 0.2, orz: 0.1 }),
  schlag: mit({ hy: 3.9, rx: 0.85, kx: 0.3, olx: -0.8, ulx: -0.3, orx: -1.28, urx: -0.1, blx: -0.68, brx: 0.68 }),
  knien: mit({ hy: 0.85, rx: 0.55, kx: 0.35, olx: -1.1, ulx: -0.6, orx: -1.1, urx: -0.6, blx: -1.4, brx: 1.4 }),
  grab: mit({ hy: 3.3, rx: 0.9, kx: 0.4, olx: -0.35, ulx: -0.1, orx: -0.35, urx: -0.1, blx: -0.85, brx: 0.85 }),
  hoch: mit({ hy: 4.6, rx: -0.3, kx: -0.2, olx: -2.4, ulx: -0.6, orx: -2.4, urx: -0.6, blx: -0.4, brx: 0.4 }),
  wurf: mit({ hy: 4.6, rx: 0.5, kx: 0.2, olx: -1.2, ulx: -0.2, orx: -1.2, urx: -0.2, blx: -0.4, brx: 0.4 }),
  stampf: mit({ hy: 4.6, rx: -0.15, olx: 0.3, orx: -0.3, blx: 0.1, brx: -0.9 }),
};
const glatt = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
/** Mischt zwei Posenwerte (k 0…1) → neue Werte */
export function mische(a, b, k) { const o = {}; for (const n in STEHEN) o[n] = a[n] + (b[n] - a[n]) * k; return o; }
/** Werte einer benannten Pose; t je nach Pose (siehe Modell-@beispiel) */
export function poseWerte(name, t = 0) {
  switch (name) {
    case 'stehen': return { ...STEHEN };
    case 'schlaf': return { ...POSEN.schlaf };
    case 'gehen': {
      const s = Math.sin(t), o = { ...STEHEN };
      o.blx = 0.45 * s; o.brx = -0.45 * s; o.hy = BEIN * Math.cos(0.45 * Math.abs(s)) + 0.02;
      o.olx = -0.3 * s; o.orx = 0.3 * s; o.ry = 0.12 * s; o.rz = 0.03 * Math.cos(t); o.rx = 0.1; o.ky = -0.1 * s;
      return o;
    }
    case 'ausholen': return mische(STEHEN, POSEN.ausholen, glatt(t));
    case 'schlag': return mische(POSEN.ausholen, POSEN.schlag, Math.min(1, Math.max(0, t)) ** 2);
    case 'knien': return mische(POSEN.schlag, POSEN.knien, glatt(t));
    case 'aufstehen': return mische(POSEN.knien, STEHEN, glatt(t));
    case 'stampfen': return t < 0.6 ? mische(STEHEN, POSEN.stampf, glatt(t / 0.6)) : mische(POSEN.stampf, STEHEN, glatt((t - 0.6) / 0.4));
    case 'werfen':
      if (t < 0.45) return mische(STEHEN, POSEN.grab, glatt(t / 0.45));
      if (t < 0.75) return mische(POSEN.grab, POSEN.hoch, glatt((t - 0.45) / 0.3));
      return mische(POSEN.hoch, POSEN.wurf, glatt((t - 0.75) / 0.25));
    default: return { ...STEHEN };
  }
}

// ---- Gelenkkette (Baumaß, wie im Modell gebaut)
/** Hüfthöhe: Füße nie unter den Boden (Beine 5 m, gerade) */
export function hueftHoehe(w) { return Math.max(w.hy, BEIN * Math.cos(w.blx), BEIN * Math.cos(w.brx)); }
export const KETTE = { rumpfY: 0.4, schulterX: 2.4, schulterY: 3.4, ellbogenY: -2.8, faust: [0, -3.5, 0.2] };
// Hüllkasten der Faust im Unterarm-Rahmen (Faustblock 1,7×1,5×1,8 bei y −3,3, um 0,15 gedreht, Knöchel bis −4,1, Daumen bis z 1,25, + Rauheit)
const ECKEN = [];
for (const x of [-1.05, 1.05]) for (const y of [-4.18, -2.45]) for (const z of [-1.1, 1.25]) ECKEN.push([x, y, z]);

const v = [0, 0, 0];
function dreheX(a) { const c = Math.cos(a), s = Math.sin(a), y = v[1] * c - v[2] * s; v[2] = v[1] * s + v[2] * c; v[1] = y; }
function dreheY(a) { const c = Math.cos(a), s = Math.sin(a), x = v[0] * c + v[2] * s; v[2] = -v[0] * s + v[2] * c; v[0] = x; }
function dreheZ(a) { const c = Math.cos(a), s = Math.sin(a), x = v[0] * c - v[1] * s; v[1] = v[0] * s + v[1] * c; v[0] = x; }
/** Punkt p im Unterarm-Rahmen der Seite (−1 links, +1 rechts) → Modellrahmen (Baumaß), Ergebnis in v */
function kette(w, seite, p) {
  const links = seite < 0;
  v[0] = p[0]; v[1] = p[1]; v[2] = p[2];
  dreheX(links ? w.ulx : w.urx); v[1] += KETTE.ellbogenY;                                     // Unterarm → Oberarm
  dreheZ(links ? -w.olz : w.orz); dreheX(links ? w.olx : w.orx);                                // Oberarm (Rx · Rz)
  v[0] += seite * KETTE.schulterX; v[1] += KETTE.schulterY;                                    // → Rumpf
  dreheZ(w.rz); dreheY(w.ry); dreheX(w.rx); v[1] += KETTE.rumpfY + hueftHoehe(w);              // Rumpf (Rx · Ry · Rz) → Hüfte → Modell
}

/** Faust der Seite (−1 links, +1 rechts): Mitte (x, y, z) und tiefster Punkt (unten) im Modellrahmen in METERN (Füße auf 0). */
export function faustLage(w, seite) {
  let unten = Infinity;
  for (const e of ECKEN) { kette(w, seite, e); if (v[1] < unten) unten = v[1]; }
  kette(w, seite, KETTE.faust);
  return { x: v[0] * GROESSE, y: v[1] * GROESSE, z: v[2] * GROESSE, unten: unten * GROESSE };
}
function unterkante(w, seite) {
  let unten = Infinity;
  for (const e of ECKEN) { kette(w, seite, e); if (v[1] < unten) unten = v[1]; }
  return unten * GROESSE;
}

const ELLE = 1.2, SCHULTER = 0.5;   // höchstens so weit (rad) beugt er Ellbogen und hebt den Arm, um über dem Boden zu bleiben
/**
 * Hält beide Fäuste über dem Boden: boden = { l, r } = Bodenhöhe unter der linken/rechten Faust in m relativ zum Boden an den
 * Füßen (flach = 0). Steckt eine Faust tiefer als rand (m) im Boden, beugt er Ellbogen und Schulter gerade so weit, dass sie
 * aufliegt. Gibt w selbst zurück, wenn nichts zu tun ist, sonst eine Kopie.
 */
export function faustUeberBoden(w, boden = null, rand = 0) {
  let aus = w;
  for (const seite of [-1, 1]) {
    const soll = (seite < 0 ? boden?.l : boden?.r) ?? 0;
    if (unterkante(aus, seite) >= soll - rand) continue;
    const u = seite < 0 ? 'ulx' : 'urx', o = seite < 0 ? 'olx' : 'orx', u0 = aus[u], o0 = aus[o];
    if (aus === w) aus = { ...w };
    const probe = (k) => { aus[u] = u0 - k * ELLE; aus[o] = o0 - k * SCHULTER; return unterkante(aus, seite); };
    if (probe(1) < soll - rand) continue;   // steiler Hang: mehr geht nicht, ganz gebeugt lassen
    let lo = 0, hi = 1;                    // lo: steckt im Boden, hi: liegt auf
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (probe(m) >= soll - rand) hi = m; else lo = m; }
    probe(hi);
  }
  return aus;
}
