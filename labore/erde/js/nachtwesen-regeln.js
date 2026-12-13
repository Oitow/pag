// Nachtwesen (Schemen) – reine Regeln ohne THREE: Anzahl, Erscheinplätze (Seed), Zustandsautomat, Licht-Quellen, HUD.
// Darstellung und Bewegung: nachtwesen.js. Plan/Verträge: docs/plaene/NACHT-GEGNER.md. Test: tests/erde-nachtwesen.test.mjs
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { NACHT_AB } from './nacht-regeln.js';

export const SCHADEN = 6, LEBEN = 5, HIEB_TAKT = 1.4;   // Schaden am Spieler, Leben des Schemens, s zwischen zwei Hieben
export const SPAWN_MIN = 30, SPAWN_MAX = 60;            // m vom Spieler
export const SCHONZEIT = 20;                            // s nach dem Laden ohne Schemen
export const LICHT_SCHEU = 0.5;                         // hellAn darüber: nie betreten, darin fliehen
export const MORGEN = 0.3;                              // dunkelheit darunter: vergehen
const WALD = new Set([2, 3, 4, 9]), OFFEN = new Set([5, 6, 8]);   // Biom-Index wie klima.js

/** Tempo in m/s je Zustand. */
export const TEMPO = Object.freeze({ lauern: 1.3, naehern: 3.4, angriff: 6.5, zurueck: 3.2, fliehen: 6.5, vergehen: 0 });

/** Höchstzahl gleichzeitig: Nacht 1 → 1, danach +1 je Nacht bis 4 (Handy) bzw. 6 (PC). nachtNr zählt ab 1. */
export function hoechstzahl(nachtNr, grob) {
  return Math.max(1, Math.min(grob ? 4 : 6, nachtNr));
}

/** Zielzahl nach Umgebung: Wald/Fundorte etwas mehr, offenes Land weniger. In Nacht 1 immer höchstens 1. */
export function zielzahl(nachtNr, grob, biomNr, nahFund) {
  const max = hoechstzahl(nachtNr, grob);
  if (nachtNr <= 1) return 1;
  const f = (WALD.has(biomNr) ? 1.3 : OFFEN.has(biomNr) ? 0.7 : 1) * (nahFund ? 1.25 : 1);
  return Math.max(1, Math.min(max, Math.round(max * f * 0.85)));
}

/** Darf jetzt ein Schemen erscheinen? */
export function darfErscheinen({ dunkel, sekSeitLaden, hell = 0, wasser = false }) {
  return dunkel >= NACHT_AB && sekSeitLaden >= SCHONZEIT && hell <= 0 && !wasser;
}

/** Deterministischer Erscheinplatz: { winkel (rad), abstand (m) } aus Seed + Nacht + Platznummer + Versuch. */
export function erscheinPlatz(seed, nachtNr, slot, versuch = 0) {
  const r = rng(hashSeed(seed, 'schemen', nachtNr, slot, versuch));
  return { winkel: r() * Math.PI * 2, abstand: SPAWN_MIN + r() * (SPAWN_MAX - SPAWN_MIN), kreis: r() < 0.5 ? -1 : 1, lauer: 4 + r() * 6 };
}

/** Nachtnummer (für die Nacht, die am Abend von `tag` beginnt): Stunden vor 12 gehören zur Nacht des Vortags. */
export const nachtTag = (tag, stunde) => (stunde >= 12 ? tag : tag - 1);

/**
 * Zustandsautomat. lage = { zustand, dunkel, abstand (m zum Spieler), hellSelbst, hellSpieler, stoss, test, lauerT, zurueckT, fliehT, hiebT, bereit }
 * → nächster Zustand. Zeitzähler zählt der Aufrufer herunter.
 */
export function entscheide(l) {
  const z = l.zustand;
  if (z === 'vergehen') return z;
  if (!l.test && l.dunkel < MORGEN) return 'vergehen';
  if (l.stoss || l.hellSelbst > LICHT_SCHEU) return 'fliehen';
  if (z === 'fliehen') return l.fliehT > 0 || l.hellSelbst > 0.05 ? 'fliehen' : 'lauern';
  if (z === 'zurueck') return l.zurueckT > 0 ? 'zurueck' : 'lauern';
  if (l.hellSpieler > LICHT_SCHEU) return 'lauern';      // Spieler im Licht: am Rand lauern
  if (z === 'lauern') return l.lauerT <= 0 && l.abstand < 45 ? 'naehern' : 'lauern';
  if (z === 'naehern') return l.abstand < 2.6 ? 'angriff' : 'naehern';
  if (z === 'angriff') return l.abstand > 5 ? 'naehern' : 'angriff';
  return 'lauern';
}

/** Lichtquellen aus dem Handfeuer-Dienst (Ersatz, wenn es welt.dienste.licht nicht gibt): info = { phase, ort:[x,y,z]|null }. */
export function quellenAusFeuer(info) {
  if (!info?.ort) return [];
  const r = info.phase === 'flamme' ? 12 : info.phase === 'glut' ? 6 : 0;
  return r ? [{ x: info.ort[0], y: info.ort[1], z: info.ort[2], r, art: 'feuer' }] : [];
}

/** Schlag auf einen Schemen → { leben, tot } */
export function treffer(leben, schaden) {
  const rest = Math.max(0, leben - schaden);
  return { leben: rest, tot: rest <= 0 };
}

/** HUD-Zeile aus der Zahl der Schemen, die gerade lauern oder näherkommen. */
export const hudZeile = (n) => (n > 0 ? '👁 Etwas beobachtet dich' : '');
