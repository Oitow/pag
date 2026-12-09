/**
 * @modul    fundorte
 * @zweck    Fundorte einer uralten Welt aus dem Seed: Menhire und Steinkreise auf Kuppen, Turmruinen an Pässen, Hausruinen und Riesenknochen in Ebenen, alte Straßen dazwischen – überall auf der Kugel gleich, ohne Speicher (reine Logik)
 * @api      createFundorte({seed,radius,hoehe,wasser,zelle,dichte,wegWeit}) -> {nahe(punkt,umkreis,{maxNeu})->[fundort],wege(punkt,umkreis,{maxNeu})->[{a,b,laenge}],zelle(i,j,k)->fundort|null,info,dispose()} ; tangentenRahmen(d)->[e1,e2] ; ARTEN
 * @beispiel
 *   import { createFundorte } from '../../engine/world/fundorte.js';
 *   const fo = createFundorte({ seed: 7, radius: R, hoehe: (x, y, z) => planet.oberflaeche(x, y, z, 1) });
 *   for (const f of fo.nahe(cam.toArray(), 600, { maxNeu: 2 })) zeige(f);   // { id, typ, form, d, h, dreh, groesse, seed }
 *   for (const w of fo.wege(cam.toArray(), 600)) pflaster(w.a, w.b);       // alte Straße zwischen zwei Fundorten
 * @tags     welt, fundort, ruine, menhir, steinkreis, knochen, strasse, landmarke, erkunden, seed, uralt
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * Zellen: Würfel (zelle m) im Raum; ein Fundort je Zelle höchstens, nur wenn ihr Kandidat (auf die Kugel gezogen) in der Zelle liegt
 *   → ohne Pole/Nähte, jede Stelle der Kugel gleich dicht. id = "i,j,k" (stabil, für Spielstand/Entdeckt-Liste).
 * Gelände: hoehe(dx,dy,dz) → m über radius (Einheitsrichtung), wasser?(dx,dy,dz) → true = kein Fundort. Vom höchsten von 3×3 Proben
 *   der Zelle klettert er bis 200 m bergauf; Form: 'kuppe' (höchster Punkt ringsum), 'sattel' (Pass), 'ebene', 'hang'. Zu steil (> ~35°)
 *   → die nächste flachere Probe der Zelle (Absatz im Gebirge); nirgends Platz oder nass → leer.
 * Art je Form gewürfelt (ARTEN). Die Zelle merkt sich ihr Ergebnis (Cache); maxNeu begrenzt neue Zellen je Aufruf (Bildbudget).
 * Gelände-Eingriffe (Gruben) sollen Fundorte nicht verschieben: hoehe ohne Eingriffe übergeben (unberührter Planet).
 */
import { rng, hashSeed } from '../core/rng.js';

/** Art-Gewichte je Geländeform (Rest bis 1 = kein Fundort). */
export const ARTEN = {
  kuppe: [['menhir', 0.3], ['steinkreis', 0.3], ['turmruine', 0.4]],
  sattel: [['turmruine', 0.7], ['menhir', 0.3]],
  ebene: [['hausruine', 0.45], ['riesenknochen', 0.2], ['steinkreis', 0.15], ['menhir', 0.1]],
  hang: [['hausruine', 0.2], ['menhir', 0.15], ['riesenknochen', 0.12]],   // Rest leer: Hänge dünner
};
const KULTUR = new Set(['menhir', 'steinkreis', 'turmruine', 'hausruine']);   // durch alte Straßen verbunden
const RING = 8, A = 35, KLETTER = 25, KLETTER_MAX = 8, GITTER = 3;

/** Tangentenrahmen [e1, e2] an der Einheitsrichtung d; `dreh` eines Fundorts ist der Winkel w in cos(w)·e1 + sin(w)·e2. */
export function tangentenRahmen(d) {
  const a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let e1 = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]];
  const l = Math.hypot(...e1); e1 = e1.map((v) => v / l);
  const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
  return [e1, e2];
}

