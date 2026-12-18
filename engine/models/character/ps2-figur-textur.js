/**
 * @modul    ps2-figur-textur
 * @zweck    Malt den ganzen 256×256-Atlas der PS2-Figur prozedural per Seed: Gesicht + Haare (ps2-figur-gesicht) und Kleidung mit Nähten, Flicken, Schnürung, Gürtelschnalle, Leder-Kratzern, Falten, ausgefranstem Umhang
 * @api      ATLAS_GROESSE ; HOEHEN ; maleAtlas(spec) -> maler (daten = RGBA, Zeile 0 unten) ; uvVon(region, u, v) -> [u, v]
 * @beispiel
 *   import { maleAtlas, uvVon } from '../../engine/models/character/ps2-figur-textur.js';
 *   const m = maleAtlas(ps2Spec({ seed: 4, outfit: 'schmied' }));
 *   const tex = new THREE.DataTexture(m.daten, 256, 256);   // Nearest + Mipmaps, siehe ps2-figur
 *   uvVon('kopf', 0.5, 0.47);                                // Atlas-UV der Augenhöhe vorn
 * @tags     textur, atlas, kleidung, figur, ps2, prozedural, seed
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { hash2 } from '../../core/rng.js';
import { createMaler, hell, mische } from './ps2-figur-maler.js';
import { ATLAS, maleKopf, maleHaarKarten, maleKleinteile } from './ps2-figur-gesicht.js';

export const ATLAS_GROESSE = 256;
/** Höhen (m), die Geometrie und Textur teilen: Oberteil-Streifen, Bein-Streifen, Gürtel, Stiefelrand, Halsausschnitt. */
export const HOEHEN = Object.freeze({ oberteil: [1.56, 0.84], bein: [0.95, 0.05], guertel: 1.005, stiefel: 0.34, hals: 1.47 });

/** Region + (u, v) in 0..1 (v = 0 oben) → Atlas-UV (v = 0 unten), auf Pixelmitten der Region begrenzt. */
export function uvVon(region, u, v) {
  const [x, y, w, h] = ATLAS[region];
  return [(x + 0.5 + u * (w - 1)) / ATLAS_GROESSE, 1 - (y + 0.5 + v * (h - 1)) / ATLAS_GROESSE];   // halbes Pixel Rand: kein Übersprechen der Nachbarregion
}

const vIn = (y, [oben, unten]) => (oben - y) / (oben - unten);

/** Stoff: Grundfarbe, Rauschen, grobe Abnutzungsflecken. */
function stoff(m, [X, Y, W, H], f, seed, staerke = 0.06) {
  m.rechteck(X, Y, W, H, f);
  m.rauschen(X, Y, W, H, staerke, seed);
  m.schattiere(X, Y, W, H, (i, j) => 0.93 + 0.1 * hash2(i >> 3, j >> 3, seed + 1));
}
/** Senkrechte Naht: dunkle Kante + helle Stiche daneben. */
function naehteSenkrecht(m, [X, Y, W, H], f, us, von = 0, bis = 1) {
  for (const u of us) {
    const x = X + Math.round(u * W);
    m.linie(x, Y + von * H, x, Y + bis * H - 1, hell(f, 0.62));
    m.naht(x + 1, Y + von * H, x + 1, Y + bis * H - 1, hell(f, 1.3), 2, 2);
  }
}
function flicken(m, region, S, f) {
  const [X, Y, W, H] = ATLAS[region];
  for (const p of S.flicken) if (p.wo === region) {
    const x = Math.round(X + p.u * (W - p.w)), y = Math.round(Y + p.v * (H - p.h)), c = hell(f, 1 + p.ton);
    m.rechteck(x, y, p.w, p.h, c); m.rauschen(x, y, p.w, p.h, 0.05, x + y);
    m.naht(x, y, x + p.w - 1, y, hell(c, 1.45), 1, 1); m.naht(x, y + p.h - 1, x + p.w - 1, y + p.h - 1, hell(c, 1.45), 1, 1);
    m.naht(x, y, x, y + p.h - 1, hell(c, 1.45), 1, 1); m.naht(x + p.w - 1, y, x + p.w - 1, y + p.h - 1, hell(c, 1.45), 1, 1);
  }
}
/** Kratzer auf Leder: kurze helle Striche. */
function kratzer(m, [X, Y, W, H], f, seed, n) {
  for (let k = 0; k < n; k++) {
    const x = X + hash2(k, 1, seed) * W, y = Y + hash2(k, 2, seed) * H, l = 2 + hash2(k, 3, seed) * 5, d = hash2(k, 4, seed) - 0.5;
    m.linie(x, y, x + l, y + d * l, hell(f, 1.35), 0.7);
  }
}

