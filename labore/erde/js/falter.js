// Falter & Kleinleben-Regeln (Wildgrund): Schmetterlinge am Tag auf Wiesen und im Blütenhain, ein Instanznetz, ein Zeichenaufruf.
// Die Regeln sind reine Funktionen (falterDichte, gluehDichte → 0…1 Anteil vom Höchstwert), damit sie ohne Bild testbar sind:
//   Falter: nur Tag (Ortszeit ~8–19 Uhr), warm (≥ ~12 °C, damit Winter und Frostnächte von selbst ausfallen), kein Regen/Schnee, wenig Wind;
//           Wiesenbiome dünn, Blütenhain dicht, Wasser/Wüste/Eis keine.
//   Glühwürmchen: Dämmerung/Nacht, mild (≥ ~8 °C), kein Regen/Schnee; feuchte Zonen (Nebelwald, Dschungel, Mangroven, Bambus, Moor,
//           Blütenhain) dicht, normaler Wald/Wiese mäßig.
// Budget: ≤ 150 Falter, nur im Umkreis 30 m um die Kamera, Floating Origin (Netz sitzt an absolutem Mittelpunkt C).
// Testschalter: ?falter=aus
import * as THREE from 'three';
import { biom, BIOM } from './klima.js';
import { KLIMAZONEN } from './klimazonen.js';

export const FALTER_MAX = 150, FALTER_RADIUS = 30;
const WIESEN = new Set([BIOM.GRASLAND, BIOM.STEPPE, BIOM.SAVANNE, BIOM.LAUBWALD, BIOM.MISCHWALD]);
const FEUCHT_ZONEN = new Set(['nebelwald', 'dschungel', 'mangroven', 'bambushain', 'moorheide', 'bluetenhain']);
const WALD_BIOME = new Set([BIOM.NADELWALD, BIOM.MISCHWALD, BIOM.LAUBWALD, BIOM.GRASLAND, BIOM.REGENWALD, BIOM.SAVANNE]);

const glatt = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Anteil (0…1) vom Höchstwert an Faltern. ortszeit in Stunden, temp in °C. */
export function falterDichte({ ortszeit = 12, temp = 20, regen = 0, schnee = 0, wind = 0, biom: b = BIOM.GRASLAND, zone = null, nass = false } = {}) {
  if (nass) return 0;
  const tag = glatt(ortszeit, 7.5, 10) * (1 - glatt(ortszeit, 17.5, 19.5));
  const warm = glatt(temp, 10, 16);
  const trocken = 1 - glatt(Math.max(regen, schnee), 0.02, 0.15);
  const windstill = 1 - glatt(wind, 0.45, 0.8);
  const ort = zone === 'bluetenhain' ? 1 : (WIESEN.has(b) && !['schneetaiga', 'mammutwald', 'dschungel'].includes(zone)) ? 0.4 : 0;
  return tag * warm * trocken * windstill * ort;
}

/** Anteil (0…1) vom Höchstwert an Glühwürmchen. nacht 0…1 (aus dem Sonnenstand), temp in °C. */
export function gluehDichte({ nacht = 1, temp = 15, regen = 0, schnee = 0, biom: b = BIOM.MISCHWALD, zone = null, nass = false } = {}) {
  if (nass || !WALD_BIOME.has(b) || zone === 'schneetaiga') return 0;
  const mild = glatt(temp, 6, 12);
  const trocken = 1 - glatt(Math.max(regen, schnee), 0.02, 0.15);
  const ort = FEUCHT_ZONEN.has(zone) ? 1 : zone === 'goldwald' ? 0.6 : 0.35;
  return nacht * mild * trocken * ort;
}

/** Ort an Einheitsrichtung d: { biom, zone (Schlüssel oder null), nass }. */
export function ortsArt(planet, d) {
  const pr = planet.probe(d.x, d.y, d.z, 0.5), z = planet.zone?.(d.x, d.y, d.z, pr);
  return { biom: biom(pr.temp, pr.feuchte), zone: z && z.i >= 0 ? KLIMAZONEN[z.i]?.key ?? null : null, nass: pr.wasser > pr.h + 0.15 };
}

