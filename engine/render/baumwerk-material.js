/**
 * @modul    baumwerk-material
 * @zweck    Shader-Teil von Baumwerk: kohärenter Wind (aWindW/aWindP), LOD-Überblendung per Dither (aFade), Durchscheinen + helle Unterseiten fürs Laub; Materialien je Stil aus fertigen Texturen
 * @api      BAUMWERK_U (geteilte Uniforms: uTime, uWindDir, uWindStr, uWindQ, uSunView, uSunI, uTransCol) ; baumwerkPatch(mat, art) -> mat ; baumwerkMaterialien({ rinde, rindeNormal, laub }, stil, { schnee = 0 }) -> { bark, leaf, barkDepth, leafDepth, bwSchnee } (Schnee 0…1 auf oberen Flächen, Uniform bwSchnee live regelbar) ; baumwerkSchneeRegelbar(an) (baut danach alle Materialien mit Schnee-Shader, Regler BAUMWERK_U.bwSchnee) ; BAUMWERK_SCHNEE_GLSL { vertKopf, fragKopf, vert(up), frag(rinde, rauheit, menge?) } für fremde Shader (menge = GLSL-Ausdruck, z. B. varying je Instanz, statt Uniform bwSchnee) ; BAUMWERK_WIND_GLSL ; BAUMWERK_WIND_FN (Funktion baumwerkWind(wd, ph0, t, s, q) für fremde Shader) ; BAUMWERK_DITHER_GLSL
 * @beispiel
 *   import { BAUMWERK_U, baumwerkMaterialien } from '../../engine/render/baumwerk-material.js';
 *   const m = baumwerkMaterialien({ rinde, rindeNormal, laub }, 'natural');
 *   // pro Frame: BAUMWERK_U.uTime.value = t; BAUMWERK_U.uSunView.value.copy(sonneImKameraraum);
 * @tags     natur, baum, baumwerk, wind, shader, material, laub, lod
 * @version  1.2.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';

const V3 = THREE.Vector3;
export const BAUMWERK_U = {   // gemeinsame Uniforms für alle Baum-Materialien
  uTime: { value: 0 }, uWindDir: { value: new V3(1, 0, 0.35).normalize() }, uWindStr: { value: 0.6 }, uWindQ: { value: 2 },
  uSunView: { value: new V3(0, 1, 0) }, uSunI: { value: 1 }, uTransCol: { value: new THREE.Color(0.75, 0.95, 0.25) },
  bwSchnee: { value: 0 }   // Schnee 0…1; wirkt nur in Materialien mit Schnee-Shader (baumwerkSchneeRegelbar)
};
const U = BAUMWERK_U;
/** Wind als Funktion ohne Uniforms (für fremde Shader, z. B. Wildgrund-Kugelwind): wd = Windrichtung im Objektraum (waagrecht), ph0 = Phase je Baum. */
export const BAUMWERK_WIND_FN = /* glsl */`
attribute vec4 aWindW; attribute vec3 aWindP;
vec3 baumwerkWind(vec3 wd, float ph0, float t, float s, float q){
  float gust = 0.55 + 0.45 * sin(t * 0.37 + ph0 * 0.5) * sin(t * 0.21 + 1.3 + ph0 * 0.3);
  vec3 side = normalize(cross(wd, vec3(0.0, 1.0, 0.0)));
  vec3 o = wd * aWindW.x * s * gust * (1.6 + 0.4 * sin(t * 0.9 + ph0));
  if (q > 0.5) {
    float a = sin(t * 1.6 + aWindP.x + ph0);
    o += (wd * (0.7 + 0.5 * a) + side * 0.45 * sin(t * 1.15 + aWindP.x * 1.7) + vec3(0.0, 0.35 * a, 0.0)) * aWindW.y * s * gust;
  }
  if (q > 1.5) {
    float b = sin(t * 2.9 + aWindP.y + ph0);
    o += (side * b + wd * 0.5 * (1.0 + b) + vec3(0.0, 0.5 * cos(t * 2.3 + aWindP.y), 0.0)) * aWindW.z * s * (0.4 + gust);
    float c = sin(t * 8.0 + aWindP.z * 6.0) * (0.5 + 0.5 * sin(t * 1.3 + aWindP.z));
    o += vec3(0.6 * c, c, -0.4 * c) * aWindW.w * s * (0.3 + gust);
  }
  return o;
}`;
export const BAUMWERK_WIND_GLSL = /* glsl */`
uniform float uTime; uniform vec3 uWindDir; uniform float uWindStr; uniform float uWindQ;
attribute float aFade;
varying float vFade;` + BAUMWERK_WIND_FN + `
vec3 windOffset(vec3 p){
  vec3 wd = uWindDir; float ph0 = 0.0;
  #ifdef USE_INSTANCING
    wd = normalize(transpose(mat3(instanceMatrix)) * uWindDir);
    ph0 = dot(instanceMatrix[3].xz, vec2(0.11, 0.07));
  #endif
  return baumwerkWind(wd, ph0, uTime, uWindStr, uWindQ);
}`;
const WIND_GLSL = BAUMWERK_WIND_GLSL;
/** Schnee auf nach oben zeigenden Flächen (Normale · „oben des Baums“), fleckige Kante per Rauschen, bläulich-weiß, matt.
 *  „oben“ = lokale +Y des Baums (Instanz-/Modellmatrix), nicht Welt-y (Wildgrund: Kugelwelt). Ohne Textur-Zugriff. */
