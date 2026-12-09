// Meteor-Effekte (Wildgrund): Feuer-/Rauchschweif mit Funken, kurzer Einschlagsblitz, Schockring, Staubwolke, Brocken, Nachglut.
// Nur Optik: zwei gepoolte Points-Objekte (additiv: Feuer/Funken/Glut/Blitz, normal: Rauch/Staub) + wenige Ringe = 2 + 6 Draw-Calls,
// Bewegung und Farbverlauf je Bild auf der CPU (≤ ~1100 Teilchen, ringförmig überschrieben). Koordinaten absolut unter dem Anker.
// Vertrag: createMeteorEffekt({ eltern, seed, groesse? }) → { startMeteor({von, bis, dauer, groesse}), einschlag(punkt, oben, groesse), update(dt), info, dispose() }
import * as THREE from 'three';
import { rng, hashSeed } from '../../../engine/core/rng.js';

const FEUER = 0, FUNKE = 1, GLUT = 2, BLITZ = 3, RAUCH = 4, KOPF = 5;
const VS = `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aGroesse; attribute vec4 aFarbe; uniform float uSkala; varying vec4 vF;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z; vF = aFarbe; vF.a *= clamp((d - 1.5) / 5.0, 0.0, 1.0);
  gl_PointSize = min(aGroesse * uSkala / max(d, 0.1), 600.0); gl_Position = projectionMatrix * mv;
#include <logdepthbuf_vertex>
}`;
const FS = `#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uKarte; varying vec4 vF;
void main() {
#include <logdepthbuf_fragment>
  float a = texture2D(uKarte, gl_PointCoord).a * vF.a; if (a < 0.004) discard; gl_FragColor = vec4(vF.rgb, a); }`;

function leinwand(n, zeichne) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = n;
  zeichne(c.getContext('2d'), n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const verlauf = (stops) => (g, n) => {
  const v = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [o, f] of stops) v.addColorStop(o, f);
  g.fillStyle = v; g.fillRect(0, 0, n, n);
};
const mix = (a, b, t) => a + (b - a) * t;

