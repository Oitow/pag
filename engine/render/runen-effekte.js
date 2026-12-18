/**
 * @modul    runen-effekte
 * @zweck    Zeigt die Ereignisse von gameplay/runen-wirkung im PS2-Stil: additive Karten, wenige Partikel – Geschosse mit Schweif, Aufschlag-Ringe, laufende Wellenfront, gehaltener Strahl, Wände je Element (Flammenkarten, Eisblöcke, Windschlieren, Wasservorhang), Runenkreis für Verzögerung, Aufladen, Dampfwolken; nutzt zauber-effekte
 * @api      createRunenEffekte({ seed, maxPartikel, wolken }) -> { gruppe, fx, zeige(ereignis), update(dt, { hoehePx }), aktiv, dispose() }
 * @beispiel
 *   import { createRunenEffekte } from '../../engine/render/runen-effekte.js';
 *   const re = createRunenEffekte({ seed: 4 }); szene.add(re.gruppe);
 *   for (const e of runenWirkung.update(dt)) re.zeige(e);
 *   re.update(dt, { hoehePx: renderer.domElement.height });
 * @tags     zauber, rune, effekt, vfx, partikel, ps2, additiv, dampf, welle, strahl, wand
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { createZauberEffekte } from './zauber-effekte.js';
import { rng } from '../core/rng.js';

function weichTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
}
function runenTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.translate(32, 32);
  x.beginPath(); x.arc(0, 0, 29, 0, 7); x.stroke(); x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, 22, 0, 7); x.stroke();
  for (let i = 0; i < 8; i++) { x.rotate(Math.PI / 4); x.beginPath(); x.moveTo(-3, -25); x.lineTo(0, -20); x.lineTo(3, -25); x.moveTo(0, -20); x.lineTo(0, -14); x.stroke(); }
  x.beginPath(); for (let i = 0; i <= 3; i++) { const a = i * 2.094 - 1.571; x.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); } x.stroke();
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
}
/** Senkrechter Verlauf (unten hell, oben weg) für Wellenfront und Wasservorhang. */
function bandTextur() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 32;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 32, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 4, 32); return new THREE.CanvasTexture(c);
}