export const BAUMWERK_SCHNEE_GLSL = {
  vertKopf: 'varying vec3 bwUp; varying vec3 bwP;\n',
  fragKopf: /* glsl */`varying vec3 bwUp; varying vec3 bwP; uniform float bwSchnee;
float bwSchneeMaskeM(float ndu, vec3 p, float rinde, float menge) {
  float n = sin(p.x * 4.1 + sin(p.z * 3.3)) * sin(p.y * 4.7 + sin(p.x * 2.7)) * 0.5 + sin(p.z * 9.1 + p.y * 7.3) * sin(p.x * 8.3 - p.y * 6.1) * 0.25;
  float k = ndu + n * 0.65 - (1.0 - menge) * 1.3 + 0.12 - rinde * 0.6;
  return smoothstep(0.0, 0.3, k) * (0.88 - rinde * 0.2);
}
float bwSchneeMaske(float ndu, vec3 p, float rinde) { return bwSchneeMaskeM(ndu, p, rinde, bwSchnee); }
`,
  /** up = Baum-Aufwärts im Ansichtsraum (GLSL-vec3-Ausdruck); Zeilen nach begin_vertex. */
  vert: (up) => `bwP = position;\nbwUp = normalize(${up});\n`,
  /** Zeilen nach normal_fragment_maps. rauheit: Material hat roughnessFactor (Standard-Material).
   *  rinde: true/false oder GLSL-Ausdruck 0…1. menge (optional): GLSL-Ausdruck für die Schneemenge 0…1 statt Uniform bwSchnee,
   *  z. B. ein varying je Instanz/Jahreszeit – dann ganz ohne Schnee bei menge 0 (und ohne Rechenkosten). */
  frag: (rinde, rauheit = true, menge = null) => {
    const r = typeof rinde === 'string' ? rinde : rinde ? '1.0' : '0.0';
    const maske = menge ? `bwSchneeMaskeM(dot(normal, normalize(bwUp)), bwP, ${r}, ${menge}) * clamp((${menge}) * 8.0, 0.0, 1.0)`
      : `bwSchneeMaske(dot(normal, normalize(bwUp)), bwP, ${r})`;
    return `${menge ? `if ((${menge}) > 0.001) ` : ''}{ float bwM = ${maske};
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.89, 1.0), bwM);
  ${rauheit ? 'roughnessFactor = mix(roughnessFactor, 0.97, bwM);' : ''} }`;
  },
};
let schneeRegelbar = false;
/** Danach bauen alle baumwerkMaterialien (auch ohne Option) Materialien mit Schnee-Shader; Regler = BAUMWERK_U.bwSchnee (Tree Lab). Vor dem ersten Material aufrufen. */
export function baumwerkSchneeRegelbar(an = true) { schneeRegelbar = !!an; }
export const BAUMWERK_DITHER_GLSL = /* glsl */`
{ float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (vFade < 1.5) { if (ign < vFade) discard; } else { if (ign >= vFade - 2.0) discard; } }`;
const DITHER_GLSL = BAUMWERK_DITHER_GLSL;
/** Hängt Wind, Dither und (bei leaf…/grass…) Durchscheinen an ein Standard/Toon/Lambert/Depth-Material. kind endet auf 'depth' → nur Wind. */
export function baumwerkPatch(mat, kind, schnee = null) {
  const leaf = kind.startsWith('leaf') || kind.startsWith('grass');
  const sn = !!schnee && !kind.endsWith('depth');   // schnee = Uniform-Objekt { value } (bwSchnee) oder null
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    if (sn) sh.uniforms.bwSchnee = schnee;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + WIND_GLSL + (sn ? BAUMWERK_SCHNEE_GLSL.vertKopf : ''))
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position) + windOffset(position);\nvFade = aFade;' + (sn ? `
mat4 bwM = modelViewMatrix;
#ifdef USE_INSTANCING
bwM *= instanceMatrix;
#endif
` + BAUMWERK_SCHNEE_GLSL.vert('bwM[1].xyz') : ''));
    if (kind.endsWith('depth')) return;
    if (sn) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + BAUMWERK_SCHNEE_GLSL.fragKopf)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BAUMWERK_SCHNEE_GLSL.frag(kind.startsWith('bark'), kind.endsWith('natural')));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade; uniform vec3 uSunView; uniform float uSunI; uniform vec3 uTransCol;')
      .replace('#include <alphatest_fragment>', DITHER_GLSL + '\n#include <alphatest_fragment>');
    if (leaf) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal *= faceDirection;')  // kugelige Kronen-Normale auch auf der Rückseite
        .replace('#include <color_fragment>', '#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb *= vec3(1.12, 1.18, 0.9);')  // hellere, gelblichere Blattunterseiten
        .replace('#include <opaque_fragment>', `
          float bl = pow(max(dot(normalize(-vViewPosition), uSunView), 0.0), 5.0);
          float back = max(dot(-normal, uSunView), 0.0);
          outgoingLight += diffuseColor.rgb * uTransCol * uSunI * (bl * 1.1 + back * 0.22);
          #include <opaque_fragment>`);
    }
  };
  mat.customProgramCacheKey = () => 'tl-' + kind + (sn ? '-schnee' : '');
  return mat;
}

