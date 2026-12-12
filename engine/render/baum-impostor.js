/**
 * @modul    baum-impostor
 * @zweck    Ferne Bäume als „Foto“ des echten Modells: jede Art wird aus N Richtungen und 2 Höhen (seitlich, 40° von oben) in einen Atlas (Farbe + Normale) gerendert und fern als EIN Quad (2 Dreiecke) gezeigt, das sich zur Kamera dreht; Licht aus der gebackenen Normale → sieht aus wie der nahe Baum, kostet fast nichts
 * @api      createBaumImpostor({ renderer, baeume: [{ art, geometrie, karten?: [Textur|null je Gruppe], mittelFarbe?: THREE.Color, schnee?: 0…1 (Schnee nach Normale·oben in die Kartenfarbe backen, wie baumwerk-material) }], richtungen = 8, px = 128, streulicht = 0.28, alphaTest = 0.42, spalten = 1, zone = false, saum = 0.25, mipAlpha = 0, normalStaerke = 1, schrittweise = false, eng = true, jahreszeit = null, umriss = 8 (Ecken des engen Umrisses je Aufnahme, Fächer; 0 = Rechteck wie bis 1.8, engine/render/impostor-umriss) }) · huelle(p, cy, S, richtungen, rand) → [x0, x1, y0, y1] (Instanz-Attribut `ueber` optional, engine/render/ueberblenden, mit Option zone das Attribut `ueberZone` und Abstand im Shader, mit Option spalten liegen Einträge nebeneinander im Atlas, z. B. Varianten – `art` ist nur ein Schlüssel) -> { material, geometrie(art) -> BufferGeometry (Quad, für InstancedMesh), hat(art), weiter(maxBilder = 8) -> fertig, fertig, dispose() }
 *           Jahreszeit (optional): jahreszeit: { glsl: PHAENOLOGIE_GLSL, uJahr: { value }, arten: { [art]: { typ: 'sommergruen'|'immergruen'|…, bluete?: [r,g,b]|null, minHerbst?, minSchnee?, rinde?: [r,g,b] (linear) } } | (art) => {…} }
 *           → Instanz-Attribut `jzKlima` (vec3: tMittel °C, Feuchte, sinBreite – ohne Attribut: Sommer). Laub dünnt aus (Äste dahinter bleiben), Herbstfarbe je Baum (Zufall aus Instanzfarbe, minHerbst > 0: Laub ist schon herbstlich, nicht umfärben), frisches Laub, Blüte, Schnee nach der Foto-Normale.
 *           · jahreszeitTexel(a, laub, zweig?) -> { laub, blatt, sicht } (wie der Shader: Anteile eines Atlas-Texels) · jahreszeitArtWerte(art, schnee) -> [4] (Quad-Attribut impJz)
 * @beispiel
 *   import { createBaumImpostor } from '../../engine/render/baum-impostor.js';
 *   const imp = createBaumImpostor({ renderer, baeume: [{ art: 'eiche', geometrie: eicheGeo }] });
 *   const fern = new THREE.InstancedMesh(imp.geometrie('eiche'), imp.material, 500);   // Instanz-Matrix: Fußpunkt, +Y = oben, Drehung, Skala
 * @tags     render, baum, impostor, billboard, atlas, lod, fern, wald, performance, handy, jahreszeit
 * @version  1.9.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { aktiviereNaturOberflaeche } from './natur-oberflaeche.js';
import { BAUMWERK_SCHNEE_GLSL } from './baumwerk-material.js';
import { UEBER_VERT_KOPF, UEBER_VERT, UEBER_FRAG_KOPF, UEBER_FRAG, UEBER_ZONE_VERT_KOPF } from './ueberblenden.js';
import { umrissPolygon, umrissMitGehrung } from './impostor-umriss.js';

// Schnee in die Aufnahme backen (Farbpass, Mesh steht im Ursprung → Objekt-Normale = Welt-Normale, oben = +Y); gleiche Maske wie nah
function schneeMaterial(m, schnee, rinde) {
  const alt = m.onBeforeCompile, k0 = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, rd) => {
    alt.call(m, sh, rd);
    sh.uniforms.bwSchnee = { value: schnee };
    sh.vertexShader = 'varying vec3 bwUp; varying vec3 bwP; varying vec3 bwN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbwP = position; bwUp = vec3(0.0, 1.0, 0.0); bwN = normal;');
    sh.fragmentShader = BAUMWERK_SCHNEE_GLSL.fragKopf + 'varying vec3 bwN;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ float bwM = bwSchneeMaske(dot(normalize(bwN), bwUp), bwP, ${rinde ? '1.0' : '0.0'}); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.76, 0.84), bwM); }`);   // dunkler als nah: Fotos bekommen zusätzlich Streulicht
  };
  m.customProgramCacheKey = () => k0 + '-schnee' + (rinde ? 'r' : 'l');
  return m;
}

const HOCH = 40 * Math.PI / 180;   // zweite Aufnahme-Höhe (Blick von schräg oben, z. B. Gleiter)
const RAND_TEXEL = 3, RAND_PX = 2;   // Umriss: fester Rand in Atlas-Texeln, fern mindestens so viele Bildpunkte

// ---------- Jahreszeit (Option jahreszeit) ----------
// Alpha des Normalen-Atlas sagt, was ein Texel zeigt: 1 = Rinde, 0,5 = Laub mit Ast dahinter, 0 = nur Laub (leer: Deckung 0).
// Gefiltert (Mips) und durch die Deckung (Alpha des Farb-Atlas) geteilt ergibt a in 0…1 die Anteile – auch für Mischtexel.
// Kahl: Laub-Texel verschwinden per Raster, wo ein Ast dahinter liegt, wird er sichtbar (Rindenfarbe), sonst bleibt ein
// dünner Zweigschleier (JZ_ZWEIG) – so steht im Winter das ganze Astgerüst da wie beim 3D-Baum, nicht nur der sichtbare Stamm.
const JZ_RINDE = 1, JZ_AST = 0.5, JZ_LAUB = 0;
const JZ_ZWEIG = 0.12;
const JZ_RINDE_STANDARD = [0.105, 0.075, 0.052];   // graubraun (linear), wenn die Art keine Rindenfarbe mitbringt
const JZ_TYP_LAUBWERFEND = new Set(['sommergruen']);

/** Anteile eines Atlas-Texels wie im Shader. a = Alpha Normale / Deckung (0…1), laub = Belaubung 0…1.
 *  → { laub: sichtbares Laub, blatt: bleibt in Originalfarbe (Rinde + verbliebenes Laub), sicht: sichtbar insgesamt (+ freigelegte Äste, Zweige) } */
