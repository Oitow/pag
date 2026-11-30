// Himmel und Wasserspiegelung teilen dieselben Farben und dieselbe ortsabhängige Sonnenrichtung.
import * as THREE from 'three';

export const PLANET_HIMMEL_GLSL = `
uniform vec3 pZenit, pHorizont, pSonne, pSonnenlicht;
vec3 planetHimmelsfarbe(vec3 richtung, vec3 oben) {
  float hoehe = clamp(dot(richtung, oben), 0.0, 1.0);
  float klar = hoehe * (1.75 - 0.75 * hoehe);
  float g = max(dot(richtung, pSonne), 0.0);
  float halo = g * g;
  return mix(pHorizont, pZenit, klar) + pSonnenlicht * halo * halo * (0.14 + 0.51 * pow(g, 20.0));
}
`;

export function createPlanetLicht(scene, camera) {
  const licht = {
    pZenit: { value: new THREE.Color() },
    pHorizont: { value: new THREE.Color() },
    pSonne: { value: new THREE.Vector3() },
    pSonnenlicht: { value: new THREE.Color() },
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
  }

  function dispose() {
    himmelMesh.removeFromParent();
    g.dispose();
    material.dispose();
  }
  return { uniforms: licht, update, dispose };
}