function maleOberteil(m, S) {
  const R = ATLAS.oberteil, [X, Y, W, H] = R, F = S.farben, T = S.teile, o = S.outfit;
  const f = o === 'schmied' ? F.hemd : F.oberteil, py = (y) => Y + vIn(y, HOEHEN.oberteil) * H, px = (u) => X + u * W;
  stoff(m, R, f, S.seed + 40);
  // Hals (Haut) über dem Kragen
  const hals = Math.round(py(HOEHEN.hals));
  m.rechteck(X, Y, W, hals - Y, S.haut); m.rauschen(X, Y, W, hals - Y, 0.03, 3);
  m.linie(X, hals, X + W, hals, hell(f, 0.55)); m.naht(X, hals + 2, X + W, hals + 2, hell(f, 1.3), 2, 2);
  naehteSenkrecht(m, R, f, [0.25, 0.75], (hals - Y + 3) / H, 1);
  // Falten: von den Achseln schräg zur Taille, hinten senkrecht
  for (let k = 0; k < 6; k++) {
    const s = k % 2 ? 1 : -1, u0 = 0.5 + s * (0.17 + 0.04 * (k >> 1)), y0 = py(1.36) + k * 2;
    m.linie(px(u0), y0, px(0.5 + s * (0.1 + 0.03 * (k >> 1))), py(1.06), hell(f, 0.78), 0.5);
    m.linie(px(u0) + 1, y0, px(0.5 + s * (0.1 + 0.03 * (k >> 1))) + 1, py(1.06), hell(f, 1.12), 0.35);
  }
  // Ausschnitt mit Schnürung (Wanderer/Jäger), Kragenschlitz (Schmied), Borte (Magier)
  if (T.schnuerung || o === 'jaeger' || o === 'schmied') {
    const oben = hals + 2, unten = py(1.3), breite = o === 'schmied' ? 7 : 5;
    for (let y = oben; y < unten; y++) {
      const b = breite * (1 - (y - oben) / (unten - oben)) + 0.5;
      m.rechteck(Math.round(px(0.5) - b), y, Math.round(2 * b), 1, o === 'schmied' ? hell(S.haut, 0.92) : F.hemd);
      m.setze(px(0.5) - b - 1, y, hell(f, 0.5)); m.setze(px(0.5) + b, y, hell(f, 0.5));
    }
    if (o !== 'schmied') for (let k = 0; k < 4; k++) {
      const y = oben + 3 + k * 4, b = breite * (1 - (y - oben) / (unten - oben)) + 2;
      m.linie(px(0.5) - b, y, px(0.5) + b, y + 3, F.leder); m.linie(px(0.5) + b, y, px(0.5) - b, y + 3, hell(F.leder, 0.8));
    }
  }
  if (o === 'magier') {
    m.rechteck(Math.round(px(0.5) - 3), hals, 6, Y + H - hals, F.akzent);
    for (let y = hals + 3; y < Y + H; y += 6) m.ellipse(px(0.5), y, 1.6, 1.6, hell(F.akzent, 0.6));
    m.linie(px(0.5) - 4, hals, px(0.5) - 4, Y + H, hell(f, 0.6)); m.linie(px(0.5) + 3, hals, px(0.5) + 3, Y + H, hell(f, 0.6));
  }
  if (o === 'jaeger') {   // Lederwams: Brust- und Rückenteil dunkler, Riemen schräg über die Brust
    m.schattiere(X, hals + 3, W, Y + H - hals - 3, (i) => (Math.abs(i / W - 0.5) < 0.2 || Math.abs(i / W - 0.5) > 0.32 ? 0.88 : 1));
  }
  if (T.riemen || T.tasche) {   // Riemen über eine Schulter, vorn und hinten
    const c = F.leder, s = T.riemen ? 1 : -1;
    const strich = (u0, y0, u1, y1) => { m.linie(px(u0), y0, px(u1), y1, c, 1, 4); m.naht(px(u0), y0 - 1, px(u1), y1 - 1, hell(c, 1.4), 1, 2); };
    strich(0.5 + s * 0.12, py(1.42), 0.5 - s * 0.13, py(1.02));
    strich(s > 0 ? 0.9 : 0.1, py(1.42), s > 0 ? 0.999 : 0.001, py(1.22));
    strich(s > 0 ? 0.001 : 0.999, py(1.22), s > 0 ? 0.12 : 0.88, py(1.02));
  }
  // Schatten unter dem Gürtel und Saum unten
  m.schattiere(X, Math.round(py(HOEHEN.guertel + 0.04)), W, 10, () => 0.85);
  flicken(m, 'oberteil', S, f);
}

