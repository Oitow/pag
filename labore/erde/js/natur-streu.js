// Streuung der Natur (reine Logik, ohne THREE, läuft im Worker oder im Hauptthread).
// Die Welt ist in Streu-Kacheln (Quadtree-Stufe mit ~80 m Kante) geteilt. Jede Kachel würfelt aus ihrem Schlüssel
// ein festes Raster von Kandidaten (4 m), fragt dort den Planeten (Höhe, Wasser, Klima, Gestein) und entscheidet, was wächst.
// Bäume und Pflanzen je Biom; Gras-Büschel dazwischen (Höhe aus den Nachbarn gemittelt, spart Abfragen).
// Gleicher Seed + gleiche Kachel → gleiche Natur (wichtig für später: Mehrspieler, Speichern, Abholzen).
// Quellen: Naturfundus (engine/models/natur/naturfundus.js) für fichte, birke, granitblock, schiefer, rohrkolben, seerose, steinpilz, Fische;
// alles andere aus engine/models/natur (natur-assets). Welche Quelle → natur.js.
import { kachelUV, kachelMitte, wuerfelZuKugel } from './planet-baum.js';
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { waldDichte, biom, BIOM } from './klima.js?v=20261211-j0';
import { GESTEIN, GESTEIN_FARBE } from './geologie.js?v=20261209-g2';
import { waehleBaum } from './wachstum.js';
import { waldmarken, waldSkala, ZIEL_HOEHE } from './waldmassstab.js';
import { kuestenBaumSkala, kuestenWaldFaktor } from './wald-kueste.js';
import { waldbodenProfil, waldbodenWurf } from './waldboden-streuung.js';
import { KLIMAZONEN, zonenBaum } from './klimazonen.js?v=20261211-k0';
import { createNoise3D } from '../../../engine/core/noise.js';
export { streuStufe } from './waldmassstab.js';

// Reihenfolge = Index im Ergebnis.
export const STREU_ARTEN = [
  // Naturfundus
  'fichte', 'birke', 'granitblock', 'schiefer', 'rohrkolben', 'seerose', 'steinpilz', 'forelle', 'barsch',
  // Engine: Bäume
  'kiefer', 'tanne', 'eiche', 'buche', 'ahorn', 'weide', 'tropenbaum', 'palme', 'akazie', 'olive', 'pinie', 'toterBaum',
  // Engine: Büsche, Boden, Wüste, Totholz, Unterwuchs
  'busch', 'beerenbusch', 'ginster', 'zwergstrauch', 'farn', 'grasbueschel', 'blume', 'pilz', 'kaktus', 'saeulenkaktus', 'agave',
  'baumstumpf', 'liegenderStamm', 'geroell', 'felsnadel', 'wedelfarn', 'busch_unterholz', 'moospolster', 'laubstreu',
  // Landschaftsgruppen (labore/naturstimmungen): Wollgras am nassen Ufer/Moor, Pilzholz im feuchten Wald, Flechten auf Fels
  'wollgras', 'pilzholz', 'flechtenbank',
  // Fundstücke (labore/gigantwelt): halb im Boden, passend zum Gestein darunter
  'erzbrocken', 'ammonit', 'quarzdruse',
  // Klimazonen (klimazonen.js, engine/models/natur/pflanze-zonen.js) – hinten anhängen, damit alte Indizes bleiben
  'heidekraut', 'riesenblatt', 'termitenhuegel', 'bambushorst', 'bromelie', 'bluetenblaetter', 'schneehaufen',
  'mammutbaum', 'urwaldriese', 'baumfarn', 'mangrove', 'kirsche', 'baobab', 'krueppelkiefer',
  'ahornHerbst', 'birkeHerbst', 'bucheHerbst', 'fichteSchnee', 'tanneSchnee', 'kieferSchnee',
];
const A = Object.fromEntries(STREU_ARTEN.map((a, i) => [a, i]));
export const STRIDE = 10; // art, px, py, pz (m, relativ zur Kachelmitte auf Meereshöhe), skala, drehung, r, g, b, tiefer (m unter dem Boden)
const RASTER = 20;        // 20×20 Kandidaten je Kachel
const GRANIT_BASIS = [0.57, 0.545, 0.51];

