// Formt nur das Relief um die Meereslinie, ohne den Meeresspiegel zu verschieben.
import { smoothstep } from '../../../engine/core/math.js';

/** sanft = geschützte Bucht, fels = exponierte Landzunge, beide 0…1. */
export function kuestenProfil(h, hm, sanft, fels) {
  const durchlass = h / 12;
  const bucht = (smoothstep(-50, -18, h) - smoothstep(42, 95, h)) / (1 + durchlass * durchlass);
  // Das Vorzeichen bleibt gleich. Der flache Strand geht in einen breiten Hang über.
  const strand = h * (1 - 0.62 * sanft * bucht);
  // Ein Felsfuß bekommt einen Vorstrand/Schelf; dahinter darf er steil werden.
  const land = 32 * smoothstep(8, 48, strand) * (1 - smoothstep(53, 108, hm));
  const schelf = 5 * smoothstep(0, -26, strand) * smoothstep(-40, -8, hm);
  return strand + fels * (land - schelf);
}

// Wertgitter mit glatter Interpolation: ein Punkt hat auf beiden Seiten einer Gitterkante denselben Wert.
function wert(x, y, z, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const a = smoothstep(0, 1, x - xi), b = smoothstep(0, 1, y - yi), c = smoothstep(0, 1, z - zi);
  const ix = Math.imul(xi, 92837111), iy = Math.imul(yi, 689287499), iz = Math.imul(zi, 283923481);
  const u = (ix + 92837111) | 0, v = (iy + 689287499) | 0, w = (iz + 283923481) | 0;
  const e = mische(hash(ix ^ iy ^ iz ^ seed), hash(u ^ iy ^ iz ^ seed), a);
  const f = mische(hash(ix ^ v ^ iz ^ seed), hash(u ^ v ^ iz ^ seed), a);
  const g = mische(hash(ix ^ iy ^ w ^ seed), hash(u ^ iy ^ w ^ seed), a);
  const h = mische(hash(ix ^ v ^ w ^ seed), hash(u ^ v ^ w ^ seed), a);
  return mische(mische(e, f, b), mische(g, h, b), c);
}
function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) / 2147483648;
}
const mische = (a, b, t) => a + (b - a) * t;

/** Felsrücken und eingetiefte Kehlen. Nur am exponierten Kap; Strand und Hochfläche bleiben unverändert. */
export function kuestenRelief(h, fels, feinste, x, y, z, seed) {
  const band = smoothstep(13, 30, h) * (1 - smoothstep(75, 120, h));
  const lodGrob = 1 - smoothstep(45, 98, feinste);
  if (fels <= 0.02 || band <= 0 || lodGrob <= 0) return 0;
  // Dieselbe langsame Welle kippt die Achse der feineren Kehlen; die Wand wird kein paralleler Kamm.
  const gross = wert(x / 240 + 33.4, y / 240 - 8.6, z / 240 + 7, seed);
  const felskern = fels * smoothstep(0.02, 0.15, fels);
  const lodFein = 1 - smoothstep(13, 37, feinste);
  const basis = felskern * band * lodGrob;
  if (lodFein <= 0) return basis * 9 * gross;
  const a = wert(x / 112 + 5.3 + gross * 0.66, y / 112 + 53.8, z / 112 - 7.3 - gross * 0.47, seed ^ 0x6ab2c427);
  const rinnen = smoothstep(0.06, 0.49, -a);
  const rippen = smoothstep(0.06, 0.58, a);
  // Am unteren Ende der Felswand laufen Kehlen in den Fuß aus; Buckel bleiben darüber breiter.
  return basis * (9 * gross + lodFein * (6 * rippen - 12 * rinnen));
}
