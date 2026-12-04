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