function maleAermel(m, S) {
  const R = ATLAS.aermel, [X, Y, W, H] = R, F = S.farben, T = S.teile, o = S.outfit;
  const f = o === 'schmied' ? F.hemd : F.oberteil;
  stoff(m, R, f, S.seed + 50);
  naehteSenkrecht(m, R, f, [0.25], 0.08, 1);
  m.linie(X, Y + 5, X + W, Y + 5, hell(f, 0.65));                     // Schulternaht
  for (let k = 0; k < 3; k++) m.linie(X + W * 0.38, Y + 28 + k * 3, X + W * 0.62, Y + 30 + k * 3, hell(f, 0.72), 0.6);   // Ellbogenfalten
  if (T.kurzeAermel) {
    const ende = Math.round(H * 0.32);
    m.rechteck(X, Y + ende, W, H - ende, S.haut); m.rauschen(X, Y + ende, W, H - ende, 0.04, 8);
    m.rechteck(X, Y + ende - 4, W, 4, hell(f, 1.08)); m.linie(X, Y + ende - 4, X + W, Y + ende - 4, hell(f, 0.7));
    m.linie(X, Y + ende, X + W, Y + ende, hell(S.haut, 0.7));
    m.schattiere(X, Y + ende, W, H - ende, (i) => (Math.abs(i / W - 0.5) < 0.1 ? 1.06 : 1));   // Unterarm-Muskel
  } else {
    m.rechteck(X, Y + H - 7, W, 7, o === 'magier' ? F.akzent : hell(f, 0.82));                  // Bündchen
    m.naht(X, Y + H - 8, X + W, Y + H - 8, hell(f, 1.35), 2, 1);
  }
  flicken(m, 'aermel', S, f);
}

function maleBein(m, S) {
  const R = ATLAS.bein, [X, Y, W, H] = R, F = S.farben;
  stoff(m, R, F.hose, S.seed + 60);
  naehteSenkrecht(m, R, F.hose, [0.75, 0.25], 0, 0.7);
  const knie = Y + Math.round(H * 0.5);
  m.ellipse(X + W * 0.5, knie, 7, 5, hell(F.hose, 1.12), 0.6);       // abgewetztes Knie
  for (let k = 0; k < 3; k++) m.linie(X + W * 0.4, knie + 5 + k * 2, X + W * 0.6, knie + 4 + k * 2, hell(F.hose, 0.72), 0.5);
  // Stiefelschaft
  const st = Math.round(Y + vIn(HOEHEN.stiefel, HOEHEN.bein) * H);
  m.rechteck(X, st, W, Y + H - st, F.stiefel); m.rauschen(X, st, W, Y + H - st, 0.07, S.seed + 61);
  kratzer(m, [X, st, W, Y + H - st], F.stiefel, S.seed + 62, 14);
  for (let k = 0; k < 3; k++) m.linie(X + W * 0.3, Y + H - 6 + k * 2, X + W * 0.7, Y + H - 7 + k * 2, hell(F.stiefel, 0.65), 0.7);
  if (S.outfit === 'jaeger') for (let y = st + 3; y < Y + H - 6; y += 4) {
    m.linie(X + W * 0.44, y, X + W * 0.56, y + 3, hell(F.leder, 1.2)); m.linie(X + W * 0.56, y, X + W * 0.44, y + 3, hell(F.leder, 1.1));
  }
  flicken(m, 'bein', S, F.hose);
}

