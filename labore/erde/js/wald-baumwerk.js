// Wildgrund-Bäume aus dem Baukasten „Baumwerk“ (engine/models/natur/baumwerk*.js, Plan docs/plaene/BAUMWERK.md B2).
// Rinde + Laub sind EINE Geometrie mit zwei Gruppen (zwei Materialien) → natur.js behandelt sie wie jeden anderen Topf
// (ein InstancedMesh, ein Schattenmaterial: nur Laub-Pixel brauchen den Alpha-Test, Attribut `laubig`).
// Wind: Baumwerk-Wind (Äste schwingen zusammen) mit den Kugelwind-Uniforms aus natur.js; Überblenden wie dort.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { baueBaumwerk } from '../../../engine/models/natur/baumwerk.js';
import { rindenTextur, laubAtlas } from '../../../engine/models/natur/baumwerk-texturen.js';
import { BAUMWERK_WIND_FN, BAUMWERK_SCHNEE_GLSL } from '../../../engine/render/baumwerk-material.js';
import { UEBER_ZONE_VERT_KOPF, UEBER_FRAG_KOPF, UEBER_FRAG } from '../../../engine/render/ueberblenden.js';

// Klimazonen (labore/erde/js/klimazonen.js): Varianten = gleiche Form wie die Grundart, anderes Laub (Herbst) oder Schnee obendrauf.
const VARIANTE = {
  ahornHerbst: { art: 'ahorn', palette: 'herbst' }, birkeHerbst: { art: 'birke', palette: 'herbst' }, bucheHerbst: { art: 'buche', palette: 'herbst' },
  fichteSchnee: { art: 'fichte', schnee: 1 }, tanneSchnee: { art: 'tanne', schnee: 1 }, kieferSchnee: { art: 'kiefer', schnee: 1 },
};
/** Bäume, die nur in Klimazonen wachsen (2 statt 3 Varianten: spart Atlas und Startzeit). */
export const WALD_ZONEN_BAEUME = new Set(['mammutbaum', 'urwaldriese', 'baumfarn', 'mangrove', 'kirsche', 'baobab', 'krueppelkiefer', ...Object.keys(VARIANTE)]);
export const WALD_BAUMWERK = new Set(['eiche', 'buche', 'ahorn', 'birke', 'kiefer', 'fichte', 'tanne', 'weide', ...WALD_ZONEN_BAEUME]);
/** Baumwerk-Grundart einer Streu-Art (Variante → Grundart). */
export const waldBaumBasis = (art) => VARIANTE[art]?.art ?? art;
/** Schnee 0…1 einer Streu-Art (Schnee-Varianten der Schneetaiga). */
export const waldBaumSchnee = (art) => VARIANTE[art]?.schnee ?? 0;
// Stufen: nah = volle Form mit wenig Laub-/Rindendetail (Handy), mittel = Baumwerk-LOD 1, weit = Stamm + Hauptäste + große Laubkarten
const STUFE = { nah: { lod: 0, detail: 0.35, rinde: 0.3 }, mittel: { lod: 1 }, weit: { lod: 2 } };
const HOEHE_ZU_H = 1.13;   // Baumwerk-Bäume werden ~13 % höher als ihr H → so passt die Zielhöhe fast ohne Nachskalieren

