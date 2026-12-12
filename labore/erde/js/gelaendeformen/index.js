// Geländeformen-Baukasten: jede Form ist ein eigenes Modul { name, welle, gewicht(ort), dh(x,y,z,ort,feinste) }.
// ort = { h, gestein, sw[5] (Gesteinsanteile), temp, feuchte, gebirge, see, kueste, kuesteFels, kuesteSanft, meer, hang?, talSuche() }.
// Küstenformen setzen `kueste: true`: Sie laufen auch am Strand (h > 0,3 m, trocken() = 0) und prüfen ihr Gewicht selbst.
import { glatt, trocken } from './hilfen.js?v=20261210-formen5';
import { createErosionsrinnen } from './erosionsrinnen.js?v=20261210-formen5';
import { createSchichtstufen } from './schichtstufen.js?v=20261210-formen5';
import { createDuenenfelder } from './duenenfelder.js?v=20261210-formen5';
import { createKarst } from './karst.js?v=20261210-formen5';
import { createGlazial } from './glazial.js?v=20261210-formen5';
import { createInselberge } from './inselberge.js?v=20261210-formen5';
import { createFlussformen } from './flussformen.js?v=20261210-formen5';
import { createKuestenformen } from './kuestenformen.js?v=20261210-formen5';
import { createTurmkarst } from './turmkarst.js?v=20261212-funde';
import { createBasaltsaeulen } from './basaltsaeulen.js?v=20261212-funde';
import { createTafelberge } from './tafelberge.js?v=20261212-funde';
import { createDrumlins } from './drumlins.js?v=20261212-funde';

export const FORMEN = [createErosionsrinnen, createSchichtstufen, createDuenenfelder, createKarst, createGlazial, createInselberge, createFlussformen, createKuestenformen, createTurmkarst, createBasaltsaeulen, createTafelberge, createDrumlins];

const SCHWELLE = 0.12, K = 1 / (1 - SCHWELLE);
/** `aus` = Namen abgeschalteter Formen. anwenden() → Summe der gewichteten Höhenänderungen (m). */
export function createGelaendeformen({ seed = 1, R = 100_000, aus = [] } = {}) {
  // `entwurf: true` = Form im Aufbau: steht im Register (Vertragstests), wirkt aber noch nicht im Spiel.
  const formen = FORMEN.map((f) => f({ seed, R })).filter((f) => !aus.includes(f.name) && !f.entwurf);
  function anwenden(x, y, z, ort, feinste = 1) {
    ort.tr = trocken(ort);                                                  // Landformen brauchen trockenes Land: einmal rechnen
    const land = ort.tr > SCHWELLE, kueste = ort.kueste > 0.01;
    if (!land && !kueste) { ort.tr = -1; return 0; }
    let sum = 0;
    for (let i = 0; i < formen.length; i++) {
      const f = formen[i];
      if (feinste >= f.welle || (f.kueste ? !kueste : !land)) continue;   // Form feiner als die Kachel / falscher Ort: nicht rechnen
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
