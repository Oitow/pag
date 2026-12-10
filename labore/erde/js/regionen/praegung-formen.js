// Prägungen "wasserwelt", "urwald", "weltbaum", "schwebeland". Je Zelle, s = geschärftes Gewicht 0…1.
import { glatt, mische } from './praegung-hilfe.js';

export function wasserwelt(c, x, y, z, s, H, hub, rs) {
  const insel = rs.fbm(x, y, z, 11, 3, 3.3) + 0.5 * rs.grat(x, y, z, 24, 2, 8.8) - 0.25;   // Inselmeer
  const land = glatt(0.12, 0.42, insel);
  const hoch = -650 + 1250 * land + 250 * Math.max(0, insel - 0.5) + 60 * rs.fbm(x, y, z, 60, 2, 1);
  const ziel = land < 0.02 && H[c] < hoch ? H[c] : hoch;                             // tiefes Meer bleibt tief: kein Schelf-Fleck in Regionsform
  H[c] = mische(H[c], ziel, s);
  hub[c] *= 1 - 0.85 * s;
}

/** Urwald: sanftes Hügelland mit Bachtälern, nur auf Land (s enthält schon den Landanteil). Hauptwirkung im Klima. */
export function urwald(c, x, y, z, s, H, hub, rs) {
  const huegel = 60 + 140 * (0.5 + 0.5 * rs.fbm(x, y, z, 16, 3, 4.1)) + 50 * rs.fbm(x, y, z, 50, 2, 6);
  H[c] += s * huegel;
  hub[c] *= 1 - 0.8 * s;
}

/** kern: 1 Zellmitte … 0 Grenze. Breiter Hügel unter dem Baum, Land in der Mitte garantiert; außen bleibt das Gelände. */
export function weltbaum(c, x, y, z, s, kern, H, hub, rs) {
  const k = glatt(0.25, 0.9, kern);
  const huegel = 160 + 220 * k + 30 * rs.fbm(x, y, z, 30, 2, 2.2);
  H[c] = mische(H[c], Math.max(H[c], huegel), s * k);
  hub[c] *= 1 - 0.9 * s;
}

/** Schwebeland: Tafelberg-Stufen und tiefe Schluchten, relativ zum Gelände, nur auf Land. */
export function schwebeland(c, x, y, z, s, H, hub, rs) {
  const t = 0.5 + 0.5 * rs.fbm(x, y, z, 7, 2, 7.7);
  const stufe = Math.floor(t * 4), f = t * 4 - stufe;                                   // Tafelberge: Terrassenstufen
  const deck = H[c] + 150 + 380 * (stufe + glatt(0.8, 1, f));
  const q = Math.abs(rs.fbm(x + 0.05 * rs.fbm(x, y, z, 20, 1, 1), y, z, 9, 2, 1.3));  // Schluchten entlang Nulldurchgängen
  const schlucht = 1 - glatt(0.0, 0.075, q);
  const h = mische(deck, Math.max(Math.min(H[c], 80), 20), schlucht);
  H[c] = mische(H[c], h, s);
  hub[c] *= 1 - 0.6 * s;
}