// Bäume: welche Art hier wächst, entscheiden die Klimaansprüche in wachstum.js (nicht feste Biom-Listen).
// Der Maßstab hängt vom örtlichen Waldbestand ab.
// Boden je Biom: [art, wahrscheinlichkeit je Kandidat, skala]
const BODEN = {
  [BIOM.EIS]: [['geroell', 0.03, 1]],
  [BIOM.TUNDRA]: [['zwergstrauch', 0.16, 1], ['moospolster', 0.14, 1], ['wollgras', 0.1, 1], ['flechtenbank', 0.04, 1], ['geroell', 0.04, 1], ['blume', 0.04, 1]],
  [BIOM.NADELWALD]: [['moospolster', 0.18, 1], ['zwergstrauch', 0.14, 1], ['farn', 0.08, 1], ['pilzholz', 0.02, 1], ['steinpilz', 0.025, 1.1], ['baumstumpf', 0.012, 1], ['liegenderStamm', 0.012, 1]],
  [BIOM.MISCHWALD]: [['farn', 0.2, 1], ['busch', 0.05, 1], ['beerenbusch', 0.03, 1], ['pilzholz', 0.02, 1], ['steinpilz', 0.02, 1.1], ['pilz', 0.02, 1], ['liegenderStamm', 0.012, 1], ['baumstumpf', 0.01, 1]],
  [BIOM.LAUBWALD]: [['laubstreu', 0.2, 1], ['farn', 0.16, 1], ['busch_unterholz', 0.07, 1], ['blume', 0.06, 1], ['pilzholz', 0.015, 1], ['pilz', 0.02, 1], ['liegenderStamm', 0.012, 1]],
  [BIOM.GRASLAND]: [['blume', 0.16, 1], ['busch', 0.025, 1], ['beerenbusch', 0.015, 1]],
  [BIOM.STEPPE]: [['ginster', 0.05, 1], ['busch', 0.015, 0.8], ['geroell', 0.03, 1], ['agave', 0.01, 1]],
  [BIOM.WUESTE]: [['kaktus', 0.012, 1], ['saeulenkaktus', 0.012, 1.3], ['agave', 0.02, 1], ['geroell', 0.04, 1]],
  [BIOM.SAVANNE]: [['busch', 0.03, 1], ['ginster', 0.02, 1], ['blume', 0.03, 1]],
  [BIOM.REGENWALD]: [['wedelfarn', 0.4, 1.2], ['busch_unterholz', 0.24, 1.3], ['farn', 0.16, 1.3], ['liegenderStamm', 0.012, 1.2], ['pilz', 0.015, 1]],
};
// Gras-Büschel je Kandidat (0…GRAS_MAX) nach Biom
const GRAS = { [BIOM.TUNDRA]: 1, [BIOM.NADELWALD]: 0.5, [BIOM.MISCHWALD]: 1.5, [BIOM.LAUBWALD]: 1, [BIOM.GRASLAND]: 4, [BIOM.STEPPE]: 2.5, [BIOM.SAVANNE]: 3.5, [BIOM.REGENWALD]: 0.5 };
const GRAS_MAX = 4;

const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const GIBT = new Set(STREU_ARTEN);
const TROPEN_ZU_RIESE = ZIEL_HOEHE.tropenbaum / ZIEL_HOEHE.urwaldriese;   // Zonen-Arten, die (noch) fehlen, nehmen ihren Ersatz (klimazonen.js ERSATZ)
const bruch = (x, k) => (x * k) % 1;   // zweite Zufallszahl aus einer schon gezogenen (keine neue Ziehung)