/** Geometrie einer Variante in einer Stufe. Gleiche Art + v → gleiches Skelett in jeder Stufe. → { geo, stammRadius } */
// Herbst-/Schnee-Varianten haben die Form der Grundart: deren Geometrie einmal kopieren statt neu rechnen (spart ~0,8 s Start).
// Nur Varianten 0 und 1 (Zonen-Arten haben 2); jede Kopie wird genau einmal abgeholt und dann vergessen.
const VARIANTEN_BASIS = new Set(Object.values(VARIANTE).map((x) => x.art));
const formKopien = new Map();
export function baueWaldBaum(art, v, stufe, zielHoehe) {
  const basis = waldBaumBasis(art), schluessel = `${basis}|${v}|${stufe}|${zielHoehe ?? ''}`;
  if (basis !== art && formKopien.has(schluessel)) {
    const k = formKopien.get(schluessel);
    formKopien.delete(schluessel);
    return k;
  }
  const fertig = baueWaldBaumNeu(basis, v, stufe, zielHoehe);
  if (basis === art && v < 2 && VARIANTEN_BASIS.has(art)) formKopien.set(schluessel, { geo: fertig.geo.clone(), stammRadius: fertig.stammRadius });
  return fertig;
}
function baueWaldBaumNeu(art, v, stufe, zielHoehe) {
  const b = baueBaumwerk(art, 31 + v * 977, { ...STUFE[stufe], hoehe: zielHoehe ? zielHoehe / HOEHE_ZU_H : null });
  b.rinde.setAttribute('laubig', new THREE.BufferAttribute(new Float32Array(b.rinde.attributes.position.count), 1));
  b.laub.setAttribute('laubig', new THREE.BufferAttribute(new Float32Array(b.laub.attributes.position.count).fill(1), 1));
  const geo = mergeGeometries([b.rinde, b.laub], true);
  b.rinde.dispose(); b.laub.dispose();
  return { geo, stammRadius: b.info.trunkR };
}

const KOPF = `
uniform float kwZeit, kwStaerke, kwWeite;
uniform vec3 kwRicht, kwCam;
attribute float laubig;
varying float vLaubig;
` + UEBER_ZONE_VERT_KOPF + BAUMWERK_WIND_FN + '\n';
const KOERPER = `
#include <begin_vertex>
{
  mat4 kwM = modelMatrix * instanceMatrix;
  vec3 kwBasis = kwM[3].xyz;                       // Lage relativ zur Kamera (Floating Origin)
  vUeber = ueberZoneWert(length(kwBasis));
  vLaubig = laubig;
//SCHNEE
  if (kwStaerke > 0.0) {
    vec3 wd = transpose(mat3(kwM)) * kwRicht; wd.y = 0.0; wd = normalize(wd + vec3(1e-4, 0.0, 0.0));
    float ph0 = dot(kwBasis + kwCam, vec3(0.11, 0.07, 0.09));
    transformed += baumwerkWind(wd, ph0, kwZeit, kwStaerke * 0.6, 2.0);
  }
  if (kwWeite > 0.0) transformed *= 1.0 - smoothstep(kwWeite * 0.75, kwWeite, length(kwBasis));
  if (vUeber < 0.0) transformed = vec3(0.0);
}
`;

const cache = new Map();   // Art → { rinde, rindeNormal, laub, avg } – modulweit: es gibt nur EINE Natur je Seite (dispose räumt alles)
const offen = [];          // Rinden, die noch gerechnet werden (halbe Auflösung, schrittweise: kein Startruckler)
function texturen(art) {
  if (!cache.has(art)) {
    const va = VARIANTE[art];
    if (va) {   // Variante: Rinde der Grundart teilen; Schnee teilt auch das Laub, Herbst bekommt eigenes
      const t = texturen(va.art), l = va.palette ? laubAtlas(va.art, 'natural', { palette: va.palette }) : null;
      cache.set(art, l ? { ...t, laub: l.tex, avg: l.avg } : t);
    } else {
      const r = rindenTextur(art, 'natural', { klein: true, schrittweise: true }), l = laubAtlas(art);
      offen.push(r);
      cache.set(art, { rinde: r.map, rindeNormal: r.normal, laub: l.tex, avg: l.avg });
    }
  }
  return cache.get(art);
}
/** true, wenn alle Rinden fertig sind (erst dann Impostor-Fotos aufnehmen, sonst steht die Platzhalterfarbe darin). */
export const waldBaumFertig = () => offen.length === 0;
/** Je Bild aufrufen: rechnet offene Rindentexturen höchstens ms Millisekunden weiter. */
export function waldBaumSchritt(ms = 3) {
  const t0 = performance.now();
  while (offen.length && performance.now() - t0 < ms) if (offen[0].weiter(ms - (performance.now() - t0))) offen.shift();
}

