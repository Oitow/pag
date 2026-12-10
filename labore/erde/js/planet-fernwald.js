// Ferne Baumkronen aus den vorhandenen, an Geländekacheln gebundenen Punkten.
// Ein Punkt je Baum oder Baumgruppe, mit Silhouetten statt zusätzlicher Geometrie.
import * as THREE from 'three';
import { DUNST_GLSL } from './dunst.js?v=20261210-dunst1';
import { UEBER_FRAG_KOPF } from '../../../engine/render/ueberblenden.js';

const vertexShader = `
attribute float groesse;
attribute float art;
attribute vec3 farbe;
uniform float uPixel, uNah, uMarkeNah, uMarkeBlende;
uniform vec3 uPlanetCam;
varying vec3 vFarbe, vRicht, vProfil, vOben;
#ifdef WALDMARKEN
attribute vec3 markeMitte;
varying vec2 vBild;
#endif
#include <common>
#include <logdepthbuf_pars_vertex>

void main() {
  #ifdef WALDMARKEN
  vec3 mitte = markeMitte;
  #else
  vec3 mitte = position;
  #endif
  vec4 mv = modelViewMatrix * vec4(mitte, 1.0);
  float abstand = length(mv.xyz);
  float pixel = groesse * uPixel / max(abstand, 1.0);
  vec3 welt = (modelMatrix * vec4(mitte, 1.0)).xyz + uPlanetCam;
  vec3 oben = mat3(viewMatrix) * normalize(welt);
  #ifdef WALDMARKEN
  float fussAbstand = length(mv.xyz - oben * groesse * 0.45);
  float deckung = smoothstep(uMarkeNah - uMarkeBlende, uMarkeNah, fussAbstand) * smoothstep(1.2, 3.0, pixel);
  #else
  float deckung = smoothstep(uNah * 0.97, uNah * 1.16, abstand) * smoothstep(1.2, 3.0, pixel);
  #endif
  if (deckung < 0.015) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }

  // Projektion des radialen Wuchses: Am Hang bleibt der Stamm senkrecht,
  // beim Überfliegen verkürzt er sich und die Krone bleibt sichtbar.
  vec2 achse = oben.xy + mv.xy * (oben.z / max(1.0, -mv.z));
  float laenge = length(achse);
  vec2 bildOben = mix(vec2(0.0, 1.0), achse / max(0.001, laenge), smoothstep(0.07, 0.2, laenge));
  bildOben = length(bildOben) > 0.01 ? normalize(bildOben) : vec2(0.0, 1.0);
  vOben = vec3(bildOben, clamp(laenge, 0.0, 1.0));
  #ifdef WALDMARKEN
  float variante = fract(dot(normalize(welt), vec3(1901.71, 3837.69, 5871.37)));
  #else
  float variante = fract(dot(mitte, vec3(0.1031, 0.11369, 0.13787)));
  #endif
  vProfil = vec3(variante, art, deckung);
  vFarbe = farbe;
  vRicht = mv.xyz;
  #ifdef WALDMARKEN
  // Quads behalten auch nahe der Überblendzone ihre volle Größe. Punkt-Sprites sind auf 64 Pixel begrenzt.
  vBild = position.xy;
  mv.xy += position.xy * groesse;
  #else
  gl_PointSize = clamp(pixel, 1.5, 64.0);
  #endif
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const fragmentShader = `
uniform vec3 uLicht, uNebelFarbe, uSonneV, uSonneFarbe;
uniform float uNebelDichte;
varying vec3 vFarbe, vRicht, vProfil, vOben;
#include <logdepthbuf_pars_fragment>
${DUNST_GLSL}
#ifdef WALDMARKEN
varying vec2 vBild;
${UEBER_FRAG_KOPF}
#endif

float kronenLappen(vec2 p, vec2 mitte, vec2 radius) {
  vec2 q = (p - mitte) / radius;
  return dot(q, q);
}

// Gefächerte, überhängende Wedel in der Punkt-Silhouette; keine zusätzlichen Vertices.
float palmWedel(vec2 p, float seite, float laenge, float bogen, float fall) {
  float t = p.x * seite / laenge;
  float mitte = t * (bogen - fall * t);
  float breite = (0.008 + 0.035 * sin(3.14159 * clamp(t, 0.0, 1.0))) * (1.0 - 0.7 * t);
  return step(0.0, t) * (1.0 - step(1.0, t)) * (1.0 - step(breite, abs(p.y - mitte)));
}