let toonGrad = null;
function getToonGrad() { if (!toonGrad) { toonGrad = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 4, 1); toonGrad.magFilter = toonGrad.minFilter = THREE.NearestFilter; toonGrad.needsUpdate = true; } return toonGrad; }

/** Materialien je Stil aus fertigen Texturen (rinde, rindeNormal|null, laub). Teilen sich Exemplar und alle Waldbäume. */
export function baumwerkMaterialien(t, style = 'natural', { schnee = 0 } = {}) {
  const sU = schneeRegelbar ? U.bwSchnee : schnee > 0 ? { value: schnee } : null;   // Uniform bwSchnee (0…1), live regelbar
  if (schneeRegelbar && schnee > 0) sU.value = schnee;
  let bark, leaf;
  if (style === 'natural') {
    bark = new THREE.MeshStandardMaterial({ map: t.rinde, normalMap: t.rindeNormal, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.93, metalness: 0, vertexColors: true });
    leaf = new THREE.MeshStandardMaterial({ map: t.laub, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, vertexColors: true });
  } else if (style === 'painterly') {
    bark = new THREE.MeshToonMaterial({ map: t.rinde, normalMap: t.rindeNormal, normalScale: new THREE.Vector2(0.5, 0.5), gradientMap: getToonGrad(), vertexColors: true });
    leaf = new THREE.MeshToonMaterial({ map: t.laub, alphaTest: 0.45, side: THREE.DoubleSide, gradientMap: getToonGrad(), vertexColors: true });
  } else {
    bark = new THREE.MeshLambertMaterial({ map: t.rinde, flatShading: true, vertexColors: true });
    leaf = new THREE.MeshLambertMaterial({ map: t.laub, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true });
  }
  baumwerkPatch(bark, 'bark-' + style, sU); baumwerkPatch(leaf, 'leaf-' + style, sU);
  const barkDepth = baumwerkPatch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'bark-depth');
  const leafDepth = baumwerkPatch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t.laub, alphaTest: 0.5 }), 'leaf-depth');
  return { bark, leaf, barkDepth, leafDepth, bwSchnee: sU };
}