// Laub gerastert ausblenden, wo es die Sicht versperrt: direkt vor der Kamera (unter 0,7 m weg, ab 2,4 m voll)
// und in einem Schlauch um die Sichtlinie Kamera → Figur (Figur = Szenen-Ursprung, gleitender Ursprung).
// Sonst steckt die Kamera im Weidenvorhang oder hinter Fichtenzweigen und die Figur ist verdeckt.
export const NAH_AUS = `
float nahF = clamp((length(vViewPosition) - 0.7) / 1.7, 0.0, 1.0);
vec3 spV = viewMatrix[3].xyz, frV = -vViewPosition;
float spL2 = dot(spV, spV);
if (spL2 > 1.0) {
  float st = clamp(dot(frV, spV) / spL2, 0.0, 1.0);
  nahF = min(nahF, max(clamp((length(frV - spV * st) - 0.5) / 0.9, 0.0, 1.0), smoothstep(0.82, 1.0, st)));
}
if (nahF < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > nahF) discard;
`;
function patche(m, wind, u, art, sn = false) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wind, u);
    if (sn) sh.uniforms.bwSchnee = sn;
    sh.vertexShader = KOPF + (sn ? BAUMWERK_SCHNEE_GLSL.vertKopf : '') + sh.vertexShader.replace('#include <begin_vertex>', KOERPER.replace('//SCHNEE', sn ? BAUMWERK_SCHNEE_GLSL.vert('mat3(viewMatrix) * kwM[1].xyz') : ''));   // „oben“ = Instanz-y (Kugelwelt!)
    let f = UEBER_FRAG_KOPF + 'varying float vLaubig;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + UEBER_FRAG);
    if (art === 'tiefe') f = f.replace('#include <alphatest_fragment>', 'if (vLaubig > 0.5) {\n#include <alphatest_fragment>\n}');
    else f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.28;');   // Streulicht wie natur.js
    if (art === 'laub') f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + NAH_AUS)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb *= vec3(1.12, 1.18, 0.9);');   // hellere Blattunterseiten
    if (sn && art !== 'tiefe') f = BAUMWERK_SCHNEE_GLSL.fragKopf + f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BAUMWERK_SCHNEE_GLSL.frag(art === 'rinde'));
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'wald-baumwerk-' + art + (sn ? '-schnee' : '');
  return m;
}

// Testhilfe: ?schnee=1 → alle Baumwerk-Materialien mit Schnee 1 (Schneetaiga bekommt eigene Töpfe, siehe schnee-Option)
const TEST_SCHNEE = +(new URLSearchParams(globalThis.location?.search ?? '').get('schnee') ?? 0) || 0;

/** Materialien einer Art: [rinde, laub] (Gruppen-Reihenfolge der Geometrie) + .tiefe (Schatten) + .karten (für Impostor-Fotos) + .avg (Laubfarbe). */
export function waldBaumMaterial(art, wind, u = { kwWeite: { value: 0 } }, { schnee = 0 } = {}) {
  const t = texturen(art);
  schnee = schnee || waldBaumSchnee(art) || TEST_SCHNEE;
  const sn = schnee > 0 ? { value: Math.min(1, schnee) } : false;   // Uniform bwSchnee: Schnee-Variante der Art (eigener Shader-Schlüssel), live: mats.bwSchnee.value
  const rinde = patche(new THREE.MeshStandardMaterial({ map: t.rinde, normalMap: t.rindeNormal, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.93, metalness: 0, vertexColors: true }), wind, u, 'rinde', sn);
  const laub = patche(new THREE.MeshStandardMaterial({ map: t.laub, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, vertexColors: true }), wind, u, 'laub', sn);
  const mats = [rinde, laub];
  mats.tiefe = patche(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t.laub, alphaTest: 0.5 }), wind, u, 'tiefe');
  mats.karten = [t.rinde, t.laub];
  mats.avg = t.avg;
  mats.bwSchnee = sn || null;
  mats.dispose = () => { rinde.dispose(); laub.dispose(); mats.tiefe.dispose(); };
  return mats;
}

/** Texturen freigeben (natur.dispose). */
export function waldBaumAufraeumen() {
  for (const t of new Set(cache.values())) [t.rinde, t.rindeNormal, t.laub].forEach((x) => x?.dispose());
  cache.clear(); offen.length = 0; formKopien.clear();
}