/** Ein Teilchen-Pool als Points: Felder in Float32Arrays, Ringpuffer, ein Draw-Call. */
function erzeugePool(n, blend, karte, eltern) {
  const F = (k = 1) => new Float32Array(n * k);
  const d = { p: F(3), v: F(3), u: F(3), alter: F(), leben: F(), g0: F(), g1: F(), typ: F(), drag: F(), gr: F(), sd: F(), farbe: F(4), groesse: F() };
  d.alter.fill(1); d.leben.fill(1);   // alle tot
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(d.p, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aFarbe', new THREE.BufferAttribute(d.farbe, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aGroesse', new THREE.BufferAttribute(d.groesse, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({ uniforms: { uKarte: { value: karte }, uSkala: { value: 800 } }, vertexShader: VS, fragmentShader: FS,
    transparent: true, depthWrite: false, blending: blend });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  const gr = new THREE.Vector2();
  pts.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(gr); mat.uniforms.uSkala.value = gr.y * cam.projectionMatrix.elements[5] * 0.5; };
  eltern.add(pts);
  return { d, geo, mat, pts, n, zeiger: 0, aktiv: 0 };
}

function farbeSetzen(f, i, typ, t, al, sd) {
  let r, g, b, a;
  if (typ === FEUER) { r = 1; g = mix(0.92, 0.3, Math.min(1, t * 1.6)); b = mix(0.6, 0.03, Math.min(1, t * 2)); a = Math.pow(1 - t, 1.4) * 0.85; r *= 1 - 0.5 * Math.max(0, t - 0.6); }
  else if (typ === FUNKE) { r = 1; g = mix(0.85, 0.3, t); b = mix(0.45, 0.05, t); a = 1 - t; }
  else if (typ === GLUT) { r = mix(1, 0.55, t); g = mix(0.5, 0.09, t); b = mix(0.12, 0.02, t); a = Math.pow(1 - t, 0.7) * (0.72 + 0.28 * Math.sin(al * 11 + sd * 40)); }
  else if (typ === BLITZ) { r = 1; g = 0.93; b = 0.78; a = Math.pow(1 - t, 2) * 0.9; }
  else if (typ === RAUCH) { r = mix(0.4, 0.23, t); g = mix(0.34, 0.21, t); b = mix(0.29, 0.2, t); a = Math.min(1, t * 9) * (1 - t) * 0.55; }
  else { r = 1; g = 0.86; b = 0.55; a = 1; }   // KOPF
  f[i * 4] = r; f[i * 4 + 1] = g; f[i * 4 + 2] = b; f[i * 4 + 3] = a;
}

export function createMeteorEffekt({ eltern, seed = 1 } = {}) {
  if (!eltern) throw new Error('meteor-effekt: eltern fehlt');
  const zuf = rng(hashSeed('meteor-effekt', seed));
  const weich = leinwand(64, verlauf([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]));
  const ringKarte = leinwand(128, verlauf([[0, 'rgba(255,255,255,0)'], [0.6, 'rgba(255,255,255,0)'], [0.9, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]));
  const add = erzeugePool(760, THREE.AdditiveBlending, weich, eltern), norm = erzeugePool(360, THREE.NormalBlending, weich, eltern);
  const ringe = [], flug = [];
  const Z = new THREE.Vector3(0, 0, 1);
  const ringGeo = new THREE.PlaneGeometry(2, 2);
  for (let k = 0; k < 6; k++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: ringKarte, color: 0xffc080, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.visible = false; m.frustumCulled = false; eltern.add(m); ringe.push({ m, alter: 1, leben: 1, r: 1 });
  }

  function emit(pool, p, v, u, leben, g0, g1, typ, drag = 0, gr = 0) {
    const d = pool.d, i = pool.zeiger; pool.zeiger = (i + 1) % pool.n;
    d.p.set(p, i * 3); d.v.set(v, i * 3); d.u.set(u, i * 3);
    d.alter[i] = 0; d.leben[i] = leben; d.g0[i] = g0; d.g1[i] = g1; d.typ[i] = typ; d.drag[i] = drag; d.gr[i] = gr; d.sd[i] = zuf();
    pool.aktiv = Math.max(pool.aktiv, 1);
  }
  const R = (a = 1) => (zuf() * 2 - 1) * a;   // −a … +a
  const UP = [0, 1, 0];

  function stelleRing(punkt, oben, r, leben) {
    const k = ringe.reduce((b, x) => (x.alter / x.leben > b.alter / b.leben ? x : b));
    k.alter = 0; k.leben = leben; k.r = r; k.oben = oben; k.m.position.set(punkt.x, punkt.y, punkt.z).addScaledVector(oben, 0.6);
    k.m.quaternion.setFromUnitVectors(Z, oben); k.m.visible = true;
  }

  /** Einschlag: groesse 1 = Hauptmeteor, ~0.3 = Nachzügler */
  function einschlag(punkt, oben, groesse = 1) {
    const g = groesse, o = [oben.x, oben.y, oben.z], P = [punkt.x, punkt.y, punkt.z];
    const a = new THREE.Vector3().crossVectors(oben, Math.abs(oben.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const b = new THREE.Vector3().crossVectors(oben, a);
    const rund = (s, h) => { const w = zuf() * 6.2832; return [a.x * Math.cos(w) * s + b.x * Math.sin(w) * s + o[0] * h, a.y * Math.cos(w) * s + b.y * Math.sin(w) * s + o[1] * h, a.z * Math.cos(w) * s + b.z * Math.sin(w) * s + o[2] * h]; };
    const rundPunkt = (s, h) => { const q = rund(s, h); return [P[0] + q[0], P[1] + q[1], P[2] + q[2]]; };
    // kurzer Blitz (keine Kuppel: kleines, schnell verglühendes Leuchten) + Schockring(e) am Boden
    emit(add, rundPunkt(0, 4 + 5 * g), [0, 0, 0], o, 0.08 + 0.10 * g, 3 + 12 * g, 6 + 14 * g, BLITZ);   // hoch + klein: der Boden schneidet keine Halbkugel heraus
    stelleRing(punkt, oben, 9 + 26 * g, 0.9 + 0.6 * g);
    if (g > 0.6) stelleRing(punkt, oben, 6 + 16 * g, 1.3);
    // glühende Brocken/Funken im Bogen
    for (let k = 0, n = Math.round(8 + 60 * g); k < n; k++) {
      const s = 6 + zuf() * (14 + 22 * g), v = rund(s, 0), h = (0.5 + zuf()) * (6 + 14 * g);
      emit(add, rundPunkt(0, 0.8), [v[0] + o[0] * h, v[1] + o[1] * h, v[2] + o[2] * h], o, 0.9 + zuf() * 1.4, 0.35 + zuf() * (0.35 + 0.5 * g), 0.1, FUNKE, 0.15, 16);
    }
    // Staub-/Rauchwolke steigt auf und vergeht
    for (let k = 0, n = Math.round(8 + 34 * g); k < n; k++) {
      const s = (1.5 + zuf() * 6) * (0.5 + g), v = rund(s, (1.5 + zuf() * 5) * (0.5 + g));
      emit(norm, rundPunkt(zuf() * (2 + 3 * g), 0.8), v, o, 2.2 + zuf() * 2.6, 2 + 3 * g, 8 + 12 * g, RAUCH, 0.9, -1.2);
    }
    // Feuerball-Aufwallen (kurz, additiv)
    for (let k = 0, n = Math.round(4 + 16 * g); k < n; k++) emit(add, rundPunkt(zuf() * 2 * g, 0.5), rund(2 + 6 * g * zuf(), 3 + 8 * g * zuf()), o, 0.5 + zuf() * 0.5, 3 + 5 * g, 1, FEUER, 1.5);
    // Glut im Krater: 3–5 s Nachglühen
    for (let k = 0, n = Math.round(3 + 8 * g); k < n; k++) emit(add, rundPunkt(zuf() * (1 + 4.5 * g), 0.35), [0, 0, 0], o, 3.2 + zuf() * 1.8, 1.3 + 2 * g, 0.9 + 1.4 * g, GLUT);
  }

  /** Flug mit Schweif; von/bis = Punkte mit x, y, z (absolut) */
  function startMeteor({ von, bis, dauer = 1.1, groesse = 1 }) {
    flug.push({ von: new THREE.Vector3().copy(von), bis: new THREE.Vector3().copy(bis), dauer, g: groesse, f: 0, pos: new THREE.Vector3().copy(von), alt: new THREE.Vector3().copy(von), rest: [0, 0, 0] });
  }

  const pos = new THREE.Vector3(), dir = new THREE.Vector3(), q = [0, 0, 0];
  function schweif(fl, dt) {
    const g = fl.g, rate = [95, 40, 45];   // Feuer, Rauch, Funken je s
    for (let t = 0; t < 3; t++) {
      fl.rest[t] += rate[t] * dt * (0.5 + 0.5 * g);
      for (; fl.rest[t] >= 1; fl.rest[t]--) {
        pos.lerpVectors(fl.alt, fl.pos, zuf()); q[0] = pos.x; q[1] = pos.y; q[2] = pos.z;
        const rv = [R(2), R(2), R(2)], ruecken = [-dir.x, -dir.y, -dir.z], up = UP;
        if (t === 0) emit(add, q, [rv[0] + ruecken[0] * 9, rv[1] + ruecken[1] * 9, rv[2] + ruecken[2] * 9], up, 0.5 + zuf() * 0.5, (3.2 + zuf() * 1.5) * Math.sqrt(g), 1, FEUER, 1.2);
        else if (t === 1) emit(norm, q, [rv[0] * 0.7, rv[1] * 0.7 + 1, rv[2] * 0.7], up, 1.6 + zuf() * 1.2, (2.4 + zuf()) * Math.sqrt(g), (7 + zuf() * 3) * Math.sqrt(g), RAUCH, 0.5, -0.5);
        else emit(add, q, [rv[0] * 4 + ruecken[0] * 12, rv[1] * 4 + ruecken[1] * 12, rv[2] * 4 + ruecken[2] * 12], up, 0.6 + zuf() * 0.8, 0.4 + zuf() * 0.4, 0.1, FUNKE, 0.4, 7);
      }
    }
    // heller Kern: zwei Teilchen je Bild (Glut + weißer Kern)
    const k = [fl.pos.x, fl.pos.y, fl.pos.z];
    emit(add, k, [0, 0, 0], UP, 0.11, 9 * Math.sqrt(g), 8 * Math.sqrt(g), FEUER, 0);
    emit(add, k, [0, 0, 0], UP, 0.09, 4 * Math.sqrt(g), 4 * Math.sqrt(g), KOPF, 0);
  }

  function pool(p, dt) {
    if (!p.aktiv) return;
    const d = p.d; let lebt = 0;
    for (let i = 0; i < p.n; i++) {
      if (d.alter[i] >= d.leben[i]) continue;
      d.alter[i] += dt;
      if (d.alter[i] >= d.leben[i]) { d.groesse[i] = 0; d.farbe[i * 4 + 3] = 0; continue; }
      lebt++;
      const t = d.alter[i] / d.leben[i], i3 = i * 3, f = Math.max(0, 1 - d.drag[i] * dt), gz = d.gr[i] * dt;
      for (let c = 0; c < 3; c++) { d.v[i3 + c] = (d.v[i3 + c] - d.u[i3 + c] * gz) * f; d.p[i3 + c] += d.v[i3 + c] * dt; }
      d.groesse[i] = mix(d.g0[i], d.g1[i], t);
      farbeSetzen(d.farbe, i, d.typ[i], t, d.alter[i], d.sd[i]);
    }
    for (const k of ['position', 'aFarbe', 'aGroesse']) p.geo.attributes[k].needsUpdate = true;
    p.aktiv = lebt;
  }

  function update(dt) {
    for (let j = flug.length - 1; j >= 0; j--) {
      const fl = flug[j]; fl.f = Math.min(1, fl.f + dt / fl.dauer);
      fl.pos.lerpVectors(fl.von, fl.bis, fl.f * fl.f);
      dir.subVectors(fl.bis, fl.von).normalize();
      schweif(fl, dt); fl.alt.copy(fl.pos);
      if (fl.f >= 1) flug.splice(j, 1);
    }
    pool(add, dt); pool(norm, dt);
    for (const k of ringe) {
      if (!k.m.visible) continue;
      k.alter += dt; const t = k.alter / k.leben;
      if (t >= 1) { k.m.visible = false; continue; }
      k.m.scale.setScalar(Math.max(0.1, k.r * (1 - Math.pow(1 - t, 2.2))));
      k.m.material.opacity = Math.pow(1 - t, 1.5) * 0.6;
    }
  }

  return {
    startMeteor, einschlag, update,
    get info() { return { flug: flug.length, additiv: add.aktiv, rauch: norm.aktiv, ringe: ringe.filter((k) => k.m.visible).length }; },
    dispose() {
      for (const p of [add, norm]) { eltern.remove(p.pts); p.geo.dispose(); p.mat.dispose(); }
      for (const k of ringe) { eltern.remove(k.m); k.m.material.dispose(); }
      ringGeo.dispose(); weich?.dispose(); ringKarte?.dispose();
    },
  };
}
