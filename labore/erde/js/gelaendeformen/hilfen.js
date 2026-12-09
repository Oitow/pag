// Gemeinsame Hilfen der Geländeformen (reine Logik, ohne THREE).
export const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 0…1: wie „trockenes Land“ der Ort ist – 0 im Meer/See, an Küste und in Strandnähe. */
export function trocken(ort) {
  if (ort.meer) return 0;
  return (1 - ort.see) * (1 - Math.min(1, ort.kueste * 2)) * glatt(8, 45, ort.h);
}
