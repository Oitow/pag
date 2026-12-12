// Gemeinsames Planetenmaterial für die Gelände-Kacheln und den Voxel-Modus.
import * as THREE from 'three';
import { walderdeKachel } from './walderde.js';
import { PLANET_HIMMEL_GLSL } from './planet-licht.js';
import { createFelsdetail, FELSDETAIL_GLSL } from './felsdetail.js';
import { PHAENOLOGIE_GLSL, uJahr } from './jahreszeit.js';
import { JZ_STROH_GLSL } from './gras-teppich.js';
import { WASSER_UFER_GLSL, wasserUferUniforms } from '../../../engine/render/wasser-ufer.js';

export const SCHICHT_PER = Math.PI * 2 * 100;
export const BODEN_PER = 4096;

// Nahdetail des Bodens: Wertrauschen, Zellen modulo Periode (BODEN_PER * Frequenz) → kein Sprung, wenn die Kamera die Wrap-Grenze quert
const BODEN_RAUSCHEN = `
float bHash(vec3 c, float per) { vec3 q = fract(mod(c, per) * 0.1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }
float bRausch(vec3 p, float f) {
  vec3 x = p * f, i = floor(x), u = x - i; u = u * u * (3.0 - 2.0 * u); float per = ${BODEN_PER.toFixed(1)} * f;
  return mix(mix(mix(bHash(i, per), bHash(i + vec3(1,0,0), per), u.x), mix(bHash(i + vec3(0,1,0), per), bHash(i + vec3(1,1,0), per), u.x), u.y),
             mix(mix(bHash(i + vec3(0,0,1), per), bHash(i + vec3(1,0,1), per), u.x), mix(bHash(i + vec3(0,1,1), per), bHash(i + vec3(1,1,1), per), u.x), u.y), u.z);
}
`;

const BODEN_HOEHE = `
// Die Differenz zweier großer Radien bleibt in Kameranähe präzise.
float relativeBodenHoehe() {
  return dot(vRelW, (wasserCam + vWelt) / max(1.0, length(wasserCam) + length(vWelt)));
}
`;

// Jahreszeiten J3 (docs/plaene/JAHRESZEITEN.md): Phänologie je Gelände-Eckpunkt aus jzKlima (kachel-bau.js) und uJahr.
// vJzWelk = wie welk das Gras ist (0 = Saft wie im Sommer, 1 = Stroh), vJzSchnee = Schneedecke der Jahreszeit (jzPhaeno.w).
// Die Gras-Trockenheit (vGras.y) wird mit der Welke verrechnet: Bodenfarbe unter dem Gras passt dann zum Gras-Teppich.
// Voxel- und Stollenwände (VOXEL) haben kein jzKlima → keine Jahreszeit.
const JZ_VERT_KOPF = `#ifndef VOXEL
attribute vec3 jzKlima;
uniform float uJahr;
varying float vJzWelk;
varying float vJzSchnee;
${PHAENOLOGIE_GLSL}
#endif
`;
const JZ_VERT = `vJzWelk = smoothstep(0.0, 0.7, 1.0 - jzGruen(jzKlima, uJahr));
vJzSchnee = jzPhaeno(jzKlima, uJahr).w;
vGras.y = 1.0 - (1.0 - vGras.y) * (1.0 - vJzWelk);
`;

