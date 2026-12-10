// Geländeformen-Baukasten: jede Form ist ein eigenes Modul { name, welle, gewicht(ort), dh(x,y,z,ort,feinste) }.
// ort = { h, gestein, sw[5] (Gesteinsanteile), temp, feuchte, gebirge, see, kueste, meer, hang? }.
import { glatt, trocken } from './hilfen.js?v=20261210-formen3';
import { createErosionsrinnen } from './erosionsrinnen.js?v=20261210-formen3';
import { createSchichtstufen } from './schichtstufen.js?v=20261210-formen3';
import { createDuenenfelder } from './duenenfelder.js?v=20261210-formen3';
import { createKarst } from './karst.js?v=20261210-formen3';
import { createGlazial } from './glazial.js?v=20261210-formen3';
import { createInselberge } from './inselberge.js?v=20261210-formen3';

export const FORMEN = [createErosionsrinnen, createSchichtstufen, createDuenenfelder, createKarst, createGlazial, createInselberge];

const SCHWELLE = 0.12, K = 1 / (1 - SCHWELLE);
/** `aus` = Namen abgeschalteter Formen. anwenden() → Summe der gewichteten Höhenänderungen (m). */
export function createGelaendeformen({ seed = 1, R = 100_000, aus = [] } = {}) {
  const formen = FORMEN.map((f) => f({ seed, R })).filter((f) => !aus.includes(f.name));
  function anwenden(x, y, z, ort, feinste = 1) {
    ort.tr = trocken(ort);                                                  // alle Formen brauchen trockenes Land: einmal rechnen
    if (ort.tr <= SCHWELLE) { ort.tr = -1; return 0; }
    let sum = 0;
    for (let i = 0; i < formen.length; i++) {
      const f = formen[i];
      if (feinste >= f.welle) continue;                                    // Form feiner als die Kachel: nicht rechnen
      let g = f.gewicht(ort);
      if (g <= SCHWELLE) continue;                                         // billige Ablehnung zuerst
      if (feinste > f.welle * 0.5) g *= 1 - glatt(f.welle * 0.5, f.welle, feinste);   // weich ausblenden, kein Sprung zwischen Stufen
      if (g > SCHWELLE) sum += (g - SCHWELLE) * K * f.dh(x, y, z, ort, feinste);   // Schwelle abgezogen: stetig, spart die schwachen Ränder
    }
    ort.tr = -1;                                                            // nicht in fremden ort stehen lassen
    return sum;
  }
  return { anwenden, formen: formen.map((f) => f.name), dispose() {} };
}
