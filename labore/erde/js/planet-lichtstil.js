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

const ABEND = Object.freeze({ stunde: 17, wetter: 'klar' });
const BEDECKT = Object.freeze({ stunde: 13, wetter: 'bewoelkt' });
export function lichtProbe(params) {
  switch (params.get('lichtprobe')) {
    case 'abend': return ABEND;
    case 'bedeckt': return BEDECKT;
    default: return null;
  }
}
