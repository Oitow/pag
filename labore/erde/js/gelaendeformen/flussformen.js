// Flussformen: Flussterrassen, Schwemmkegel an Talausgängen, alte Flussschleifen in der Aue.
// PLATZHALTER (10.12.): Vertrag steht, Ausbau folgt. Vertrag wie alle Formen: { name, welle, gewicht(ort) → 0…1, dh(x, y, z, ort, feinste) → m }.
import { createNoise3D } from '../../../../engine/core/noise.js';
import { glatt, trockenVon } from './hilfen.js?v=20261210-formen4';

export function createFlussformen({ seed }) {
  const n = createNoise3D(seed * 7 + 601);
  return {
    name: 'flussformen',
    entwurf: true,                                                             // entfernen, sobald die Form fertig ist (dann wirkt sie im Spiel)
    welle: 40,
    gewicht(ort) {
      if (ort.talD === undefined || ort.talD > 900) return 0;                    // Platzhalter: nur nah am Tal
      return trockenVon(ort) * (1 - glatt(300, 900, ort.talD));
    },
    dh(x, y, z) { return n(x / 200, y / 200, z / 200) * 1.5; },
  };
}
