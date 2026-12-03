import * as THREE from 'three';
import { createSonnenprofil } from './sonnenprofil.js';

const farbe = (ziel, rgb) => ziel.setRGB(...rgb, THREE.SRGBColorSpace);
const NORD = new THREE.Vector3(0, 1, 0);
const aufBuehne = (ziel, v) => ziel.fromArray(v).applyAxisAngle(NORD, -1.05);

/** Schreibt Lichtdaten in bereits vorhandene Lichter und einen Szenennebel. Keine Schattenkarten. */
export function createLichtbuehne(scene) {
  const haupt = new THREE.DirectionalLight();
  const fuell = new THREE.HemisphereLight();
  const nebel = new THREE.FogExp2();
  scene.add(haupt, fuell);
  scene.fog = nebel;
  const profil = createSonnenprofil();
  const u = {
    zenit: { value: new THREE.Color() }, horizont: { value: new THREE.Color() },
    sonne: { value: new THREE.Vector3() }, mond: { value: new THREE.Vector3() },
    sonnenFarbe: { value: new THREE.Color() }, sonnenSchein: { value: 0 }, mondSchein: { value: 0 },
  };
  const kuppel = new THREE.Mesh(new THREE.SphereGeometry(1950, 24, 14), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `
      varying vec3 vRichtung;
      void main() {
        vRichtung = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 zenit, horizont, sonne, mond, sonnenFarbe;
      uniform float sonnenSchein, mondSchein;
      varying vec3 vRichtung;
      void main() {
        vec3 r = normalize(vRichtung);
        vec3 c = mix(horizont, zenit, smoothstep(-0.06, 0.68, r.y));
        float s = max(dot(r, sonne), 0.0);
        float m = max(dot(r, mond), 0.0);
        c += sonnenFarbe * sonnenSchein * (0.37 * pow(s, 36.0) + 3.2 * smoothstep(0.99966, 0.99984, s));
        c += vec3(0.47, 0.62, 1.0) * mondSchein * (0.10 * pow(m, 85.0) + 1.6 * smoothstep(0.99978, 0.99990, m));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  kuppel.renderOrder = -1;
  scene.add(kuppel);

  return {
    update(e, kamera) {
      const w = profil(e), h = w.himmel, f = h.farben;
      const neutral = e.neutral;
      aufBuehne(haupt.position, h.lichtRichtung).normalize();
      farbe(haupt.color, neutral ? [1, 1, 1] : h.lichtFarbe);
      haupt.intensity = w.haupt;
      farbe(fuell.color, neutral ? [0.8, 0.8, 0.8] : f.umgebungHimmel);
      farbe(fuell.groundColor, neutral ? [0.3, 0.3, 0.3] : f.umgebungBoden);
      fuell.intensity = w.füll;
      farbe(nebel.color, f.nebel);
      nebel.density = neutral ? 0 : w.dichte;
      farbe(u.zenit.value, f.zenit);
      farbe(u.horizont.value, f.nebel);
      farbe(u.sonnenFarbe.value, f.sonne);
      aufBuehne(u.sonne.value, h.sonneRichtung);
      aufBuehne(u.mond.value, h.mondRichtung);
      u.sonnenSchein.value = w.sonnenSchein;
      u.mondSchein.value = w.mondSchein;
      kuppel.position.copy(kamera.position);
    },
    dispose() {
      scene.remove(haupt, fuell, kuppel);
      if (scene.fog === nebel) scene.fog = null;
      kuppel.geometry.dispose();
      kuppel.material.dispose();
    },
  };
}