export function createRunenEffekte({ seed = 1, maxPartikel = 500, wolken = 36 } = {}) {
  const fx = createZauberEffekte({ maxPartikel, seed });
  const gruppe = new THREE.Group(); gruppe.name = 'runen-effekte'; gruppe.add(fx.gruppe);
  const r = rng(seed ^ 0x5eed), zuf = (a, b) => a + (b - a) * r();
  const T = { weich: weichTextur(), rune: runenTextur(), band: bandTextur() };
  const add = (farbe, map = T.weich, deck = 1) => new THREE.MeshBasicMaterial({ color: farbe, map, transparent: true, opacity: deck, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const G = { quad: new THREE.PlaneGeometry(1, 1), boden: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), rohr: new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2), block: new THREE.BoxGeometry(1, 1, 1) };
  const laufend = new Map();     // id → { obj, alt (s seit letzter Meldung), weg() }
  const fliegend = new Set();

  // Dampfwolken: fester Pool aus Sprites (normale Mischung, steigen und verblassen)
  const wolkePool = [];
  for (let i = 0; i < wolken; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.weich, color: 0xe8eef2, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    s.visible = false; s.userData = { t: 0, d: 1 }; gruppe.add(s); wolkePool.push(s);
  }
  let wz = 0;
  function wolke(x, y, z, n = 4, groesse = 1.6, farbe = 0xe8eef2) {
    for (let i = 0; i < n; i++) {
      const s = wolkePool[wz++ % wolkePool.length];
      s.visible = true; s.material.color.setHex(farbe);
      s.position.set(x + zuf(-1, 1) * groesse * 0.6, y + zuf(0, 0.6), z + zuf(-1, 1) * groesse * 0.6);
      s.userData = { t: 0, d: zuf(2, 3.5), g: groesse * zuf(0.7, 1.3), v: zuf(0.6, 1.2) };
    }
  }

  function halte(id, bauen) {
    let l = laufend.get(id);
    if (!l) { l = bauen(); l.alt = 0; laufend.set(id, l); gruppe.add(l.obj); }
    l.alt = 0; return l;
  }
  function beende(id) { const l = laufend.get(id); if (!l) return; l.obj.removeFromParent(); l.obj.traverse((o) => o.material?.dispose?.()); laufend.delete(id); }

  const spritzer = { feuer: { schwerkraft: -2, hoch: 1 }, wasser: { schwerkraft: 9, hoch: 3 }, erde: { schwerkraft: 9, hoch: 4 }, luft: { schwerkraft: 0, hoch: 0.5 }, frost: { schwerkraft: 3, hoch: 2 } };

  function zeige(e) {
    const f = e.farbe ?? 0xffffff, sp = spritzer[e.element] || spritzer.luft;
    switch (e.art) {
      case 'geschoss':
        if (e.ende) { fx.entferneKugel(e.id); fliegend.delete(e.id); } else { fx.kugel(e.id, e.pos, { farbe: f, groesse: e.groesse }); fliegend.add(e.id); }
        break;
      case 'aufschlag': {
        const p = { x: e.x, y: e.y, z: e.z };
        fx.funken(p, { farbe: f, anzahl: Math.round(10 + e.radius * 8), tempo: 2 + e.radius * 1.5, dauer: 0.7, groesse: 0.6, schwerkraft: sp.schwerkraft, hoch: sp.hoch, streuung: 0.2 });
        if (e.radius > 0.6) fx.ring(p, { farbe: f, radius: e.radius, dauer: 0.45 });
        if (e.element === 'erde' && e.radius > 0.6) fx.stacheln(p, { radius: e.radius * 0.6, anzahl: 6, hoehe: 0.9, dauer: 1 });
        if (e.element === 'feuer' && e.radius > 0.6) wolke(e.x, e.y + 0.5, e.z, 2, e.radius * 0.8, 0x553322);
        break;
      }
      case 'treffer':
        if (!e.dot) fx.funken(e.punkt, { farbe: f ?? 0xffffff, anzahl: 6, tempo: 2.5, dauer: 0.35, groesse: 0.4, schwerkraft: 4 });
        else fx.funken(e.punkt, { farbe: 0xff8a2a, anzahl: 3, tempo: 0.8, dauer: 0.6, groesse: 0.6, schwerkraft: -2, streuung: 0.3 });
        break;
      case 'welle': {
        if (e.ende) { beende(e.id); break; }
        const l = halte(e.id, () => {
          const m = new THREE.Mesh(G.quad, add(f, T.band, 0.85));
          m.scale.set(e.breite * 2, 1.4, 1); return { obj: m };
        });
        const m = l.obj;
        m.position.set(e.von.x + e.dir.x * e.front, (e.y ?? 0) + 0.7, e.von.z + e.dir.z * e.front);
        m.rotation.set(0, Math.atan2(e.dir.x, e.dir.z), 0);
        m.material.opacity = 0.85 * Math.max(0.2, 1 - e.front / 14);
        const q = { x: m.position.x + zuf(-1, 1) * e.breite, y: m.position.y - 0.5, z: m.position.z };
        fx.funken(q, { farbe: f, anzahl: 3, tempo: 2, dauer: 0.5, groesse: 0.55, schwerkraft: sp.schwerkraft, hoch: sp.hoch, richtung: { x: e.dir.x, y: 0.4, z: e.dir.z } });
        break;
      }
      case 'strahl': {
        if (e.ende) { beende(e.id); break; }
        const l = halte(e.id, () => {
          const g = new THREE.Group(), h = new THREE.Mesh(G.rohr, add(f, null, 0.55)), k = new THREE.Mesh(G.rohr, add(0xffffff, null, 0.8));
          k.scale.set(0.35, 0.35, 1); g.add(h, k); return { obj: g, h };
        });
        const a = new THREE.Vector3(e.von.x, e.von.y, e.von.z), b = new THREE.Vector3(e.nach.x, e.nach.y + 0.3, e.nach.z);
        l.obj.position.copy(a).add(b).multiplyScalar(0.5); l.obj.lookAt(b);
        const d = e.breite * (0.45 + 0.1 * Math.sin(performance.now() * 0.05));
        l.obj.scale.set(d, d, a.distanceTo(b));
        fx.funken(b, { farbe: f, anzahl: 3, tempo: 3, dauer: 0.4, groesse: 0.6, schwerkraft: sp.schwerkraft, hoch: sp.hoch });
        break;
      }
      case 'wand': zeigeWand(e); break;
      case 'aura': {
        if (e.ende) { fx.entferneAura(e.id); laufend.delete(e.id); break; }
        let l = laufend.get(e.id);
        if (!l) { l = { obj: new THREE.Group(), pos: e.pos }; laufend.set(e.id, l); fx.aura(e.id, () => l.pos, { farbe: f, radius: e.radius, dauer: (e.rest ?? 8) + 0.2, hoehe: 0.6 }); }
        l.pos = e.pos; l.alt = 0;
        const a = zuf(0, 6.28);
        fx.funken({ x: e.pos.x + Math.cos(a) * e.radius, y: (e.pos.y ?? 0) + 0.2, z: e.pos.z + Math.sin(a) * e.radius }, { farbe: f, anzahl: 1, tempo: 0.6, dauer: 0.8, groesse: 0.7, schwerkraft: -1.5 });
        break;
      }
      case 'rune': {
        if (e.ende) { beende(e.id + 'r'); fx.ring(e.pos, { farbe: f, radius: 1.6, dauer: 0.35 }); break; }
        halte(e.id + 'r', () => {
          const m = new THREE.Mesh(G.boden, add(f, T.rune, 0.9)); m.position.set(e.pos.x, (e.pos.y ?? 0) + 0.08, e.pos.z); m.scale.setScalar(1.8);
          return { obj: m, bleibt: true, t: 0 };
        });
        break;
      }
      case 'ladung': {
        const l = halte(e.id + 'l', () => { const s = new THREE.Mesh(G.quad, add(f, T.weich, 0.9)); return { obj: s, kurz: true }; });
        l.obj.position.set(e.pos.x, e.pos.y + 1.4, e.pos.z); l.obj.scale.setScalar(0.3 + e.t * 1.1);
        if (r() < 0.5) fx.funken(l.obj.position, { farbe: f, anzahl: 2, tempo: -2.5, dauer: 0.4, groesse: 0.4, schwerkraft: 0, streuung: 1 });
        break;
      }
      case 'reaktion': {
        const y = (e.y ?? 0) + 0.3, fo = e.folge;
        if (fo?.art === 'wolke') wolke(e.x, y, e.z, Math.min(6, 2 + Math.round((e.menge || 40) / 40)), fo.radius * 0.6);
        else if (fo?.art === 'flaeche') fx.ring({ x: e.x, y, z: e.z }, { farbe: e.farbe, radius: fo.radius, dauer: 0.6 });
        else fx.funken({ x: e.x, y: y + 0.4, z: e.z }, { farbe: e.farbe ?? 0xffffff, anzahl: 14, tempo: 3, dauer: 0.6, groesse: 0.5, schwerkraft: 3, hoch: 2 });
        break;
      }
      case 'welt':
        if (e.was === 'dampf' && e.menge > 5) wolke(e.x, (e.y ?? 0) + 0.2, e.z, Math.min(3, Math.ceil(e.menge / 60)), 1.4);
        else if (e.was === 'eis') fx.funken({ x: e.x, y: (e.y ?? 0) + 0.3, z: e.z }, { farbe: 0xe8fbff, anzahl: 6, tempo: 1.5, dauer: 0.7, groesse: 0.45, schwerkraft: 2, hoch: 1.5, streuung: 1.2 });
        else if (e.was === 'verweht' || e.was === 'wall' || e.was === 'krater') fx.funken({ x: e.x, y: (e.y ?? 0) + 0.3, z: e.z }, { farbe: 0xc8a870, anzahl: 8, tempo: 2.5, dauer: 0.9, groesse: 0.8, schwerkraft: 3, hoch: 2, streuung: 1 });
        break;
    }
  }

  function zeigeWand(e) {
    if (e.ende) {        // Eisblöcke schmelzen weg statt zu verschwinden
      const l = laufend.get(e.id); if (l) { l.vergeht = 0.6; l.alt = -1; }
      return;
    }
    const l = halte(e.id, () => {
      const g = new THREE.Group(), teile = [], dx = e.b.x - e.a.x, dz = e.b.z - e.a.z, len = Math.hypot(dx, dz), n = Math.max(3, Math.round(len / 0.9));
      g.position.set(e.a.x, e.a.y ?? 0, e.a.z); g.rotation.y = Math.atan2(dx, dz) - Math.PI / 2;
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n * len;
        let m;
        if (e.element === 'frost') {
          m = new THREE.Mesh(G.block, new THREE.MeshLambertMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.82, emissive: 0x1a3a50 }));
          m.scale.set(len / n * 1.05, e.hoehe * zuf(0.7, 1.05), e.dicke * zuf(0.8, 1.2)); m.position.set(u, 0, 0); m.rotation.y = zuf(-0.2, 0.2);
        } else if (e.element === 'erde') continue;
        else {
          m = new THREE.Mesh(G.quad, add(e.farbe, e.element === 'wasser' ? T.band : T.weich, e.element === 'luft' ? 0.35 : 0.8));
          m.scale.set(len / n * 1.6, e.hoehe * (e.element === 'wasser' ? 1.1 : zuf(0.8, 1.2)), 1); m.position.set(u, 0, 0);
        }
        m.userData.basis = m.scale.y; m.userData.phase = zuf(0, 6.28);
        teile.push(m); g.add(m);
      }
      return { obj: g, teile, element: e.element, wachs: 0 };
    });
    l.rest = e.rest;
    const mitteX = (e.a.x + e.b.x) / 2, mitteZ = (e.a.z + e.b.z) / 2;
    if (e.element === 'feuer' && r() < 0.6) fx.funken({ x: mitteX + zuf(-1, 1) * 2, y: (e.a.y ?? 0) + 0.5, z: mitteZ + zuf(-0.5, 0.5) }, { farbe: 0xffa040, anzahl: 2, tempo: 1, dauer: 0.8, groesse: 0.8, schwerkraft: -3 });
    if (e.element === 'wasser' && r() < 0.6) fx.funken({ x: mitteX + zuf(-1, 1) * 2, y: (e.a.y ?? 0) + e.hoehe, z: mitteZ }, { farbe: 0x7ac0ff, anzahl: 2, tempo: 0.5, dauer: 0.7, groesse: 0.5, schwerkraft: 9 });
  }

  function update(dt, opts = {}) {
    fx.update(dt, opts);
    const zeit = performance.now() * 0.001;
    for (const [id, l] of laufend) {
      if (l.vergeht != null) {
        l.vergeht -= dt;
        for (const m of l.teile || []) m.scale.y = Math.max(0.01, m.userData.basis * Math.max(0, l.vergeht / 0.6));
        if (l.vergeht <= 0) beende(id);
        continue;
      }
      l.alt += dt;
      if (l.alt > (l.kurz ? 0.15 : l.bleibt ? 30 : 0.4)) { if (l.pos) fx.entferneAura(id); beende(id); continue; }   // Ende verpasst → aufräumen
      if (l.teile) {
        l.wachs = Math.min(1, l.wachs + dt * 4);
        for (const m of l.teile) {
          const wob = l.element === 'feuer' ? 0.8 + 0.25 * Math.sin(zeit * 13 + m.userData.phase) : l.element === 'luft' ? 0.9 + 0.1 * Math.sin(zeit * 6 + m.userData.phase) : 1;
          m.scale.y = m.userData.basis * l.wachs * wob;
          m.position.y = m.scale.y / 2;
          if (l.element === 'luft') m.position.x += Math.sin(zeit * 9 + m.userData.phase) * 0.01;
        }
      }
      if (l.bleibt) l.obj.rotation.y += dt * 1.5;
    }
    for (const s of wolkePool) {
      if (!s.visible) continue;
      const u = s.userData; u.t += dt;
      if (u.t >= u.d) { s.visible = false; continue; }
      const k = u.t / u.d;
      s.position.y += u.v * dt; s.scale.setScalar(u.g * (0.6 + k));
      s.material.opacity = 0.55 * Math.min(1, k * 6) * (1 - k);
    }
  }

  return {
    gruppe, fx, zeige, update,
    get aktiv() { return fx.aktiv + laufend.size + wolkePool.filter((s) => s.visible).length; },
    dispose() {
      for (const id of [...laufend.keys()]) beende(id);
      fx.dispose(); for (const g of Object.values(G)) g.dispose(); for (const t of Object.values(T)) t.dispose();
      for (const s of wolkePool) s.material.dispose();
      gruppe.removeFromParent();
    },
  };
}
