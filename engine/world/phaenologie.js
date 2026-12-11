/**
 * @modul    phaenologie
 * @zweck    Jahreszeiten der Pflanzen aus Klima und Jahresanteil: Laub, Herbstfarbe, Blüte, Schnee, Grün – in JS und als gleiches GLSL
 * @api      jahresTemp(tMittel,feuchte,sinBreite,jahr)->°C ; phaenologie(tMittel,feuchte,sinBreite,jahr,out?)->{laub,herbst,bluete,schnee,gruen} ; PHAENOLOGIE_GLSL ; JZ_LAG
 * @beispiel
 *   import { phaenologie, PHAENOLOGIE_GLSL } from '../../engine/world/phaenologie.js';
 *   const p = phaenologie(9, 0.6, Math.sin(50 * Math.PI / 180), uhr.jahresAnteil);   // p.laub, p.herbst …
 *   // Shader: PHAENOLOGIE_GLSL einfügen, dann  vec4 jz = jzPhaeno(klima, uJahr);  // klima = vec3(tMittel, feuchte, sinBreite)
 * @tags     jahreszeit, klima, vegetation, laub, herbst, schnee, bluete, shader
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
// Jahresanteil `jahr`: 0 = Frühlingsanfang Nord (wie engine/core/zeit.js jahresAnteil und labore/erde/js/klima.js).
// Jahresgang der Temperatur wie klima.tempJetzt ohne Tages- und Wettergang: stärker in hohen Breiten und im trockenen
// Kontinentalklima, im Süden um ein halbes Jahr versetzt, Höhepunkt kurz nach der Sonnenwende.
// Pflanzen und Schnee folgen der Temperatur mit Verzögerung (JZ_LAG): Laub kommt im Frühling später und bleibt im Herbst länger,
// Schnee fällt sofort mit der Kälte und taut erst später.

const TAU = Math.PI * 2;
/** Verzögerung (Jahresanteil), mit der Laub und Schnee der Temperatur folgen. */
export const JZ_LAG = 0.05;
const SCHNEE_LAG = 0.06;

/** Glatter Übergang von a nach b (a > b erlaubt: fallend). */
const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const halbkugel = (sinBreite) => (sinBreite < 0 ? -1 : 1);
const amplitude = (feuchte, sinBreite) => 2 + 15 * Math.abs(sinBreite) * (1.1 - 0.4 * feuchte);

/** Temperatur (°C) am Ort zur Jahreszeit, ohne Tagesgang. tMittel = Jahresmittel am Ort (höhenkorrigiert). */
export function jahresTemp(tMittel, feuchte, sinBreite, jahr, lag = 0) {
  return tMittel + amplitude(feuchte, sinBreite) * Math.sin(TAU * (jahr - 0.06 - lag)) * halbkugel(sinBreite);
}

/**
 * Zustand der Pflanzen am Ort (alles 0…1):
 * laub   – Belaubung sommergrüner Bäume (1 = voll, 0 = kahl; auch Trockenzeit-Abwurf in warmen, trockenen Gegenden)
 * herbst – Herbstfärbung des verbliebenen Laubs (gelb/rot; im Trockenklima: dürres Laub)
 * bluete – Frühlingsblüte (kurzer Puls beim Erwärmen)
 * schnee – Schneedecke (Boden, Äste) – fällt mit Frost, taut verzögert
 * gruen  – Saft im Gras (1 = sattgrün, 0 = braun/gelb: Winterruhe oder Sommerdürre)
 * Immergrüne Arten nutzen nur schnee/bluete; welche Art was nutzt, entscheidet das Material.
 */
