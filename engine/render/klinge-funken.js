/**
 * @modul    klinge-funken
 * @zweck    Treffer-Partikel für den Klingen-Kampf: Funken (Metall/Stein, leuchtend), Holzsplitter, Strohflocken, dunkle gedämpfte Spritzer, Staub – ein fester Pool aus zwei Punktwolken (leuchtend/matt), eckige Pixel im PS2-Look
 * @api      createFunken({ szene, max, seed, bodenHoehe }) -> { spruehe(art, punkt, normale, staerke?, richtung?), update(dt), aktive, dispose() } ; FUNKEN_ARTEN
 * @beispiel
 *   import { createFunken } from '../../engine/render/klinge-funken.js';
 *   const funken = createFunken({ szene });
 *   funken.spruehe(e.partikel, e.punkt, e.normale, e.wucht / 12, e.richtung);   // 'funken' | 'splitter' | 'stroh' | 'spritzer' | 'staub'
 *   // je Bild: funken.update(dt);
 * @tags     klinge, funken, partikel, splitter, stroh, kampf, treffer, effekt, render
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { rng } from '../core/rng.js';

/** Je Art: anzahl (bei staerke 1), tempo [min,max] m/s, leben [min,max] s, schwer (m/s²), luft (Bremsung 1/s), groesse (m), farben, leuchtet, flattert. */
export const FUNKEN_ARTEN = Object.freeze({
  funken: { anzahl: 16, tempo: [2.5, 7], leben: [0.18, 0.5], schwer: 9.8, luft: 1.2, groesse: 0.013, farben: [0xfff3b0, 0xffc040, 0xff8a20], leuchtet: true, kegel: 0.9 },
  splitter: { anzahl: 10, tempo: [1.2, 3.5], leben: [0.7, 1.3], schwer: 9.8, luft: 0.8, groesse: 0.016, farben: [0xb07c46, 0x8a5a30, 0xd8b080], leuchtet: false, kegel: 0.8 },
  stroh: { anzahl: 18, tempo: [0.8, 2.6], leben: [1.1, 2.0], schwer: 2.2, luft: 2.8, groesse: 0.018, farben: [0xe8cc70, 0xcfa848, 0xf4e0a0], leuchtet: false, kegel: 1.2, flattert: true },
  spritzer: { anzahl: 7, tempo: [0.8, 2.2], leben: [0.35, 0.6], schwer: 9.8, luft: 1.5, groesse: 0.014, farben: [0x4a1814, 0x5c221c, 0x3a1410], leuchtet: false, kegel: 0.7 },
  staub: { anzahl: 8, tempo: [0.3, 0.9], leben: [0.5, 0.8], schwer: -0.3, luft: 2.5, groesse: 0.024, farben: [0x9a8c78, 0x7c705e], leuchtet: false, kegel: 1.4 },
});

const VERT = `
attribute vec3 farbe; attribute float groesse; attribute float alpha;
uniform float uSkala; varying vec3 vFarbe; varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, groesse * uSkala / max(0.05, -mv.z));
  vFarbe = farbe; vAlpha = alpha;
}`;
const FRAG = `
varying vec3 vFarbe; varying float vAlpha;
void main() { if (vAlpha <= 0.01) discard; gl_FragColor = vec4(vFarbe, vAlpha); }`;

function wolke(max, leuchtet) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('farbe', new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('groesse', new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uSkala: { value: 500 } },
    transparent: true, depthWrite: false, blending: leuchtet ? THREE.AdditiveBlending : THREE.NormalBlending });
  const pkt = new THREE.Points(geo, mat);
  pkt.frustumCulled = false;
  pkt.userData.psx = false;
  const groesse = new THREE.Vector2();
  pkt.onBeforeRender = (renderer, _s, kamera) => {
    renderer.getDrawingBufferSize(groesse);
    const fov = kamera.isPerspectiveCamera ? kamera.fov : 50;
    mat.uniforms.uSkala.value = groesse.y * 0.5 / Math.tan(THREE.MathUtils.degToRad(fov) * 0.5);
  };
  // Teilchen-Daten
  const t = { pkt, geo, mat, max, frei: 0, pos: geo.attributes.position.array, far: geo.attributes.farbe.array,
    gr: geo.attributes.groesse.array, al: geo.attributes.alpha.array,
    vel: new Float32Array(max * 3), leben: new Float32Array(max), dauer: new Float32Array(max), art: new Array(max).fill(null), phase: new Float32Array(max) };
  return t;
}