// K4 Waldstruktur: Lichtungen (~200 m) und Baumgruppen (~40 m) statt Einheitsdichte. Rauschen je Planeten-Seed.
const STRUKTUR = new Map();
function waldStruktur(seed) {
  let n = STRUKTUR.get(seed);
  if (!n) { n = createNoise3D(hashSeed(seed, 'waldstruktur')); STRUKTUR.set(seed, n); }
  return n;
}
/** Faktor 0…~1,3 auf die Walddichte am Weltpunkt (m): 0 in Lichtungen, Gruppen dichter, dazwischen lichter. */
export function waldGefuege(n, x, y, z) {
  const l = n(x / 210, y / 210, z / 210) + 0.35 * n(x / 70 + 9.1, y / 70, z / 70 - 4.4);
  const lichtung = glatt(0.32, 0.5, l);
  const gruppe = n(x / 38 - 7.7, y / 38 + 2.2, z / 38);
  return (1 - lichtung) * (0.5 + 0.8 * glatt(-0.45, 0.45, gruppe));
}

/** Alle Streu-Kacheln der Stufe L, deren Mitte näher als `radius` (m) am Bodenpunkt unter p liegt. */
export function streuKacheln(p, R, L, radius) {
  const lp = Math.hypot(p[0], p[1], p[2]);
  const pd = [p[0] / lp, p[1] / lp, p[2] / lp];
  const raus = [], stapel = [];
  for (let f = 0; f < 6; f++) stapel.push({ f, L: 0, ix: 0, iy: 0 });
  while (stapel.length) {
    const k = stapel.pop();
    const { d, kante } = kachelMitte(k, R);
    const w = Math.acos(Math.max(-1, Math.min(1, d[0] * pd[0] + d[1] * pd[1] + d[2] * pd[2]))) * R;
    if (w > radius + kante * 1.1) continue;
    if (k.L === L) { raus.push({ ...k, key: `${k.f}/${k.L}/${k.ix}/${k.iy}`, dist: w }); continue; }
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) stapel.push({ f: k.f, L: k.L + 1, ix: k.ix * 2 + i, iy: k.iy * 2 + j });
  }
  return raus.sort((a, b) => a.dist - b.dist);
}