export function createFundorte({ seed = 1, radius = 100_000, hoehe, wasser = null, zelle = 450, dichte = 0.6, wegWeit = 1100 } = {}) {
  if (typeof hoehe !== 'function') throw new Error('createFundorte: hoehe(dx,dy,dz) fehlt');
  const R = radius, cache = new Map();
  let neuGesamt = 0;
  const h = (d) => hoehe(d[0], d[1], d[2]);

  // Tangentenrahmen an d: e1, e2 ⟂ d
  const rahmen = tangentenRahmen;
  // Punkt m Meter in Richtung (cos w, sin w) im Tangentenrahmen, zurück auf die Einheitskugel
  function schritt(d, e, w, m) {
    const c = Math.cos(w) * m / R, s = Math.sin(w) * m / R;
    const p = [d[0] + e[0][0] * c + e[1][0] * s, d[1] + e[0][1] * c + e[1][1] * s, d[2] + e[0][2] * c + e[1][2] * s];
    const l = Math.hypot(...p);
    return [p[0] / l, p[1] / l, p[2] / l];
  }
  const ring = (d, e, m) => Array.from({ length: RING }, (_, k) => h(schritt(d, e, (k / RING) * 2 * Math.PI, m)));

  function form(d) {
    if (wasser?.(d[0], d[1], d[2])) return null;
    const h0 = h(d);
    if (!(h0 > 0.5)) return null;                                     // Meer, Strand
    const e = rahmen(d), r1 = ring(d, e, A), r2 = ring(d, e, A * 3);
    const steil = Math.hypot(r1[0] - r1[4], r1[2] - r1[6]) / (2 * A);
    if (steil > 0.7) return null;
    if (h0 >= Math.max(...r1) + 0.3 && h0 >= Math.max(...r2) + 2) return { form: 'kuppe', h0 };
    for (let k = 0; k < 4; k++) {                                     // Pass: in einer Achse beidseits höher, quer beidseits tiefer
      const auf = r2[k] > h0 + 3 && r2[k + 4] > h0 + 3, ab = r2[(k + 2) % 8] < h0 - 3 && r2[(k + 6) % 8] < h0 - 3;
      if (auf && ab) return { form: 'sattel', h0, achse: k };
    }
    if (steil < 0.12 && Math.max(...r1) - Math.min(...r1) < 2.5) return { form: 'ebene', h0 };
    return { form: 'hang', h0 };
  }

  // Bergauf klettern (Ringproben, 25-m-Schritte): Kuppen finden, ohne die Zelle zu verlassen
  function klettere(d, i, j, k) {
    let best = d, hb = h(d);
    for (let n = 0; n < KLETTER_MAX; n++) {
      const e = rahmen(best);
      let nb = null, hn = hb;
      for (let s = 0; s < RING; s++) {
        const q = schritt(best, e, (s / RING) * 2 * Math.PI, KLETTER), hq = h(q);
        if (hq > hn + 0.05) { hn = hq; nb = q; }
      }
      if (!nb || !inZelle(nb, i, j, k)) break;
      best = nb; hb = hn;
    }
    return best;
  }
  const zelleVon = (d) => [Math.floor(d[0] * R / zelle), Math.floor(d[1] * R / zelle), Math.floor(d[2] * R / zelle)];
  const inZelle = (d, i, j, k) => { const z = zelleVon(d); return z[0] === i && z[1] === j && z[2] === k; };

  function berechne(i, j, k) {
    const r = rng(hashSeed('fundort', seed, i, j, k));
    if (r() > dichte) return null;
    const p = [(i + 0.15 + 0.7 * r()) * zelle, (j + 0.15 + 0.7 * r()) * zelle, (k + 0.15 + 0.7 * r()) * zelle];
    const l = Math.hypot(...p);
    let d = [p[0] / l, p[1] / l, p[2] / l];
    if (!inZelle(d, i, j, k)) return null;                            // Kugel schneidet die Zelle hier nicht
    const wurf = r(), dreh = r() * 2 * Math.PI, groesse = 0.8 + r() * 0.5, s = Math.floor(r() * 2 ** 31);
    // Kuppen suchen: höchste von 3×3 Proben (Tangentenraster um d), dann bergauf
    const e = rahmen(d);
    let start = d, hs = h(d);
    const proben = [];
    for (let a = 0; a < GITTER; a++) for (let b = 0; b < GITTER; b++) {
      const u = (a - 1) * zelle / GITTER, v = (b - 1) * zelle / GITTER;
      const q = schritt(schritt(d, e, 0, u), e, Math.PI / 2, v);
      if (!inZelle(q, i, j, k)) continue;
      const hq = h(q);
      proben.push(q);
      if (hq > hs) { hs = hq; start = q; }
    }
    const kl = klettere(start, i, j, k), fk = form(kl);
    let f = fk;
    if (fk?.form === 'kuppe') d = kl; else f = form(d);               // nur Kuppen ziehen den Fundort nach oben
    for (const q of proben) { if (f) break; f = form(q); if (f) d = q; }   // zu steil: ein Absatz anderswo in der Zelle (Gebirge)
    if (!f) return null;
    let summe = 0, typ = null;
    for (const [art, g] of ARTEN[f.form]) { summe += g; if (wurf < summe) { typ = art; break; } }
    if (!typ) return null;
    return { id: `${i},${j},${k}`, typ, form: f.form, d, h: f.h0, dreh: f.achse !== undefined ? (f.achse / RING) * 2 * Math.PI : dreh, groesse, seed: s };
  }

  function zelleHol(i, j, k) {
    const key = `${i},${j},${k}`;
    if (!cache.has(key)) { cache.set(key, berechne(i, j, k)); neuGesamt++; }
    return cache.get(key);
  }

  /** Fundorte im Umkreis (m) um punkt (Weltpunkt oder Richtung). maxNeu: höchstens so viele neue Zellen rechnen (Rest beim nächsten Aufruf). */
  function nahe(punkt, umkreis = 600, { maxNeu = Infinity, budget = { n: maxNeu } } = {}) {
    const l = Math.hypot(...punkt), d = [punkt[0] / l, punkt[1] / l, punkt[2] / l];
    const c = zelleVon(d), n = Math.ceil(umkreis / zelle), aus = [];
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let e = -n; e <= n; e++) {
      const i = c[0] + a, j = c[1] + b, k = c[2] + e, key = `${i},${j},${k}`;
      // Zelle schneidet die Kugel nicht → überspringen, ohne zu würfeln
      const mx = (i + 0.5) * zelle, my = (j + 0.5) * zelle, mz = (k + 0.5) * zelle;
      if (Math.abs(Math.hypot(mx, my, mz) - R) > zelle) continue;
      if (!cache.has(key)) { if (budget.n <= 0) continue; budget.n--; }
      const f = zelleHol(i, j, k);
      if (f && abstand(f.d, d) <= umkreis) aus.push(f);
    }
    return aus;
  }
  const abstand = (a, b) => R * Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));

  /** Alte Straßen: jeder Kultur-Fundort im Umkreis mit seinem nächsten Kultur-Nachbarn (≤ wegWeit). → [{ a, b, laenge }] (ohne Doppelte).
   *  maxNeu wie bei nahe (Nachbarzellen reichen bis wegWeit weiter – erst wenn sie gerechnet sind, steht die Straße). */
  function wege(punkt, umkreis = 600, { maxNeu = Infinity } = {}) {
    const paare = new Map(), budget = { n: maxNeu };
    for (const f of nahe(punkt, umkreis, { budget })) {
      if (!KULTUR.has(f.typ)) continue;
      let best = null, bd = wegWeit;
      for (const g of nahe(f.d, wegWeit, { budget })) {
        if (g === f || !KULTUR.has(g.typ)) continue;
        const ab = abstand(f.d, g.d);
        if (ab < bd) { bd = ab; best = g; }
      }
      if (best) { const [a, b] = f.id < best.id ? [f, best] : [best, f]; paare.set(a.id + '|' + b.id, { a, b, laenge: bd }); }
    }
    return [...paare.values()];
  }

  return {
    nahe, wege,
    zelle: zelleHol,
    get info() { return { zellen: cache.size, gerechnet: neuGesamt, orte: [...cache.values()].filter(Boolean).length }; },
    dispose() { cache.clear(); },
  };
}