function maleStiefel(m, S) {
  const [X, Y, W, H] = ATLAS.stiefel, F = S.farben, c = hell(F.stiefel, 1.12);
  stoff(m, [X, Y, W, 16], c, S.seed + 70, 0.07);                     // Stulpe
  m.naht(X, Y + 2, X + W, Y + 2, hell(c, 1.4), 2, 1); m.naht(X, Y + 13, X + W, Y + 13, hell(c, 1.4), 2, 1);
  kratzer(m, [X, Y, W, 16], c, S.seed + 71, 8);
  stoff(m, [X, Y + 16, W, 16], F.stiefel, S.seed + 72, 0.07);       // Fuß: oben u 0,5, Sohle an den Rändern
  m.rechteck(X, Y + 16, 11, 16, [38, 30, 26]); m.rechteck(X + W - 11, Y + 16, 11, 16, [38, 30, 26]);
  m.linie(X + 11, Y + 16, X + 11, Y + 31, hell(F.stiefel, 1.4)); m.linie(X + W - 12, Y + 16, X + W - 12, Y + 31, hell(F.stiefel, 1.4));
  m.ellipse(X + W / 2, Y + 29, 8, 3, hell(F.stiefel, 1.25), 0.5);    // abgestoßene Kappe
}

function maleGuertel(m, S) {
  const [X, Y, W, H] = ATLAS.guertel, F = S.farben, c = F.guertel;
  if (S.outfit === 'magier') {
    stoff(m, [X, Y, W, H], c, S.seed + 80); m.schattiere(X, Y, W, H, (i) => 0.85 + 0.2 * Math.abs(Math.sin(i * 0.7)));
    return;
  }
  stoff(m, [X, Y, W, H], c, S.seed + 80, 0.08);
  m.rechteck(X, Y, W, 2, hell(c, 0.7)); m.rechteck(X, Y + H - 2, W, 2, hell(c, 0.7));
  m.naht(X, Y + 3, X + W, Y + 3, hell(c, 1.5), 2, 1); m.naht(X, Y + H - 4, X + W, Y + H - 4, hell(c, 1.5), 2, 1);
  kratzer(m, [X, Y, W, H], c, S.seed + 81, 6);
  const bx = X + W / 2 - 4, met = F.metall;                           // Schnalle mit Dorn, Löcher daneben
  m.rechteck(bx, Y + 2, 8, 12, met); m.rechteck(bx + 2, Y + 4, 4, 8, hell(c, 0.6));
  m.linie(bx + 1, Y + 8, bx + 6, Y + 8, hell(met, 1.25)); m.setze(bx, Y + 2, hell(met, 1.4));
  for (let k = 1; k <= 3; k++) m.setze(bx + 8 + k * 4, Y + 8, hell(c, 0.4));
}