export function jahreszeitTexel(a, laub, zweig = JZ_ZWEIG) {
  const L = Math.min(1, Math.max(0, 2 - 2 * a)), ast = Math.min(1, Math.max(0, 2 * a));
  const blatt = 1 - L + L * laub;
  return { laub: L, blatt, sicht: blatt + L * (1 - laub) * (zweig + (1 - zweig) * ast) };
}

// Art des Eintrags in EINEM Attribut je Quad (Vertex-Attribute sind knapp: Handys haben oft nur 16):
// impJz = (Bits: laubwerfend + 2·Schnee gebacken + 4·(minHerbst·255 + 256·minSchnee·255), Blüte rgb, Rinde rgb, 0), Farben je 8 Bit gepackt.
// Alle Teiler sind Zweierpotenzen und alle Werte < 2^24 → in highp float exakt.
const packe = (rgb) => rgb ? rgb.slice(0, 3).reduce((s, x) => s * 256 + Math.round(Math.min(1, Math.max(0, x)) * 255), 0) : 0;
/** impJz-Werte eines Eintrags (Art-Eigenschaften wie jzArt, schnee = gebackener Schnee des Eintrags). */
export function jahreszeitArtWerte({ typ, bluete = null, minHerbst = 0, minSchnee = 0, rinde = null } = {}, schnee = 0) {
  const q = (x) => Math.round(Math.min(1, Math.max(0, x)) * 255);
  return [(JZ_TYP_LAUBWERFEND.has(typ) ? 1 : 0) + (schnee > 0 ? 2 : 0) + 4 * (q(minHerbst) + 256 * q(minSchnee)), packe(bluete), packe(rinde ?? JZ_RINDE_STANDARD), 0];
}
// Phänologie je Vertex (aus jzKlima + uJahr), mit der Art verrechnet – dieselben Regeln wie die 3D-Bäume (Wildgrund
// wald-baumwerk.js JZ_VERT_KOPF): Zufall je Baum aus Instanzfarbe + Breite, Bäume fallen/färben nicht alle am selben Tag,
// Mindest-Herbst = Laub ist schon herbstlich (Goldwald) → nicht umfärben, aber im Winter kahl.
// vJz = (Laub, Umfärben, Blüte-Anteil, Schnee) · vJzF = (Blüte rgb, frisches Laub) · vJzR = (Rinde rgb, 4·hoch + Zufall je Baum)
const jzVertKopf = (glsl) => `
attribute vec3 jzKlima;
attribute vec4 impJz;
uniform float uJahr;
varying vec4 vJz, vJzF, vJzR;
vec3 jzEntpacke(float p) { return vec3(floor(p / 65536.0), mod(floor(p / 256.0), 256.0), mod(p, 256.0)) / 255.0; }
${glsl}
`;
const JZ_VERT = `
{ vec3 k = jzKlima;
  vec4 jzP = vec4(1.0, 0.0, 0.0, 0.0);
  float jzFrisch = 0.0, jzBaum = 0.5;
#ifdef USE_INSTANCING_COLOR
  jzBaum = fract(sin(dot(instanceColor, vec3(12.9898, 78.233, 37.719)) + k.z * 4321.7) * 43758.5453);
#endif
  if (k.y > 0.0 || k.x != 0.0) {   // ohne Klima (Attribut fehlt): Sommer
    jzP = jzPhaeno(k, uJahr);
    float s = jzSeite(k), ph = 6.2831853 * (uJahr - 0.06);
    jzFrisch = (1.0 - jzGlatt(0.25, -0.25, cos(ph) * s)) * jzGlatt(0.75, 0.2, sin(ph) * s) * jzGlatt(9.0, 3.0, k.x - jzAmp(k));
  }
  float jzLw = mod(impJz.x, 2.0), jzGeb = mod(floor(impJz.x / 2.0), 2.0);
  float jzMinH = mod(floor(impJz.x / 4.0), 256.0) / 255.0, jzMinS = floor(impJz.x / 1024.0) / 255.0;
  float jzUm = jzLw * (jzMinH > 0.0 ? 0.0 : 1.0);
  float jzWechsel = 1.2 * jzP.x * (1.0 - jzP.x);
  float jzHerbst = max(clamp(jzP.y + (jzBaum - 0.5) * 1.2 * jzP.y * (1.0 - jzP.y), 0.0, 1.0), jzMinH);
  vJz = vec4(mix(1.0, clamp(jzP.x + (jzBaum - 0.5) * jzWechsel, 0.0, 1.0), jzLw), jzUm * jzHerbst,
    jzP.z * 0.5 * step(0.5, impJz.y), max(jzP.w, jzMinS) * (1.0 - jzGeb));
  vJzF = vec4(jzEntpacke(impJz.y), jzUm * jzFrisch * jzP.x);
  vJzR = vec4(jzEntpacke(impJz.z), iHoch * 4.0 + jzBaum); }
`;
// Nach dem Farb-Atlas (impFarbe, Deckung in impFarbe.a): ausdünnen, färben (Formeln wie JZ_FRAG_KOPF der 3D-Bäume), freigelegte Äste
const JZ_FRAG = `
vec4 impN4 = texture2D(impNormal, vImpUv);
float jzA = clamp(impN4.a / max(impFarbe.a, 1e-4), 0.0, 1.0);
float jzL = min(1.0, 2.0 - 2.0 * jzA), jzAst = min(1.0, 2.0 * jzA);
float jzBlatt = 1.0 - jzL + jzL * vJz.x;
float jzSicht = jzBlatt + jzL * (1.0 - vJz.x) * (${JZ_ZWEIG.toFixed(3)} + ${(1 - JZ_ZWEIG).toFixed(3)} * jzAst);
float jzH = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));   // Bildschirm-Raster: fein in jeder Entfernung
if (jzH >= jzSicht) discard;
float jzRinde = 1.0 - jzL, jzFrei = 0.0;
{ vec3 c = impFarbe.rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float jzHoch = step(2.0, vJzR.w);
  vec3 ziel = mix(vec3(0.86, 0.60, 0.10), vec3(0.72, 0.20, 0.06), vJzR.w - 4.0 * jzHoch);   // Herbstton je Baum
  c = mix(c, ziel * (min(l, 0.3) * 1.15 / dot(ziel, vec3(0.2126, 0.7152, 0.0722))), vJz.y * jzL);   // Herbst: Ton der Zielfarbe, Helligkeit des Laubs
  c *= 1.0 + vec3(0.2, 0.14, -0.3) * vJzF.w * jzL;                                                    // frisches Laub: heller, gelbgrün
  float jzH2 = fract(52.9829189 * fract(dot(gl_FragCoord.xy + vec2(19.0, 7.0), vec2(0.00583715, 0.06711056))));
  if (jzH2 < vJz.z * jzL) c = vJzF.rgb * (0.3 + 0.8 * min(l, 0.4));                                   // Blüte (wie Blattkarten: ein Teil blüht)
  if (jzH >= jzBlatt) { c = vJzR.rgb; jzRinde = 1.0; jzFrei = 1.0; }   // Laub gefallen: Ast dahinter (Normale im Atlas gehört dem Laub)
  impFarbe.rgb = c; }
`;
// Schnee obenauf nach der Normale des Fotos (Aufnahme-Raum: oben = (0, cos e, sin e)); Maske wie baumwerk-material.
// Freigelegte Äste haben im Atlas die Normale des Laubs davor → nur ein schmaler Schneestreif (im Mittel ~ein Viertel).
const JZ_SCHNEE = `
{ float jzE = step(2.0, vJzR.w) * ${HOCH.toFixed(4)};
  float jzK = dot(normalize(iN), vec3(0.0, cos(jzE), sin(jzE))) - (1.0 - vJz.w) * 1.3 + 0.12 - jzRinde * 0.6;
  float jzM = mix(smoothstep(0.0, 0.3, jzK) * (0.88 - jzRinde * 0.2), 0.25 * vJz.w, jzFrei) * min(1.0, vJz.w * 10.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.76, 0.84), jzM); }
`;