export function createFunken({ szene, max = 320, seed = 7, bodenHoehe = () => 0 } = {}) {
  const r = rng(seed);
  const hell = wolke(Math.ceil(max * 0.4), true), matt = wolke(Math.ceil(max * 0.6), false);
  szene.add(hell.pkt); szene.add(matt.pkt);
  const c = new THREE.Color(), n = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(), s = new THREE.Vector3();
  let aktive = 0;

  /** Teilchen sprühen: grob entlang der Normale (Funken: zur Seite der Schlagrichtung gespiegelt), staerke skaliert Anzahl und Tempo. */
  function spruehe(art, punkt, normale = { x: 0, y: 1, z: 0 }, staerke = 1, richtung = null) {
    const def = FUNKEN_ARTEN[art];
    if (!def) return 0;
    const w = def.leuchtet ? hell : matt;
    const st = Math.max(0.3, Math.min(2.5, staerke));
    const anzahl = Math.round(def.anzahl * Math.sqrt(st));
    n.copy(normale).normalize();
    if (richtung) {                                                   // Abglanz der Schlagrichtung: Teilchen fliegen schräg weiter
      d.copy(richtung).normalize();
      n.addScaledVector(d.addScaledVector(n, -d.dot(n)), 0.6).normalize();
    }
    for (let k = 0; k < anzahl; k++) {
      const i = w.frei; w.frei = (w.frei + 1) % w.max;
      // zufällige Richtung im Kegel um n
      q.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
      s.copy(n).addScaledVector(q, def.kegel * r()).normalize();
      const v = def.tempo[0] + (def.tempo[1] - def.tempo[0]) * r() * (0.6 + 0.4 * st);
      w.pos[i * 3] = punkt.x; w.pos[i * 3 + 1] = punkt.y; w.pos[i * 3 + 2] = punkt.z;
      w.vel[i * 3] = s.x * v; w.vel[i * 3 + 1] = s.y * v; w.vel[i * 3 + 2] = s.z * v;
      w.dauer[i] = w.leben[i] = def.leben[0] + (def.leben[1] - def.leben[0]) * r();
      w.art[i] = def; w.phase[i] = r() * 6.28;
      c.setHex(def.farben[Math.floor(r() * def.farben.length)], THREE.LinearSRGBColorSpace);   // Shader gibt roh aus: Werte bleiben sRGB
      w.far[i * 3] = c.r; w.far[i * 3 + 1] = c.g; w.far[i * 3 + 2] = c.b;
      w.gr[i] = def.groesse * (0.7 + 0.6 * r());
      w.al[i] = 1;
    }
    return anzahl;
  }

  function schritt(w, dt) {
    let n2 = 0;
    for (let i = 0; i < w.max; i++) {
      if (w.leben[i] <= 0) { if (w.al[i] !== 0) w.al[i] = 0; continue; }
      const def = w.art[i];
      w.leben[i] -= dt;
      const b = Math.exp(-def.luft * dt);
      w.vel[i * 3] *= b; w.vel[i * 3 + 2] *= b; w.vel[i * 3 + 1] = w.vel[i * 3 + 1] * b - def.schwer * dt;
      if (def.flattert) { w.phase[i] += dt * 7; w.vel[i * 3] += Math.sin(w.phase[i]) * dt * 1.6; w.vel[i * 3 + 2] += Math.cos(w.phase[i] * 0.8) * dt * 1.6; }
      w.pos[i * 3] += w.vel[i * 3] * dt; w.pos[i * 3 + 1] += w.vel[i * 3 + 1] * dt; w.pos[i * 3 + 2] += w.vel[i * 3 + 2] * dt;
      const boden = bodenHoehe(w.pos[i * 3], w.pos[i * 3 + 2]) + 0.01;
      if (w.pos[i * 3 + 1] < boden) {                                  // liegen bleiben (Funken verglühen schneller)
        w.pos[i * 3 + 1] = boden; w.vel[i * 3] *= 0.3; w.vel[i * 3 + 1] = 0; w.vel[i * 3 + 2] *= 0.3;
        if (def.leuchtet) w.leben[i] = Math.min(w.leben[i], 0.06);
      }
      const rest = Math.max(0, w.leben[i] / w.dauer[i]);
      w.al[i] = def.leuchtet ? rest : Math.min(1, rest * 3);
      n2++;
    }
    for (const k of ['position', 'alpha']) w.geo.attributes[k].needsUpdate = true;
    w.geo.attributes.farbe.needsUpdate = true; w.geo.attributes.groesse.needsUpdate = true;
    return n2;
  }

  return {
    spruehe,
    update(dt) { if (dt > 0) aktive = schritt(hell, Math.min(dt, 1 / 20)) + schritt(matt, Math.min(dt, 1 / 20)); },
    get aktive() { return aktive; },
    dispose() { for (const w of [hell, matt]) { szene.remove(w.pkt); w.geo.dispose(); w.mat.dispose(); } },
  };
}