export function createPlanetOberflaeche({ lochGlsl, licht, walderde = false, walderdeStil = false, hangbild = null, planetRadius = 100000 }) {
  const bodenMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const wasserU = { ...licht, uHohl: { value: 1 }, uWasserQ: { value: 1 }, wZeit: { value: 0 }, wasserCam: { value: new THREE.Vector3() }, wWind: { value: 0 }, bodenVers: { value: new THREE.Vector4() }, uFuell: { value: 0 }, uFlussAnstieg: { value: 0 }, uFelsdetail: { value: createFelsdetail() }, uJahr, ...wasserUferUniforms({ an: new URLSearchParams(globalThis.location?.search ?? '').get('ufer') !== '0' }) };   // ?ufer=0 = alte Küste (Vergleichsbilder)
  if (hangbild !== null) {
    bodenMat.defines = { ...bodenMat.defines, HANGBILD: 1 };
    wasserU.uHangRadius = { value: planetRadius };
    wasserU.uHangBild = { value: hangbild ? 1 : 0 };
  }
  if (walderde) {
    bodenMat.defines = { ...bodenMat.defines, WALDERDE: 1 };
    if (walderdeStil) bodenMat.defines.WALDERDE_STIL = 1;
    const t = new THREE.DataTexture(walderdeStil ? walderdeKachel(5209, 128, true) : walderdeKachel(), 128, 128, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    wasserU.uWalderdeBild = { value: t };
    wasserU.uWalderde = { value: 1 };
    bodenMat.addEventListener('dispose', () => t.dispose());
  }
  bodenMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wasserU);
    sh.vertexShader = JZ_VERT_KOPF + '#ifdef WALDERDE\nattribute float walderde;\nvarying float vWalderde;\n#endif\nattribute vec2 gras;\nvarying vec2 vGras;\nattribute float nass;\nattribute float flut;\nattribute float hohl;\nvarying float vHohl;\nattribute vec3 land;\nvarying vec3 vLand;\nuniform vec3 wasserCam;\nuniform float uFlussAnstieg;\nvarying float vNass;\nvarying vec2 vWasserRand;\nvarying vec3 vWelt;\nvarying vec3 vObenW;\nvarying vec3 vRelW;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef VOXEL\nvHohl = 1.0;\nvGras = vec2(0.0);\n#else\nvHohl = hohl;\nvGras = gras;\n' + JZ_VERT + '#ifdef WALDERDE\nvWalderde = walderde;\n#endif\n#endif\nfloat nassW = nass;\n#ifndef VOXEL\nif (flut > 0.5 && uFlussAnstieg > 0.0) {\nif (nass * 255.0 > 128.5) nassW = min(1.0, nass + uFlussAnstieg * 40.0 / 255.0);\nelse { float dF = (flut - 1.0) / 40.0; if (uFlussAnstieg > dF) nassW = max(nass, (128.0 + (uFlussAnstieg - dF) * 40.0) / 255.0); }\n}\n#endif\nvNass = nassW;\nvLand = land;\nvRelW = (modelMatrix * vec4(position, 1.0)).xyz;\nvWelt = vRelW + wasserCam;\nvObenW = normalize(vWelt);\nfloat nassEcke = step(0.5, nassW);\nvWasserRand = vec2((length(vWelt) - length(wasserCam) + uFlussAnstieg * step(0.5, flut)) * nassEcke, nassEcke);');
    sh.fragmentShader = '#ifndef VOXEL\nvarying float vJzWelk;\nvarying float vJzSchnee;\n#endif\n' + JZ_STROH_GLSL + '#ifdef HANGBILD\nuniform float uHangRadius;\nuniform float uHangBild;\n#endif\n#ifdef WALDERDE\nuniform sampler2D uWalderdeBild;\nuniform float uWalderde;\nvarying float vWalderde;\n#endif\nvarying vec2 vGras;\nuniform float wZeit;\nuniform float uHohl;\nuniform float uWasserQ;\nvarying float vHohl;\nuniform float wWind;\nvarying vec3 vLand;\nvarying float vNass;\nvarying vec2 vWasserRand;\nfloat wT;\nfloat wSchaum;\nvarying vec3 vWelt;\nvarying vec3 vObenW;\nuniform vec3 wasserCam;\nuniform vec4 bodenVers;\nuniform float uFuell;\n' + WASSER_UFER_GLSL + lochGlsl + BODEN_RAUSCHEN + BODEN_HOEHE + FELSDETAIL_GLSL + PLANET_HIMMEL_GLSL + sh.fragmentShader
      // vNass = Wassertiefe (0.5 = Uferlinie, ±3.2 m): flaches Wasser klar (Grund scheint durch), Schaumsaum, nasser Sand
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
  float bPix = max(max(length(dpx), length(dpy)), 1e-4);
  float distanz = length(vViewPosition);
  { // Zellen für Glitzern/Schaum: an die Welt geheftet (wie der Bodendetail-Versatz), Maß = Pixelgröße
    vec3 uO = normalize(vObenW), uT = normalize(cross(uO, vec3(0.31, 0.12, 0.94))), uB = cross(uO, uT);
    vec3 uP = vRelW + bodenVers.xyz;
    uGlUV = vec2(dot(uP, uT), dot(uP, uB));
    uGlFw = max(length(dFdx(uGlUV)), length(dFdy(uGlUV)));
  }
  float flutSaum = 1.0;
  float ufer = smoothstep(0.37, 0.499, vNass);
  wT = smoothstep(0.498, 0.511, vNass);
  if (ufer > 0.01 && vWasserRand.y > 0.001 && vWasserRand.y < 0.999) {
    // Die Tiefenmaske glättet den Saum; die Höhe der nassen Eckpunkte hält das Wasser am Pegel.
    // So leuchten steile Dreiecke an Klippen nicht bis hoch über die eigentliche Uferlinie blau auf.
    float pegel = vWasserRand.x / max(vWasserRand.y, 1e-4);
    float ueberWasser = max(0.0, relativeBodenHoehe() - pegel);
    flutSaum = 1.0 - smoothstep(0.10, 1.20, ueberWasser);
    ufer *= 1.0 - smoothstep(0.15, 0.85, ueberWasser);
  }
  wT *= flutSaum;
  vec3 landFarbe = vLand * mix(vec3(1.0), vec3(0.67, 0.74, 0.77), ufer);
  uNassGlanz = 0.0;
  float uAbschnitt = sin(dot(vWelt, vec3(0.044, -0.068, 0.081)));
  if (uUferAn > 0.5 && wT < 0.01 && vNass < 0.5) {
    float uKlippe = clamp(ufer / max(smoothstep(0.37, 0.499, vNass), 1e-3), 0.0, 1.0);   // steile Klippen bekommen keinen Spülsaum
    spuelsaum(vNass, wZeit, uAbschnitt, uKlippe, distanz, uGlUV, landFarbe);
  }
  wSchaum = 0.0;
  if (wT > 0.01) {
    float flach = 1.0 - smoothstep(0.514, 0.86, vNass);
    float tief = smoothstep(0.60, 0.98, vNass);
    vec3 wasserFarbe = diffuseColor.rgb * mix(vec3(0.60, 1.04, 0.92), vec3(0.35, 0.56, 0.70), tief);
    vec3 grund = vLand * vec3(0.69, 0.88, 0.83);
    wasserFarbe = mix(wasserFarbe, grund, flach * 0.62);
    if (uUferAn > 0.5) wasserFarbe = flachwasser(wasserFarbe, grund, flach, vNass, uGlUV, wZeit, distanz);
    float saum = smoothstep(0.499, 0.513, vNass) * (1.0 - smoothstep(0.540, 0.604, vNass));
    if (saum > 0.001 && distanz < 700.0) {
      // Wellen laufen über die Tiefenkonturen zum Strand. Die Bewegung bricht entlang der Küste in Flecken auf.
      float abschnitt = uAbschnitt;
      float rolle = sin(vNass * 155.0 + wZeit * 1.9 + abschnitt * 1.8);
      float flecken = smoothstep(-0.3, 0.75, abschnitt);
      if (uUferAn > 0.5) {   // Schaum vergeht: Kamm geschlossen, Flanke mit Löchern, alte Reste als Spitzenmuster
        float kamm = smoothstep(0.25, 0.82, rolle);
        float lace = schaumAlter(uGlUV * 1.3, 1.0 - kamm);
        wSchaum = saum * (0.07 * lace + 0.70 * kamm * flecken * lace)
               * (1.0 - smoothstep(120.0, 700.0, distanz));
      } else
      wSchaum = saum * (0.16 + 0.62 * smoothstep(0.25, 0.82, rolle) * flecken)
             * (1.0 - smoothstep(120.0, 700.0, distanz));
      wasserFarbe = mix(wasserFarbe, vec3(0.66, 0.80, 0.77), wSchaum);
    }
    diffuseColor.rgb = mix(landFarbe, wasserFarbe, wT);
  } else diffuseColor.rgb = landFarbe;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.49, ufer * 0.65);
  roughnessFactor = mix(roughnessFactor, 0.22, uNassGlanz * (1.0 - wT));   // nasser Sand und Film glänzen
  roughnessFactor = mix(roughnessFactor, mix(0.20, 0.57, wSchaum), wT);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (wT > 0.01) {
    vec3 up = normalize(vObenW);
    vec3 hang = vec3(0.0);
    // Lange Dünung bleibt vom Gleiter aus sichtbar. Kleine Rippen überblenden nach Pixelgröße.
    vec3 a = vec3(0.056, 0.092, -0.031);
    vec3 b = vec3(-0.145, 0.105, 0.182);
    float grob = 1.0 - smoothstep(2.5, 13.0, bPix);
    if (grob > 0.01) {
      float phaseA = dot(vWelt, a) - wZeit * 0.56;
      float phaseB = dot(vWelt, b) - wZeit * 0.9;
      hang += grob * (a * cos(phaseA + 0.7 * sin(phaseB))
            + b * cos(phaseB - 0.72 * phaseA) * 0.29) * 0.52;
    }
    float fein = (1.0 - smoothstep(0.20, 0.85, bPix)) * min(1.0, uWasserQ);
    if (fein > 0.01) {
      vec3 windwelle = vec3(0.76, -0.22, 0.48);
      vec3 quer = vec3(-0.51, 1.22, 0.81);
      hang += fein * (windwelle * cos(dot(vWelt, windwelle) - wZeit * 1.64)
            + quer * cos(dot(vWelt, quer) - wZeit * 2.28) * 0.42) * (0.036 + 0.035 * wWind);
    }
    if (uWasserQ > 1.5 && bPix < 0.21) {
      float kraeusel = 1.0 - smoothstep(0.06, 0.21, bPix);
      vec3 c = vec3(1.44, -2.3, 1.74);
      hang += normalize(c) * cos(dot(vWelt, c) + wZeit * 2.8) * kraeusel * 0.026;
    }
    hang -= up * dot(hang, up);
    vec3 nW = normalize(up + hang * wT * (1.0 - 0.8 * wSchaum));
    normal = normalize(mix(normal, mat3(viewMatrix) * nW, wT));
  }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { // Boden-Detail (Land): großflächige Farbflecken, Erdstellen, Körnung, Felsstruktur, Bump.
    // An die WELT geheftet: vRelW (Lage relativ zum Spieler) + Versatz aus JS – nicht an die Kamera (sonst rutscht das Muster
    // mit Kopfwippen/3.-Person-Kamera mit). Jede Wellenlänge blendet aus, sobald sie kleiner als ~3 Pixel wird (kein Flimmern).
    vec3 bP = vRelW + bodenVers.xyz;
    #ifdef WALDERDE
    vec2 uvB = vec2(bP.x + bP.y, bP.z - bP.y) * 0.5;
    vec2 erdeDx = dFdx(uvB), erdeDy = dFdy(uvB);
    #ifdef WALDERDE_STIL
    float waldFeinrelief = 0.0;
    #endif
    #endif
    vec3 felsP = bP * 0.5; // Wiederholung alle 2 m, teilt die 4096-m-Weltperiode.
    vec3 felsDx = dFdx(felsP), felsDy = dFdy(felsP);
    float felsRelief = 0.0;
    float bLand = (1.0 - wT) * (1.0 - wSchaum) * (1.0 - smoothstep(0.55, 0.72, diffuseColor.r - diffuseColor.b));
    float bodenRelief = 0.0, reliefStaerke = 0.0;
    if (bLand > 0.01) {
      vec3 nW = normalize(transpose(mat3(viewMatrix)) * normal);
      float bSteil = 1.0 - dot(nW, vObenW);
      vec3 c = diffuseColor.rgb;
      float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
      float gras = smoothstep(-0.03, 0.03, c.g - c.r) * smoothstep(0.03, 0.1, c.g - c.b);
      float fels = max(1.0 - smoothstep(0.05, 0.15, sat), smoothstep(0.3, 0.55, bSteil) * (1.0 - gras * 0.5));
      #ifndef VOXEL
      // Schnee, warme Wüstenfarben und nasse Ufersäume behalten die Generatorpalette.
      float schneeMaske = smoothstep(0.66, 0.89, min(c.r, min(c.g, c.b)));
      float sandMaske = smoothstep(0.075, 0.18, c.r - c.b) * (1.0 - smoothstep(-0.025, 0.035, c.g - c.r));
      float bergPal = (1.0 - schneeMaske) * (1.0 - sandMaske) * (1.0 - ufer);
      #endif
      float a32 = 1.0 - smoothstep(0.08, 0.3, bPix / 32.0), a8 = 1.0 - smoothstep(0.08, 0.3, bPix / 8.0);
      float a4 = 1.0 - smoothstep(0.1, 0.35, bPix / 4.0), a1 = 1.0 - smoothstep(0.1, 0.35, bPix / 1.0);
      float a128 = 1.0 - smoothstep(8.0, 34.0, bPix), a05 = 1.0 - smoothstep(0.05, 0.175, bPix);
      float massiv = a128 > 0.01 ? mix(0.5, bRausch(bP, 1.0 / 128.0), a128) : 0.5;
      float m1 = a32 > 0.01 ? mix(0.5, bRausch(bP, 1.0 / 32.0), a32) : 0.5;
      float m2 = a8 > 0.01 ? mix(0.5, bRausch(bP, 0.125), a8) : 0.5;
      float e1 = a4 > 0.01 ? mix(0.5, bRausch(bP, 0.25), a4) : 0.5;
      float g1 = a1 > 0.01 ? mix(0.5, bRausch(bP, 1.0), a1) : 0.5;
      float g2 = a05 > 0.01 ? mix(0.5, bRausch(bP, 2.0), a05) : 0.5;
      // 1) großflächig: hell/dunkel + Gras mal trocken-gelblich, mal satt-grün
      c *= 1.0 + (m1 - 0.5) * 0.26 + (m2 - 0.5) * 0.18;
      c = mix(c, c * vec3(1.13, 1.06, 0.72), gras * smoothstep(0.55, 0.8, m1) * 0.7);
      c = mix(c, c * vec3(0.8, 1.02, 0.84), gras * (1.0 - smoothstep(0.20, 0.45, m2)) * 0.55);
      // 2) offene Erde: weiche Flecken (kein harter Rand), an Hängen öfter
      float erde = smoothstep(0.6, 0.8, e1 * 0.55 + m2 * 0.45 + 0.12 * smoothstep(0.1, 0.35, bSteil)) * (1.0 - fels) * (0.35 + 0.65 * gras);
      #ifndef VOXEL
      // Erdige Graslücken bleiben auch aus mittlerer Entfernung sichtbar.
      float grasLuecke = smoothstep(0.54, 0.74, 0.64*m1 + 0.36*m2 + 0.10*smoothstep(0.06,0.27,bSteil));
      erde = max(erde, grasLuecke * gras * bergPal * (1.0 - fels) * 0.58);
      #endif
      c = mix(c, vec3(0.34, 0.27, 0.19) * (0.85 + 0.3 * m1), erde * 0.7);
      // 3) Körnung: Halme/Krümel (Gras feiner und kontrastreicher, Erde gröber)
      float korn = (g1 - 0.5) * 0.22 + (g2 - 0.5) * 0.28;
      c *= 1.0 + korn * (1.0 - 0.5 * fels);
      // Aufschluss in drei Maßstäben. Gesteinsfarben aus den Kacheln bleiben die Grundfarbe.
      float band = 0.0;
      if (fels > 0.01 && a128 > 0.01) {
        // Die Frequenzen haben ganzzahlige Perioden im Höhenversatz SCHICHT_PER.
        float hoeheW = relativeBodenHoehe() + bodenVers.w;
        float falte = 145.0 * (massiv - 0.5) + 20.0 * (m1 - 0.5);
        float grob = cos((hoeheW + falte) * 0.04) * a128;
        float mittel = cos((hoeheW + falte) * 0.12 + 1.6 * m1) * a32;
        float fein = cos((hoeheW + falte) * 0.32 + 1.8 * m2) * a8;
        band = (grob * 0.53 + mittel * 0.32 + fein * 0.15) * smoothstep(0.12, 0.60, bSteil);
        float riss = (1.0 - smoothstep(0.025, 0.15, abs(e1 - 0.5))) * a4;
        float schutt = smoothstep(0.42, 0.70, massiv * 0.70 + m1 * 0.30)
                     * smoothstep(0.08, 0.30, bSteil) * (1.0 - smoothstep(0.42, 0.73, bSteil));
        vec3 schiefer = c * vec3(0.79, 0.88, 0.97);
        vec3 sediment = c * vec3(1.22, 1.08, 0.88);
        vec3 gestein = mix(schiefer, sediment, clamp(0.44 + 0.37 * band + massiv - 0.5, 0.0, 1.0));
        gestein *= 1.0 + 0.12 * band + 0.43 * (massiv - 0.5) - 0.11 * riss + 0.18 * schutt;
        float detailDist = length(vRelW);
        float detailFade = fels * (1.0 - smoothstep(35.0, 140.0, detailDist))
                         * (1.0 - smoothstep(0.10, 0.34, bPix));
        // Nahdetail und mittlere Klüfte sind disjunkt: pro Pixel höchstens eine Dreifachprojektion.
        if (detailFade > 0.015) {
          felsRelief = (felsTriplanar(felsP, felsDx, felsDy, nW).r - 0.5) * detailFade;
          gestein *= 1.0 + 0.49 * felsRelief;
        } else if (detailDist > 140.0 && detailDist < 900.0) {
          float kluftFade = smoothstep(140.0, 205.0, detailDist) * (1.0 - smoothstep(490.0, 900.0, detailDist))
                          * (1.0 - smoothstep(0.6, 2.4, bPix)) * smoothstep(0.10, 0.46, bSteil)
                          * (1.0 - 0.7 * gras);
          #ifndef VOXEL
          // Das Kluftmuster sitzt in Felsgruppen, nicht als gleichmäßig wiederholtes Netz über dem Hang.
          kluftFade *= mix(0.20, 0.92, smoothstep(0.34, 0.68, 0.72 * massiv + 0.28 * m1))
                     * (1.0 - 0.55 * schneeMaske);
          #endif
          if (kluftFade > 0.015) {
            // 32 m wiederholen sich genau in der Weltperiode, auch beim Verschieben des Rendering-Ursprungs.
            vec2 kluft = felsTriplanar(felsP * 0.0625, felsDx * 0.0625, felsDy * 0.0625, nW);
            gestein *= 1.0 + clamp((kluft.g - 0.55) * 1.48, -0.51, 0.19) * kluftFade;
          }
        }
        #ifndef VOXEL
        // Felsrücken und erdiger Schutt verwenden vorhandene Schicht-/Rauschwerte statt weiterer Texturabfragen.
        float wand = smoothstep(0.17, 0.54, bSteil);
        float abgerollt = smoothstep(0.51, 0.68, 0.56*m1 + 0.31*massiv + 0.13*m2 + 0.10*band)
                        * smoothstep(0.09, 0.23, bSteil) * (1.0 - smoothstep(0.38, 0.60, bSteil));
        vec3 bruchTon = gestein * vec3(0.79, 0.85, 0.92) * (0.91 + 0.15 * massiv + 0.16 * band);
        vec3 schuttTon = mix(gestein, vec3(0.31, 0.236, 0.159), 0.38) * (0.93 + 0.17 * m2);
        gestein = mix(gestein, bruchTon, bergPal * wand);
        gestein = mix(gestein, schuttTon, bergPal * abgerollt * 0.78);
        #endif
        c = mix(c, gestein, fels * a128);
      }
      // 5) Gras-Teppich: Boden unter dem Gras dunkler/grüner (Wurzelschatten); fern trägt die Farbe allein das Gras-Bild
      float gM = vGras.x * (0.6 + 0.8 * m2) * (1.0 - fels);
      vec3 gF = mix(vec3(0.07, 0.17, 0.03), vec3(0.33, 0.28, 0.1), clamp(vGras.y + 0.3 * (m1 - 0.5), 0.0, 1.0));
      c = mix(c, mix(c, gF, 0.55) * 0.8, clamp(gM, 0.0, 1.0) * 0.7);
      #if defined(HANGBILD) && !defined(VOXEL)
      // Glatte Hangpartien behalten Grün, freiliegende Rippen und mittlere Böschungen bekommen je eine eigene Gesteinsmischung.
      // Kein zusätzlicher Textursample: dieselben metergebundenen Rauschbänder wie im Grundmaterial.
      if (uHangBild > 0.5) {
        float hangHoehe = length(wasserCam) + relativeBodenHoehe() - uHangRadius;
        float hangAktiv = bergPal * smoothstep(300.0, 620.0, hangHoehe) * (1.0 - smoothstep(2900.0, 3400.0, hangHoehe))
                         * (1.0 - smoothstep(12.0, 26.0, bPix));
        float rippe = smoothstep(0.13, 0.36, bSteil + 0.17 * (massiv - 0.5) + 0.08 * band);
        float rinne = smoothstep(0.36, 0.65, 0.70 * (1.0 - massiv) + 0.30 * m1) * a128;
        float schuttFaecher = smoothstep(0.022, 0.11, bSteil)
                             * (1.0 - smoothstep(0.23, 0.42, bSteil)) * rinne;
        vec3 felsTon = mix(vec3(0.22, 0.235, 0.245), vec3(0.43, 0.423, 0.389),
                           smoothstep(0.12, 0.88, 0.65 * massiv + 0.25 * m1 + 0.30 * band));
        felsTon *= 0.84 + 0.34 * m2 + 0.22 * band;
        vec3 gerollTon = mix(vec3(0.27, 0.205, 0.145), vec3(0.52, 0.433, 0.322), 0.45 * e1 + 0.55 * m2);
        gerollTon *= 0.83 + 0.31 * (0.50 * g1 + 0.50 * g2);
        vec3 wiesenTon = c * mix(vec3(0.76, 0.85, 0.76), vec3(1.05, 0.98, 0.85), m1);
        vec3 hangFarbe = mix(c, wiesenTon, gras * (1.0 - rippe));
        hangFarbe = mix(hangFarbe, gerollTon, schuttFaecher * (1.0 - 0.68 * rippe));
        hangFarbe = mix(hangFarbe, felsTon, rippe * 0.88);
        c = mix(c, hangFarbe, hangAktiv);
      }
      #endif
      #ifdef WALDERDE
      #ifdef WALDERDE_STIL
      // Rauschwerte aus dem Bodenpass wiederverwenden: unter gleichen Bäumen darf es feucht, braun oder grün liegen.
      float wald = vWalderde * uWalderde * (1.0 - fels * 0.86) * (1.0 - smoothstep(25.0, 60.0, distanz));
      if (wald > 0.015) {
        float feucht = 1.0 - vGras.y;
        float bodennass = smoothstep(0.34, 0.72, 0.50*m2 + 0.27*e1 + 0.23*feucht);
        float streubank = smoothstep(0.33, 0.64, 0.45*m1 + 0.27*m2 + 0.28*e1);
        float moos = smoothstep(0.49, 0.69, 0.28*(1.0-m2) + 0.40*e1 + 0.18*g1 + 0.14*feucht);
        moos *= (0.54 + 0.46*feucht) * (1.0 - 0.58*streubank);
        // Bodenpalette: feuchter kühler Humus, rostige Blattmatten, strohige Nadeln und grüne Moosflächen.
        vec3 humus = mix(vec3(0.237,0.155,0.094), vec3(0.107,0.075,0.052), bodennass);
        vec3 matte = mix(vec3(0.252,0.160,0.088), vec3(0.365,0.230,0.108), streubank);
        vec3 mooston = mix(vec3(0.089,0.148,0.043), vec3(0.155,0.224,0.072), g1);
        float klein = (1.0 - smoothstep(9.0, 27.0, distanz)) * (1.0 - smoothstep(0.037, 0.13, bPix));
        if (klein > 0.015) {
          vec4 streu = textureGrad(uWalderdeBild, uvB, erdeDx, erdeDy);
          humus *= 1.0 + (streu.g - 0.50) * 0.44 * klein;
          float blaetter = streu.r * klein * (0.35 + 0.65*streubank);
          float nadeln = streu.b * klein * (1.0 - smoothstep(0.05, 0.35, streu.r));
          matte = mix(matte, vec3(0.39,0.242,0.116) + 0.12*streu.b, blaetter);
          matte = mix(matte, vec3(0.43,0.298,0.133), nadeln * (0.62 - 0.30*bodennass));
          mooston *= 1.0 + (streu.a - 0.5) * 0.69 * klein;
          waldFeinrelief = wald * klein * (0.19*streu.g + 0.10*streu.r + 0.13*moos*streu.a);
        }
        vec3 grund = mix(humus, matte, 0.18 + 0.77*streubank);
        grund = mix(grund, mooston, 0.92*moos);
        // Sichtbarer Grasbestand bleibt grün unter den Halmen; der Waldhumus füllt seine tatsächlichen Lücken.
        float bewuchs = clamp(vGras.x * (0.70 + 0.35*m2),0.0,1.0);
        c = mix(c, grund, clamp(wald * (1.13 - 0.77*bewuchs),0.0,0.96));
      }
      #else
      // Makroflecken aus denselben Rauschwerten; nur im Nahbereich genau eine zusätzliche Texturabfrage.
      float wald = vWalderde * uWalderde * (1.0 - fels * 0.86) * (1.0 - smoothstep(25.0, 60.0, distanz));
      if (wald > 0.015) {
        float feucht = 1.0 - vGras.y;
        float mulch = smoothstep(0.31, 0.65, 0.22*m2 + 0.49*e1 + 0.29*g1);
        float moos = smoothstep(0.45, 0.66, m2 * 0.40 + e1 * 0.15 + g1 * 0.34 + feucht * 0.11);
        vec3 erdTon = mix(vec3(0.27,0.203,0.141), vec3(0.15,0.117,0.082), feucht);
        vec3 litter = mix(erdTon * 1.31, vec3(0.36,0.217,0.103), mulch);
        float klein = (1.0 - smoothstep(8.0, 26.0, distanz)) * (1.0 - smoothstep(0.039, 0.125, bPix));
        if (klein > 0.015) {
          vec3 streu = textureGrad(uWalderdeBild, uvB, erdeDx, erdeDy).rgb;
          litter = mix(litter * (0.71 + 0.55*streu.g), mix(vec3(0.25,0.132,0.062),vec3(0.46,0.28,0.123),mulch) + 0.10*streu.b, streu.r * klein * 0.91);
        }
        // In offenen Flecken wird Erde lesbar, unter grünem Bewuchs bleibt die Grundfarbe stärker erhalten.
        vec3 grund = mix(erdTon, litter, 0.60 + 0.38*mulch);
        grund = mix(grund, mix(vec3(0.085,0.142,0.063),c,0.37), moos*0.88);
        c = mix(c, grund, clamp(wald * (1.05 - 0.48*vGras.x),0.0,0.94));
      }
      #endif
      #endif
      #ifndef VOXEL
      // Jahreszeiten J3: grüner Boden → Stroh (Winterruhe, Dürre); dann Schnee der Jahreszeit (jzPhaeno.w) in der Farbe des
      // Dauerschnees (planet-hoehe.js farbe()), nur auf flachem Boden (dort flach 0.6…0.78), mit fleckigem Rand aus den Rauschwerten.
      // mix statt Aufhellen: der eingebackene Dauerschnee bleibt der Mindestwert. Hinter dem Felsdetail, damit Neuschnee glatt liegt.
      if (vJzWelk > 0.01) c = jzStroh(c, vJzWelk);
      if (vJzSchnee > 0.01) {
        float sDecke = smoothstep(0.0, 0.7, vJzSchnee * (1.5 + (m1 - 0.5) * 0.9 + (m2 - 0.5) * 0.5) - 0.25);
        float sFlach = smoothstep(0.6, 0.78, 1.0 - bSteil + (m2 - 0.5) * 0.08);
        vec3 schnee = vec3(0.94, 0.95, 0.97) * (0.9 + 0.1 * m1 + 0.06 * m2 + 0.04 * g1);
        c = mix(c, schnee, sDecke * sFlach * (1.0 - ufer));
      }
      #endif
      diffuseColor.rgb = mix(diffuseColor.rgb, c, bLand);
      // Dieselben Rauschen liefern das Relief. Der Nullpunkt liegt auf der Wasserfläche.
      bodenRelief = (m2 - 0.5) * 0.6 + (e1 - 0.5) * 0.5 + (g1 - 0.5) * 0.35 + (g2 - 0.5) * 0.2 + fels * band * 0.6 + felsRelief * 0.55 - erde * 0.25;
      #ifdef WALDERDE_STIL
      bodenRelief += waldFeinrelief;
      #endif
      reliefStaerke = (0.05 + 0.1 * fels) * bLand * (1.0 - smoothstep(30.0, 90.0, distanz));
    }
    // Ableitungen im gemeinsamen Kontrollfluss halten das Ufer auf Mobil-GPUs stabil.
    vec2 dh = vec2(dFdx(bodenRelief), dFdy(bodenRelief)) * reliefStaerke;
    if (reliefStaerke > 0.0) {
      vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
      float det = dot(dpx, r1);
      normal = normalize(max(abs(det), 1e-10) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
    }
  }
  #ifndef VOXEL
  if (wT < 0.5 && imLoch(vRelW)) discard;   // Grabstellen zeigen Voxel, der Wasserspiegel bleibt sichtbar.
  #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { // Gelände-Verdeckung (Mulden, Täler, Hangfüße): weniger Himmelslicht, etwas weniger Sonne
    float ao = mix(1.0, vHohl, uHohl * (1.0 - wT));
    reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao;
    reflectedLight.directDiffuse *= mix(1.0, ao, 0.35);
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * smoothstep(0.72, 0.9, diffuseColor.r - diffuseColor.b) * 1.6; // Lava glüht
  #ifdef VOXEL
  totalEmissiveRadiance += diffuseColor.rgb * uFuell;   // Streulicht in Gruben/Tunneln (sonst schwarz) – Schichten bleiben lesbar
  #endif
  if (wT > 0.01) {
    vec3 zumAuge = normalize(vViewPosition);
    float gesicht = 1.0 - clamp(dot(normal, zumAuge), 0.0, 1.0);
    float fresnel = 0.022 + 0.64 * pow(gesicht, 4.0);
    vec3 spiegel = transpose(mat3(viewMatrix)) * reflect(-zumAuge, normal);
    vec3 spiegelFarbe = planetHimmelsfarbe(spiegel, normalize(vObenW));
    totalEmissiveRadiance += spiegelFarbe * fresnel * wT * (1.0 - 0.8 * wSchaum);
    if (uUferAn > 0.5 && uWasserQ > 0.5) totalEmissiveRadiance += glitzern(normal, zumAuge, mat3(viewMatrix) * pSonne, pSonnenlicht * 10.0, distanz, wZeit) * wT * (1.0 - wSchaum);
  } else if (uNassGlanz > 0.01) {   // Spülfilm spiegelt schwach den Himmel
    vec3 zumAuge = normalize(vViewPosition);
    float gesicht = 1.0 - clamp(dot(normal, zumAuge), 0.0, 1.0);
    vec3 spiegel = transpose(mat3(viewMatrix)) * reflect(-zumAuge, normal);
    totalEmissiveRadiance += planetHimmelsfarbe(spiegel, normalize(vObenW)) * (0.02 + 0.5 * pow(gesicht, 4.0)) * uNassGlanz * 0.6;
  }`);
  };
  bodenMat.customProgramCacheKey = () => 'erde-boden-bergpal-und-kluefte' + (hangbild !== null ? '-hangbild' : '') + (walderde ? (walderdeStil ? '-walderde-matten' : '-walderde') : '');
  return { material: bodenMat, uniforms: wasserU };
}