const vertKopf = (zone, umriss = 0) => (zone ? UEBER_ZONE_VERT_KOPF : UEBER_VERT_KOPF) + (umriss ? `
attribute vec3 impUmr;   // Ecke, Eintrag, S (ein Attribut: WebGL2 hat nur 16 Plätze)
uniform sampler2D impUmriss;
uniform vec2 impPixel;   // Meter je Bildpunkt: x · Abstand + y (perspektivisch / orthografisch)
uniform float impRand0;` : '') + `
attribute float impZeile, impSpalte;
attribute vec2 impUv;
attribute float impMitte;
uniform float impRichtungen, impZeilen, impSpalten;
varying vec2 vImpUv;
varying vec3 vImpSeite, vImpOben, vImpZu;
`;
// Quad steht im Fußpunkt der Instanz, dreht sich um deren +Y zur Kamera; Bild = die Aufnahme aus der passenden Richtung
const vertProjekt = (zone, jz = false, umriss = 0) => (zone ? '' : UEBER_VERT) + `
mat4 iM = modelMatrix * instanceMatrix;
vec3 iBasis = iM[3].xyz;
${zone ? 'vUeber = ueberZoneWert(length(iBasis));' : ''}
float iS = length(iM[1].xyz);
vec3 iOben = iM[1].xyz / iS;
vec3 iMitte = iBasis + iOben * impMitte * iS;
vec3 iBlick = normalize(cameraPosition - iMitte);
vec3 iFlach = iBlick - iOben * dot(iBlick, iOben);
float iL = length(iFlach);
vec3 iZuH = iL > 1e-4 ? iFlach / iL : normalize(iM[2].xyz);
float iWinkel = atan(dot(iZuH, normalize(iM[0].xyz)), dot(iZuH, normalize(iM[2].xyz)));
float iBild = mod(floor(iWinkel / 6.2831853 * impRichtungen + 0.5), impRichtungen);
float iHoch = dot(iBlick, iOben) > 0.34 ? 1.0 : 0.0;          // ab ~20° von oben: Aufnahme von schräg oben
// Blickrichtung des gewählten Bildes (wie bei der Aufnahme) → Quad steht senkrecht dazu, um die Baummitte
float iE = iHoch * ${HOCH.toFixed(4)};
vec3 iZu = normalize(iZuH * cos(iE) + iOben * sin(iE));
vec3 iSeite = normalize(cross(iOben, iZuH));
vec3 iAuf = cross(iZu, iSeite);
${umriss ? `int iZ = int((impUmr.y * 2.0 + iHoch) * impRichtungen + iBild + 0.5), iEk = int(impUmr.x + 0.5);
vec4 iT = texelFetch(impUmriss, ivec2(iEk, iZ), 0);
float iD = max(0.0, ${RAND_PX.toFixed(1)} * (impPixel.x * length(cameraPosition - iMitte) + impPixel.y) / iS - impUmr.z * impRand0);
vec2 iXY = clamp(iT.xy + iT.zw * iD, -impUmr.z, impUmr.z);
vec2 iUv = (iXY + impUmr.z) / (2.0 * impUmr.z);` : 'vec2 iXY = position.xy, iUv = impUv;'}
vImpUv = vec2((impSpalte * impRichtungen + iBild + iUv.x) / (impRichtungen * impSpalten), (impZeile * 2.0 + iHoch + iUv.y) / impZeilen);
vImpSeite = iSeite; vImpOben = iAuf; vImpZu = iZu;
vec4 mvPosition = viewMatrix * vec4(iMitte + (iSeite * iXY.x + iAuf * iXY.y) * iS, 1.0);
gl_Position = projectionMatrix * mvPosition;
${zone ? 'if (vUeber < 0.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);' : ''}
${jz ? JZ_VERT : ''}`;

