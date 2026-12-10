// Regions-Anzeige (Erweiterung, nur mit ?regionen=1): meldet beim Betreten einer Fantasy-Region ihren Namen
// („Riesenberge“, „Kraterland“ …), damit man die großen Gebiete beim Reisen bemerkt. Prüft zweimal je Sekunde.
// Reine Logik in createRegionMelder (ohne THREE, testbar); createRegionAnzeige ist die Erweiterungs-Hülle.
import { REGION_TYPEN } from './regionen.js';

const NAMEN = {
  riesenberge: 'Riesenberge', kraterland: 'Kraterland', urwald: 'Urwald', wasserwelt: 'Inselmeer', schwebeland: 'Schluchtenland',
};

/** Name einer Region für die Meldung; gewöhnliche Regionen haben keinen. */
export function regionName(typ, lebt) {
  if (typ === 'weltbaum') return lebt ? 'Land des lebenden Weltbaums' : 'Land eines toten Weltbaums';
  return NAMEN[typ] ?? null;
}

/** → { pruefe(x,y,z) → Name oder null }: meldet nur, wenn eine neue Region klar überwiegt (Gewicht > 0.6), nicht im Übergang hin und her. */
export function createRegionMelder(regionen) {
  const aus = { id: 0, typ: '', w: new Float32Array(REGION_TYPEN.length), kern: 1 };
  let letzte = -1;
  return {
    pruefe(x, y, z) {
      const l = Math.hypot(x, y, z) || 1;
      const r = regionen.am(x / l, y / l, z / l, aus);
      if (r.id === letzte || r.w[REGION_TYPEN.indexOf(r.typ)] < 0.6) return null;
      letzte = r.id;
      const baum = regionen.weltbaeume.find((b) => b.id === r.id);
      const name = regionName(r.typ, baum?.lebt);
      return name;
    },
  };
}

export function createRegionAnzeige(welt) {
  const leer = { name: 'regionAnzeige', update() {}, dispose() {} };
  if (!welt.regionen) return leer;
  const melder = createRegionMelder(welt.regionen);
  let t = 0;
  return {
    name: 'regionAnzeige',
    update(dt) {
      t += dt; if (t < 0.5) return; t = 0;
      const name = melder.pruefe(welt.cam.x, welt.cam.y, welt.cam.z);
      if (name) welt.melde(`✦ ${name}`, true);
    },
    dispose() {},
  };
}