function maleRock(m, S) {
  const R = ATLAS.rock, [X, Y, W, H] = R, F = S.farben, f = F.oberteil;
  stoff(m, R, f, S.seed + 90);
  for (let k = 0; k < 10; k++) { const x = X + (k + 0.5) * W / 10 + hash2(k, 1, S.seed) * 4; m.linie(x, Y + 6, x, Y + H, hell(f, 0.82), 0.6); m.linie(x + 1, Y + 8, x + 1, Y + H, hell(f, 1.1), 0.4); }
  if (S.teile.rock === 'robe') {
    m.rechteck(X + W / 2 - 3, Y, 6, H, F.akzent);
    m.rechteck(X, Y + H - 6, W, 6, F.akzent);
    for (let x = X + 2; x < X + W; x += 6) m.ellipse(x, Y + H - 3, 1.4, 1.4, hell(F.akzent, 0.55));
  } else {
    naehteSenkrecht(m, R, f, [0.25, 0.75], 0.1, 0.75);
    for (const u of [0.25, 0.75]) m.rechteck(X + u * W - 1, Y + H * 0.6, 2, H * 0.4, hell(f, 0.35));   // Seitenschlitz
    m.rechteck(X, Y + H - 5, W, 5, hell(f, 0.8)); m.naht(X, Y + H - 6, X + W, Y + H - 6, hell(f, 1.35), 2, 1);
  }
}

function maleUmhang(m, S) {
  const R = ATLAS.umhang, [X, Y, W, H] = R, F = S.farben;
  if (S.teile.schuerze) {   // Lederschürze: Brandflecken, aufgenähte Tasche
    const c = F.leder;
    stoff(m, R, c, S.seed + 100, 0.08); kratzer(m, R, c, S.seed + 101, 22);
    for (let k = 0; k < 7; k++) m.ellipse(X + hash2(k, 1, S.seed) * W, Y + hash2(k, 2, S.seed) * H, 2 + hash2(k, 3, 1) * 3, 1.5 + hash2(k, 4, 1) * 2, [30, 22, 18], 0.55);
    m.rechteck(X + W * 0.35, Y + H * 0.45, W * 0.3, H * 0.25, hell(c, 0.85));
    m.naht(X + W * 0.35, Y + H * 0.45, X + W * 0.65, Y + H * 0.45, hell(c, 1.5), 1, 1);
    m.naht(X + 2, Y, X + 2, Y + H, hell(c, 1.4), 2, 2); m.naht(X + W - 3, Y, X + W - 3, Y + H, hell(c, 1.4), 2, 2);
    return;
  }
  const c = F.umhang;
  stoff(m, R, c, S.seed + 100);
  for (let k = 0; k < 8; k++) { const x = X + (k + 0.5) * W / 8; m.linie(x, Y + 4, x + 2, Y + H, hell(c, 0.75), 0.6); m.linie(x + 2, Y + 4, x + 4, Y + H, hell(c, 1.12), 0.4); }
  m.naht(X, Y + 2, X + W, Y + 2, hell(c, 1.35), 2, 2);
  m.rechteck(X, Y + H - 6, W, 3, hell(c, 0.8));
  for (let i = 0; i < W; i++) {   // ausgefranster Saum (Alpha-Test schneidet Kerben)
    const tief = Math.floor(hash2(i >> 1, 7, S.seed) * 4);
    if (tief) m.leeren(X + i, Y + H - tief, 1, tief, c);
  }
}

function maleKragen(m, S) {
  const R = ATLAS.kragen, [X, Y, W, H] = R, F = S.farben, k = S.teile.kragen;
  const c = k === 'stehkragen' ? F.oberteil : F.umhang;
  stoff(m, R, c, S.seed + 110);
  if (k === 'kutte') for (let j = 4; j < H; j += 7) { m.linie(X, Y + j, X + W, Y + j + 2, hell(c, 0.65)); m.linie(X, Y + j + 1, X + W, Y + j + 3, hell(c, 1.15), 0.5); }
  if (k === 'kapuze') { naehteSenkrecht(m, R, c, [0.5], 0, 1); for (let j = 6; j < H; j += 9) m.linie(X + 4, Y + j, X + W - 4, Y + j + 4, hell(c, 0.78), 0.6); }
  if (k === 'stehkragen') { m.rechteck(X, Y, W, 4, F.akzent); m.rechteck(X, Y + H - 4, W, 4, F.akzent); }
  m.rechteck(X, Y + H - 2, W, 2, hell(c, 0.7));
  const [iX, iY, iW, iH] = ATLAS.innen;
  stoff(m, ATLAS.innen, hell(c, 0.62), S.seed + 111);
  m.schattiere(iX, iY, iW, iH, (i, j) => 0.8 + 0.2 * (j / iH));
}

