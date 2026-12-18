/**
 * @modul    ps2-figur-gesicht
 * @zweck    Malt Kopf-Teile der PS2-Figur in den Atlas: Gesicht (Augen mit Lid, Brauen, Nasenschatten, Mund, Stoppeln/Bart), Haaransatz, Haarsträhnen-Karten, Bart-Karten, Ohr, Fäustling mit Fingerlinien, Nase
 * @api      ATLAS ; GESICHT ; maleKopf(m, spec) ; maleHaarKarten(m, spec) ; maleKleinteile(m, spec)
 * @beispiel
 *   import { createMaler } from '../../engine/models/character/ps2-figur-maler.js';
 *   import { ATLAS, maleKopf } from '../../engine/models/character/ps2-figur-gesicht.js';
 *   const m = createMaler(256, 256); maleKopf(m, ps2Spec({ seed: 1 }));   // Region ATLAS.kopf
 * @tags     textur, gesicht, haar, figur, ps2, prozedural
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { hash2 } from '../../core/rng.js';
import { hell, mische } from './ps2-figur-maler.js';

/** Atlas-Regionen [x, y, b, h] in Pixeln eines 256×256-Atlas, y = 0 oben. */
export const ATLAS = Object.freeze({
  kopf: [0, 0, 128, 80], haar: [128, 0, 64, 64], bart: [192, 0, 64, 48],
  ohr: [192, 48, 16, 16], hand: [208, 48, 32, 16], nase: [240, 48, 16, 16],
  oberteil: [0, 80, 128, 96], kragen: [128, 64, 64, 48], aermel: [192, 64, 64, 64],
  bein: [128, 112, 64, 64], stiefel: [192, 128, 64, 32], guertel: [192, 160, 64, 16],
  rock: [0, 176, 128, 40], umhang: [0, 216, 128, 40], extra: [128, 176, 64, 48],
  hut: [192, 176, 64, 48], metall: [128, 224, 32, 32], innen: [160, 224, 32, 32],
});
/** Gesichts-Lage im Kopf-Streifen: v (0 = Scheitel, 1 = Kinn-Unterseite), u-Abstand der Augen von der Mitte (u 0,5 = vorn). */
export const GESICHT = Object.freeze({ braue: 0.385, auge: 0.47, nase: 0.63, mund: 0.745, kiefer: 0.86, augeU: 0.066 });

/** Haaransatz (v) je u: vorn Stirn, an den Seiten Koteletten, hinten Nacken. */
function haaransatz(u, stil) {
  const a = Math.abs(u - 0.5) * 2;           // 0 vorn … 1 hinten
  let v = a < 0.2 ? 0.2 + a * 0.35 : a < 0.5 ? 0.27 + (a - 0.2) * 1.0 : 0.57 + (a - 0.5) * (stil === 'lang' ? 0.8 : 0.4);
  if (stil === 'zopf' && a < 0.2) v -= 0.02;
  return v;
}

