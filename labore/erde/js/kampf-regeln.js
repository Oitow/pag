// Kampf zu Fuß – reine Regeln (ohne THREE): Waffenwahl, Schadens-Faktoren, Abwehr gegen Angriffe, Bewegungs-Tempo.
// Darstellung, Eingabe und Dienst: kampf-zufuss.js. Test: tests/erde-kampf.test.mjs · Vertrag: docs/plaene/NACHT-GEGNER.md §3
import { waffe as tascheWaffe } from './tiere-regeln.js';

/** Ausdauer-Kosten (Einheiten von 100): Schlag, schwerer Schlag, Ausweichen einmalig, Block je Sekunde und je abgefangenem Treffer. */
export const KAMPF_KOSTEN = Object.freeze({
  schlag: { art: 'einmal', menge: 8, sperrbar: false },
  schwer: { art: 'einmal', menge: 18, sperrbar: false },
  ausweichen: { art: 'einmal', menge: 22, sperrbar: true },
  block: { art: 'dauer', menge: 5, sperrbar: true },
  blockTreffer: { art: 'einmal', menge: 8, sperrbar: false },
});

export const SCHWER_AB = 0.45;      // s Halten → schwerer Schlag
export const AUSWEICH_WEG = 3;      // m Strecke beim Ausweichen (0,4 s)
export const AUSWEICH_ZEIT = 0.4;

// Engine-Waffe (engine/gameplay/nahkampf-daten.js), die zu einer Taschen-Waffe passt (Reichweite, Winkel, Takt)
const ENGINE = { faust: 'faust', axt: 'axt', kupferaxt: 'axt', eisenaxt: 'axt', speer: 'speer', eisenspeer: 'speer', fackel: 'stab' };

/** Waffe in der Hand: Fackel (gehalten) > Taschen-Waffe. → { id, name, schaden, reichweite, engine } (reichweite = Tiere-Regeln, Engine hat eigene) */
export function kampfWaffe(hat, fackelGehalten = false) {
  if (fackelGehalten) return { id: 'fackel', name: 'Fackel', schaden: 1, reichweite: 2.2, engine: 'stab' };
  const w = tascheWaffe(hat);
  return { ...w, engine: ENGINE[w.id] || 'faust' };
}

/** Schaden eines Treffers: Taschen-Schaden × Faktor (schwer = Ladekraft 1…1,8; 3. Kombo-Schlag ×1,3). */
export function schadenFaktor(schlag, kombo = 0, kraft = 1) {
  if (schlag === 'schwer') return Math.max(1, kraft);
  return kombo >= 2 ? 1.3 : 1;
}

/**
 * Angriff auf den Spieler.
 * art: 'biss' | 'kralle' | 'wucht'; abwehr = { block, parade, unverwundbar } (Engine); vorn = Angreifer steht vor dem Spieler;
 * kraft = Ausdauer übrig (Block hält nur mit Kraft).
 * → { schaden, abgewehrt: null | 'block' | 'parade' | 'ausweichen', taumeln: bool (Angreifer), blockKosten }
 */
export function bewerteAngriff(n, art, abwehr, { vorn = true, kraft = true } = {}) {
  const roh = Math.max(0, +n || 0), wucht = art === 'wucht';
  if (abwehr?.unverwundbar) return { schaden: 0, abgewehrt: 'ausweichen', taumeln: false, blockKosten: 0 };
  if (abwehr?.block && vorn && kraft) {
    if (abwehr.parade && !wucht) return { schaden: 0, abgewehrt: 'parade', taumeln: true, blockKosten: 0 };
    return { schaden: roh * 0.5, abgewehrt: 'block', taumeln: false, blockKosten: 1 };
  }
  return { schaden: roh, abgewehrt: null, taumeln: false, blockKosten: 0 };
}

/** Wie schnell geht der Spieler gerade (Faktor 0…1)? Block halb, Schlag laut Engine, ohne Ausdauer 0,6. */
export function laufFaktor({ blockt, phaseFaktor = 1, erschoepft = false, ausweicht = false }) {
  if (ausweicht) return 0;
  return (blockt ? 0.5 : phaseFaktor) * (erschoepft ? 0.6 : 1);
}

/** Dünner Ausdauer-Ring: Anteil → Umfang in Grad (0 = unsichtbar). Nur sichtbar, wenn nicht voll. */
export const ringGrad = (anteil) => (anteil >= 0.999 ? 0 : Math.round(Math.max(0, Math.min(1, anteil)) * 360));
