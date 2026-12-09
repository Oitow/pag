// Planet-Materialien (Erde-Labor): Bodenmaterial samt Loch-Maske (Stollen/Voxel), Schattentiefe der Kacheln, Voxel- und
// Stollenmaterial sowie die Debug-Farben je Kachelstufe. Gebaut einmal beim Start, danach nur gelesen.
import * as THREE from 'three';
import { LOCH_MAX } from './voxel-erde.js';
import { STOLLEN_GLSL } from './stollen.js?v=20261206-gebirgshoehle';
import { createPlanetOberflaeche } from './planet-oberflaeche.js?v=20261208-pegel';

export function createPlanetMaterialien({ VOXEL_MODUS, WALDERDE, WALDSTIL, HANGAUSSCHNITT, HANGBILD, R, MAX_STUFE, planetLicht }) {
// Loch-Maske: wo das Höhenfeld im Hohlraum liegt, wirft der Bodenshader es weg. Standard: Stollen-Mundlöcher (stollen.js, Kapseln
// kamerarelativ, exakt). ?voxel=1: Voxel-Säulen (Grabstellen) – Mitte/Achsen kommen kamerarelativ aus voxel-erde.js
const LOCH_GLSL = !VOXEL_MODUS ? STOLLEN_GLSL : `uniform vec4 uLochM[${LOCH_MAX}]; uniform vec4 uLochA[${LOCH_MAX}]; uniform vec4 uLochB[${LOCH_MAX}]; uniform int uLochN;
varying vec3 vRelW;
bool imLoch(vec3 p) {
  for (int i = 0; i < ${LOCH_MAX}; i++) {
    if (i >= uLochN) break;
    vec3 q = p - uLochM[i].xyz;
    if (abs(dot(q, uLochA[i].xyz)) < 1.0 && abs(dot(q, uLochB[i].xyz)) < 1.0 && dot(q, q) < 3600.0) return true;
  }
  return false;
}
`;
const { material: bodenMat, uniforms: wasserU } = createPlanetOberflaeche({ lochGlsl: LOCH_GLSL, licht: planetLicht.uniforms, walderde: WALDERDE, walderdeStil: WALDSTIL, hangbild: HANGAUSSCHNITT ? HANGBILD : null, planetRadius: R });
// Schattenbild der Kacheln: dieselbe Loch-Maske (sonst wirft der unsichtbare alte Boden Schatten in die Grube)
const bodenTiefe = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
bodenTiefe.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, wasserU);
  sh.vertexShader = 'varying vec3 vRelW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRelW = (modelMatrix * vec4(position, 1.0)).xyz;');
  sh.fragmentShader = LOCH_GLSL + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (imLoch(vRelW)) discard;');
};
bodenTiefe.customProgramCacheKey = () => 'erde-boden-tiefe-loch';
// Voxel-Meshes (Grabstellen): gleiches Bodenmaterial (Licht, Körnung, Farben) ohne Loch-Maske, beidseitig
const voxelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
voxelMat.defines = { VOXEL: 1 };
voxelMat.shadowSide = THREE.BackSide;   // Schattenbild aus den Rückseiten: kein Selbstschatten-Flimmern (Akne) auf der Grabfläche
voxelMat.onBeforeCompile = bodenMat.onBeforeCompile;
voxelMat.customProgramCacheKey = () => 'erde-boden-voxel';
// Stollen-Wände: wie Voxel, aber was über dem Gelände liegt (Attribut ueber, m), wirft der Shader weg → das Mundloch passt genau
const stollenMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
stollenMat.defines = { VOXEL: 1 };
stollenMat.onBeforeCompile = (sh, r) => {
  bodenMat.onBeforeCompile(sh, r);
  sh.vertexShader = 'attribute float ueber;\nvarying float vUeber;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUeber = ueber;');
  // 0,2 m: lieber eine schmale Kante über dem Gelände als ein Spalt (das gezeichnete Netz weicht um Zentimeter ab)
  sh.fragmentShader = 'varying float vUeber;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vUeber > 0.2) discard;');
};
stollenMat.customProgramCacheKey = () => 'erde-boden-stollen';
const stufenMat = []; // Debug: jede Stufe eigene Farbe
for (let i = 0; i <= MAX_STUFE; i++) stufenMat.push(new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL((i * 0.13) % 1, 0.6, 0.55), roughness: 1 }));
  return { LOCH_GLSL, bodenMat, wasserU, bodenTiefe, voxelMat, stollenMat, stufenMat };
}
