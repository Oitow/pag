// Baut die Daten einer Planeten-Kachel (reine Logik, ohne THREE, läuft im Worker oder im Hauptthread).
// Ergebnis: Typed Arrays, Lage relativ zum Kachel-Mittelpunkt auf Meereshöhe (genau genug für Float32).
import { kachelBloecke, sichtIndex } from './kachel-sicht.js';
import { kachelUV, kachelMitte, wuerfelZuKugel } from './planet-baum.js';
import { FELDER } from './planet-hoehe.js?v=20261212-funde';
import { waldDichte, nadelAnteil, biom, BIOM } from './klima.js';
import { fernwaldTyp, waldDeckung } from './wald-lod.js';
import { eignung } from './wachstum.js';
import { kuestenBaumSkala, kuestenWaldFaktor } from './wald-kueste.js';
import { rng, hashSeed, hash2 } from '../../../engine/core/rng.js';
import { waldmarken, waldSkala, ZIEL_HOEHE } from './waldmassstab.js';
import { walderdeGewicht, wiesenFarbe } from './walderde.js?v=waldsicht1';
import { KLIMAZONEN, zonenBaum } from './klimazonen.js?v=20261211-k0';
const NF = FELDER.length, WI = FELDER.indexOf('wasser'), HI = FELDER.indexOf('h'), FI = FELDER.indexOf('fluss');

export const ZELLEN = 32; // 33×33 Punkte je Kachel

// Gras-Teppich: Grundmenge je Biom (0…1), wie die Gras-Büschel in natur-streu.js (GRAS / 4)
const GRAS_BIOM = { [BIOM.TUNDRA]: 0.35, [BIOM.NADELWALD]: 0.3, [BIOM.MISCHWALD]: 0.55, [BIOM.LAUBWALD]: 0.45, [BIOM.GRASLAND]: 1,
  [BIOM.STEPPE]: 0.75, [BIOM.WUESTE]: 0.04, [BIOM.SAVANNE]: 0.9, [BIOM.REGENWALD]: 0.4 };
const gl01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Gras am Punkt: [Menge 0…1, Trockenheit 0…1] (Shader: gras-teppich.js + Bodenfarbe). */
export function grasAm(info, flach, out) {
  if (info.wasser > info.h - 0.05 || (info.meer && info.h < 0.8) || info.lava > 0.05) { out[0] = 0; out[1] = 0; return out; }
  const T = info.temp, F = info.feuchte;
  let m = (GRAS_BIOM[biom(T, F)] || 0) * Math.min(1.15, 0.45 + 0.9 * F);
  m *= gl01(0.7, 0.9, flach);                     // steile Hänge: Fels/Geröll statt Gras
  m *= 1 - gl01(0.25, 0.55, info.vulkan);
  m *= 1 - 0.6 * gl01(0.4, 0.9, info.ufer);       // Kiesufer
  m *= 1 - gl01(0.6, 1.4, info.gebirge || 0) * gl01(900, 1800, info.h) * 0.8;   // Hochgebirge: karg
  if (info.eingriff && Math.abs(info.eingriff) > 0.05) m = 0;   // gegraben/aufgeschüttet: nackte Erde
  out[0] = Math.max(0, Math.min(1, m));
  out[1] = Math.max(0, Math.min(1, gl01(0.4, 0.1, F) * 0.85 + gl01(22, 32, T) * 0.35 + gl01(4, -2, T) * 0.4));
  return out;
}