/** Rechteck (x0, x1, y0, y1) in der Bildebene, das den Baum in ALLEN Aufnahmen umschließt (Punkte p wie bei der Aufnahme
 *  projiziert: Kamera-Achsen von lookAt mit oben = +Y), plus Rand, höchstens ±S. */
export function huelle(p, cy, S, richtungen, rand = 0) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let k = 0; k < richtungen * 2; k++) {
    const th = ((k % richtungen) / richtungen) * Math.PI * 2, e = k < richtungen ? 0 : HOCH;
    const wx = Math.sin(th) * Math.cos(e), wy = Math.sin(e), wz = Math.cos(th) * Math.cos(e);
    const l = Math.hypot(wz, wx), ax = wz / l, az = -wx / l;          // Bild-x = oben × w
    const bx = wy * az, by = wz * ax - wx * az, bz = -wy * ax;         // Bild-y = w × x
    for (let i = 0; i < p.length; i += 3) {
      const X = p[i] * ax + p[i + 2] * az, Y = p[i] * bx + (p[i + 1] - cy) * by + p[i + 2] * bz;
      if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
    }
  }
  if (!(x0 <= x1 && y0 <= y1)) return [-S, S, -S, S];
  return [Math.max(-S, x0 - rand), Math.min(S, x1 + rand), Math.max(-S, y0 - rand), Math.min(S, y1 + rand)];
}

/** Punkte p (x, y, z …) in der Bildebene der Aufnahme k (0 … 2·richtungen − 1, wie huelle) → [X0, Y0, X1, Y1, …] (Meter). */
export function aufnahmePunkte(p, cy, k, richtungen) {
  const th = ((k % richtungen) / richtungen) * Math.PI * 2, e = k < richtungen ? 0 : HOCH;
  const wx = Math.sin(th) * Math.cos(e), wy = Math.sin(e), wz = Math.cos(th) * Math.cos(e);
  const l = Math.hypot(wz, wx), ax = wz / l, az = -wx / l, bx = wy * az, by = wz * ax - wx * az, bz = -wy * ax;
  const aus = new Float32Array((p.length / 3) * 2);
  for (let i = 0, j = 0; i < p.length; i += 3, j += 2) { aus[j] = p[i] * ax + p[i + 2] * az; aus[j + 1] = p[i] * bx + (p[i + 1] - cy) * by + p[i + 2] * bz; }
  return aus;
}

