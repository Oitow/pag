/**
 * @modul    bauplan
 * @zweck    Gebäude-Baupläne aus Rasterteilen (3 m) per Seed: Wände, Böden, Treppen, Stützen, Dach, Requisiten + Stützgraph
 * @api      SOCKEL ; erzeugeBauplan({ seed, art, breite, tiefe, geschosse, stil }) ; stuetzGraph(plan) ; getragen(plan, kaputt) ; einsturz(plan, kaputt) ; begehbar(plan)
 * @beispiel
 *   import { erzeugeBauplan, einsturz } from '../../engine/world/bauplan.js';
 *   const plan = erzeugeBauplan({ seed: 7, art: 'haus' });
 *   const faellt = einsturz(plan, [3, 4]);   // ids der Teile, die ohne Halt mit einstürzen
 * @tags     bau, gebaeude, bauplan, zerstoerung, logik
 * @version  1.2.0
 * @status   entwurf
 * @three    nein
 */
import { rng, hashSeed, int, pick, chance, shuffle } from '../core/rng.js';

const RASTER = 3, H = 3;
/** Höhe der Fundament-Oberkante; Wände des Erdgeschosses beginnen hier. */
export const SOCKEL = 0.5;
const ARTEN = {
  'hütte':   { b: [1, 1], t: [2, 2], g: [1, 1], stil: ['holz'], req: ['bett', 'truhe'] },
  haus:      { b: [2, 3], t: [2, 3], g: [1, 2], stil: ['holz', 'fachwerk', 'stein'], req: ['kamin', 'bett', 'truhe', 'tisch', 'laterne'] },
  taverne:   { b: [3, 4], t: [3, 3], g: [2, 2], stil: ['fachwerk', 'stein'], req: ['theke', 'kamin', 'fass', 'fass', 'tisch', 'tisch', 'bank', 'bank', 'bett'] },
  turm:      { b: [2, 2], t: [2, 2], g: [3, 4], stil: ['stein'], req: ['truhe', 'laterne', 'waffenstaender'] },
  ruine:     { b: [2, 3], t: [2, 3], g: [1, 2], stil: ['stein'], req: ['kiste', 'fass'] },
};
// Seiten: Vorderseite +z (Wegseite). dreh in 90°-Schritten, Vorderseite des Teils zeigt nach (sin w, cos w).
const SEITEN = { s: { di: 0, dj: 1, dreh: 0 }, o: { di: 1, dj: 0, dreh: 1 }, n: { di: 0, dj: -1, dreh: 2 }, w: { di: -1, dj: 0, dreh: 3 } };
// Grundfläche der Requisiten [Breite x, Tiefe z] in m (Vorderseite +z). Wandstücke stehen mit dem Rücken an einer Außenwand.
const MASS = { kamin: [1.6, 0.8], bett: [2.1, 1.1], truhe: [1.0, 0.6], theke: [2.4, 0.7], bank: [1.6, 0.45], waffenstaender: [1.0, 0.45],
  tisch: [1.4, 0.9], fass: [0.8, 0.8], kiste: [0.8, 0.8], laterne: [0.5, 0.5] };
const AN_WAND = new Set(['kamin', 'bett', 'truhe', 'theke', 'bank', 'waffenstaender']);
const RICHTUNG = [[0, 1], [1, 0], [0, -1], [-1, 0]];   // dreh → (di, dj) der Teil-Vorderseite