export function baueKachel(k, planet, N = ZELLEN, walderdeAn = false, sichtBloecke = false) {
  const R = planet.radius;
  const { u0, v0, s } = kachelUV(k);
  const { d: cd, kante } = kachelMitte(k, R);
  const cx = cd[0] * R, cy = cd[1] * R, cz = cd[2] * R;
  const abstand = kante / N;
  const feinste = abstand * 1.5;

  // Gitter mit 1 Punkt Rand (für Normalen über die Kachelkante hinweg)
  const M = N + 3, G = M * M;
  const P = new Float64Array(G * 3), D = new Float64Array(G * 3), H = new Float64Array(G);
  const IF = new Float64Array(G * NF); // probe()-Felder je Punkt (für die Farbe)
  const dir = [0, 0, 0];
  let minH = Infinity, maxH = -Infinity;
  for (let j = -1; j <= N + 1; j++) for (let i = -1; i <= N + 1; i++) {
    wuerfelZuKugel(k.f, u0 + (s * i) / N, v0 + (s * j) / N, dir);
    const l = Math.hypot(dir[0], dir[1], dir[2]);
    const dx = dir[0] / l, dy = dir[1] / l, dz = dir[2] / l;
    const p = planet.probe(dx, dy, dz, feinste);
    const h = Math.max(p.h, p.wasser);  // sichtbar: Boden oder Wasserspiegel
    const r = R + h;
    const g = (j + 1) * M + (i + 1);
    for (let f = 0; f < NF; f++) IF[g * NF + f] = p[FELDER[f]];
    P[g * 3] = dx * r; P[g * 3 + 1] = dy * r; P[g * 3 + 2] = dz * r;
    D[g * 3] = dx; D[g * 3 + 1] = dy; D[g * 3 + 2] = dz;
    H[g] = h;
    if (i >= 0 && j >= 0 && i <= N && j <= N) { if (h < minH) minH = h; if (h > maxH) maxH = h; }
  }

  // Flusspegel: Spiegel des nächsten Flusses 5 Zellen weit aufs Land ausbreiten; der Shader flutet damit bei steigendem Pegel.
  const sp = new Float32Array(G).fill(-1e9), flussNass = new Uint8Array(G);
  let flussDa = false;
  for (let g = 0; g < G; g++) if (IF[g * NF + FI] && IF[g * NF + WI] > IF[g * NF + HI] + 0.02) { sp[g] = IF[g * NF + WI]; flussNass[g] = 1; flussDa = true; }
  for (let pass = 0; flussDa && pass < 5; pass++) {   // nur Kacheln mit Fluss rechnen
    const alt = sp.slice();
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) {
      const g = j * M + i;
      if (flussNass[g]) continue;
      const w = Math.max(alt[g - 1], alt[g + 1], alt[g - M], alt[g + M]);
      if (w > sp[g]) sp[g] = w;
    }
  }
  const innen = (N + 1) * (N + 1), rand = 4 * N;
  const nv = innen + rand;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Uint8Array(nv * 3), nass = new Uint8Array(nv), flut = new Uint8Array(nv);   // flut: 0 = kein Fluss in Reichweite, 1 = Flusswasser, sonst Landhöhe über Flussspiegel (40 Stufen/m) + 1
  // land: Bodenfarbe auch unter Wasserpunkten (Strand/Ufer) – der Shader nimmt sie überall, wo die Fläche nicht ganz Wasser ist.
  // So färbt das Wasser keine Hangdreiecke an der Küste mehr ein (vorher blaue Zacken den Hang hinauf).
  const land = new Uint8Array(nv * 3);
  // hohl: Gelände-Verdeckung (Ambient Occlusion) aus der Krümmung – Mulden, Täler, Hangfüße bekommen weniger Himmelslicht.
  // Rechnet nur mit dem schon vorhandenen Höhengitter (1 Punkt Rand → gleiche Werte an Kachelkanten), kostet fast nichts.
  const hohl = new Uint8Array(nv);
  const walderde = walderdeAn ? new Uint8Array(nv) : null;
  const gras = new Uint8Array(nv * 2), gw = [0, 0];   // Gras-Teppich: Menge, Trockenheit
  const jzKlima = new Float32Array(nv * 3);             // Jahreszeiten (jahreszeit.js): tMittel am Ort °C, Feuchte, sin Breite
  const farbe = [0, 0, 0], info = {};
  let v = 0;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++, v++) {
    const g = (j + 1) * M + (i + 1);
    const gl = g - 1, gr = g + 1, gu = g - M, go = g + M;
    const ux = P[gr * 3] - P[gl * 3], uy = P[gr * 3 + 1] - P[gl * 3 + 1], uz = P[gr * 3 + 2] - P[gl * 3 + 2];
    const vx = P[go * 3] - P[gu * 3], vy = P[go * 3 + 1] - P[gu * 3 + 1], vz = P[go * 3 + 2] - P[gu * 3 + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const dx = D[g * 3], dy = D[g * 3 + 1], dz = D[g * 3 + 2];
    const flach = nx * dx + ny * dy + nz * dz;
    pos[v * 3] = P[g * 3] - cx; pos[v * 3 + 1] = P[g * 3 + 1] - cy; pos[v * 3 + 2] = P[g * 3 + 2] - cz;
    nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz;
    { // Laplace der Höhe (4 Nachbarn + halb gewichtete Diagonalen) je Punktabstand: > 0 = Mulde
      const lap = (H[gl] + H[gr] + H[gu] + H[go] + 0.5 * (H[gu - 1] + H[gu + 1] + H[go - 1] + H[go + 1])) / 6 - H[g];
      const k = Math.max(0, lap / abstand);
      hohl[v] = Math.round(255 / (1 + 5 * k + 8 * k * k));
    }
    for (let f = 0; f < NF; f++) info[FELDER[f]] = IF[g * NF + f];
    // nass = Wassertiefe, 128 = Uferlinie (40 Stufen je m, ±3.2 m). Land neben Wasser bekommt eine negative Tiefe
    // zum Spiegel des Nachbarn → die Uferlinie läuft im Shader glatt quer durchs Dreieck statt im Zickzack an den Kanten.
    const istNass = info.wasser > info.h + 0.02;
    let spiegel = info.wasser;
    if (!istNass) for (const nb of [gl, gr, gu, go]) { const w = IF[nb * NF + WI]; if (w > spiegel) spiegel = w; }
    const tief = spiegel > -1e9 ? spiegel - info.h : -10;
    nass[v] = istNass ? Math.max(130, Math.min(255, Math.round(128 + tief * 40))) : Math.max(0, Math.min(126, Math.round(128 + tief * 40)));
    if (flussNass[g]) flut[v] = 1;
    else if (!istNass && sp[g] > -1e8) { // Meer/See an Mündungen nicht mitheben
      const d = Math.max(0, info.h - sp[g]); if (d < 6.2) flut[v] = Math.round(d * 40) + 1; }
    if (walderde) walderde[v] = Math.round(255 * walderdeGewicht(info, flach, dx * R, dy * R, dz * R));
    grasAm(info, flach, gw);
    jzKlima[v * 3] = info.temp; jzKlima[v * 3 + 1] = info.feuchte; jzKlima[v * 3 + 2] = dy;
    gras[v * 2] = Math.round(gw[0] * 255); gras[v * 2 + 1] = Math.round(gw[1] * 255);
    planet.farbe(dx, dy, dz, info, flach, farbe);
    wiesenFarbe(info, flach, dx * R, dy * R, dz * R, gw[0], farbe);
    col[v * 3] = Math.min(255, farbe[0] * 255); col[v * 3 + 1] = Math.min(255, farbe[1] * 255); col[v * 3 + 2] = Math.min(255, farbe[2] * 255);
    if (istNass) { // Boden am Wasserspiegel: Sand am Meer, Kies am Fluss
      const hw = info.h, ww = info.wasser;
      info.h = ww; info.wasser = -Infinity; info.ufer = Math.max(info.ufer, 0.6);
      planet.farbe(dx, dy, dz, info, 1, farbe);
      info.h = hw; info.wasser = ww;
      land[v * 3] = Math.min(255, farbe[0] * 255); land[v * 3 + 1] = Math.min(255, farbe[1] * 255); land[v * 3 + 2] = Math.min(255, farbe[2] * 255);
    } else { land[v * 3] = col[v * 3]; land[v * 3 + 1] = col[v * 3 + 1]; land[v * 3 + 2] = col[v * 3 + 2]; }
  }

  // Schürze: Randpunkte noch einmal, nach unten versetzt – verdeckt Risse zu gröberen Nachbarn.
  // An Grabstellen/über Stollen (Flecken) nur kurz: dort sind die Nachbarn gleich fein, und eine 15-m-Schürze stünde sonst
  // als grüne Wand mitten im Stollen.
  const tiefe = planet.feld?.kurzeSchuerze(k.f, k.L, k.ix, k.iy) ? abstand + 0.35 : abstand * 4 + 15;
  const umlauf = [];
  for (let i = 0; i < N; i++) umlauf.push(i);                          // unten, links → rechts
  for (let j = 0; j < N; j++) umlauf.push(j * (N + 1) + N);            // rechts, unten → oben
  for (let i = N; i > 0; i--) umlauf.push(N * (N + 1) + i);            // oben, rechts → links
  for (let j = N; j > 0; j--) umlauf.push(j * (N + 1));                // links, oben → unten
  for (let q = 0; q < rand; q++, v++) {
    const a = umlauf[q];
    const ii = a % (N + 1), jj = (a / (N + 1)) | 0;
    const g = (jj + 1) * M + (ii + 1);
    pos[v * 3] = pos[a * 3] - D[g * 3] * tiefe;
    pos[v * 3 + 1] = pos[a * 3 + 1] - D[g * 3 + 1] * tiefe;
    pos[v * 3 + 2] = pos[a * 3 + 2] - D[g * 3 + 2] * tiefe;
    for (let c = 0; c < 3; c++) { nor[v * 3 + c] = nor[a * 3 + c]; col[v * 3 + c] = col[a * 3 + c] * 0.8; land[v * 3 + c] = land[a * 3 + c] * 0.8; }
    if (walderde) walderde[v] = walderde[a];
    nass[v] = nass[a]; flut[v] = flut[a]; hohl[v] = hohl[a]; gras[v * 2] = gras[a * 2]; gras[v * 2 + 1] = gras[a * 2 + 1];
    jzKlima[v * 3] = jzKlima[a * 3]; jzKlima[v * 3 + 1] = jzKlima[a * 3 + 1]; jzKlima[v * 3 + 2] = jzKlima[a * 3 + 2];
  }

  // Das Datennetz behält seine Reihenfolge (erst Fläche, dann Schürze).
  // Nur der Renderer nutzt den nach Sichtblöcken sortierten Index.
  const grenzen = sichtBloecke ? kachelBloecke(N, pos) : null;
  const idx = sichtBloecke ? sichtIndex(N) : new Uint16Array(N * N * 6 + rand * 6);
  if (!sichtBloecke) {
    let t = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      idx[t++] = a; idx[t++] = b; idx[t++] = d;
      idx[t++] = a; idx[t++] = d; idx[t++] = c;
    }
    for (let q = 0; q < rand; q++) {
      const a = umlauf[q], b = umlauf[(q + 1) % rand];
      const sa = innen + q, sb = innen + ((q + 1) % rand);
      idx[t++] = a; idx[t++] = sa; idx[t++] = b;   // nach außen (Rand läuft gegen den Uhrzeigersinn)
      idx[t++] = b; idx[t++] = sa; idx[t++] = sb;
    }
  }

  // Gleich hier (im Worker) statt im Hauptthread: Radien des gezeichneten Netzes (boden-netz.js) und Hüllkugel (Sichtprüfung)
  const radien = new Float32Array(innen);
  for (let q = 0; q < innen; q++) radien[q] = Math.hypot(pos[q * 3] + cx, pos[q * 3 + 1] + cy, pos[q * 3 + 2] + cz);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let q = 0; q < nv * 3; q += 3) {
    const x = pos[q], y = pos[q + 1], z = pos[q + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const kx = (x0 + x1) / 2, ky = (y0 + y1) / 2, kz = (z0 + z1) / 2;
  let kr = 0;
  for (let q = 0; q < nv * 3; q += 3) kr = Math.max(kr, (pos[q] - kx) ** 2 + (pos[q + 1] - ky) ** 2 + (pos[q + 2] - kz) ** 2);
  const kugel = [kx, ky, kz, Math.sqrt(kr)];

  const baeume = fernBaeume(k, planet, N, M, P, D, IF, nor, kante, abstand, cx, cy, cz);
  const marken = kante <= 2500 ? fernMarken(k, planet, [cx, cy, cz], { H, M, N, u0, v0, s }) : null;
  return { key: k.key, L: k.L, pos, nor, col, land, nass, flut, hohl, gras, walderde, jzKlima, idx, grenzen, radien, kugel, mitte: [cx, cy, cz], minH, maxH, kante, baeume, marken };
}

// ---------- Fernwald: Bäume als Punkte (ein Eckpunkt je Baum, im Shader als Silhouette) ----------
// Auch die feineren Kacheln können über den Nahwald hinausreichen (z. B. 77-m-Kacheln bei Mittel).
// Dichte wie bei den echten Bäumen (waldDichte), grobe Zellen bündeln mehrere Bäume in einem größeren Punkt.
const FW = { temp: FELDER.indexOf('temp'), feuchte: FELDER.indexOf('feuchte'), h: FELDER.indexOf('h'), wasser: FELDER.indexOf('wasser'), vulkan: FELDER.indexOf('vulkan'), kueste: FELDER.indexOf('kueste'), gebirge: FELDER.indexOf('gebirge') };
function fernBaeume(k, planet, N, M, P, D, IF, nor, kante, abstand, cx, cy, cz) {
  if (kante < 20 || kante > 2500 || !planet.flecken) return null;
  const NF = FELDER.length, folge = rng(hashSeed(planet.seed, 'fernwald', k.key));
  // Im Übergangsbereich behalten Eltern und Kinder dieselben Streuzellen und Würfe.
  // Bei 77 / 38 m Kantenlänge also nur 16² / 8² Prüfungen. Die Bodenhöhe folgt dem feineren Netz.
  let sprung = 1;
  while (kante * sprung < 140 && N % (2 * sprung) === 0) sprung *= 2;
  const raster = kante < 280, rasterSeed = hashSeed(planet.seed, 'fernwald', k.f);
  const flaeche = (abstand * sprung) ** 2;
  const maxJeZelle = kante < 400 ? 3 : kante < 1000 ? 2 : 1;   // fern: weniger, dafür größere Punkte (Baumgruppen)
  const pos = [], gr = [], col = [], kl = [];
  for (let j = 0; j < N; j += sprung) for (let i = 0; i < N; i += sprung) {
    const g = (j + 1) * M + (i + 1), v = j * (N + 1) + i;
    const h = IF[g * NF + FW.h], w = IF[g * NF + FW.wasser];
    if (w > h - 0.5) continue;                                   // Wasser/Ufer
    if (IF[g * NF + FW.vulkan] > 0.55) continue;                 // kahler Vulkangipfel (wie natur-streu)
    const flach = nor[v * 3] * D[g * 3] + nor[v * 3 + 1] * D[g * 3 + 1] + nor[v * 3 + 2] * D[g * 3 + 2];
    if (flach < 0.8) continue;
    const T = IF[g * NF + FW.temp], F = IF[g * NF + FW.feuchte];
    const fl = planet.flecken(D[g * 3], D[g * 3 + 1], D[g * 3 + 2]);
    // Klimazone (wie natur-streu): Dichte, Baumart, Höhe und Fernfarbe der Zone – sonst sähe ein Mammutwald von weitem wie Fichtenwald aus
    const zo = planet.zone ? planet.zone(D[g * 3], D[g * 3 + 1], D[g * 3 + 2],
      { temp: T, feuchte: F, h, kueste: IF[g * NF + FW.kueste], gebirge: IF[g * NF + FW.gebirge], vulkan: IF[g * NF + FW.vulkan] }) : null;
    const Z = zo && zo.i >= 0 && zo.w > 0.5 ? KLIMAZONEN[zo.i] : null;
    const wald = Z ? Math.max(waldDichte(T, F, fl) * Z.dichte, Z.wald) : waldDichte(T, F, fl);
    const r = planet.radius;
    const deckung = waldDeckung(D[g * 3] * r, D[g * 3 + 1] * r, D[g * 3 + 2] * r);
    const kueste = IF[g * NF + FW.kueste];
    const kuestenfaktor = kuestenWaldFaktor(D[g * 3] * r, D[g * 3 + 1] * r, D[g * 3 + 2] * r, h, kueste);
    const urwald = biom(T, F) === BIOM.REGENWALD;
    const dichte = (wald * (urwald ? 0.5 : 0.24) + 0.002) * deckung * kuestenfaktor / 16;
    const erwartet = dichte * flaeche;
    const z = raster ? rng(hash2((k.ix * N + i) / sprung, (k.iy * N + j) / sprung, rasterSeed) * 4294967296) : folge;
    let anzahl = erwartet < 1 ? (z() < erwartet ? 1 : 0) : Math.min(maxJeZelle, Math.round(erwartet));
    if (!anzahl) continue;
    const buendel = Math.min(3, Math.sqrt(Math.max(1, erwartet / anzahl)));
    const palme = eignung('palme', T, F);
    const na = nadelAnteil(T), warm = Math.min(1, Math.max(0, (T - 18) / 8));
    for (let q = 0; q < anzahl; q++) {
      // Lage: zufällig in der Zelle, bilinear zwischen den vier Eckpunkten (liegt auf dem gezeichneten Boden)
      const fx = z() * sprung, fy = z() * sprung, si = Math.floor(fx), sj = Math.floor(fy);
      const a = fx - si, b = fy - sj;
      const g00 = g + sj * M + si, g10 = g00 + 1, g01 = g00 + M, g11 = g00 + M + 1;
      const wahl = z();
      const zb = Z ? zonenBaum(Z, wahl, (wahl * 2971.3) % 1, null) : null;
      const nadel = zb ? FERN_NADEL.has(zb.art) : wahl < na;
      const typ = zb ? (FERN_PALME.has(zb.art) ? 2 : nadel ? 0 : 1) : fernwaldTyp(nadel, palme, wald, buendel, ((fx * 17.63 + fy * 11.19) / sprung) % 1);
      const art = zb ? zb.art : typ === 2 ? 'palme' : nadel ? 'fichte' : warm > 0.5 ? 'tropenbaum' : 'buche';
      const wurf = z();
      const riese = urwald && art === 'tropenbaum' && wurf > 0.93;   // Urwaldriese ragt über das Dach
      const hoehe = zb ? zb.h * (1 + 0.13 * (buendel - 1)) * kuestenBaumSkala(kuestenfaktor, kueste, h, wurf) : ZIEL_HOEHE[art] * (riese ? (45 + 25 * (wurf - 0.93) / 0.07) / ZIEL_HOEHE.tropenbaum : urwald ? 0.8 + 0.4 * wurf : waldSkala(art, wald, fl, wurf)) * (1 + 0.13 * (buendel - 1))
        * kuestenBaumSkala(kuestenfaktor, kueste, h, wurf);
      const p = [0, 0, 0];
      for (let c = 0; c < 3; c++) {
        p[c] = (P[g00 * 3 + c] * (1 - a) + P[g10 * 3 + c] * a) * (1 - b) + (P[g01 * 3 + c] * (1 - a) + P[g11 * 3 + c] * a) * b;
      }
      const l = Math.hypot(p[0], p[1], p[2]);
      const mitteH = hoehe * 0.45;                              // Punkt sitzt in halber Baumhöhe
      pos.push(p[0] + p[0] / l * mitteH - cx, p[1] + p[1] / l * mitteH - cy, p[2] + p[2] / l * mitteH - cz);
      gr.push(hoehe, typ);
      kl.push(T, F, p[1] / l);   // Jahreszeiten: Klima des Baums (jahreszeit.js)
      const t = 0.85 + 0.3 * z() + (fl - 0.5) * 0.2;
      if (Z?.fern) col.push(Z.fern[0] * t, Z.fern[1] * t, Z.fern[2] * t);
      else if (nadel) col.push(0.14 * t, 0.24 * t, 0.18 * t);
      else if (typ === 2) col.push(0.19 * t, 0.30 * t, 0.125 * t);
      else col.push((0.21 - 0.05 * warm) * t, (0.31 - 0.03 * warm) * t, (0.16 - 0.02 * warm) * t);
    }
  }
  if (!pos.length) return null;
  return { pos: new Float32Array(pos), groesse: new Float32Array(gr), farbe: new Uint8Array(col.map((x) => Math.min(255, x * 255))), klima: new Float32Array(kl) };
}

const FERN_NADEL = new Set(['fichte', 'tanne', 'kiefer', 'fichteSchnee', 'tanneSchnee', 'kieferSchnee', 'mammutbaum', 'krueppelkiefer']);
const FERN_PALME = new Set(['palme', 'baumfarn']);

// Höhe des GEZEICHNETEN Bodens bei (u, v): dasselbe Dreieck wie im Index (Diagonale a–d), nicht die echte Höhe.
// Grobe ferne Kacheln schneiden Grate um bis zu ~26 m ab – Altbäume auf echter Höhe schwebten dort über dem Kamm (Seed 7, 10.12.).
function gezeichneteHoehe(u, v, { H, M, N, u0, v0, s }) {
  const fx = Math.min(N - 1e-9, Math.max(0, ((u - u0) / s) * N)), fy = Math.min(N - 1e-9, Math.max(0, ((v - v0) / s) * N));
  const i = Math.floor(fx), j = Math.floor(fy), x = fx - i, y = fy - j;
  const h = (ii, jj) => H[(jj + 1) * M + (ii + 1)];
  const ha = h(i, j), hd = h(i + 1, j + 1);
  return x >= y ? ha + x * (h(i + 1, j) - ha) + y * (hd - h(i + 1, j)) : ha + y * (h(i, j + 1) - ha) + x * (hd - h(i, j + 1));
}

function fernMarken(k, planet, mitte, gitter) {
  const marken = waldmarken(k, planet);
  if (!marken.length) return null;
  const pos = [], groesse = [], farbe = [], keys = [];
  for (const { d, u, v, art, hoehe, key } of marken) {
    const h = planet.radius + gezeichneteHoehe(u, v, gitter) - 0.3 + hoehe * 0.45;
    pos.push(...d.map((v, i) => v * h - mitte[i]));
    const nadel = art === 'fichte' || art === 'tanne';
    groesse.push(hoehe, nadel ? 0 : 1);
    farbe.push(...(nadel ? [38, 77, 48] : [44, 97, 33]));
    keys.push(key);
  }
  return { pos: new Float32Array(pos), groesse: new Float32Array(groesse), farbe: new Uint8Array(farbe), keys };
}