/** Natur einer Streu-Kachel: { key, mitte:[x,y,z], daten: Float32Array (STRIDE je Stück), anzahl }. */
export function streueKachel(k, planet, { waldboden = false } = {}) {
  const R = planet.radius;
  const { u0, v0, s } = kachelUV(k);
  const { d: cd } = kachelMitte(k, R);
  const cx = cd[0] * R, cy = cd[1] * R, cz = cd[2] * R;
  const z = rng(hashSeed(planet.seed, k.f, k.L, k.ix, k.iy));
  const M = RASTER, n = M * M;
  // 1) Kandidaten abfragen (Rasterlage UV merken für die Gras-Büschel)
  const D = new Float64Array(n * 3), U = new Float64Array(n * 2), P = [];
  const dir = [0, 0, 0];
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const c = j * M + i;
    U[c * 2] = i + 0.15 + 0.7 * z(); U[c * 2 + 1] = j + 0.15 + 0.7 * z();
    wuerfelZuKugel(k.f, u0 + (s * U[c * 2]) / M, v0 + (s * U[c * 2 + 1]) / M, dir);
    const l = Math.hypot(dir[0], dir[1], dir[2]);
    D[c * 3] = dir[0] / l; D[c * 3 + 1] = dir[1] / l; D[c * 3 + 2] = dir[2] / l;
    const p = planet.probe(D[c * 3], D[c * 3 + 1], D[c * 3 + 2], 2);
    const zo = planet.zone ? planet.zone(D[c * 3], D[c * 3 + 1], D[c * 3 + 2], p) : null;
    P.push({ h: p.h, wasser: p.wasser, ufer: p.ufer, fluss: p.fluss, meer: p.meer, kueste: p.kueste, temp: p.temp, feuchte: p.feuchte,
      gebirge: p.gebirge, gestein: p.gestein, v: planet.flecken(D[c * 3], D[c * 3 + 1], D[c * 3 + 2]), zi: zo ? zo.i : -1, zw: zo ? zo.w : 0 });
  }
  const zelle = (s * R * Math.PI / 4) / M; // ~Abstand zweier Kandidaten (m)
  const struktur = waldStruktur(planet.seed);
  // 2) entscheiden
  const raus = [], kuestenMasken = [], bodenMasken = waldboden ? [] : null;
  const bodenProfil = waldboden ? { farn: 1, gras: 1 } : null;
  const bodenSaat = waldboden ? hashSeed(planet.seed, 'waldboden') : 0;
  function maskiereBoden(deckung) {
    const i = raus.length / STRIDE - 1;
    if (waldbodenWurf(i, bodenSaat, k.f, k.ix, k.iy) >= deckung) bodenMasken.push(i);
  }
  const ablegen = (dx, dy, dz, hh, art, skala, r, g, b, tiefer = 0) => {
    const rr = R + hh;
    raus.push(art, dx * rr - cx, dy * rr - cy, dz * rr - cz, skala, z() * Math.PI * 2, r, g, b, tiefer);
  };
  const setze = (c, art, skala, r = 1, g = 1, b = 1, tiefer = 0) => {
    const p = P[c], wasserArt = art === A.forelle || art === A.barsch || art === A.seerose;
    ablegen(D[c * 3], D[c * 3 + 1], D[c * 3 + 2], (wasserArt ? p.wasser : p.h) - tiefer, art, skala, r, g, b, tiefer);
  };
  function notiereKueste(c, p) {
    const faktor = kuestenWaldFaktor(D[c * 3] * R, D[c * 3 + 1] * R, D[c * 3 + 2] * R, p.h, p.kueste);
    const maske = Math.round(255 * (1 - faktor));
    if (maske) kuestenMasken.push(raus.length / STRIDE - 1, maske); // Datenfolge und Ernte-IDs bleiben gleich.
    return faktor;
  }
  const hAt = (i, j) => P[Math.min(M - 1, Math.max(0, j)) * M + Math.min(M - 1, Math.max(0, i))].h;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const c = j * M + i, p = P[c];
    const nassTief = p.wasser - p.h;                      // > 0: unter Wasser
    if (p.vulkan > 0.55) { if (p.lava < 0.05 && z() < 0.04 * (1 - p.vulkan)) setze(c, A.geroell, 0.6 + z()); continue; } // Vulkangipfel: kahl
    const hl = hAt(i - 1, j), hr = hAt(i + 1, j), hu = hAt(i, j - 1), ho = hAt(i, j + 1);
    const steil = Math.hypot(hr - hl, ho - hu) / (zelle * 2); // tan(Neigung)
    let amSee = false;
    for (const q of [j * M + Math.max(0, i - 1), j * M + Math.min(M - 1, i + 1), Math.max(0, j - 1) * M + i, Math.min(M - 1, j + 1) * M + i])
      if (!P[q].meer && P[q].wasser > P[q].h + 0.2) amSee = true;
    const w = z();
    const Z = p.zi >= 0 && p.zw > bruch(w, 7919.31) ? KLIMAZONEN[p.zi] : null;
    if (nassTief > 0.05) {                                // im Wasser
      if (Z?.imWasser && nassTief < Z.imWasser && w < 0.3 * (1 - nassTief / Z.imWasser)) {   // Mangroven stehen im Flachwasser
        const b = zonenBaum(Z, bruch(w, 3571.7), bruch(w, 1597.3), GIBT);
        if (b) { setze(c, A[b.art], b.h / (ZIEL_HOEHE[b.art] || 1), 1, 1, 1, 0.3); continue; }
      }
      if (p.meer) continue;
      if (!p.fluss && nassTief < 2.5 && p.temp > 4 && w < 0.18) setze(c, A.seerose, 0.8 + z() * 0.6);
      else if (nassTief > 0.6 && p.temp > 0 && w > 0.975) setze(c, z() < 0.5 ? A.forelle : A.barsch, 0.8 + z() * 0.5, 1, 1, 1, Math.min(nassTief * 0.5, 1.2));
      else if (nassTief < 0.4 && p.temp > 2 && w < 0.4) setze(c, A.rohrkolben, 0.8 + z() * 0.5);
      continue;
    }
    if (p.h < 0.8 && p.meer) continue;                    // Strand
    const bi = biom(p.temp, p.feuchte);
    // Weltkoordinaten halten Kiesbänke und Schilfgürtel über Kachelgrenzen zusammen.
    // Keine weiteren Zufallsziehungen: Instanz-Indizes für gespeicherte Ernten bleiben stabil.
    const amUfer = p.ufer > 0.35 || amSee;
    let kiesbank = false;
    if (amUfer) {
      const x = D[c * 3] * R, y = D[c * 3 + 1] * R, zz = D[c * 3 + 2] * R;
      const muster = Math.sin(x * 0.034 - y * 0.022 + zz * 0.043)
        + 0.5 * Math.sin(x * 0.057 + y * 0.047 - zz * 0.031);
      kiesbank = muster > 0.2 && steil < 0.45;
    }
    // Schilf wächst in Gruppen; dazwischen liegen flache Kiesbänke mit niedrigem Gebüsch.
    if (amUfer && p.temp > 2) {
      if (w < 0.4) {
        const halm = p.temp < 8 && z() < 0.45 ? A.wollgras : A.rohrkolben;
        const skala = 0.8 + z() * 0.6;
        setze(c, kiesbank ? A.geroell : halm, kiesbank ? skala * 0.42 : skala);
        continue;
      }
      if (w > 0.96 && p.temp > 5) {
        setze(c, kiesbank ? A.busch : A.weide, 0.8 + 0.4 * z(), 1, 1, 1, 0.2);
        if (!kiesbank) notiereKueste(c, p);
        continue;
      }
    }
    // Fels: Steilhang, Gebirge, über der Baumgrenze – sonst vereinzelte Findlinge
    const fels = Math.max(glatt(0.5, 1.1, steil), glatt(1, -4, p.temp) * 0.6, p.gebirge * 0.4);
    if (w < 0.006 + 0.1 * fels) {
      const gf = GESTEIN_FARBE[p.gestein], t = 0.9 + 0.2 * z();
      const tint = [gf[0] / GRANIT_BASIS[0] * t, gf[1] / GRANIT_BASIS[1] * t, gf[2] / GRANIT_BASIS[2] * t];
      if (p.gestein === GESTEIN.SCHIEFER) setze(c, A.schiefer, (0.25 + 1.3 * z() ** 2) * (1 + fels), t, t, t, 0.15);
      else if (fels > 0.5 && z() < 0.25) setze(c, A.felsnadel, 0.6 + 0.8 * z(), tint[0], tint[1], tint[2], 0.3);
      else setze(c, A.granitblock, (0.25 + 1.3 * z() ** 2) * (1 + fels), tint[0], tint[1], tint[2], 0.15);
      continue;
    }
    // Fundstücke nach Gestein: Ammoniten im Kalk (Meeresablagerung), Quarzdrusen im Granit, Erz in Basalt/Schiefer –
    // halb eingegraben, an felsigen Stellen häufiger
    const fundArt = [A.ammonit, A.ammonit, A.quarzdruse, A.erzbrocken, A.erzbrocken][p.gestein];
    const fundP = [0.001, 0.003, 0.003, 0.004, 0.004][p.gestein] * (1 + 3 * fels);
    if (z() < fundP) { setze(c, fundArt, 0.9 + 0.5 * z(), 1, 1, 1, fundArt === A.ammonit ? 0.1 : 0.22); continue; }
    if (fels > 0.6 && w < 0.2) { setze(c, p.temp < 10 && p.feuchte > 0.4 && z() < 0.4 ? A.flechtenbank : A.geroell, 0.8 + z() * 0.6); continue; } // Schutthalde, feucht-kühl mit Flechten
    // Bäume
    const xw = D[c * 3] * R, yw = D[c * 3 + 1] * R, zw = D[c * 3 + 2] * R;
    let wald = waldDichte(p.temp, p.feuchte, p.v);
    if (Z) wald = Math.max(wald * Z.dichte, Z.wald);
    if (wald > 0.12) wald *= 1 + (waldGefuege(struktur, xw, yw, zw) - 1) * glatt(0.12, 0.4, wald);   // nur echter Wald bekommt Lichtungen
    wald *= 1 - glatt(0.45, 0.8, steil);
    const einzeln = bi === BIOM.SAVANNE ? 0.025 : bi === BIOM.GRASLAND ? 0.006 : bi === BIOM.STEPPE ? 0.004 : 0.002;
    const w2 = z();
    const urwald = bi === BIOM.REGENWALD;   // Urwald: doppelt so dicht, mehrstöckig
    if (w2 < wald * (urwald ? 0.5 : 0.24) + einzeln * (1 - glatt(0.6, 1, steil))) {
      // Klimaansprüche nach Jahresmittel am Ort (p.temp ist schon höhenkorrigiert); Ufer zählt als feucht
      const wahl = z();
      const zb = Z ? zonenBaum(Z, wahl, bruch(wahl, 2971.3), GIBT) : null;
      const art = zb ? zb.art : waehleBaum(p.temp, Math.min(1, p.feuchte + (amSee ? 0.3 : 0)), wahl);
      if (art) {
        const g = 0.85 + 0.3 * z();
        const tot = z() < 0.015;                         // ab und zu ein toter Baum
        const wurf = z();
        const riese = urwald && !kiesbank && !tot && art === 'tropenbaum' && wurf > 0.93;   // Urwaldriese 45–70 m über dem Dach
        const skala = kiesbank || tot ? 0.75 + 0.5 * wurf
          : zb ? zb.h / (ZIEL_HOEHE[art] || 1)
          : riese ? (45 + 25 * (wurf - 0.93) / 0.07) / ZIEL_HOEHE.tropenbaum
          : urwald ? 0.55 + 0.65 * wurf : waldSkala(art, wald, p.v, wurf);
        // G2 Farbstreuung ohne neue Zufallszahl (Ernte-IDs bleiben): Bestände über p.v, Einzelbaum aus g abgeleitet –
        // zwischen oliv-gelblich (+1) und blaugrün (−1) statt Einheitsgrün.
        const ton = Math.max(-1, Math.min(1, (p.v - 0.5) * 2.2 + ((((g - 0.85) * 24.3) % 1) - 0.5) * 0.9));
        // Alter Low-Poly-Tropenbaum → Baumwerk-Urwaldriese (gleiche Höhe): Regenwald nicht mehr kantig-grau
        const tropen = art === 'tropenbaum' && !kiesbank && !tot;
        setze(c, kiesbank ? A.busch : tot ? A.toterBaum : tropen ? A.urwaldriese : A[art], tropen ? skala * TROPEN_ZU_RIESE : skala, g * (1 + 0.09 * ton), g * (1 + 0.02 * ton), g * (1 - 0.14 * ton), kiesbank ? 0.05 : 0.3);
        if (!kiesbank) {
          const faktor = notiereKueste(c, p);
          if (!tot) raus[raus.length - STRIDE + 4] *= kuestenBaumSkala(faktor, p.kueste, p.h, wurf);
        }
        continue;
      }
    }
    // Nur sichtbare Bestandsstruktur ändern; keine Zufallsziehung, neue Probe oder Änderung der Ernte-ID.
    const waldBiom = waldboden && (bi === BIOM.NADELWALD || bi === BIOM.MISCHWALD || bi === BIOM.LAUBWALD || bi === BIOM.REGENWALD);
    const profil = waldBiom && wald > 0.4 && !amUfer && steil < 0.5
      ? waldbodenProfil(D[c * 3] * R, D[c * 3 + 1] * R, D[c * 3 + 2] * R, p.feuchte, bodenSaat, bodenProfil) : null;
    // Boden: Büsche, Farne, Blumen, Pilze, Totholz …
    const im = wald > 0.4 ? bi : (bi === BIOM.MISCHWALD || bi === BIOM.LAUBWALD || bi === BIOM.NADELWALD ? BIOM.GRASLAND : bi);
    const boden = Z ? Z.unterwuchs : BODEN[im];
    if (boden) {
      let x = z();
      for (const [art, pw, sk] of boden) {
        if (x < pw) {
          setze(c, A[art], sk * (0.7 + 0.6 * z()), 1, 1, 1, 0.05);
          if (profil && (art === 'farn' || art === 'wedelfarn')) maskiereBoden(profil.farn);
          break; // Pilze, Beeren, Totholz, Moose und Blattstreu bleiben unangetastet.
        }
        x -= pw;
      }
    }
    // Gras-Büschel um den Kandidaten (Höhe aus den Nachbarn), trockener = gelber
    const gras = Math.min(GRAS_MAX, (GRAS[bi] || 0) * (Z ? Z.gras : 1) * (0.4 + 0.8 * p.feuchte) * (1 - glatt(0.5, 1, steil)));
    let gr = 1 + 0.5 * glatt(0.5, 0.15, p.feuchte), gg = 1, gb = 1 - 0.4 * glatt(0.5, 0.15, p.feuchte);
    if (Z) { gr *= Z.grasTon[0]; gg = Z.grasTon[1]; gb *= Z.grasTon[2]; }
    for (let q = 0; q < GRAS_MAX; q++) {
      if (z() >= gras - q) continue;
      const fi = i + 0.5 + (z() - 0.5), fj = j + 0.5 + (z() - 0.5);
      const i0 = Math.floor(fi - 0.5), j0 = Math.floor(fj - 0.5), tx = fi - 0.5 - i0, ty = fj - 0.5 - j0;
      const hh = (hAt(i0, j0) * (1 - tx) + hAt(i0 + 1, j0) * tx) * (1 - ty) + (hAt(i0, j0 + 1) * (1 - tx) + hAt(i0 + 1, j0 + 1) * tx) * ty;
      wuerfelZuKugel(k.f, u0 + (s * fi) / M, v0 + (s * fj) / M, dir);
      const l = Math.hypot(dir[0], dir[1], dir[2]);
      const t = 0.85 + 0.3 * z();
      ablegen(dir[0] / l, dir[1] / l, dir[2] / l, hh - 0.08, A.grasbueschel, 0.8 + 0.7 * z(), gr * t, gg * t, gb * t, 0.08);
      if (profil) maskiereBoden(profil.gras);
    }
  }
  // Die Landmarke kommt nach den bisherigen Stücken. Deren gespeicherte Indizes bleiben stabil.
  const [marke] = waldmarken(k, planet);
  let markePos = -1;
  if (marke) {
    markePos = raus.length / STRIDE;
    const [x, y, z] = marke.d;
    const h = R + marke.boden - 0.3;
    raus.push(A[marke.art], x * h - cx, y * h - cy, z * h - cz,
      marke.hoehe / ZIEL_HOEHE[marke.art], marke.dreh, 1, 1, 1, 0.3);
  }
  const anzahl = raus.length / STRIDE;
  const waldKueste = kuestenMasken.length ? new Uint8Array(anzahl) : null;
  for (let i = 0; i < kuestenMasken.length; i += 2) waldKueste[kuestenMasken[i]] = kuestenMasken[i + 1];
  const waldbodenMaske = bodenMasken?.length ? new Uint8Array(anzahl) : null;
  if (waldbodenMaske) for (const i of bodenMasken) waldbodenMaske[i] = 1;
  // Klima der Kachel für die Jahreszeiten (labore/erde/js/jahreszeit.js): [Temperatur auf Meereshöhe °C, Feuchte] im Mittel.
  let t0 = 0, fe = 0;
  for (const p of P) { t0 += p.temp + 0.0065 * Math.max(0, p.h); fe += p.feuchte; }
  const klima = [t0 / P.length, fe / P.length];
  return { key: k.key, mitte: [cx, cy, cz], daten: new Float32Array(raus), anzahl, markePos, waldKueste, waldbodenMaske, klima };
}