export function erzeugeBauplan(opts = {}) {
  const { seed = 1, art = 'haus' } = opts;
  const a = ARTEN[art];
  if (!a) throw new RangeError('Unbekannte Gebäudeart: ' + art);
  const r = rng(hashSeed('bauplan', seed, art));
  const B = Math.max(1, opts.breite ?? int(r, ...a.b)), T = Math.max(1, opts.tiefe ?? int(r, ...a.t));
  let G = Math.max(1, opts.geschosse ?? int(r, ...a.g));
  if (B * T < 2) G = 1;                                    // 1×1 hat keinen Platz für Treppe + Austritt
  const stil = opts.stil ?? pick(r, a.stil);
  const teile = [], zelle = new Map();                       // "i,j,g" → { boden|fundament id, ... }
  const cx = i => (i - (B - 1) / 2) * RASTER, cz = j => (j - (T - 1) / 2) * RASTER, cy = g => SOCKEL + g * H;
  const neu = (typ, t) => { const p = { id: teile.length, typ, dreh: 0, variante: int(r, 0, 4), ...t }; teile.push(p); return p; };
  const k = (i, j, g) => `${i},${j},${g}`;
  const drinnen = (i, j) => i >= 0 && j >= 0 && i < B && j < T;

  // Türzelle: vordere Reihe, möglichst mittig.
  const tuerI = B <= 2 ? int(r, 0, B - 1) : int(r, 1, B - 2), tuerJ = T - 1;
  const tuerVor = [tuerI, tuerJ - 1];                      // Zelle direkt hinter der Tür (falls vorhanden)

  // Treppen: je Geschoss g < G-1 eine Zelle C, Austritt N = C - Richtung(dreh) im oberen Geschoss.
  const treppen = [];
  for (let g = 0; g < G - 1; g++) {
    const loch = treppen[g - 1]?.c;                          // Loch über der vorigen Treppe
    const kand = [];
    for (let i = 0; i < B; i++) for (let j = 0; j < T; j++) for (let d = 0; d < 4; d++) {
      const [di, dj] = RICHTUNG[d], n = [i - di, j - dj];
      if (!drinnen(...n)) continue;
      if (g === 0 && ((i === tuerI && j === tuerJ) || (i === tuerVor[0] && j === tuerVor[1]))) continue;
      if (loch && ((i === loch[0] && j === loch[1]) || (n[0] === loch[0] && n[1] === loch[1]))) continue;
      const vorige = treppen[g - 1];
      if (vorige && i === vorige.n[0] && j === vorige.n[1]) continue;   // nicht auf dem Austritt darunter starten
      kand.push({ c: [i, j], n, dreh: d });
    }
    if (!kand.length) { G = g + 1; break; }
    treppen.push(pick(r, kand));
  }
  const istLoch = (i, j, g) => g > 0 && treppen[g - 1] && treppen[g - 1].c[0] === i && treppen[g - 1].c[1] === j;

  for (let g = 0; g < G; g++) {
    // Böden: Erdgeschoss = Fundament, oben = Boden (außer Treppenloch).
    for (let i = 0; i < B; i++) for (let j = 0; j < T; j++) {
      if (g === 0) zelle.set(k(i, j, 0), neu('fundament', { x: cx(i), y: 0, z: cz(j), i, j, g: 0 }).id);
      else if (!istLoch(i, j, g)) zelle.set(k(i, j, g), neu('boden', { x: cx(i), y: cy(g), z: cz(j), i, j, g }).id);
    }
    // Außenwände mit Öffnungen.
    const waende = [];
    for (let i = 0; i < B; i++) for (let j = 0; j < T; j++) for (const [seite, s] of Object.entries(SEITEN)) {
      if (drinnen(i + s.di, j + s.dj)) continue;
      const tuer = g === 0 && seite === 's' && i === tuerI && j === tuerJ;
      waende.push(neu('wand', { x: cx(i) + s.di * RASTER / 2, y: cy(g), z: cz(j) + s.dj * RASTER / 2, dreh: s.dreh,
        i, j, g, seite, oeffnung: tuer ? 'tuer' : null }));
    }
    const frei = waende.filter(w => !w.oeffnung);
    for (const w of frei) if (chance(r, 0.4)) w.oeffnung = 'fenster';
    const seitenMitFenster = new Set(frei.filter(w => w.oeffnung).map(w => w.seite));
    for (const seite of shuffle(r, ['s', 'o', 'n', 'w'])) {
      if (seitenMitFenster.size >= 2) break;
      if (seitenMitFenster.has(seite)) continue;
      const auf = frei.filter(w => w.seite === seite);
      if (auf.length) { pick(r, auf).oeffnung = 'fenster'; seitenMitFenster.add(seite); }
    }
    // Stützen an inneren Rasterecken (tragen Decke/Dach über Zellen ohne Außenwand).
    for (let i = 1; i < B; i++) for (let j = 1; j < T; j++)
      neu('stuetze', { x: cx(i) - RASTER / 2, y: cy(g), z: cz(j) - RASTER / 2, i, j, g, ecke: true });
    // Treppe dieses Geschosses.
    const tr = treppen[g];
    if (tr && g < G - 1) neu('treppe', { x: cx(tr.c[0]), y: cy(g), z: cz(tr.c[1]), dreh: tr.dreh, i: tr.c[0], j: tr.c[1], g,
      austritt: { i: tr.n[0], j: tr.n[1], g: g + 1 } });
    // Requisiten auf freien Zellen (nicht Tür, Treppe, Loch, Austritt, Zelle vor dem Treppenfuß, Zelle hinter der Tür nur klein am Rand).
    const belegt = new Set();
    if (g === 0) belegt.add(`${tuerI},${tuerJ}`);
    if (tr) { belegt.add(tr.c.join(',')); belegt.add(`${tr.c[0] + RICHTUNG[tr.dreh][0]},${tr.c[1] + RICHTUNG[tr.dreh][1]}`); }
    if (treppen[g - 1]) { belegt.add(treppen[g - 1].c.join(',')); belegt.add(treppen[g - 1].n.join(',')); }
    let zellen = shuffle(r, Array.from({ length: B * T }, (_, n) => [n % B, Math.floor(n / B)]).filter(z => !belegt.has(z.join(','))));
    const liste = g === 0 ? a.req : a.req.filter(() => chance(r, 0.35));
    for (const art2 of liste) {
      const [mb, mt] = MASS[art2] ?? [0.8, 0.8], wand = AN_WAND.has(art2), gross = Math.max(mb, mt) > 1.2;
      const seiten = ([i, j]) => RICHTUNG.map(([di, dj], d) => ({ di, dj, d })).filter(s => !drinnen(i + s.di, j + s.dj));
      const vorTuer = ([i, j]) => g === 0 && i === tuerVor[0] && j === tuerVor[1];
      const n = zellen.findIndex(z => !(gross && vorTuer(z)) && (!wand || seiten(z).length));
      if (n < 0) continue;
      const [i, j] = zellen.splice(n, 1)[0];
      const y = g === 0 ? SOCKEL : cy(g) + 0.2;
      if (wand) {
        const s = pick(r, seiten([i, j])), lat = Math.min(0.6, Math.max(0, 1.3 - mb / 2)), t = (r() * 2 - 1) * lat, ab = 1.35 - mt / 2 - 0.03;
        neu('requisit', { art: art2, x: cx(i) + s.di * ab + s.dj * t, y, z: cz(j) + s.dj * ab + s.di * t, dreh: (s.d + 2) % 4, i, j, g });
      } else if (vorTuer([i, j])) {
        neu('requisit', { art: art2, x: cx(i) + (r() < 0.5 ? -1 : 1) * 0.95, y, z: cz(j) + (r() - 0.5) * 0.8, dreh: int(r, 0, 3), i, j, g });
      } else {
        neu('requisit', { art: art2, x: cx(i) + (r() - 0.5) * 0.7, y, z: cz(j) + (r() - 0.5) * 0.7, dreh: int(r, 0, 3), i, j, g });
      }
    }
  }
  // Dach je Zelle des obersten Geschosses, First entlang der langen Seite.
  for (let i = 0; i < B; i++) for (let j = 0; j < T; j++)
    neu('dach', { x: cx(i), y: cy(G), z: cz(j), dreh: B > T ? 1 : 0, i, j, g: G, form: 'sattel' });

  const plan = { seed, art, stil, breite: B, tiefe: T, geschosse: G, sockel: SOCKEL, teile, eingang: { i: tuerI, j: tuerJ, x: cx(tuerI), z: cz(tuerJ) + RASTER / 2 } };
  plan.kaputt = [];
  if (art === 'ruine') {
    // Dach weg, oben viele Wände weg, unten wenige; Rest stürzt per Stützgraph nach.
    const weg = teile.filter(p => p.typ === 'dach' || (p.typ === 'wand' && chance(r, p.g === G - 1 ? 0.6 : 0.2))
      || (p.typ === 'boden' && chance(r, 0.3))).map(p => p.id);
    plan.kaputt = [...weg, ...einsturz(plan, weg)].sort((x, y) => x - y);
  }
  return plan;
}

