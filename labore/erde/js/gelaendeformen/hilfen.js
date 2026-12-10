// Gemeinsame Hilfen der Geländeformen (reine Logik, ohne THREE).
export const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 0…1: wie „trockenes Land“ der Ort ist – 0 im Meer/See, an Küste und in Strandnähe. */
export function trocken(ort) {
  if (ort.meer) return 0;
  return (1 - ort.see) * (1 - Math.min(1, ort.kueste * 2)) * glatt(8, 45, ort.h);
}
/** Steigung (m/m) des groben Geländes am Ort; ort.fall = Einheitsrichtung bergab. Erst beim ersten Zugriff gerechnet. */
export function hangVon(ort) {
  if (ort.hang < 0 && ort.laden) ort.laden();
  return ort.hang < 0 ? 0 : ort.hang;
}
/** Gesteinsanteile [Sandstein, Kalk, Granit, Schiefer, Basalt] (Summe 1). Erst beim ersten Zugriff gerechnet. */
export function swVon(ort) {
  if (!ort.swOk && ort.ladeSw) ort.ladeSw();
  return ort.sw;
}
/** Wie trocken() – einmal je Höhenabfrage in index.js vorgerechnet (ort.tr), sonst direkt. */
export const trockenVon = (ort) => (ort.tr >= 0 ? ort.tr : trocken(ort));