// Umriss je Aufnahme (Option umriss): konvexes Polygon mit `ecken` Ecken, sonst das Rechteck dieser einen Aufnahme
function aufnahmeUmriss(pk, ecken, rand, S) {
  const poly = umrissPolygon(pk, { ecken, rand, grenze: S });
  if (poly) return poly;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < pk.length; i += 2) { x0 = Math.min(x0, pk[i]); x1 = Math.max(x1, pk[i]); y0 = Math.min(y0, pk[i + 1]); y1 = Math.max(y1, pk[i + 1]); }
  if (!(x0 <= x1)) { x0 = y0 = -S; x1 = y1 = S; }
  const a = Math.max(-S, x0 - rand), b = Math.min(S, x1 + rand), c = Math.max(-S, y0 - rand), d = Math.min(S, y1 + rand);
  const r4 = [a, c, b, c, b, d, a, d], aus = new Float32Array(ecken * 2);
  for (let i = 0; i < ecken; i++) { aus[2 * i] = r4[2 * Math.min(i, 3)]; aus[2 * i + 1] = r4[2 * Math.min(i, 3) + 1]; }
  return aus;
}

/** Atlas bauen: Zeile = Art, Spalte = Richtung. Ursprung der Geometrien am Fußpunkt, +Y oben, Meter. */
// saum: Helligkeit der Randfarbe (× mittlere Kronenfarbe) – 1 = keine dunklen Umrisse in der Ferne (alt 0.25)
// normalStaerke: < 1 mischt die gebackene Normale mit „zur Kamera“ → keine dunklen Ränder an der Krone (1 = wie bisher)
// kantenfarbe: RGB und Normale nur aus bedeckten Atlas-Texeln mitteln, nicht mit dem leeren Rand.
// mipAlpha: Deckkraft mit der Entfernung (Mip-Stufe) anheben → Kronen bleiben geschlossen statt zu „Krümeln“ zu zerfallen
// eng: Anzeige-Quad nur so groß wie der Baum in irgendeiner Aufnahme (+3 Texel Rand) statt des ganzen Quadrats –
//      gleiches Bild, aber ~40–70 % weniger Pixel, die Atlas lesen und dann verworfen werden (Wald: Überzeichnen sinkt)
// jahreszeit: { glsl, uJahr, arten } – Fotos folgen der Jahreszeit (siehe Kopf); ohne die Option bleibt alles wie in 1.7.
export function createBaumImpostor({ renderer, baeume, richtungen = 8, px = 128, streulicht = 0.28, alphaTest = 0.42, spalten = 1, zone = false, saum = 0.25, mipAlpha = 0, normalStaerke = 1, kantenfarbe = false, schrittweise = false, eng = true, jahreszeit = null, umriss = 8 } = {}) {
  const jz = jahreszeit?.glsl && jahreszeit.uJahr ? jahreszeit : null;
  spalten = Math.max(1, Math.min(spalten | 0, baeume.length));
  const n = Math.max(1, Math.ceil(baeume.length / spalten));
  const limit = renderer.capabilities.maxTextureSize;
  px = Math.min(px, Math.floor(limit / Math.max(richtungen * spalten, n * 2)));
  if (px < 1) throw new RangeError('Baum-Atlas überschreitet die maximale Texturgröße.');
  const W = richtungen * px * spalten, H = n * 2 * px;
  // umriss: je Aufnahme ein enges Polygon (RGBA32F, ein Texel je Ecke = x, y, Gehrung; Zeile = Eintrag·2·richtungen + Aufnahme).
  // Fern wächst der Rand im Shader um ~2 Bildpunkte (Gehrung): Mip-Stufen verschmieren die Krone über ihren Umriss hinaus.
  umriss = umriss > 0 ? Math.max(4, Math.min(16, (umriss + 1) & ~1)) : 0;
  if (baeume.length * 2 * richtungen > limit) umriss = 0;
  const umrissDaten = umriss ? new Float32Array(baeume.length * 2 * richtungen * umriss * 4) : null;
  const umrissTex = umriss ? new THREE.DataTexture(umrissDaten, umriss, baeume.length * 2 * richtungen, THREE.RGBAFormat, THREE.FloatType) : null;
  if (umrissTex) { umrissTex.minFilter = umrissTex.magFilter = THREE.NearestFilter; umrissTex.generateMipmaps = false; }
  const ziel = (srgb) => {
    const rt = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: true });
    rt.texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return rt;
  };
  const farbRT = ziel(true), normRT = ziel(false);
  const farbMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // Jahreszeit: Alpha = was der Texel zeigt (JZ_RINDE/JZ_AST/JZ_LAUB). Ohne Karten (eine Gruppe, nur Vertexfarben) gilt
  // grünliche Farbe als Laub mit Ästen dahinter, sonst Rinde.
  const normMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexColors: !!jz,
    vertexShader: jz ? `varying vec3 vN; varying float vLaub;\nvoid main() { vN = normalize(normalMatrix * normal); vLaub = color.g > color.r * 1.1 ? 1.0 : 0.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
      : 'varying vec3 vN;\nvoid main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: jz ? `varying vec3 vN; varying float vLaub;\nvoid main() { gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, vLaub > 0.5 ? ${((JZ_AST + JZ_LAUB) / 2).toFixed(3)} : ${JZ_RINDE.toFixed(1)}); }`
      : 'varying vec3 vN;\nvoid main() { gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 1.0); }',
  });
  // scharf (nur mit kantenfarbe, Laubgruppen): Alpha aus einer schärferen Mip-Stufe (Bias −2,5), Alpha-Test 0,5, bedeckt = Alpha 1.
  // In kleinen Aufnahmen mitteln sich feine Nadeln sonst unter 0,5 (Nadelbäume nur Stamm + Äste); Deckung per Blending
  // aufsummieren machte dagegen jede Krone zum lückenlosen Klumpen. Scharf bleiben Lücken und Zweigstruktur erhalten.
  const normKarte = (map, scharf = false, alpha = 1) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { map: { value: map } },
    vertexShader: 'varying vec3 vN; varying vec2 vUv;\nvoid main() { vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; varying vec3 vN; varying vec2 vUv;\nvoid main() { if (texture2D(map, vUv${scharf ? ', -2.5' : ''}).a < 0.5) discard; gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, ${alpha.toFixed(3)}); }`,
  });
  // Jahreszeit: Äste hinter dem Laub – Rinde noch einmal ohne Tiefentest, nur Alpha = max(Alpha, JZ_AST), Farbe bleibt
  const astMat = (map) => {
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { map: { value: map } }, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D map; varying vec2 vUv;\nvoid main() { if (texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, ${JZ_AST.toFixed(3)}); }`,
    });
    return m;
  };
  const kartenMat = (k, g, schnee) => {
    const scharf = kantenfarbe && g > 0;   // Gruppe 0 = Rinde, danach Laub
    const m = new THREE.MeshBasicMaterial({ map: k, alphaTest: 0.5, vertexColors: true, side: THREE.DoubleSide });
    if (scharf) {
      const k0 = m.customProgramCacheKey();
      m.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a = opacity * texture2D(map, vMapUv, -2.5).a;')
          .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.a = 1.0;');
      };
      m.customProgramCacheKey = () => k0 + '-scharf';
    }
    return [schnee > 0 ? schneeMaterial(m, schnee, g === 0) : m, normKarte(k, scharf, jz ? (g === 0 ? JZ_RINDE : JZ_LAUB) : 1), jz && g === 0 ? astMat(k) : null];
  };
  aktiviereNaturOberflaeche(farbMat);
  aktiviereNaturOberflaeche(normMat, { farbe: false });
  const szene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), mesh = new THREE.Mesh(undefined, farbMat);
  szene.add(mesh);
  const quads = new Map(), schwarz = new THREE.Color(0);

  // Iterator hält pro Baum Kamera und Aufnahmeposition. Der Atlas wird erst vollständig veröffentlicht.
  function* aufnahmen() {
    for (const [nr, { art, geometrie, karten, mittelFarbe, schnee = 0 }] of baeume.entries()) {
      const zeile = Math.floor(nr / spalten), spalte = nr % spalten, x0 = spalte * richtungen * px;
      geometrie.computeBoundingBox();
      const bb = geometrie.boundingBox, h = bb.max.y;
      let rxz = 0;
      const p = geometrie.attributes.position.array, c = geometrie.attributes.color.array, mittelF = [0, 0, 0];
      for (let i = 0; i < p.length; i += 3) {
        rxz = Math.max(rxz, Math.hypot(p[i], p[i + 2]));
        if (p[i + 1] > h * 0.5) { mittelF[0] += c[i]; mittelF[1] += c[i + 1]; mittelF[2] += c[i + 2]; }
      }
      if (mittelFarbe) { mittelF[0] = mittelFarbe.r; mittelF[1] = mittelFarbe.g; mittelF[2] = mittelFarbe.b; }
      // Texturierte Bäume (z. B. Baumwerk): je Geometrie-Gruppe eine Karte (oder null) → Farbe = Karte × Vertexfarbe, Alpha-Test 0.5
      const eigene = karten ? karten.map((k, g) => k ? kartenMat(k, g, schnee) : null) : null;
      const farbeMat = schnee > 0 && !eigene ? schneeMaterial(aktiviereNaturOberflaeche(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), schnee, false) : farbMat;
      const passMat = (basis, j) => eigene ? geometrie.groups.map((_, g) => eigene[g]?.[j] ?? basis) : basis;
      const astPass = eigene?.some((paar) => paar?.[2]) ? passMat(null, 2) : null;   // Jahreszeit: nur Rinde, ohne Tiefentest
      // Quadrat um den ganzen Baum (auch schräg von oben gesehen), Mitte in halber Höhe
      const cy = h * 0.5, S = Math.max(h * 0.5, rxz, 0.5 * (h * Math.cos(HOCH) + 2 * rxz * Math.sin(HOCH))) * 1.04;
      const D = S * 4;
      Object.assign(cam, { left: -S, right: S, top: S, bottom: -S, near: 0.1, far: D + S * 2 });
      cam.updateProjectionMatrix();
      mesh.geometry = geometrie;
      // Rand-Farbe = mittlere Kronenfarbe mit Alpha 0 → keine dunklen Säume in den Mipmaps
      const summe = Math.max(1e-6, (mittelF[0] + mittelF[1] + mittelF[2]) / 3) ;
      const rand = new THREE.Color(mittelF[0] / summe * saum, mittelF[1] / summe * saum, mittelF[2] / summe * saum);
      try {
      for (const [rt, mat, klar] of [[farbRT, passMat(farbeMat, 0), rand], [normRT, passMat(normMat, 1), new THREE.Color(0.5, 0.5, 1)]]) {
        mesh.material = mat;
        renderer.setRenderTarget(rt);
        for (let k = 0; k < richtungen * 2; k++) {
          const th = ((k % richtungen) / richtungen) * Math.PI * 2, e = k < richtungen ? 0 : HOCH, z2 = zeile * 2 + (k < richtungen ? 0 : 1);
          cam.position.set(Math.sin(th) * Math.cos(e) * D, cy + Math.sin(e) * D, Math.cos(th) * Math.cos(e) * D);
          cam.up.set(0, 1, 0);
          cam.lookAt(0, cy, 0);
          rt.viewport.set(x0 + (k % richtungen) * px, z2 * px, px, px);
          rt.scissor.set(x0 + (k % richtungen) * px, z2 * px, px, px);
          rt.scissorTest = true;
          renderer.setRenderTarget(rt);
          renderer.setClearColor(kantenfarbe ? schwarz : klar, 0);
          renderer.clear(true, true, false);
          renderer.render(szene, cam);
          if (rt === normRT && astPass) { mesh.material = astPass; renderer.render(szene, cam); mesh.material = mat; }
          if (umriss && rt === farbRT) umrissDaten.set(umrissMitGehrung(aufnahmeUmriss(aufnahmePunkte(p, cy, k, richtungen), umriss, RAND_TEXEL * (2 * S) / px, S)), (nr * 2 * richtungen + k) * umriss * 4);   // je Aufnahme: verteilt die Rechnung auf die Bilder
          yield;
        }
      }
      } finally { eigene?.forEach((paar) => paar?.forEach((m) => m?.dispose())); if (farbeMat !== farbMat) farbeMat.dispose(); }   // auch bei Abbruch (dispose während der Aufnahme)
      // Anzeige-Quad (um die Baummitte: x quer, y hoch; impMitte = Höhe der Mitte)
      const u = (x) => (x + S) / (2 * S);
      const q = new THREE.BufferGeometry();
      let ecken = 4, pos, uv;
      if (umriss) {   // Fächer aus `umriss` Ecken; der Shader holt die Ecken der gewählten Aufnahme aus umrissTex
        ecken = umriss;
        const p0 = umrissDaten.subarray(nr * 2 * richtungen * umriss * 4, (nr * 2 * richtungen + 1) * umriss * 4);
        pos = []; uv = [];
        for (let i = 0; i < ecken; i++) { pos.push(p0[4 * i], p0[4 * i + 1], 0); uv.push(u(p0[4 * i]), u(p0[4 * i + 1])); }
        q.setAttribute('impUmr', new THREE.Float32BufferAttribute(Array.from({ length: ecken }, (_, i) => [i, nr, S]).flat(), 3));
        const idx = [];
        for (let i = 1; i < ecken - 1; i++) idx.push(0, i, i + 1);
        q.setIndex(idx);
      } else {
        const [qx0, qx1, qy0, qy1] = eng ? huelle(p, cy, S, richtungen, 3 * (2 * S) / px) : [-S, S, -S, S];
        pos = [qx0, qy0, 0, qx1, qy0, 0, qx1, qy1, 0, qx0, qy1, 0];
        uv = [u(qx0), u(qy0), u(qx1), u(qy0), u(qx1), u(qy1), u(qx0), u(qy1)];
        q.setIndex([0, 1, 2, 0, 2, 3]);
      }
      const je = (w) => new Array(ecken).fill(w);
      q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      q.setAttribute('impMitte', new THREE.Float32BufferAttribute(je(cy), 1));
      q.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: ecken }, () => [0, 0, 1]).flat(), 3));
      q.setAttribute('impUv', new THREE.Float32BufferAttribute(uv, 2));
      q.setAttribute('impZeile', new THREE.Float32BufferAttribute(je(zeile), 1));
      q.setAttribute('impSpalte', new THREE.Float32BufferAttribute(je(spalte), 1));
      if (jz) {   // Art des Eintrags für die Jahreszeit (je Quad konstant)
        const w = jahreszeitArtWerte((typeof jz.arten === 'function' ? jz.arten(art) : jz.arten?.[art]) ?? {}, schnee);
        q.setAttribute('impJz', new THREE.Float32BufferAttribute(Array.from({ length: ecken }, () => w).flat(), 4));
      }
      q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, cy, 0), S * 1.5);
      quads.set(art, q);
    }

    if (umrissTex) umrissTex.needsUpdate = true;
    // Three.js erzeugt Mipmaps nach renderer.render(). Erst nach der letzten Aufnahme
    // einschalten und je Textur einen leeren Renderdurchlauf auslösen.
    szene.remove(mesh);
    for (const rt of [farbRT, normRT]) {
      rt.scissorTest = false;
      rt.viewport.set(0, 0, W, H);
      rt.scissor.set(0, 0, W, H);
      rt.texture.generateMipmaps = true;
      renderer.setRenderTarget(rt);
      renderer.render(szene, cam);
    }
    farbMat.dispose(); normMat.dispose();
  }

  const arbeit = aufnahmen();
  let fertig = false, entsorgt = false;
  function weiter(maxBilder = 8) {
    if (fertig || entsorgt) return fertig;
    const ziel = renderer.getRenderTarget(), seite = renderer.getActiveCubeFace(), ebene = renderer.getActiveMipmapLevel();
    const autoClear = renderer.autoClear, alpha = renderer.getClearAlpha(), farbe = renderer.getClearColor(new THREE.Color());
    renderer.autoClear = false;
    try {
      for (let i = 0; i < maxBilder && !fertig; i++) fertig = arbeit.next().done;
      return fertig;
    } finally {
      renderer.setRenderTarget(ziel, seite, ebene);
      renderer.autoClear = autoClear;
      renderer.setClearColor(farbe, alpha);
    }
  }

  const material = new THREE.MeshStandardMaterial({ map: farbRT.texture, alphaTest, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  material.onBeforeCompile = (sh) => {
    sh.uniforms.impRichtungen = { value: richtungen };
    sh.uniforms.impZeilen = { value: n * 2 };
    sh.uniforms.impSpalten = { value: spalten };
    sh.uniforms.impNormal = { value: normRT.texture };
    if (umrissTex) Object.assign(sh.uniforms, { impUmriss: { value: umrissTex }, impPixel: pixelU, impRand0: { value: RAND_TEXEL * 2 / px } });
    if (jz) sh.uniforms.uJahr = jz.uJahr;   // dasselbe Objekt (je Bild gesetzt), nicht kopiert
    sh.vertexShader = vertKopf(zone, umriss) + (jz ? jzVertKopf(jz.glsl) : '') + sh.vertexShader.replace('#include <project_vertex>', vertProjekt(zone, !!jz, umriss));
    sh.fragmentShader = UEBER_FRAG_KOPF + 'uniform sampler2D impNormal;\nvarying vec2 vImpUv;\nvarying vec3 vImpSeite, vImpOben, vImpZu;\n' + (jz ? 'varying vec4 vJz, vJzF, vJzR;\n' : '') + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + UEBER_FRAG)
      .replace('#include <map_fragment>', `
vec4 impFarbe = texture2D(map, vImpUv);
${kantenfarbe ? `// Der Atlas speichert Alpha=1 für bedeckte und RGB=0/Alpha=0 für leere Texel.
  // Filterung liefert die Summe der bedeckten RGB-Werte; durch die rohe Deckung teilen.
  float impInvDeckung = 1.0 / max(impFarbe.a, 0.0001);
  impFarbe.rgb *= impInvDeckung;` : ''}
${jz ? JZ_FRAG : ''}
${mipAlpha > 0 ? `vec2 tg = vImpUv * vec2(textureSize(map, 0));
  float tm = max(0.0, 0.5 * log2(max(dot(dFdx(tg), dFdx(tg)), dot(dFdy(tg), dFdy(tg)))));
  impFarbe.a *= 1.0 + tm * ${mipAlpha.toFixed(3)};` : ''}
diffuseColor *= impFarbe;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
{ vec3 iN = ${jz ? 'impN4.xyz' : 'texture2D(impNormal, vImpUv).xyz'}${kantenfarbe ? ' * impInvDeckung' : ''} * 2.0 - 1.0;
${jz ? JZ_SCHNEE : ''}
  iN = normalize(mix(vec3(0.0, 0.35, 1.0), iN, ${normalStaerke.toFixed(3)}));
  normal = normalize((viewMatrix * vec4(normalize(vImpSeite * iN.x + vImpOben * iN.y + vImpZu * iN.z), 0.0)).xyz); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${streulicht.toFixed(3)};`);
  };
  const pixelU = { value: new THREE.Vector2(2 * Math.tan(Math.PI / 6) / 900, 0) }, groesse = new THREE.Vector2();
  if (umrissTex) material.onBeforeRender = (r, _szene, kamera) => {   // Meter je Bildpunkt für den fernen Rand des Umrisses
    const ziel = r.getRenderTarget(), h = Math.max(1, ziel ? ziel.height : r.getDrawingBufferSize(groesse).y), w = 2 / (kamera.projectionMatrix.elements[5] * h);
    pixelU.value.set(kamera.isOrthographicCamera ? 0 : w, kamera.isOrthographicCamera ? w : 0);
  };
  if (jz) material.defaultAttributeValues = { ...material.defaultAttributeValues, jzKlima: [0, 0, 0] };   // fehlt das Attribut: Sommer
  material.customProgramCacheKey = () => 'baum-impostor' + (zone ? '-zone' : '') + (mipAlpha > 0 ? '-mip' + mipAlpha : '') + (normalStaerke !== 1 ? '-n' + normalStaerke : '') + (kantenfarbe ? '-kantenfarbe' : '') + (jz ? '-jz' : '') + (umriss ? '-u' + umriss : '');

  const atlas = {
    material, weiter,
    get fertig() { return fertig; },
    geometrie: (art) => fertig ? quads.get(art) : undefined,
    hat: (art) => fertig && quads.has(art),
    /** Nur für Tests/Galerie: die Atlas-Texturen. */
    atlas: { farbe: farbRT.texture, normale: normRT.texture, umriss: umrissTex },
    dispose() {
      if (entsorgt) return;
      entsorgt = true;
      if (!fertig) { arbeit.return(); farbMat.dispose(); normMat.dispose(); }
      for (const q of quads.values()) q.dispose();
      quads.clear();
      material.dispose(); farbRT.dispose(); normRT.dispose(); umrissTex?.dispose();
    },
  };
  if (!schrittweise) {
    try { weiter(Infinity); }
    catch (fehler) { atlas.dispose(); throw fehler; }
  }
  return atlas;
}