void main() {
  #ifdef WALDMARKEN
  if (ueberRaster() >= vProfil.z) discard;
  vec2 bild = vBild;
  #else
  if (vProfil.z < 0.995 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > vProfil.z) discard;
  vec2 bild = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
  #endif
  vec2 rechts = vec2(vOben.y, -vOben.x);
  float x = dot(bild, rechts);
  float y = dot(bild, vOben.xy) / max(0.54, vOben.z) + 0.45;
  float variante = vProfil.x;
  float neigung = (variante - 0.5) * 0.19;
  float stammX = neigung * y;
  float laub;
  float relief;

  if (vProfil.y < 0.5) {
    // Gestaffelte Astkränze: von schmalen Fichten bis zu breiten, alten Tannen.
    float etage = 1.0 - abs(fract(y * (5.0 + 3.0 * variante)) * 2.0 - 1.0);
    float breite = (1.0 - y) * (0.27 + 0.20 * variante) * (0.68 + 0.32 * etage);
    float rand = abs(x - stammX) / max(0.015, breite);
    laub = step(0.15 + 0.12 * variante, y) * (1.0 - step(0.98, y)) * (1.0 - step(1.0, rand));
    relief = 0.12 * etage + 0.1 * (1.0 - min(rand, 1.0));
  } else if (vProfil.y < 1.5) {
    // Gestaffelte, asymmetrische Lappen statt einer annähernd runden Krone.
    vec2 p = vec2((x - stammX) * (0.90 + 0.25 * variante), y);
    float kopf = kronenLappen(p, vec2(-0.075 + 0.12 * variante, 0.74), vec2(0.20, 0.23));
    float links = kronenLappen(p, vec2(-0.22 + 0.07 * variante, 0.53 + 0.17 * variante), vec2(0.17, 0.12 + 0.06 * variante));
    float rechtsA = kronenLappen(p, vec2(0.20, 0.66 - 0.18 * variante), vec2(0.18, 0.18));
    float rand = min(kopf, min(links, rechtsA));
    laub = 1.0 - step(1.0, rand);
    relief = 0.18 * (1.0 - min(rand, 1.0));
  } else {
    vec2 p = vec2(x - neigung * 0.82, y - 0.80);
    laub = max(palmWedel(p, -1.0, 0.39, 0.31, 0.48), palmWedel(p, 1.0, 0.44, 0.23, 0.37));
    laub = max(laub, max(palmWedel(p, -1.0, 0.28, 0.52, 0.31), palmWedel(p, 1.0, 0.26, 0.62, 0.43)));
    laub = max(laub, 1.0 - step(1.0, kronenLappen(p, vec2(0.0, 0.025), vec2(0.08, 0.065))));
    relief = max(0.0, p.y) * 0.5;
  }

  bool palme = vProfil.y > 1.5;
  float stammHoehe = palme ? 0.81 : 0.51;
  float stammBreite = palme ? 0.59 : 1.0;
  bool stamm = y >= 0.0 && y < stammHoehe && abs(x - stammX) < mix(0.036, 0.021, y) * stammBreite && vOben.z > 0.45;
  if (laub < 0.5 && !stamm) discard;
  #include <logdepthbuf_fragment>

  float sonnenSeite = dot(uSonneV.xy, rechts);
  float licht = 0.73 + 0.23 * y + relief + 0.35 * x * sonnenSeite;
  vec3 nadeln = vFarbe * vec3(0.89, 0.98, 1.05);
  vec3 blaetter = vFarbe * mix(vec3(0.85, 0.95, 1.06), vec3(1.08, 0.93, 0.82), variante);
  vec3 farbe = laub > 0.5 ? mix(nadeln, blaetter, min(1.0, vProfil.y)) * licht : vec3(0.17, 0.153, 0.126);
  float nebel = dunstAnteil(uNebelDichte, -vRicht.z);   // gleiche Kurve wie das Gelände (sonst schweben ferne Bäume im Dunst)
  vec3 luft = uNebelFarbe + dunstGlanz(vRicht, uSonneV, uSonneFarbe, nebel);
  gl_FragColor = vec4(mix(farbe * uLicht, luft, nebel), 1.0);
}`;

export function createPlanetFernwald(uniforms, { marken = false } = {}) {
  return new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, defines: marken ? { WALDMARKEN: 1 } : {} });
}

export function baueFernmarken(daten, material) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const mitte = new THREE.InstancedBufferAttribute(daten.pos, 3);
  const groesse = new THREE.InstancedInterleavedBuffer(daten.groesse, 2);
  g.setAttribute('markeMitte', mitte);
  g.setAttribute('groesse', new THREE.InterleavedBufferAttribute(groesse, 1, 0));
  g.setAttribute('art', new THREE.InterleavedBufferAttribute(groesse, 1, 1));
  g.setAttribute('farbe', new THREE.InstancedBufferAttribute(daten.farbe, 3, true));
  g.instanceCount = mitte.count;
  g.boundingSphere = new THREE.Box3().setFromBufferAttribute(mitte).getBoundingSphere(new THREE.Sphere());
  for (let i = 0, max = g.boundingSphere.radius; i < mitte.count; i++) {
    g.boundingSphere.radius = Math.max(g.boundingSphere.radius, max + daten.groesse[i * 2]);
  }
  return new THREE.Mesh(g, material);
}