/** Trag-Kanten: für jedes Teil die ids, auf denen es aufliegt (getragenVon). Fundamente liegen auf dem Boden ([]). */
export function stuetzGraph(plan) {
  const idx = new Map();
  for (const p of plan.teile) idx.set(`${p.typ}:${p.i},${p.j},${p.g}${p.typ === 'wand' ? ':' + p.seite : ''}`, p.id);
  const hol = s => idx.get(s);
  const flaeche = (i, j, g) => hol(`${g === 0 ? 'fundament' : 'boden'}:${i},${j},${g}`);
  const getragenVon = new Map();
  for (const p of plan.teile) {
    const { i, j, g } = p, t = [];
    if (p.typ === 'wand') { t.push(g === 0 ? flaeche(i, j, 0) : hol(`wand:${i},${j},${g - 1}:${p.seite}`)); if (g > 0) t.push(flaeche(i, j, g)); }
    else if (p.typ === 'boden' || p.typ === 'dach') {
      const u = g - 1;
      for (const s of Object.keys(SEITEN)) t.push(hol(`wand:${i},${j},${u}:${s}`));
      for (const [ei, ej] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) t.push(hol(`stuetze:${ei},${ej},${u}`));
    } else if (p.typ === 'stuetze') {
      for (const [zi, zj] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) t.push(flaeche(zi, zj, g));
      if (g > 0) t.push(hol(`stuetze:${i},${j},${g - 1}`));
    } else if (p.typ === 'treppe' || p.typ === 'requisit') t.push(flaeche(i, j, g));
    getragenVon.set(p.id, [...new Set(t.filter(x => x !== undefined))]);
  }
  return getragenVon;
}

