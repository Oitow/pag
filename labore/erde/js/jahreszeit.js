// Jahreszeit für alle Shader in Wildgrund (Plan: docs/plaene/JAHRESZEITEN.md).
// Ein gemeinsames Uniform `uJahr` (Jahresanteil 0…1, 0 = Frühlingsanfang Nord), je Bild aus der Spieluhr gesetzt (planet.js).
// Klima je Instanz/Vertex als vec3 jzKlima = (tMittel °C am Ort, feuchte 0…1, sinBreite) → im Shader
//   jzPhaeno(jzKlima, uJahr) = vec4(laub, herbst, bluete, schnee) · jzGruen(jzKlima, uJahr)   (engine/world/phaenologie.js)
// ?jahr=0.7 hält den Jahresanteil fest und stellt die Uhr auf diesen Tag (Bildvergleiche: gleicher Seed, gleiche Kamera).
export { PHAENOLOGIE_GLSL, phaenologie } from '../../../engine/world/phaenologie.js';

/** Tage je Jahr der Spieluhr (engine/core/zeit.js: tageProJahreszeit 7 × 4). */
export const TAGE_JE_JAHR = 28;
/** Standard-Start: gemäßigter Sommer (Kurzbrief „Einstieg“), Tag 9 = 2. Sommertag. */
export const START_TAG = 9;

const q = new URLSearchParams(globalThis.location?.search ?? '').get('jahr');
/** Fester Jahresanteil aus ?jahr= oder null. */
export const JAHR_ZWANG = q != null && q !== '' && Number.isFinite(+q) ? ((+q % 1) + 1) % 1 : null;

/** Starttag der Uhr: ?jahr= gewinnt, sonst Standard. */
export const startTag = () => (JAHR_ZWANG != null ? 1 + Math.floor(JAHR_ZWANG * TAGE_JE_JAHR) : START_TAG);

/** Gemeinsames Uniform – in Materialien als `uniforms.uJahr = uJahr` einhängen (dasselbe Objekt, nicht kopieren). */
export const uJahr = { value: JAHR_ZWANG ?? (START_TAG - 1 + 9 / 24) / TAGE_JE_JAHR };

/** Je Bild aus planet.js: Jahresanteil der Spieluhr. */
export function setzeJahr(jahr) { uJahr.value = JAHR_ZWANG ?? jahr; }

/** Höhenkorrektur wie klima.tempAm: −6,5 °C je km über dem Meer. */
export const tempInHoehe = (t0, h) => t0 - 0.0065 * Math.max(0, h);

// ---------- Wie eine Art auf die Jahreszeit reagiert (gemeinsam für Nah-Bäume J1 und Fern-Fotos J2) ----------
// typ: 'ohne' (Fels, Pilz, Tier: nur Schnee obenauf) · 'immergruen' (Nadel, Palme, Tropen: Schnee, kein Laubfall)
//      'sommergruen' (Laub färbt sich, fällt, treibt aus) · 'kraut' (Farn, Gras, Wollgras: Grün → Stroh, nicht kahl)
// bluete: Farbe der Frühlingsblüte (r,g,b 0…1) oder null.
// Zonen-Varianten (ahornHerbst …, fichteSchnee …) behalten ihr Kennzeichen als Mindestwert: Goldwald bleibt golden,
// Schneetaiga bleibt verschneit (offene Frage an Goi: im Sommer tauen lassen?).
const SOMMERGRUEN = ['eiche', 'buche', 'ahorn', 'birke', 'weide', 'busch', 'beerenbusch', 'busch_unterholz', 'akazie', 'baobab',
  'kirsche', 'ahornHerbst', 'birkeHerbst', 'bucheHerbst', 'zwergstrauch'];
const IMMERGRUEN = ['fichte', 'tanne', 'kiefer', 'pinie', 'olive', 'palme', 'tropenbaum', 'mammutbaum', 'urwaldriese', 'baumfarn',
  'mangrove', 'krueppelkiefer', 'bambushorst', 'riesenblatt', 'bromelie', 'ginster', 'heidekraut', 'kaktus', 'saeulenkaktus', 'agave',
  'fichteSchnee', 'tanneSchnee', 'kieferSchnee', 'moospolster', 'flechtenbank'];
const KRAUT = ['farn', 'wedelfarn', 'grasbueschel', 'wollgras', 'rohrkolben', 'blume'];
const BLUETE = { kirsche: [1.0, 0.78, 0.86], ginster: [1.0, 0.84, 0.18], beerenbusch: [0.96, 0.95, 0.9], busch: [0.97, 0.94, 0.95] };
/** Mindest-Herbst (Goldwald-Varianten) und Mindest-Schnee (Schneetaiga-Varianten) einer Zonen-Art. */
const MIN_HERBST = { ahornHerbst: 1, birkeHerbst: 1, bucheHerbst: 1 };
const MIN_SCHNEE = { fichteSchnee: 1, tanneSchnee: 1, kieferSchnee: 1 };

/** { typ, bluete, minHerbst, minSchnee } einer Streu-Art. */
export function jzArt(art) {
  const typ = SOMMERGRUEN.includes(art) ? 'sommergruen' : IMMERGRUEN.includes(art) ? 'immergruen' : KRAUT.includes(art) ? 'kraut' : 'ohne';
  return { typ, bluete: BLUETE[art] ?? null, minHerbst: MIN_HERBST[art] ?? 0, minSchnee: MIN_SCHNEE[art] ?? 0 };
}
