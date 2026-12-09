// Geländeformen-Baukasten: jede Form ist ein eigenes Modul { name, welle, gewicht(ort), dh(x,y,z,ort,feinste) }.
// ort = { h, gestein, sw[5] (Gesteinsanteile), temp, feuchte, gebirge, see, kueste, meer, hang? }.
import { glatt } from './hilfen.js';
import { createErosionsrinnen } from './erosionsrinnen.js';
import { createSchichtstufen } from './schichtstufen.js';
import { createDuenenfelder } from './duenenfelder.js';
import { createKarst } from './karst.js';
import { createGlazial } from './glazial.js';
import { createInselberge } from './inselberge.js';

export const FORMEN = [createErosionsrinnen, createSchichtstufen, createDuenenfelder, createKarst, createGlazial, createInselberge];

/** `aus` = Namen abgeschalteter Formen. anwenden() → Summe der gewichteten Höhenänderungen (m). */
export function createGelaendeformen({ seed = 1, R = 100_000, aus = [] } = {}) {
  const formen = FORMEN.map((f) => f({ seed, R })).filter((f) => !aus.includes(f.name));
  function anwenden(x, y, z, ort, feinste = 1) {
    let sum = 0;
    for (let i = 0; i < formen.length; i++) {
      const f = formen[i];
      if (feinste >= f.welle) continue;                                    // Form feiner als die Kachel: nicht rechnen
      const fade = 1 - glatt(f.welle * 0.5, f.welle, feinste);              // weich ausblenden, kein Sprung zwischen Stufen
      const g = f.gewicht(ort) * fade;
      if (g > 0.05) sum += g * f.dh(x, y, z, ort, feinste);
    }
    return sum;
  }
  return { anwenden, formen: formen.map((f) => f.name), dispose() {} };
}