/** Menge der ids, die über einen Weg aus heilen Teilen auf einem Fundament stehen. */
export function getragen(plan, kaputt = []) {
  const weg = new Set(kaputt), von = stuetzGraph(plan), traegt = new Map();
  for (const [id, liste] of von) for (const u of liste) (traegt.get(u) ?? traegt.set(u, []).get(u)).push(id);
  const ok = new Set(), stapel = plan.teile.filter(p => p.typ === 'fundament' && !weg.has(p.id)).map(p => p.id);
  for (const id of stapel) ok.add(id);
  while (stapel.length) for (const o of traegt.get(stapel.pop()) ?? []) if (!ok.has(o) && !weg.has(o)) { ok.add(o); stapel.push(o); }
  return ok;
}

/** ids der Teile, die nach dem Wegfall von `kaputt` keinen Halt mehr haben und einstürzen (ohne die kaputten selbst). */
export function einsturz(plan, kaputt = []) {
  const weg = new Set(kaputt), ok = getragen(plan, kaputt);
  return plan.teile.filter(p => !weg.has(p.id) && !ok.has(p.id)).map(p => p.id);
}

/** Begehbarkeit auf Zellebene: vom Eingang erreichbare Bodenzellen über alle Geschosse. → { erreicht, gesamt, anteil } */
export function begehbar(plan, kaputt = plan.kaputt ?? []) {
  const weg = new Set(kaputt), boden = new Set(), treppe = new Map();
  for (const p of plan.teile) {
    if (weg.has(p.id)) continue;
    if (p.typ === 'fundament' || p.typ === 'boden') boden.add(`${p.i},${p.j},${p.g}`);
    if (p.typ === 'treppe') treppe.set(`${p.i},${p.j},${p.g}`, `${p.austritt.i},${p.austritt.j},${p.austritt.g}`);
  }
  const start = `${plan.eingang.i},${plan.eingang.j},0`, gesehen = new Set(boden.has(start) ? [start] : []), stapel = [...gesehen];
  while (stapel.length) {
    const z = stapel.pop(), [i, j, g] = z.split(',').map(Number);
    const nach = RICHTUNG.map(([di, dj]) => `${i + di},${j + dj},${g}`);
    if (treppe.has(z)) nach.push(treppe.get(z));
    for (const n of nach) if (boden.has(n) && !gesehen.has(n)) { gesehen.add(n); stapel.push(n); }
  }
  return { erreicht: gesehen.size, gesamt: boden.size, anteil: boden.size ? gesehen.size / boden.size : 0 };
}
