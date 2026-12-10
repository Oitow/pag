// Prägung der Fantasy-Regionen auf die Geologie: verändert einmal beim Start das grobe Kugelgitter (Höhe, Hub, Klima),
// BEVOR Abfluss, Seen und Erosion gerechnet werden → Meer, Seen und Flüsse passen von selbst zur neuen Landschaft.
// PLATZHALTER (10.12.): Schnittstelle steht (docs/plaene/FANTASY-REGIONEN.md), die Typen folgen.

/** ctx = { n, dir, nb, H, hub, R, zellKante, seed } (Arrays je Gitterzelle, in place ändern).
 *  hoehe(ctx): nach Platten/Grundhöhe/Vulkanen, vor dem Klima. klima(ctx + { temp0, feuchte }): nach dem Klima, vor Abfluss/Erosion. */
export function createPraegung(regionen, { seed = 1, R = 100_000 } = {}) {
  return {
    hoehe(ctx) {},
    klima(ctx) {},
  };
}