export function phaenologie(tMittel, feuchte, sinBreite, jahr, out = {}) {
  const s = halbkugel(sinBreite), amp = amplitude(feuchte, sinBreite);
  const phase = TAU * (jahr - 0.06);
  const tJ = tMittel + amp * Math.sin(phase) * s;
  const tLag = tMittel + amp * Math.sin(phase - TAU * JZ_LAG) * s;
  const tSchnee = Math.min(tJ, tMittel + amp * Math.sin(phase - TAU * SCHNEE_LAG) * s);
  const fallend = glatt(0.25, -0.25, Math.cos(phase) * s);
  const sommerLag = Math.sin(phase - TAU * JZ_LAG) * s;
  // Trockenzeit: warme Gegenden unterhalb der Regenwald-Feuchte (Savanne, Baobab: Feuchte bis ~0.66) werfen in der kühlen
  // Jahreshälfte Laub ab; Regenwald (Feuchte > 0.68) bleibt immer grün
  const trocken = glatt(0.68, 0.5, feuchte) * glatt(14, 22, tMittel) * glatt(0.1, -0.6, sommerLag) * 0.85;
  out.laub = glatt(3, 9, tLag) * (1 - trocken);
  out.herbst = Math.max(fallend * glatt(14, 8, tJ), trocken);
  out.bluete = (1 - fallend) * glatt(7, 10.5, tJ) * glatt(16, 12.5, tJ);
  out.schnee = glatt(1.5, -2.5, tSchnee) * glatt(0.04, 0.25, feuchte);
  // Dürre im Gras: gemäßigt-trocken im heißen Sommer (Steppe), tropisch-trocken in der kühlen Trockenzeit (Savanne)
  const tropisch = glatt(14, 22, tMittel);
  const duerre = glatt(0.42, 0.15, feuchte) * glatt(17, 27, tJ) * (1 - tropisch) + glatt(0.7, 0.5, feuchte) * glatt(0.1, -0.6, sommerLag) * tropisch;
  out.gruen = glatt(1, 9, tLag) * (1 - 0.9 * duerre);
  return out;
}

/**
 * Dasselbe als GLSL (WebGL1/2). klima = vec3(tMittel °C, feuchte 0…1, sinBreite), jahr = Jahresanteil 0…1.
 * Liefert: jzTemp(klima, jahr) · jzPhaeno(klima, jahr) = vec4(laub, herbst, bluete, schnee) · jzGruen(klima, jahr).
 */
export const PHAENOLOGIE_GLSL = /* glsl */ `
float jzGlatt(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float jzSeite(vec3 k) { return k.z < 0.0 ? -1.0 : 1.0; }
float jzAmp(vec3 k) { return 2.0 + 15.0 * abs(k.z) * (1.1 - 0.4 * k.y); }
float jzTemp(vec3 k, float jahr) { return k.x + jzAmp(k) * sin(6.2831853 * (jahr - 0.06)) * jzSeite(k); }
vec4 jzPhaeno(vec3 k, float jahr) {
  float s = jzSeite(k), amp = jzAmp(k), ph = 6.2831853 * (jahr - 0.06);
  float tJ = k.x + amp * sin(ph) * s;
  float sL = sin(ph - 6.2831853 * ${JZ_LAG.toFixed(3)}) * s;
  float tLag = k.x + amp * sL;
  float tS = min(tJ, k.x + amp * sin(ph - 6.2831853 * ${SCHNEE_LAG.toFixed(3)}) * s);
  float fallend = jzGlatt(0.25, -0.25, cos(ph) * s);
  float trocken = jzGlatt(0.68, 0.5, k.y) * jzGlatt(14.0, 22.0, k.x) * jzGlatt(0.1, -0.6, sL) * 0.85;
  return vec4(
    jzGlatt(3.0, 9.0, tLag) * (1.0 - trocken),
    max(fallend * jzGlatt(14.0, 8.0, tJ), trocken),
    (1.0 - fallend) * jzGlatt(7.0, 10.5, tJ) * jzGlatt(16.0, 12.5, tJ),
    jzGlatt(1.5, -2.5, tS) * jzGlatt(0.04, 0.25, k.y));
}
float jzGruen(vec3 k, float jahr) {
  float s = jzSeite(k), amp = jzAmp(k), ph = 6.2831853 * (jahr - 0.06);
  float sL = sin(ph - 6.2831853 * ${JZ_LAG.toFixed(3)}) * s;
  float tJ = k.x + amp * sin(ph) * s, tLag = k.x + amp * sL, trop = jzGlatt(14.0, 22.0, k.x);
  float duerre = jzGlatt(0.42, 0.15, k.y) * jzGlatt(17.0, 27.0, tJ) * (1.0 - trop) + jzGlatt(0.7, 0.5, k.y) * jzGlatt(0.1, -0.6, sL) * trop;
  return jzGlatt(1.0, 9.0, tLag) * (1.0 - 0.9 * duerre);
}
`;
