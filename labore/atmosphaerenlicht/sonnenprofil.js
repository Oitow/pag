import { himmelStand } from '../../engine/world/himmel-stand.js';
import { clamp, lerp, smoothstep } from '../../engine/core/math.js';

export const PROFILE = Object.freeze({
  morgen: { titel: 'Morgendunst', stunde: 6.1, wolken: 0.12, dunst: 0.49 },
  mittag: { titel: 'Klarer Tag', stunde: 13, wolken: 0.12, dunst: 0.08 },
  abend: { titel: 'Goldene Stunde', stunde: 18.85, wolken: 0.05, dunst: 0.28 },
  nacht: { titel: 'Mondnacht', stunde: 0.8, wolken: 0.08, dunst: 0.21 },
});

// Reine Lichtdaten: vorhandene Sonnen-/Mondbahn, eigene Abstimmung für den Wald.
// Die Werte mutieren ein wiederverwendbares Ziel; alle Farbtripel sind sRGB.
export function createSonnenprofil() {
  const himmel = himmelStand();
  const wetter = { wolken: 0, nebel: 0 };
  const eingabe = { stunde: 0, jahresAnteil: 0.17, breite: 52, tag: 15, wetter };
  const werte = { himmel, haupt: 0, füll: 0, dichte: 0, sonnenSchein: 0, mondSchein: 0 };
  return function abtasten({ stunde, wolken, dunst }) {
    eingabe.stunde = ((stunde % 24) + 24) % 24;
    wetter.wolken = clamp(wolken, 0, 1);
    wetter.nebel = clamp(dunst, 0, 1) * 0.55;
    himmelStand(eingabe, himmel);
    // Bei ungünstigem Mondstand bleibt der Boden lesbar, ohne ihn tagshell zu machen.
    werte.haupt = himmel.lichtStaerke * lerp(0.65, 1.28, himmel.tag);
    werte.füll = lerp(0.57, 0.86, himmel.tag) * (0.47 + 0.64 * himmel.umgebungStaerke);
    werte.dichte = lerp(0.00115, 0.0058, clamp(dunst, 0, 1)) * (0.85 + 0.15 * himmel.tag);
    werte.sonnenSchein = smoothstep(-0.035, 0.045, himmel.sonneHoehe) * (1 - 0.82 * wetter.wolken);
    werte.mondSchein = smoothstep(0, 0.12, himmel.mondHoehe) * (1 - himmel.tag) * (1 - 0.8 * wetter.wolken);
    return werte;
  };
}
