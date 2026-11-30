/**
 * @modul    natur-oberflaeche
 * @zweck    Prozedurale Rindenmaserung und ausgeschnittene Nadelkonturen für Instanzen, Schatten und Baum-Impostors
 * @api      aktiviereNaturOberflaeche(material, { farbe = true }) -> material
 * @beispiel
 *   aktiviereNaturOberflaeche(material);
 *   aktiviereNaturOberflaeche(tiefenMaterial, { farbe: false });
 * @tags     natur, baum, nadeln, rinde, shader, render
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
const PIXEL = /* glsl */`
varying vec4 vNaturOberflaeche;
// Nadelzwischenräume schräg zur Mittelrippe. Sehr feine Lücken schließen sich zum Ferneindruck.
float naturNadeln() {
  float u = vNaturOberflaeche.x, v = vNaturOberflaeche.y;
  float quer = abs(v);
  float faser = u * 23.0 - quer * (4.2 + u * 1.8) + v * 0.19 + sin(u * 39.0 + v * 11.0) * 0.19;
  float p = abs(fract(faser) - 0.5);
  float streu = 0.5 + 0.5 * sin(floor(faser) * 10.4 + v * 4.0);
  float rand = 0.37 + 0.12 * streu - quer * 0.20;
  float nadel = 1.0 - smoothstep(rand * 0.68, rand, p);
  float rippe = 1.0 - smoothstep(0.06, 0.24, quer);
  return mix(max(rippe, nadel), 0.77, smoothstep(0.27, 0.8, fwidth(faser)));
}
`;

const FARBE = /* glsl */`
#include <color_fragment>
if (vNaturOberflaeche.w < -0.5) {
  float s = naturNadelwert;
  diffuseColor.rgb *= mix(vec3(0.55, 0.64, 0.57), vec3(1.44, 1.34, 1.16), s);
} else if (vNaturOberflaeche.w > 0.5) {
  vec3 p = vNaturOberflaeche.xyz;
  float a = atan(p.y, p.x);
  float saum = sin(a * 24.0 + sin(p.z * 5.1) * 0.65 + sin(p.z * 1.9 + a * 3.0) * 1.7);
  float furchen = a * 39.0 + saum * 0.91 + sin(p.z * 13.0) * 0.2;
  float grat = 1.0 - smoothstep(0.6, 0.99, sin(furchen));
  float riss = smoothstep(0.83, 0.97, sin(p.z * 18.0 + sin(a * 12.0) * 2.4));
  float koernung = sin(p.z * 53.0 + sin(furchen) * 3.0) * sin(a * 83.0) * 0.095;
  float detail = 1.0 - smoothstep(0.28, 1.7, max(fwidth(p.z * 15.0), fwidth(furchen)));
  vec3 hell = mix(vec3(0.48, 0.48, 0.45), vec3(1.65, 1.54, 1.41), grat);
  diffuseColor.rgb *= mix(vec3(1.0), hell * (1.0 - 0.27 * riss + koernung), detail);
}
`;

export function aktiviereNaturOberflaeche(material, { farbe = true } = {}) {
  const vorher = material.onBeforeCompile.bind(material);
  const schluessel = material.customProgramCacheKey();
  material.defaultAttributeValues = { ...material.defaultAttributeValues, naturOberflaeche: [0, 0, 0] };
  material.customProgramCacheKey = () => schluessel + (farbe ? '-naturstruktur' : '-nadelkontur');
  material.onBeforeCompile = (shader, renderer) => {
    vorher(shader, renderer);
    shader.vertexShader = /* glsl */`
attribute vec3 naturOberflaeche;
varying vec4 vNaturOberflaeche;
` + shader.vertexShader.replace('void main() {', /* glsl */`void main() {
vNaturOberflaeche = vec4(naturOberflaeche.z > 0.5 ? position.xz : naturOberflaeche.xy, position.y, naturOberflaeche.z);
`);
    shader.fragmentShader = PIXEL + shader.fragmentShader.replace('void main() {', /* glsl */`void main() {
float naturNadelwert = vNaturOberflaeche.w < -0.5 ? naturNadeln() : 1.0;
if (naturNadelwert < 0.22) discard;
`);
    if (farbe) shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', FARBE);
  };
  return material;
}
