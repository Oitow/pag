// Unterwuchs in Weltmetern: dasselbe Gebiet hat über alle Kachelgrenzen denselben Wuchsfleck.
import { smoothstep } from '../../../engine/core/math.js';
import { waldDeckung } from './wald-lod.js';

export function waldbodenProfil(x, y, z, feuchte, saat, aus = {}) {
  const phase = (saat & 65535) * (2 * Math.PI / 65536);
  // Breite, gebogene Taschen und kleinere Abwechslung. Kein Kachel- oder Kandidatenindex im Feld.
  const bogen = Math.sin(x * 0.026 + y * 0.047 - z * 0.033 + phase);
  const a = Math.sin(x * 0.082 - y * 0.051 + z * 0.068 + 1.5 * bogen + phase);
  const b = Math.sin(-x * 0.061 - y * 0.095 + z * 0.044 - 0.8 * bogen - phase);
  const dicht = waldDeckung(x, y, z);
  const nass = smoothstep(0.35, 0.85, feuchte);
  // Farne bevorzugen geschützte feuchte Taschen, Gräser helle Lichtungen.
  const farninsel = smoothstep(-0.49, 0.69, a + 0.54 * b + 0.32 * bogen + (nass - 0.5) * 0.62);
  const grasinsel = smoothstep(-0.58, 0.52, -a - 0.45 * b - 0.31 * bogen + 0.55 * (0.45 - dicht));
  aus.farn = 0.25 + 0.75 * farninsel;
  aus.gras = 0.31 + 0.69 * grasinsel;
  return aus;
}

/** Ausdünnungswurf; bleibt vom Weltgenerator-RNG und gespeicherten Instanz-IDs unabhängig. */
export function waldbodenWurf(i, saat, seite, kx, ky) {
  let n = saat ^ Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(seite + 1, 0x85ebca6b)
    ^ Math.imul(kx + 1, 0x1b873593) ^ Math.imul(ky + 1, 0x27d4eb2d);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}