function maleExtra(m, S) {
  const [X, Y, W, H] = ATLAS.extra, F = S.farben, c = F.leder;
  stoff(m, [X, Y, W, 24], c, S.seed + 120, 0.08);                    // Tasche / Köcher
  m.rechteck(X, Y, W, 3, hell(c, 0.65)); kratzer(m, [X, Y, W, 24], c, S.seed + 121, 12);
  m.naht(X + 2, Y + 4, X + 2, Y + 23, hell(c, 1.45), 1, 1); m.naht(X + W - 3, Y + 4, X + W - 3, Y + 23, hell(c, 1.45), 1, 1);
  m.ellipse(X + W / 2, Y + 12, 2.5, 2.5, F.metall);
  stoff(m, [X, Y + 24, W, 24], hell(c, 0.9), S.seed + 122, 0.08);   // Armschiene mit Schnürung innen
  for (let y = Y + 27; y < Y + 46; y += 4) { m.linie(X + W * 0.2, y, X + W * 0.3, y + 3, hell(c, 1.5)); m.linie(X + W * 0.3, y, X + W * 0.2, y + 3, hell(c, 1.4)); }
  m.naht(X, Y + 25, X + W, Y + 25, hell(c, 1.4), 2, 1); m.naht(X, Y + 46, X + W, Y + 46, hell(c, 1.4), 2, 1);
}

function maleHut(m, S) {
  const R = ATLAS.hut, [X, Y, W, H] = R, F = S.farben;
  if (S.teile.hut) {
    stoff(m, R, F.umhang, S.seed + 130);
    m.rechteck(X, Y + H - 10, W, 5, F.akzent);                        // Hutband
    for (let k = 0; k < 5; k++) m.linie(X + k * 13, Y, X + k * 13 + 6, Y + H - 10, hell(F.umhang, 0.75), 0.6);
  } else {                                                           // Pfeilfedern (Alpha)
    m.leeren(X, Y, W, H, [200, 190, 170]);
    for (let k = 0; k < 4; k++) {
      const x0 = X + 4 + k * 15, f = k % 2 ? [190, 70, 50] : [225, 215, 195];
      for (let j = 0; j < H - 4; j++) { const b = 5 * Math.sin(Math.PI * j / (H - 4)); m.linie(x0 + 6 - b, Y + j, x0 + 6 + b, Y + j, hell(f, 0.85 + 0.15 * (j % 3 === 0))); }
      m.linie(x0 + 6, Y, x0 + 6, Y + H, [70, 50, 34]);
    }
  }
  const [mX, mY, mW, mH] = ATLAS.metall;
  stoff(m, ATLAS.metall, F.metall, S.seed + 131, 0.08);
  m.schattiere(mX, mY, mW, mH, (i, j) => 0.75 + 0.5 * (1 - j / mH));
  kratzer(m, ATLAS.metall, F.metall, S.seed + 132, 10);
}

/** Den ganzen Atlas malen. Gleicher Bauplan → gleiche Bytes. */
export function maleAtlas(S) {
  const m = createMaler(ATLAS_GROESSE, ATLAS_GROESSE);
  m.rechteck(0, 0, ATLAS_GROESSE, ATLAS_GROESSE, mische(S.farben.oberteil, [0, 0, 0], 0.3));
  maleKopf(m, S); maleHaarKarten(m, S); maleKleinteile(m, S);
  maleOberteil(m, S); maleAermel(m, S); maleBein(m, S); maleStiefel(m, S); maleGuertel(m, S);
  maleRock(m, S); maleUmhang(m, S); maleKragen(m, S); maleExtra(m, S); maleHut(m, S);
  return m;
}
