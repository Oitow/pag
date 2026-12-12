// Ein Gebiet fasst verwandte Klimabiome zusammen. Die Geologie bestimmt weiter
// die normalen Schichten. Die seltenen Beimengungen beginnen je nach Klima tiefer.
import { biom } from './klima.js';

export const GEBIETE = [
  ['frost', 'Frostzinnen', 'frostglas', 'Frostglas', 3, 0x85e6ff, 'quarz'],
  ['taiga', 'Harzwacht', 'glutharz', 'Glutharz', 1.5, 0xf3a744, 'kohle'],
  ['wald', 'Dämmerhain', 'mondstein', 'Mondstein', 1, 0xb5a6fa, 'feuerstein'],
  ['gras', 'Windweiten', 'windkiesel', 'Windkiesel', 1.5, 0xc3e6ac, 'feuerstein'],
  ['sand', 'Sonnenbruch', 'sonnenglas', 'Sonnenglas', 2.5, 0xfed765, 'quarz'],
  ['tropen', 'Smaragdgrund', 'blattkupfer', 'Blattkupfer', 2, 0x43e1b4, 'kupfererz'],
  ['vulkan', 'Aschenkrone', 'gluteisen', 'Gluteisen', 3.5, 0xff6945, 'eisenerz'],
].map(([id,name,stoff,rohstoff,ab,farbe,ertrag]) => Object.freeze({
  id,name,stoff,rohstoff,ab,farbe,ertrag,hinweis: rohstoff + ' ab ' + String(ab).replace('.', ',') + ' m',
}));
export const FUNDNAMEN = Object.fromEntries(GEBIETE.map(g=>[g.stoff,g.rohstoff]));
const klimakarte = [0,0,1,2,2,3,3,4,5,5];
export function gebiet(p) {
  // Höhenkorrektur zurücknehmen, damit Graben nicht die Region wechselt.
  const temp = p.temp + 0.0065 * (Math.max(0,p.h ?? 0) - Math.max(0,(p.h ?? 0) - (p.eingriff || 0)));
  return GEBIETE[p.vulkan > 0.55 ? 6 : klimakarte[biom(temp,p.feuchte)]];
}

// Durchgehende erste Fundschicht, danach schmale Bänder alle vier Meter.
// Tiefe Stollen durchschneiden die Lager quer und liefern ebenfalls Funde.
export function beimengung(p,tiefe) {
  if (!Number.isFinite(p.temp) || !Number.isFinite(p.feuchte)) return null;
  const g = gebiet(p), d = tiefe - g.ab;
  return d >= 0 && (d % 4 < 0.9 || d >= 8) ? g : null;
}
