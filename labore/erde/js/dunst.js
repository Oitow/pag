// Dunst / Luftperspektive für Wildgrund: ersetzt THREEs Nebel-Bausteine (ein Mal, vor dem ersten Material).
// Kosten: nur ein paar Rechenschritte im Fragment-Shader, keine Extra-Pässe.
// - Entfernung (EXP2) × Höhe: im Tal dicker, oben dünner, im Weltraum weg.
// - Farbe: Himmelsfarbe, leicht aufgehellt; zur Sonne hin Glanz in Sonnenfarbe (abends warm, nachts schwarz).
// - Die Sonne ist (als erstes, schattenwerfendes) Richtungslicht schon in jedem Shader: Richtung+Farbe kommen von dort.
import * as THREE from 'three';

// Gemeinsamer GLSL-Teil für Fernwald-Punkte (eigener Shader): Sonnenglanz im Dunst
export const DUNST_GLSL = `
// Anteil des Dunsts: klare Luft deckt höchstens 62 % (G3), erst Wetter-Nebel deckt ganz. Gelände UND Fernwald nutzen dieselbe Kurve.
float dunstAnteil(float dichte, float tiefe) {
  return (1.0 - exp(-dichte * tiefe)) * mix(0.62, 1.0, smoothstep(6e-5, 6e-4, dichte));
}
// Klare Luft (kleine Dichte): Dichte sinkt mit der mittleren Höhe Kamera–Ziel; Wetter-Nebel/Regen bleibt unverändert.
float dunstHoehe(float dichte, vec4 u, vec3 pos) {
  float hm = max(u.w + 0.5 * dot(pos, u.xyz), 0.0);
  return dichte * mix(max(exp(-hm / 1500.0), 0.06), 1.0, smoothstep(1.2e-3, 4e-3, dichte));
}
vec3 dunstGlanz(vec3 richtung, vec3 sonneRicht, vec3 sonneFarbe, float anteil) {
  float s = max(dot(normalize(richtung), sonneRicht), 0.0);
  return sonneFarbe * (0.05 * pow(s, 3.0) + 0.09 * pow(s, 14.0)) * anteil;
}`;

let _da = false;
// Gemeinsames Uniform (Verweis, kein Klon): xyz = Oben im Sichtraum, w = Kamerahöhe über Meer. Null = altes Verhalten (Tal).
const dunstU = { x: 0, y: 0, z: 0, w: 0 };
/** Dasselbe Objekt für eigene Shader (Fernwald): `uniforms.uDunstU = { value: DUNST_U }`, nicht kopieren. */
export const DUNST_U = dunstU;
export function installiereDunst() {
  if (_da) return; _da = true;
  for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u && u.fogColor) u.dunstU = { value: dunstU }; }
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = `#ifdef USE_FOG\nvarying float vFogDepth; varying vec3 vFogRicht;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\nvFogDepth = - mvPosition.z; vFogRicht = mvPosition.xyz;\n#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform vec4 dunstU; varying float vFogDepth; varying vec3 vFogRicht;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear; uniform float fogFar;
#endif
${DUNST_GLSL}
#endif`;
  C.fog_fragment = `#ifdef USE_FOG
#ifdef FOG_EXP2
// Klare Luft: nur leichte Luftperspektive, die nie ganz zudeckt (Berge bleiben bis zum Horizont sichtbar).
// Erst echter Wetter-Nebel/Regen (hohe Dichte) darf alles verschlucken.
float fogFactor = dunstAnteil(dunstHoehe(fogDensity, dunstU, vFogRicht), vFogDepth);
#else
float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
#endif
vec3 dunstC = fogColor;
#if NUM_DIR_LIGHTS > 0 && ( defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG ) || defined( TOON ) )   // nur beleuchtete Materialien haben directionalLights
dunstC += dunstGlanz(vFogRicht, directionalLights[0].direction, directionalLights[0].color, fogFactor);
#endif
gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(dunstC, 1.0)).rgb, fogFactor);
#endif`;
}

const _hell = new THREE.Color(0.62, 0.7, 0.8), _warm = new THREE.Color(1, 0.5, 0.25);
const _s = new THREE.Color(), _u = new THREE.Vector3(), _q = new THREE.Quaternion();
// Pro Bild: Nebelfarbe + -dichte setzen. o = { fog, himmel, hs (Sonnenhöhe -1..1), tag, raum, hoehe (m über Boden), W (Wetter) }
export function aktualisiereDunst(o) {
  const { fog, himmel, hs, tag, raum, hoehe, W, R, camera, oben, hMeer } = o, sm = THREE.MathUtils.smoothstep;
  if (camera && oben) { _u.copy(oben).applyQuaternion(_q.copy(camera.quaternion).invert()); dunstU.x = _u.x; dunstU.y = _u.y; dunstU.z = _u.z; dunstU.w = hMeer ?? 0; }
  // Farbe: Himmel, tagsüber zum Horizont hin blasser/kühler; in der Dämmerung warm
  const daemmer = sm(hs, -0.15, 0.0) * (1 - sm(hs, 0.03, 0.35));
  fog.color.copy(himmel).lerp(_hell, 0.3 * tag * (1 - raum)).lerp(_warm, 0.25 * daemmer * (1 - raum));
  // Dichte: Grunddunst nimmt mit der Höhe ab (Tal dick, Berg dünn), Bodennebel morgens/abends tief unten
  // Dichte (Kehrwert = Sichtweite-Maß in m, EXP linear): klar ~60 km → nur ein Hauch Blau auf fernen Bergen.
  // Wetter: Nebel ~170 m, Regen/Schnee ~1–2 km. Dämmerung: nur leichter Bodendunst ganz unten.
  const grund = (0.6 + 0.4 * Math.exp(-Math.max(hoehe, 0) / 1800)) * (1 + 0.6 * daemmer * Math.exp(-Math.max(hoehe, 0) / 250));
  fog.density = (1 - raum) * ((1 / 60000) * (R / 100000) ** -0.5 * grund + W.nebel * 0.006 + (W.regen + W.schnee) * 0.0007 + W.wolken * W.wolken * 0.00004);
}
