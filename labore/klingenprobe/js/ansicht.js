// Ansicht der Klingenprobe: Schwert (wenige Dreiecke, Detail über Textur), Schnitt-Kerben, kleine Klang-Synthese.
import * as THREE from 'three';
import { mat } from './texturen.js';

/** Schwert in Hand-Koordinaten: +Y = Klinge (Hand → Spitze), +X = Schneide, Z = flache Seite. ~60 Dreiecke. */
export function baueSchwert() {
  const g = new THREE.Group();
  const klinge = new THREE.CylinderGeometry(0.003, 0.034, 0.9, 4, 1).scale(1, 1, 0.22).translate(0, 0.6, 0);
  g.add(new THREE.Mesh(klinge, new THREE.MeshPhongMaterial({ map: mat('klinge').map, color: 0xe8ecf0, shininess: 70, specular: 0x8899aa, flatShading: true })));
  const eisen = new THREE.MeshLambertMaterial({ color: 0x6a6258, flatShading: true });
  const parier = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.028, 0.04), eisen); parier.position.y = 0.14; g.add(parier);
  const griff = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.2, 5), mat('griff', { wdh: [1, 3] })); g.add(griff);
  const knauf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 0), eisen); knauf.position.y = -0.115; g.add(knauf);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.055), mat('leder', { farbe: 0x8a7a6a })); hand.position.y = 0.0; g.add(hand);
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return g;
}

/** Dunkle Schnitt-Kerben auf getroffenen Teilen (bewegen sich mit dem Teil). Höchstens 50, älteste weichen. */
export function createKerben(szene, max = 50) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshBasicMaterial({ color: 0x24140e, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const liste = [];
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), m = new THREE.Matrix4();
  return {
    setze(e, raum) {
      z.copy(e.normale);
      x.copy(e.ebene.normale).cross(z);
      if (x.lengthSq() < 1e-6) x.set(1, 0, 0).cross(z);
      x.normalize(); y.copy(z).cross(x);
      const k = new THREE.Mesh(geo, material);
      k.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z));
      k.position.copy(e.punkt).addScaledVector(z, 0.004);
      k.scale.set(0.08 + e.tiefe * 1.5, 0.008 + e.tiefe * 0.15, 1);
      szene.add(k);
      if (raum) raum.attach(k);
      liste.push(k);
      while (liste.length > max) liste.shift().removeFromParent();
    },
    leere() { for (const k of liste) k.removeFromParent(); liste.length = 0; },
  };
}

/** Kleine Klang-Synthese (WebAudio, startet nach der ersten Berührung). */
export function createKlang() {
  let ac = null, rauschen = null;
  function wecke() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      rauschen = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
      const d = rauschen.getChannelData(0); let s = 1;
      for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
    }
    if (ac.state === 'suspended') ac.resume();
  }
  function huelle(vol, dauer) {
    const g = ac.createGain(); const t = ac.currentTime;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dauer);
    g.connect(ac.destination); return g;
  }
  function ton(freq, dauer, vol, typ = 'sine') {
    const o = ac.createOscillator(); o.type = typ; o.frequency.value = freq;
    o.connect(huelle(vol, dauer)); o.start(); o.stop(ac.currentTime + dauer);
  }
  function knall(freq, dauer, vol, typ = 'bandpass', bis = null) {
    const q = ac.createBufferSource(); q.buffer = rauschen;
    const f = ac.createBiquadFilter(); f.type = typ; f.frequency.value = freq;
    if (bis) f.frequency.exponentialRampToValueAtTime(bis, ac.currentTime + dauer);
    q.connect(f); f.connect(huelle(vol, dauer)); q.start(); q.stop(ac.currentTime + dauer);
  }
  return {
    wecke,
    wusch(kraft) { if (ac?.state === 'running') knall(500, 0.18 + 0.1 * (1 - kraft), 0.08 + 0.1 * kraft, 'bandpass', 1800 + 1500 * kraft); },
    treffer(art, staerke = 1, ergebnis = '') {
      if (ac?.state !== 'running') return;
      const v = 0.15 + 0.35 * staerke;
      if (art === 'metall') { ton(1850, 0.5, v * 0.5); ton(2790, 0.35, v * 0.3); knall(4000, 0.05, v * 0.6, 'highpass'); }
      else if (art === 'stein') { knall(3000, 0.06, v * 0.8, 'highpass'); ton(1300, 0.15, v * 0.2, 'triangle'); ton(140, 0.12, v * 0.5); }
      else if (art === 'holz') { ton(190, 0.14, v * 0.7, 'triangle'); knall(900, 0.08, v * 0.6); }
      else if (art === 'stroh') knall(2600, ergebnis === 'abtrennung' ? 0.2 : 0.12, v * 0.5);
      else if (art === 'fleisch') { ton(110, 0.12, v * 0.6); knall(600, 0.09, v * 0.5, 'lowpass'); }
      else { ton(150, 0.1, v * 0.6); knall(700, 0.06, v * 0.4, 'lowpass'); }
    },
  };
}