export function maleKopf(m, S) {
  const [X, Y, W, H] = ATLAS.kopf, sk = S.haut, hr = S.haar.farbe, stil = S.haar.stil;
  const px = (u) => X + u * W, py = (v) => Y + v * H;
  m.rechteck(X, Y, W, H, sk);
  m.rauschen(X, Y, W, H, 0.035, 11 + S.seed);
  // Wangen leicht gerötet, Kieferunterseite und Augenhöhlen dunkler
  for (const s of [-1, 1]) m.ellipse(px(0.5 + s * 0.095), py(0.62), 6, 4, mische(sk, [200, 90, 80], 0.5), 0.12);
  m.schattiere(X, Y, W, H, (i, j) => (j / H > 0.9 ? 0.8 : 1));
  // Haare auf dem Kopf
  if (stil !== 'glatze') {
    for (let i = 0; i < W; i++) {
      const u = i / W, rand = haaransatz(u, stil) + hash2(i, 3, S.seed) * 0.03;
      for (let j = 0; j < H * rand; j++) {
        const f = 0.78 + 0.32 * hash2(i, j >> 2, S.seed + 5) + (j % 7 === 0 ? 0.08 : 0);
        m.setze(X + i, Y + j, hell(hr, f));
      }
      m.setze(X + i, Y + H * rand, hell(sk, 0.85), 0.6);   // Schatten unter dem Ansatz
    }
  } else {
    // Glatze: Haarkranz hinten/seitlich, Glanzfleck oben
    for (let i = 0; i < W; i++) {
      const a = Math.abs(i / W - 0.5) * 2;
      if (a < 0.45) continue;
      for (let j = Math.round(H * 0.36); j < H * 0.62; j++) if (hash2(i, j, S.seed) > 0.25) m.setze(X + i, Y + j, hell(hr, 0.75 + 0.3 * hash2(i, j >> 1, 3)));
    }
    m.ellipse(px(0.5), py(0.12), 10, 4, hell(sk, 1.15), 0.5);
  }
  // Augen
  const ey = py(GESICHT.auge), hautDunkel = hell(sk, 0.62), lid = hell(mische(sk, hr, 0.5), 0.35);
  for (const s of [-1, 1]) {
    const ex = px(0.5 + s * GESICHT.augeU);
    m.ellipse(ex, ey - 0.5, 5, 3.5, hautDunkel, 0.28);                  // Augenhöhle
    m.ellipse(ex, ey, 3.3, 1.7, [232, 226, 212]);                       // Augapfel
    m.rechteck(Math.round(ex - 1), Math.round(ey - 1.5), 2, 3, S.augen); // Iris
    m.setze(ex - 0.5, ey - 0.5, [18, 14, 14]);                         // Pupille
    m.setze(ex + 0.5 * s, ey - 1, [255, 255, 255], 0.6);               // Glanz
    m.linie(ex - 3.8, ey - 2, ex + 3.8, ey - 2, lid);                   // Oberlid + Wimpern
    m.setze(ex + 4 * s, ey - 1, lid, 0.8);                              // äußerer Lidwinkel
    m.linie(ex - 3, ey - 3.6, ex + 3, ey - 3.6, hautDunkel, 0.35);      // Lidfalte
    m.linie(ex - 2.5, ey + 2, ex + 2.5, ey + 2, hautDunkel, 0.4);       // Unterlid
    // Braue: außen tiefer, innen kräftiger
    const by = py(GESICHT.braue), bf = S.outfit === 'magier' ? hell(hr, 0.9) : hell(hr, 0.7);
    m.linie(ex - 4 * s, by, ex + 4.5 * s, by + 1.2, bf, 1, 1);
    m.linie(ex - 3.5 * s, by + 1, ex + 2 * s, by + 1, bf, 0.85);
    if (S.outfit === 'magier') m.linie(ex - 4 * s, by - 1, ex + 5 * s, by + 0.5, bf, 0.8);
  }
  // Nase: Rückenlicht, Seitenschatten, Nasenlöcher, Schatten darunter
  const nx = px(0.5), ny = py(GESICHT.nase);
  m.linie(nx, ey - 3, nx, ny - 2, hell(sk, 1.1), 0.5);
  m.linie(nx + 2, ey, nx + 2.5, ny - 1, hell(sk, 0.72), 0.55);
  m.setze(nx - 2, ny, hell(sk, 0.4)); m.setze(nx + 2, ny, hell(sk, 0.4));
  m.linie(nx - 3, ny + 1, nx + 3, ny + 1, hell(sk, 0.75), 0.6);
  // Mund
  const my = py(GESICHT.mund), lippe = mische(sk, [150, 60, 55], 0.35);
  m.linie(nx - 4, my - 1, nx + 4, my - 1, mische(lippe, sk, 0.4), 0.7);
  m.linie(nx - 4, my, nx + 4, my, hell(lippe, 0.45));
  m.setze(nx - 5, my + 0.5, hell(sk, 0.6), 0.7); m.setze(nx + 5, my + 0.5, hell(sk, 0.6), 0.7);
  m.linie(nx - 3, my + 1, nx + 3, my + 1, hell(lippe, 1.05), 0.8);
  m.linie(nx - 2, my + 3, nx + 2, my + 3, hell(sk, 0.78), 0.6);       // Schatten unter der Unterlippe
  m.linie(nx - 1, py(0.93), nx + 1, py(0.93), hell(sk, 1.1), 0.5);    // Kinnlicht
  if (S.narbe) m.linie(nx + 6, ey - 6, nx + 10, ey + 6, mische(sk, [230, 170, 160], 0.6), 0.8);
  if (S.sommersprossen) for (let k = 0; k < 14; k++) m.setze(nx - 10 + hash2(k, 1, S.seed) * 20, py(0.53) + hash2(k, 2, S.seed) * 6, hell(sk, 0.78), 0.7);
  // Bart
  const bt = S.bart.stil, bf = S.bart.farbe;
  if (bt === 'stoppel') {
    for (let i = Math.round(W * 0.31); i < W * 0.69; i++) for (let j = Math.round(H * 0.68); j < H * 0.99; j++) {
      const amMund = Math.abs(j - my) < 2 && Math.abs(i - nx) < 5;
      if (!amMund && hash2(i, j, S.seed + 9) > 0.55) m.setze(X + i, Y + j, mische(sk, bf, 0.45), 0.45);
    }
  } else if (bt === 'voll' || bt === 'lang') {
    for (let i = Math.round(W * 0.28); i < W * 0.72; i++) {
      const a = Math.abs(i / W - 0.5) / 0.22;                         // 0 Mitte … 1 Rand
      for (let j = Math.round(H * (a > 0.8 ? 0.55 : 0.66)); j < H; j++) {   // an den Seiten als Koteletten höher
        if (Math.abs(j - my) < 1.5 && Math.abs(i - nx) < 4) continue;   // Mund bleibt frei
        m.setze(X + i, Y + j, hell(bf, 0.72 + 0.35 * hash2(i, j >> 1, S.seed + 4)));
      }
    }
    m.linie(nx - 5, my - 2, nx + 5, my - 2, hell(bf, 0.6));            // Schnurrbart-Kante
  }
}

