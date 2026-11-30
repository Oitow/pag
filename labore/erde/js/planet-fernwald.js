// Ferne Baumkronen aus den vorhandenen, an Geländekacheln gebundenen Punkten.
// Ein Punkt je Baum oder Baumgruppe, mit Silhouetten statt zusätzlicher Geometrie.
import * as THREE from 'three';
import { DUNST_GLSL } from './dunst.js';

const vertexShader = `
attribute float groesse;
attribute float art;
attribute vec3 farbe;
uniform float uPixel, uNah;
uniform vec3 uPlanetCam;
varying vec3 vFarbe, vRicht, vProfil, vOben;
#include <common>
#include <logdepthbuf_pars_vertex>

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float abstand = length(mv.xyz);
  float pixel = groesse * uPixel / max(abstand, 1.0);
  float deckung = smoothstep(uNah * 0.97, uNah * 1.16, abstand) * smoothstep(1.2, 3.0, pixel);
  if (deckung < 0.015) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }

  vec3 welt = (modelMatrix * vec4(position, 1.0)).xyz + uPlanetCam;
  vec3 oben = mat3(viewMatrix) * normalize(welt);
  // Projektion des radialen Wuchses: Am Hang bleibt der Stamm senkrecht,
  // beim Überfliegen verkürzt er sich und die Krone bleibt sichtbar.
  vec2 achse = oben.xy + mv.xy * (oben.z / max(1.0, -mv.z));
  float laenge = length(achse);
  vec2 bildOben = mix(vec2(0.0, 1.0), achse / max(0.001, laenge), smoothstep(0.07, 0.2, laenge));
  bildOben = length(bildOben) > 0.01 ? normalize(bildOben) : vec2(0.0, 1.0);
  vOben = vec3(bildOben, clamp(laenge, 0.0, 1.0));
  float variante = fract(dot(position, vec3(0.1031, 0.11369, 0.13787)));
  vProfil = vec3(variante, art, deckung);
  vFarbe = farbe;
  vRicht = mv.xyz;
  gl_PointSize = clamp(pixel, 1.5, 64.0);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const fragmentShader = `
uniform vec3 uLicht, uNebelFarbe, uSonneV, uSonneFarbe;
uniform float uNebelDichte;
varying vec3 vFarbe, vRicht, vProfil, vOben;
#include <logdepthbuf_pars_fragment>
${DUNST_GLSL}

float kronenLappen(vec2 p, vec2 mitte, vec2 radius) {
  vec2 q = (p - mitte) / radius;
  return dot(q, q);
}

void main() {
  if (vProfil.z < 0.995 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > vProfil.z) discard;
  vec2 bild = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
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
  } else {
    // Überlappende, verschieden hohe Kronenlappen mit freiem Raum am Stamm.
    vec2 p = vec2((x - stammX) * (0.93 + 0.26 * variante), y);
    float kopf = kronenLappen(p, vec2(-0.025, 0.66 + 0.10 * variante), vec2(0.24, 0.22 + 0.02 * variante));
    float links = kronenLappen(p, vec2(-0.18 + 0.05 * variante, 0.52 + 0.14 * variante), vec2(0.20, 0.19 + 0.02 * variante));
    float rechtsA = kronenLappen(p, vec2(0.18, 0.65 - 0.15 * variante), vec2(0.16 + 0.06 * variante, 0.22));
    float rand = min(kopf, min(links, rechtsA));
    laub = 1.0 - step(1.0, rand);
    relief = 0.18 * (1.0 - min(rand, 1.0));
  }

  bool stamm = y >= 0.0 && y < 0.51 && abs(x - stammX) < mix(0.036, 0.021, y) && vOben.z > 0.45;
  if (laub < 0.5 && !stamm) discard;
  #include <logdepthbuf_fragment>

  float sonnenSeite = dot(uSonneV.xy, rechts);
  float licht = 0.73 + 0.23 * y + relief + 0.35 * x * sonnenSeite;
  vec3 nadeln = vFarbe * vec3(0.89, 0.98, 1.05);
  vec3 blaetter = vFarbe * mix(vec3(0.85, 0.95, 1.06), vec3(1.08, 0.93, 0.82), variante);
  vec3 farbe = laub > 0.5 ? mix(nadeln, blaetter, vProfil.y) * licht : vec3(0.17, 0.153, 0.126);
  float nebel = (1.0 - exp(uNebelDichte * vRicht.z)) * mix(0.42, 1.0, smoothstep(6e-5, 6e-4, uNebelDichte));
  vec3 luft = uNebelFarbe + dunstGlanz(vRicht, uSonneV, uSonneFarbe, nebel);
  gl_FragColor = vec4(mix(farbe * uLicht, luft, nebel), 1.0);
}`;

export function createPlanetFernwald(uniforms) {
  return new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
}
