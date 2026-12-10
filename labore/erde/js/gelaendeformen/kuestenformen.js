// Küstenformen: Strandwälle und Küstendünen hinter sanften Stränden, gehobene Brandungsterrassen an Felsküsten.
// PLATZHALTER (10.12.): Vertrag steht, Ausbau folgt. Vertrag wie alle Formen: { name, welle, gewicht(ort) → 0…1, dh(x, y, z, ort, feinste) → m }.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt } from './hilfen.js?v=20261210-formen4';

export function createKuestenformen({ seed }) {
  const n = createNoise3D(seed * 7 + 607);
  return {
    name: 'kuestenformen',
    entwurf: true,                                                             // entfernen, sobald die Form fertig ist (dann wirkt sie im Spiel)
    kueste: true,                                                              // läuft auch am Strand (index.js)
    welle: 40,
    gewicht(ort) {
      if (ort.meer || ort.see > 0.5 || ort.h < 0.3) return 0;                    // Platzhalter: nur trockener Küstensaum
      return glatt(0.05, 0.4, ort.kueste) * (1 - glatt(40, 90, ort.h));
    },
    dh(x, y, z) { return n(x / 200, y / 200, z / 200) * 1.5; },
  };
}
