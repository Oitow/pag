// Kleine, gemeinsame Bestandsmaske. Weltmeter statt Kachel-UV halten die Gruppen über alle LODs zusammen.
import { smoothstep } from '../../../engine/core/math.js';

/** Deckungsfaktor ≤ 1: ein offener Strand, dahinter unregelmäßige Hain-Ränder und Lichtungen. */
export function kuestenWaldFaktor(x, y, z, hoehe, kueste) {
  if (!(kueste > 0) || hoehe >= 110) return 1;
  const einfluss = smoothstep(0.06, 0.55, kueste) * (1 - smoothstep(68, 110, hoehe));
  if (!einfluss) return 1;
  const strand = smoothstep(8, 24, hoehe);
  if (!strand) return 1 - einfluss;
  const haupt = Math.sin(0.024 * x + 0.016 * y - 0.031 * z
    + 0.9 * Math.sin(0.018 * x - 0.028 * y + 0.013 * z));
  const neben = Math.sin(-0.049 * x + 0.034 * y + 0.042 * z);
  const hain = 0.24 + 0.76 * smoothstep(-0.40, 0.46, haupt + 0.34 * neben);
  return 1 - einfluss * (1 - strand * hain);
}

/** Wenige ausgewachsene Randbäume bekommen mehr Präsenz; kein zusätzlicher Baum. */
export function kuestenBaumSkala(waldFaktor, kueste, hoehe, wurf) {
  if (wurf < 0.92 || waldFaktor < 0.67 || hoehe < 20) return 1;
  return 1 + 0.30 * smoothstep(0.25, 0.8, kueste)
    * smoothstep(0.92, 1, wurf) * (1 - smoothstep(70, 110, hoehe));
}