const FARBEN = [[1, 0.78, 0.2], [0.95, 0.4, 0.2], [0.45, 0.72, 1], [0.98, 0.97, 0.7], [0.92, 0.55, 0.92], [1, 1, 1]];
const VS = `
attribute vec3 aFarbe; attribute float aPhase;
uniform float uZeit;
varying vec3 vF; varying float vK;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  float s = sin(uZeit * 17.0 + aPhase * 6.283);
  vec3 p = position;
  float a = s * 0.85;                       // Flügelschlag um die Körperachse (z)
  p.y += abs(position.x) * sin(a); p.x *= cos(a);
  vF = aFarbe; vK = abs(position.x) * 4.0 + position.z * 3.0;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  #include <logdepthbuf_vertex>
}`;
const FS = `
varying vec3 vF; varying float vK; uniform float uHell;
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec3 c = vF * (0.55 + 0.45 * uHell) * (1.0 - 0.35 * smoothstep(0.55, 1.0, vK));   // Flügelrand etwas dunkler
  gl_FragColor = vec4(c, 1.0);
}`;

export function createFalter(welt) {
  const { anker, cam, oben, zw } = welt;
  const aus = new URLSearchParams(globalThis.location?.search || '').get('falter') === 'aus';
  if (aus) return { name: 'falter', update() {}, dispose() {} };

  // Ein Falter: zwei Flügel-Dreiecke (links/rechts), Körperachse z, Größe 1 = 1 m Spannweite (Maßstab gr unten)
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    0, 0, 0.5, 1, 0, 0.55, 0.85, 0, -0.5,      // rechts
    0, 0, 0.5, -0.85, 0, -0.5, -1, 0, 0.55,    // links (Gegenrichtung gewickelt)
  ]).map((v, i) => (i % 3 === 0 ? v * 0.5 : v * 0.5)), 3));
  const farbe = new Float32Array(FALTER_MAX * 3), phase = new Float32Array(FALTER_MAX);
  geo.setAttribute('aFarbe', new THREE.InstancedBufferAttribute(farbe, 3));
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
  const mat = new THREE.ShaderMaterial({ uniforms: { uZeit: { value: 0 }, uHell: { value: 1 } }, vertexShader: VS, fragmentShader: FS,
    side: THREE.DoubleSide });
  const netz = new THREE.InstancedMesh(geo, mat, FALTER_MAX);
  netz.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  netz.frustumCulled = false; netz.castShadow = netz.receiveShadow = false; netz.count = 0; netz.visible = false;
  anker.add(netz);

  const C = new THREE.Vector3(), ost = new THREE.Vector3(), sued = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  const f = Array.from({ length: FALTER_MAX }, () => ({ p: new THREE.Vector3(), g: NaN, h: 0.6, gier: 0, tempo: 1, ph: 0 }));
  let zeit = 0, tOrt = 0, ort = { biom: BIOM.GRASLAND, zone: null, nass: false }, staerke = 0, neuC = true, bodenI = 0;

  const boden = (p) => { t1.copy(p).normalize(); welt.bodenPunkt(t1, t2); return t2.length() - welt.R; };
  function setzeNeu(a) {
    const r = FALTER_RADIUS * Math.sqrt(Math.random()), w = Math.random() * 6.2832;   // Optik, kein Spielstand
    a.p.copy(cam).addScaledVector(ost, Math.cos(w) * r).addScaledVector(sued, Math.sin(w) * r).sub(C);
    a.h = 0.3 + Math.random() * 1.4; a.gier = Math.random() * 6.2832; a.tempo = 0.5 + Math.random() * 0.9; a.g = NaN;
  }
  function mitteSetzen() {
    C.copy(cam); netz.position.copy(C);
    ost.crossVectors(new THREE.Vector3(0, 1, 0), oben); if (ost.lengthSq() < 1e-8) ost.set(1, 0, 0); ost.normalize();
    sued.crossVectors(ost, oben).normalize();
    f.forEach((a, i) => {
      setzeNeu(a); a.ph = Math.random();
      const c = FARBEN[Math.floor(Math.random() * FARBEN.length)];
      farbe.set(c, i * 3); phase[i] = a.ph;
    });
    geo.attributes.aFarbe.needsUpdate = geo.attributes.aPhase.needsUpdate = true;
    neuC = false;
  }
  const abs = (a, out) => out.copy(a.p).add(C);

  function update(dt) {
    zeit += dt;
    tOrt -= dt;
    if (tOrt <= 0) { tOrt = 1.5; t1.copy(cam).normalize(); ort = ortsArt(welt.planet, t1); }
    const ortszeit = ((zw.uhr.stunde + Math.atan2(oben.z, oben.x) / (2 * Math.PI) * 24) % 24 + 24) % 24;
    const w = zw.wetter;
    const ziel = falterDichte({ ortszeit, temp: zw.tJetzt ?? 20, regen: w?.regen ?? 0, schnee: w?.schnee ?? 0, wind: w?.wind ?? 0, ...ort });
    staerke += (ziel - staerke) * Math.min(1, dt * 0.6);
    const n = staerke < 0.01 ? 0 : Math.max(1, Math.round(FALTER_MAX * staerke));
    netz.count = n; netz.visible = n > 0;
    if (!n) return;
    if (neuC || C.distanceTo(cam) > 40) mitteSetzen();
    mat.uniforms.uZeit.value = zeit;
    mat.uniforms.uHell.value = Math.min(1, Math.max(0, 0.4 + (zw.sonne ? zw.sonne.dot(oben) : 1) * 1.5));
    for (let k = 0; k < 6; k++) { const a = f[bodenI++ % FALTER_MAX]; a.g = boden(abs(a, t1)); }   // Bodenhöhe nachführen
    const m = netz.instanceMatrix.array;
    for (let i = 0; i < n; i++) {
      const a = f[i];
      a.gier += Math.sin(zeit * 1.3 + a.ph * 40) * 2.2 * dt;   // taumelnder Flug
      const c = Math.cos(a.gier), s = Math.sin(a.gier), v = a.tempo * dt;
      a.p.addScaledVector(ost, c * v).addScaledVector(sued, s * v);
      abs(a, t1);
      if (t1.distanceTo(cam) > FALTER_RADIUS) { setzeNeu(a); abs(a, t1); }
      if (Number.isNaN(a.g)) a.g = boden(t1);
      const hoch = a.g + a.h + Math.sin(zeit * 2.1 + a.ph * 30) * 0.25;
      t1.normalize().multiplyScalar(welt.R + hoch);
      a.p.copy(t1).sub(C);
      const rand = 1 - glatt(t1.distanceTo(cam), FALTER_RADIUS - 8, FALTER_RADIUS);
      const gr = 0.55 * rand * Math.min(1, staerke * 6);   // Größe (Spannweite ≈ 0,55 m, gut sichtbar)
      // Matrix: Spalten rechts (quer), oben, vorn
      const rx = -s, rz = c;                                // quer zur Flugrichtung in der Ortsebene: ost*(-s)+sued*c
      const o = i * 16;
      m[o] = (ost.x * rx + sued.x * rz) * gr; m[o + 1] = (ost.y * rx + sued.y * rz) * gr; m[o + 2] = (ost.z * rx + sued.z * rz) * gr; m[o + 3] = 0;
      m[o + 4] = oben.x * gr; m[o + 5] = oben.y * gr; m[o + 6] = oben.z * gr; m[o + 7] = 0;
      m[o + 8] = (ost.x * c + sued.x * s) * gr; m[o + 9] = (ost.y * c + sued.y * s) * gr; m[o + 10] = (ost.z * c + sued.z * s) * gr; m[o + 11] = 0;
      m[o + 12] = a.p.x; m[o + 13] = a.p.y; m[o + 14] = a.p.z; m[o + 15] = 1;
    }
    netz.instanceMatrix.needsUpdate = true;
  }

  return { name: 'falter', update, dispose() { anker.remove(netz); geo.dispose(); mat.dispose(); netz.dispose?.(); } };
}
