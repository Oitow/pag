/**
 * @modul    zauber-fx
 * @zweck    6 Handy-taugliche Zauber-Effekte (Feuerball, Einschlag, Eis-Nova, Kettenblitz, Heilung, Meteor): je Effektart ein Points-Objekt = ein Draw-Call, additiv/deckend gemischt, ohne Nachbearbeitung
 * @api      createZauberFx({ szene, max = 2000, seed = 1 }) -> { starte(name, { von, nach, farbe?, staerke?, einschlag? }) -> bool, update(dt, { hoehePx }?), aktiv, namen, dispose() }
 * @beispiel
 *   import { createZauberFx } from '../../engine/render/zauber-fx.js';
 *   const fx = createZauberFx({ szene });
 *   fx.starte('meteor', { nach: { x: 5, y: 0, z: 0 } });      // von optional (sonst schräg von oben)
 *   fx.starte('feuerball', { von: hand, nach: ziel, einschlag: true });
 *   // je Bild: fx.update(dt, { hoehePx: renderer.domElement.height });
 * @tags     partikel, effekt, zauber, feuer, eis, blitz, meteor, heilung, handy
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 * Frei nachgebaut, angeregt von IanCadle/ultra-elements (MIT) – kein Code übernommen.
 */
import * as THREE from 'three';
import { rng, hashSeed } from '../core/rng.js';
import { createPartikelPool } from './zauber-fx-pool.js';
import { EFFEKTE, farbeVonHex } from './zauber-fx-effekte.js';

const VS = `
attribute vec4 farbe; attribute float groesse; uniform float uSkala;
varying vec4 vF;
void main(){ vF = farbe; vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(groesse * uSkala * projectionMatrix[1][1] * 0.5 / max(0.1, -mv.z), 1.0, 160.0);
  gl_Position = projectionMatrix * mv; }`;
const FS = `
varying vec4 vF;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); a *= a;
  gl_FragColor = vec4(vF.rgb * a, vF.a * a); }`;

const vec = (p, d = [0, 0, 0]) => (p ? (Array.isArray(p) ? [p[0], p[1], p[2]] : [p.x, p.y, p.z]) : d);

export function createZauberFx({ szene, max = 2000, seed = 1 } = {}) {
  const r = rng(hashSeed('zauber-fx', seed));
  const arten = {}; // name -> { pool, punkte, pos, farbe, gr }
  const gruppe = new THREE.Group(); gruppe.name = 'zauber-fx';
  const mat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, uniforms: { uSkala: { value: 800 } },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  for (const k of Object.keys(EFFEKTE)) {
    const pool = createPartikelPool(max), pos = new Float32Array(max * 3), farbe = new Float32Array(max * 4), gr = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('farbe', new THREE.BufferAttribute(farbe, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('groesse', new THREE.BufferAttribute(gr, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    const punkte = new THREE.Points(g, mat); punkte.frustumCulled = false; punkte.renderOrder = 20; punkte.name = k;
    gruppe.add(punkte); arten[k] = { pool, punkte, pos, farbe, gr };
  }
  szene.add(gruppe);

  const laufend = [];
  const gesamt = () => { let n = 0; for (const k in arten) n += arten[k].pool.anzahl; return n; };
  const ctx = {
    r,
    emit(art, o) { return gesamt() < max && arten[art].pool.emit(o); }, // Obergrenze gilt für alle Arten zusammen
    starte: (name, o) => starte(name, o),
  };

  function starte(name, o = {}) {
    const def = EFFEKTE[name]; if (!def) return false;
    const nach = vec(o.nach, vec(o.von)), staerke = o.staerke ?? 1;
    let von = vec(o.von, null);
    if (!von) von = name === 'meteor' ? [nach[0] - 7 * staerke, nach[1] + 15 * staerke, nach[2] - 3 * staerke] : nach;
    const e = { name, def, t: 0, acc: {}, von, nach, staerke, einschlag: !!o.einschlag, hex: o.farbe, farbe: o.farbe != null ? farbeVonHex(o.farbe) : null };
    e.ende = def.dauer(e);
    laufend.push(e);
    return true;
  }

  return {
    starte,
    namen: Object.keys(EFFEKTE),
    /** Laufende Effekte + lebende Partikel (0 = nichts mehr zu tun). */
    get aktiv() { return laufend.length + gesamt(); },
    update(dt, opt = {}) {
      if (opt.hoehePx) mat.uniforms.uSkala.value = opt.hoehePx;
      for (let i = laufend.length - 1; i >= 0; i--) {
        const e = laufend[i]; e.t += dt;
        if (e.t <= e.ende) e.def.schritt(e, dt, ctx);
        if (e.t > e.ende) laufend.splice(i, 1);
      }
      for (const k in arten) {
        const a = arten[k]; a.pool.update(dt);
        const n = a.pool.schreibe(a.pos, a.farbe, a.gr);
        const g = a.punkte.geometry; g.setDrawRange(0, n);
        g.attributes.position.needsUpdate = g.attributes.farbe.needsUpdate = g.attributes.groesse.needsUpdate = true;
      }
    },
    dispose() {
      szene.remove(gruppe); mat.dispose();
      for (const k in arten) arten[k].punkte.geometry.dispose();
      laufend.length = 0;
    },
  };
}
