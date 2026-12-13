// Eine Lichtantwort für alle Regionen; nur vorhandene Sonnen-/Himmelslichter und Schatten verwenden.
const glatt = (x, a, b) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// hs ist das Skalarprodukt aus Ortslot und Sonnenrichtung. Ausgabeobjekt je Bild wiederverwenden.
export function wildgrundLicht(hs, wolken, raum, aus) {
  const decke = glatt(wolken, 0.18, 0.89);
  const tag = glatt(hs, -0.15, 0.16);
  const direkteSonne = glatt(hs, -0.025, 0.13);
  const klareSonne = 1 - decke;
  aus.decke = decke;
  aus.warm = direkteSonne * (1 - glatt(hs, 0.10, 0.48)) * (0.32 + 0.68 * klareSonne);
  // G1 (docs/plaene/LICHT-GRAFIK.md): Sonne : Himmel mittags ≈ 2,3 : 1 statt 6 : 1 – sonnenabgewandte Hänge bleiben farbig lesbar.
  aus.sonne = direkteSonne * (0.26 + 1.95 * klareSonne);
  // Unter Wolken weicheres, breiteres Licht; klarer Himmel füllt Schattenseiten kräftiger (blauer Himmel + Bodenreflex).
  aus.himmel = 0.10 + tag * (0.62 + 0.28 * decke + 0.25 * klareSonne) * (1 - raum);
  // Bodenreflex 0…1: sonnenbeschienener Boden hellt Hangfüße und Unterseiten warm-grünlich auf (planet.js: groundColor).
  aus.reflex = direkteSonne * (0.35 + 0.65 * klareSonne) * (1 - raum);
  // Tiefe klare Sonne: der helle Abendhimmel füllt die Schattenseiten auf, damit Gegenhänge nicht schwarz absaufen.
  const tiefeSonne = direkteSonne * (1 - glatt(hs, 0.14, 0.35)) * klareSonne;
  aus.himmel += 0.25 * tiefeSonne * (1 - raum);
  aus.schatten = 0.89 * glatt(hs, -0.005, 0.10) * klareSonne;
  aus.fernSchatten = 0.78 * glatt(hs, 0.01, 0.12) * klareSonne;
  // Fernwald und Wasserschatten folgen derselben Helligkeitsverteilung; kleine Resthelligkeit bei Nacht.
  aus.fernLicht = 0.31 + tag * (0.47 + 0.18 * klareSonne);
  aus.wasserFuell = 0.045 + tag * (0.23 + 0.10 * decke);
  return aus;
}

// Mondlicht (13.12., Goi: Nächte zu dunkel): kühl-blaue Mindesthelligkeit bei Nacht über das vorhandene Himmelslicht
// (Hemisphäre: oben heller als unten → Silhouetten und Hänge lesbar), ohne neues Licht und ohne Schatten (kostet nichts).
// Nur das Bild: die Spielregeln der Nacht (nacht-regeln.js dunkelheit(): Schemen, Wächter) rechnen weiter mit dem Sonnenstand.
// Fackel (Punktlicht 9) und Feuer bleiben in der Nähe ein Vielfaches heller. Der echte Mond (engine/render/mond.js) kommt dazu.
export const MOND_LICHT = Object.freeze({ himmel: 0.5, farbe: Object.freeze([0.42, 0.56, 1.0]), boden: Object.freeze([0.10, 0.11, 0.16]) });
/** ?mond= → Stärke der Nachtfüllung: fehlt/ungültig = 1, 0 = alter Look, sonst Faktor 0…3. */
export function mondStaerke(wert) {
  if (wert == null || wert === '') return 1;
  const n = +wert;
  return Number.isFinite(n) ? Math.max(0, Math.min(3, n)) : 1;
}
/** Gewicht der Nachtfüllung: 0 bis kurz nach Sonnenuntergang, voll ab Sonne ≈ −11,5°; Wolken schlucken bis 40 %, im All nichts. */
export function mondFuell(hs, wolken, raum, staerke = 1) {
  return staerke * glatt(-hs, 0.02, 0.2) * (1 - 0.4 * wolken) * (1 - raum);
}

const ABEND = Object.freeze({ stunde: 17, wetter: 'klar' });
const BEDECKT = Object.freeze({ stunde: 13, wetter: 'bewoelkt' });
export function lichtProbe(params) {
  switch (params.get('lichtprobe')) {
    case 'abend': return ABEND;
    case 'bedeckt': return BEDECKT;
    default: return null;
  }
}
