// Himmel und Wasserspiegelung teilen dieselben Farben und dieselbe ortsabhängige Sonnenrichtung.
import * as THREE from 'three';

export const PLANET_HIMMEL_GLSL = `
uniform vec3 pZenit, pHorizont, pSonne, pSonnenlicht;
uniform float pDaemmerung;
vec3 planetHimmelsfarbe(vec3 richtung, vec3 oben) {
  float neigung = dot(richtung, oben);
  float hoehe = clamp(neigung, 0.0, 1.0);
  float klar = hoehe * (1.75 - 0.75 * hoehe);
  float sonnenWinkel = dot(richtung, pSonne);
  vec3 farbe = mix(pHorizont, pZenit, klar);
  if (pDaemmerung > 0.001) {
    // Knapp über der Nebelkante: kupferfarbene Sonnenseite, kühler Gegenschein.
    float band = smoothstep(-0.03, 0.055, neigung) * (1.0 - smoothstep(0.055, 0.34, neigung));
    float sonnenseite = smoothstep(0.10, 0.94, sonnenWinkel);
    vec3 daemmerton = mix(vec3(0.075, 0.15, 0.33), vec3(0.86, 0.36, 0.12), sonnenseite);
    farbe = mix(farbe, daemmerton, band * pDaemmerung);
  }
  float g = max(sonnenWinkel, 0.0);
  float halo = g * g;
  return farbe + pSonnenlicht * halo * halo * (0.14 + 0.51 * pow(g, 20.0));
}
`;

export function createPlanetLicht(scene, camera) {
  const licht = {
    pZenit: { value: new THREE.Color() },
    pHorizont: { value: new THREE.Color() },
    pSonne: { value: new THREE.Vector3() },
    pSonnenlicht: { value: new THREE.Color() },
    pDaemmerung: { value: 0 },
  };
  const uOben = { value: new THREE.Vector3() };
  const blickWelt = { value: new THREE.Matrix4() };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { ...licht, uOben, blickWelt, inverseProjektion: { value: camera.projectionMatrixInverse } },
    vertexShader: `
uniform mat4 blickWelt, inverseProjektion;
varying vec3 vRichtung;
void main() {
  vec3 richtung = (inverseProjektion * vec4(position.xy, 1.0, 1.0)).xyz;
  vRichtung = mat3(blickWelt) * richtung;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`,
    fragmentShader: `
uniform vec3 uOben;
varying vec3 vRichtung;
${PLANET_HIMMEL_GLSL}
void main() {
  vec3 d = normalize(vRichtung);
  float scheibe = smoothstep(0.999936, 0.999983, dot(d, pSonne));
  gl_FragColor = vec4(planetHimmelsfarbe(d, uOben) + pSonnenlicht * scheibe * 3.0, 1.0);
  #include <colorspace_fragment>
}`,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const himmelMesh = new THREE.Mesh(g, material);
  himmelMesh.frustumCulled = false;
  // Hinter der Geometrie zeichnen: Der Tiefentest verwirft Pixel, die Landschaft verdeckt.
  himmelMesh.renderOrder = 1000;
  himmelMesh.onBeforeRender = () => blickWelt.value.copy(camera.matrixWorld);
  scene.add(himmelMesh);

  const zenitKlar = new THREE.Color(0x4f8cc5);
  function update({ oben, sonne, sonnenFarbe, sonnenStaerke, himmel, tag, wolken, raum }) {
    himmelMesh.visible = raum < 0.999;
    uOben.value.copy(oben);
    licht.pSonne.value.copy(sonne);
    licht.pHorizont.value.copy(scene.fog.color);
    licht.pZenit.value.copy(himmel).lerp(zenitKlar, 0.74 * tag * (1 - wolken) * (1 - raum));
    licht.pSonnenlicht.value.copy(sonnenFarbe).multiplyScalar(sonnenStaerke * (1 - 0.78 * wolken) * (1 - raum) * 0.30);
    const sonnenHoehe = oben.dot(sonne);
    const { smoothstep } = THREE.MathUtils;
    const daemmerung = smoothstep(sonnenHoehe, -0.20, -0.04) * (1 - smoothstep(sonnenHoehe, 0.035, 0.30));
    licht.pDaemmerung.value = 0.68 * daemmerung * (1 - 0.90 * wolken) * (1 - raum);
  }

  function dispose() {
    himmelMesh.removeFromParent();
    g.dispose();
    material.dispose();
  }
  return { uniforms: licht, update, dispose };
}