/** Strähnen auf durchsichtigem Grund: dicht oben, ausgefranst unten. */
function straehnen(m, [X, Y, W, H], farbe, seed, n, laengeMin) {
  m.leeren(X, Y, W, H, farbe);
  for (let k = 0; k < n; k++) {
    const x0 = X + hash2(k, 1, seed) * W, l = H * (laengeMin + (1 - laengeMin) * hash2(k, 2, seed));
    const f = hell(farbe, 0.65 + 0.55 * hash2(k, 3, seed)), welle = hash2(k, 4, seed) * 6;
    for (let j = 0; j < l; j++) {
      const x = x0 + Math.sin((j + welle) * 0.25) * 1.2;
      m.setze(x, Y + j, f); m.setze(x + 1, Y + j, hell(f, 0.85));
    }
  }
}

export function maleHaarKarten(m, S) {
  straehnen(m, ATLAS.haar, S.haar.farbe, S.seed + 21, 70, 0.45);
  straehnen(m, ATLAS.bart, S.bart.farbe, S.seed + 22, 60, 0.4);
}

export function maleKleinteile(m, S) {
  const sk = S.haut;
  // Ohr: durchsichtig + ovale Muschel
  let [X, Y, W, H] = ATLAS.ohr;
  m.leeren(X, Y, W, H, sk);
  m.ellipse(X + 8, Y + 8, 7, 7.8, sk);
  m.ellipse(X + 8.5, Y + 8, 4, 5, hell(sk, 0.72));
  m.ellipse(X + 9, Y + 9, 2, 3, hell(sk, 0.88));
  // Hand: Fäustling-Haut (Schmied: Lederhandschuh), Knöchel, Fingerlinien auf Rücken und Handfläche
  [X, Y, W, H] = ATLAS.hand;
  const hf = S.outfit === 'schmied' ? S.farben.leder : sk;
  m.rechteck(X, Y, W, H, hf);
  m.rauschen(X, Y, W, H, 0.04, S.seed + 30);
  for (const u of [0.167, 0.25, 0.333, 0.667, 0.75, 0.833]) m.linie(X + u * W, Y + H * 0.55, X + u * W, Y + H - 1, hell(hf, 0.62));
  for (const u of [0.69, 0.75, 0.81]) m.setze(X + u * W, Y + H * 0.48, hell(hf, 1.15));
  m.linie(X, Y + H - 1, X + W, Y + H - 1, hell(hf, 0.8));
  if (S.outfit !== 'schmied') m.linie(X, Y, X + W, Y, hell(sk, 0.85));
  // Nase
  [X, Y, W, H] = ATLAS.nase;
  m.rechteck(X, Y, W, H, sk);
  m.schattiere(X, Y, W, H, (i, j) => (i < 3 || i > W - 4 ? 0.8 : 1) * (j > H - 4 ? 0.85 : 1));
}
